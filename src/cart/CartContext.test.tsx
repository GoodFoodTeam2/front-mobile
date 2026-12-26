import { vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { MOCK_RESTAURANTS } from '../catalogue/mockRestaurants';
import { ProductDetail } from '../catalogue/types';
import { reply } from '../test/fetch';
import { CartProvider, formatPrice, useCart } from './CartContext';

const mockRequest = vi.fn();
let mockToken: string | null = null;
let mockRole: string | null = null;

vi.mock('../auth/AuthContext', () => ({
  useAuth: () => ({
    accessToken: mockToken,
    role: mockToken ? mockRole : null,
    profile: mockToken ? { sub: 'user-1' } : null,
    request: mockRequest,
  }),
}));

const [smash, comptoir] = MOCK_RESTAURANTS;

const burger: ProductDetail = {
  id: 'p1',
  name: 'Classic',
  priceCents: 1000,
  isVegetarian: false,
  isAvailable: true,
  category: { id: 'c1', name: 'Burgers' },
  options: [
    {
      id: 'o1',
      label: 'Cuisson',
      minSelections: 0,
      maxSelections: 2,
      choices: [
        { id: 'ch1', label: 'Bacon', priceDeltaCents: 150, isAvailable: true },
        { id: 'ch2', label: 'Fromage', priceDeltaCents: 100, isAvailable: true },
      ],
    },
  ],
};

const wrapper = ({ children }: { children: React.ReactNode }) => <CartProvider>{children}</CartProvider>;
const mount = () => renderHook(() => useCart(), { wrapper });

beforeEach(() => {
  mockToken = null;
  mockRole = 'client';
  mockRequest.mockReset();
});

describe('CartProvider hors connexion', () => {
  it('refuse useCart hors du fournisseur', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    expect(() => renderHook(() => useCart())).toThrow('CartProvider');
  });

  it('ajoute un produit avec le prix de ses options', async () => {
    const { result } = await mount();

    await act(() => result.current.add(smash, burger, 2, ['ch1', 'ch2']));

    expect(result.current.lines).toHaveLength(1);
    expect(result.current.lines[0]).toMatchObject({
      unitPriceCents: 1250,
      quantity: 2,
      choiceLabels: ['Bacon', 'Fromage'],
    });
    expect(result.current.itemCount).toBe(2);
    expect(result.current.itemsTotalCents).toBe(2500);
    expect(result.current.restaurant?.id).toBe(smash.id);
  });

  it('fusionne la même composition quel que soit l’ordre des options', async () => {
    const { result } = await mount();

    await act(() => result.current.add(smash, burger, 1, ['ch1', 'ch2']));
    await act(() => result.current.add(smash, burger, 2, ['ch2', 'ch1']));

    expect(result.current.lines).toHaveLength(1);
    expect(result.current.lines[0].quantity).toBe(3);
  });

  it('distingue deux compositions différentes du même produit', async () => {
    const { result } = await mount();

    await act(() => result.current.add(smash, burger, 1, []));
    await act(() => result.current.add(smash, burger, 1, ['ch1']));

    expect(result.current.lines).toHaveLength(2);
  });

  it('plafonne une quantité à 99', async () => {
    const { result } = await mount();

    await act(() => result.current.add(smash, burger, 98, []));
    await act(() => result.current.add(smash, burger, 5, []));

    expect(result.current.lines[0].quantity).toBe(99);
  });

  it('refuse un produit d’un autre restaurant tant que le panier n’est pas vidé', async () => {
    const { result } = await mount();
    await act(() => result.current.add(smash, burger, 1, []));

    let accepted = true;
    await act(async () => {
      accepted = await result.current.add(comptoir, burger, 1, []);
    });

    expect(accepted).toBe(false);
    expect(result.current.restaurant?.id).toBe(smash.id);
    expect(result.current.lines).toHaveLength(1);
  });

  it('change une quantité, la plafonne puis supprime la ligne à zéro', async () => {
    const { result } = await mount();
    await act(() => result.current.add(smash, burger, 1, []));
    const lineId = result.current.lines[0].id;

    await act(() => result.current.setQuantity(lineId, 150));
    expect(result.current.lines[0].quantity).toBe(99);

    await act(() => result.current.setQuantity(lineId, 0));
    expect(result.current.lines).toHaveLength(0);
    expect(result.current.restaurant).toBeNull();
  });

  it('supprime une ligne et libère le restaurant quand le panier est vide', async () => {
    const { result } = await mount();
    await act(() => result.current.add(smash, burger, 1, []));

    await act(() => result.current.remove(result.current.lines[0].id));

    expect(result.current.lines).toHaveLength(0);
    expect(result.current.restaurant).toBeNull();
  });

  it('vide le panier', async () => {
    const { result } = await mount();
    await act(() => result.current.add(smash, burger, 3, []));

    await act(() => result.current.clear());

    expect(result.current.itemCount).toBe(0);
    expect(mockRequest).not.toHaveBeenCalled();
  });
});

