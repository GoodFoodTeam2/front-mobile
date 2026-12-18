import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import React from 'react';
import { MOCK_RESTAURANTS } from '../../src/catalogue/mockRestaurants';
import { CartLine } from '../../src/catalogue/types';
import { reply } from '../../src/test/fetch';
import CartScreen from '../../app/(app)/cart';

const mockRestaurant = MOCK_RESTAURANTS[0];
const mockSetQuantity = jest.fn();
const mockRemove = jest.fn();
let mockCart: { lines: CartLine[]; syncError: string | null };

jest.mock('../../src/cart/CartContext', () => ({
  ...jest.requireActual('../../src/cart/CartContext'),
  useCart: () => ({
    lines: mockCart.lines,
    itemCount: mockCart.lines.reduce((total, line) => total + line.quantity, 0),
    itemsTotalCents: mockCart.lines.reduce((total, line) => total + line.unitPriceCents * line.quantity, 0),
    restaurant: mockCart.lines.length ? mockRestaurant : null,
    syncError: mockCart.syncError,
    setQuantity: mockSetQuantity,
    remove: mockRemove,
  }),
}));

const line = (overrides: Partial<CartLine> = {}): CartLine => ({
  id: 'l1',
  restaurantId: mockRestaurant.id,
  restaurantSlug: mockRestaurant.slug,
  restaurantName: mockRestaurant.name,
  productId: 'p1',
  name: 'Classic',
  quantity: 2,
  unitPriceCents: 1000,
  choiceIds: [],
  choiceLabels: ['Bacon'],
  ...overrides,
});

beforeEach(() => {
  jest.clearAllMocks();
  mockCart = { lines: [], syncError: null };
  global.fetch = jest.fn().mockResolvedValue(reply({ status: 404 })) as unknown as typeof fetch;
});

describe('écran du panier', () => {
  it('invite à découvrir les restaurants quand le panier est vide', async () => {
    await render(<CartScreen />);

    expect(screen.getByText('Votre panier est vide')).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Découvrir les restaurants'));
    expect(router.replace).toHaveBeenCalledWith('/catalogue');
  });

  it('affiche les lignes, les options et le total avec les frais de livraison', async () => {
    mockCart.lines = [line()];

    await render(<CartScreen />);

    expect(screen.getByText('Classic')).toBeOnTheScreen();
    expect(screen.getByText('Bacon')).toBeOnTheScreen();
    expect(screen.getByText('2 articles · Smash Capitole')).toBeOnTheScreen();
    expect(screen.getByText(/20,99/)).toBeOnTheScreen();
  });

  it('modifie la quantité et supprime une ligne', async () => {
    mockCart.lines = [line()];
    await render(<CartScreen />);

    await fireEvent.press(screen.getByLabelText('Augmenter la quantité'));
    await fireEvent.press(screen.getByLabelText('Diminuer la quantité'));
    await fireEvent.press(screen.getByLabelText('Supprimer Classic'));

    expect(mockSetQuantity).toHaveBeenNthCalledWith(1, 'l1', 3);
    expect(mockSetQuantity).toHaveBeenNthCalledWith(2, 'l1', 1);
    expect(mockRemove).toHaveBeenCalledWith('l1');
  });

  it('bloque la commande sous le minimum et indique ce qui manque', async () => {
    mockCart.lines = [line({ quantity: 1, unitPriceCents: 400 })];

    await render(<CartScreen />);

    expect(screen.getByText(/minimum de commande/)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /Continuer vers la commande/ })).toBeDisabled();
  });

  it('utilise le minimum de commande publié par le Catalogue', async () => {
    mockCart.lines = [line({ quantity: 1, unitPriceCents: 1500 })];
    global.fetch = jest.fn().mockResolvedValue(reply({ body: { minimumOrderCents: 2000 } })) as unknown as typeof fetch;

    await render(<CartScreen />);

    expect(await screen.findByText(/Encore 5,00/)).toBeOnTheScreen();
  });

  it('ouvre la commande quand le minimum est atteint', async () => {
    mockCart.lines = [line()];
    await render(<CartScreen />);

    await fireEvent.press(screen.getByRole('button', { name: /Continuer vers la commande/ }));

    expect(router.push).toHaveBeenCalledWith('/checkout');
  });

  it('prévient que le panier n’est pas synchronisé', async () => {
    mockCart = { lines: [line()], syncError: 'Commande indisponible' };

    await render(<CartScreen />);

    expect(screen.getByText(/Synchronisation du panier indisponible/)).toBeOnTheScreen();
  });
});