describe('CartProvider connecté', () => {
  const remoteCart = {
    restaurantId: smash.id,
    items: [
      {
        id: 'l1',
        productId: 'p1',
        productName: 'Classic',
        quantity: 2,
        unitPriceCents: 1250,
        choiceIds: ['ch1'],
        choiceLabels: ['Bacon'],
      },
    ],
  };

  beforeEach(() => {
    mockToken = 'jeton';
  });

  it('charge le panier du serveur à la connexion', async () => {
    mockRequest.mockResolvedValue(reply({ body: remoteCart }));

    const { result } = await mount();

    await waitFor(() => expect(result.current.lines).toHaveLength(1));
    expect(result.current.lines[0]).toMatchObject({ id: 'l1', name: 'Classic', quantity: 2, restaurantName: smash.name });
    expect(result.current.restaurant?.id).toBe(smash.id);
    expect(result.current.syncError).toBeNull();
  });

  it('ne lit pas le panier du serveur pour un livreur', async () => {
    mockRole = 'Courier';

    const { result } = await mount();
    await act(() => result.current.add(smash, burger, 1, []));

    expect(mockRequest).not.toHaveBeenCalled();
    expect(result.current.lines).toHaveLength(1);
  });

  it('libère le restaurant quand le panier du serveur est vide', async () => {
    mockRequest.mockResolvedValue(reply({ body: { restaurantId: smash.id, items: [] } }));

    const { result } = await mount();

    await waitFor(() => expect(mockRequest).toHaveBeenCalled());
    await waitFor(() => expect(result.current.restaurant).toBeNull());
  });

  it('signale l’erreur du serveur sans perdre le panier local', async () => {
    mockRequest.mockResolvedValue(reply({ status: 503, body: { detail: 'Commande indisponible' } }));

    const { result } = await mount();

    await waitFor(() => expect(result.current.syncError).toBe('Commande indisponible'));
  });

  it('envoie l’ajout au serveur puis relit le panier', async () => {
    mockRequest
      .mockResolvedValueOnce(reply({ body: { items: [] } }))
      .mockResolvedValueOnce(reply({ status: 201, body: {} }))
      .mockResolvedValue(reply({ body: remoteCart }));
    const { result } = await mount();
    await waitFor(() => expect(mockRequest).toHaveBeenCalledTimes(1));

    await act(() => result.current.add(smash, burger, 2, ['ch1']));

    const post = mockRequest.mock.calls.find(([path]) => path === '/order/v1/cart/items');
    expect(JSON.parse(post![1].body)).toEqual({ restaurantId: smash.id, productId: 'p1', quantity: 2, choiceIds: ['ch1'] });
    await waitFor(() => expect(result.current.lines[0].id).toBe('l1'));
  });

  it('termine l’ajout sans lever d’erreur quand le serveur le refuse', async () => {
    mockRequest.mockImplementation((path: string, init?: RequestInit) =>
      Promise.resolve(
        init?.method === 'POST'
          ? reply({ status: 409, body: { detail: 'Restaurant fermé' } })
          : reply({ body: { items: [] } }),
      ),
    );
    const { result } = await mount();
    await waitFor(() => expect(mockRequest).toHaveBeenCalledTimes(1));

    let accepted = false;
    await act(async () => {
      accepted = await result.current.add(smash, burger, 1, []);
    });

    expect(accepted).toBe(true);
    expect(mockRequest).toHaveBeenCalledWith('/order/v1/cart/items', expect.objectContaining({ method: 'POST' }));
  });

  it('modifie la quantité et supprime une ligne côté serveur', async () => {
    mockRequest.mockResolvedValue(reply({ body: remoteCart }));
    const { result } = await mount();
    await waitFor(() => expect(result.current.lines).toHaveLength(1));
    mockRequest.mockClear();

    await act(() => result.current.setQuantity('l1', 3));
    await act(() => result.current.setQuantity('l1', 0));
    await act(() => result.current.remove('l1'));

    const verbs = mockRequest.mock.calls.map(([, init]) => init?.method).filter(Boolean);
    expect(verbs).toEqual(['PATCH', 'DELETE', 'DELETE']);
  });

  it('signale l’échec réseau d’un changement de quantité', async () => {
    mockRequest.mockResolvedValue(reply({ body: remoteCart }));
    const { result } = await mount();
    await waitFor(() => expect(result.current.lines).toHaveLength(1));
    mockRequest.mockRejectedValue(new Error('réseau coupé'));

    await act(() => result.current.setQuantity('l1', 5));

    expect(result.current.syncError).toBe('réseau coupé');
    expect(result.current.lines[0].quantity).toBe(5);
  });

  it('vide aussi le panier du serveur', async () => {
    mockRequest.mockResolvedValue(reply({ body: remoteCart }));
    const { result } = await mount();
    await waitFor(() => expect(result.current.lines).toHaveLength(1));
    mockRequest.mockClear();
    mockRequest.mockResolvedValue(reply({ status: 204 }));

    await act(() => result.current.clear());

    expect(mockRequest).toHaveBeenCalledWith('/order/v1/cart', { method: 'DELETE' });
    expect(result.current.lines).toHaveLength(0);
  });
});

describe('CartProvider connecté, cas limites', () => {
  beforeEach(() => {
    mockToken = 'jeton';
  });

  it('complète les champs absents d’un panier serveur minimal', async () => {
    mockRequest.mockResolvedValue(
      reply({ body: { restaurant: { id: smash.id }, items: [{ itemId: 'x1', productId: 'p9' }] } }),
    );

    const { result } = await mount();

    await waitFor(() => expect(result.current.lines).toHaveLength(1));
    expect(result.current.lines[0]).toMatchObject({
      id: 'x1',
      name: 'Article',
      quantity: 1,
      unitPriceCents: 0,
      choiceIds: [],
      restaurantSlug: smash.slug,
    });
  });

  it('déduit le restaurant de la première ligne et ignore une réponse sans lignes', async () => {
    mockRequest
      .mockResolvedValueOnce(reply({ body: { items: [{ id: 'a', productId: 'p', restaurantId: comptoir.id }] } }))
      .mockResolvedValue(reply({ body: { message: 'sans lignes' } }));

    const { result } = await mount();

    await waitFor(() => expect(result.current.restaurant?.id).toBe(comptoir.id));
  });

  it('affiche un message par défaut quand le serveur échoue sans message', async () => {
    mockRequest.mockRejectedValue('panne');

    const { result } = await mount();

    await waitFor(() => expect(result.current.syncError).toBe('Le panier distant est indisponible.'));
  });

  it.each([
    ['la suppression d’une ligne', (cart: ReturnType<typeof useCart>) => cart.remove('l1')],
    ['la mise à zéro', (cart: ReturnType<typeof useCart>) => cart.setQuantity('l1', 0)],
    ['le vidage', (cart: ReturnType<typeof useCart>) => cart.clear()],
  ])('garde le panier local quand %s échoue sans message', async (_name, action) => {
    mockRequest.mockImplementation((_path: string, init?: RequestInit) =>
      init?.method ? Promise.reject('panne') : Promise.resolve(reply({ body: { items: [] } })),
    );
    const { result } = await mount();
    await waitFor(() => expect(mockRequest).toHaveBeenCalled());

    await act(() => action(result.current));

    await waitFor(() => expect(result.current.syncError).toBe('Le panier reste disponible en mode local.'));
  });

  it('garde le panier local quand le changement de quantité échoue sans message', async () => {
    mockRequest.mockImplementation((_path: string, init?: RequestInit) =>
      init?.method
        ? Promise.reject('panne')
        : Promise.resolve(reply({ body: { restaurantId: smash.id, items: [{ id: 'l1', productId: 'p1' }] } })),
    );
    const { result } = await mount();
    await waitFor(() => expect(result.current.lines).toHaveLength(1));

    await act(() => result.current.setQuantity('l1', 2));

    expect(result.current.syncError).toBe('Le panier reste disponible en mode local.');
  });

  it('signale un panier serveur refusé au vidage', async () => {
    mockRequest.mockImplementation((_path: string, init?: RequestInit) =>
      Promise.resolve(init?.method ? reply({ status: 500, body: { detail: 'Erreur serveur' } }) : reply({ body: { items: [] } })),
    );
    const { result } = await mount();
    await waitFor(() => expect(mockRequest).toHaveBeenCalled());

    await act(() => result.current.clear());

    expect(result.current.syncError).toBe('Erreur serveur');
  });
});

describe('formatPrice', () => {
  it('affiche des euros à la française', () => {
    expect(formatPrice(1250).replace(/\s/g, ' ')).toBe('12,50 €');
  });
});
