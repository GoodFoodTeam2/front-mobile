import { describe, expect, it, vi } from 'vitest';
import { MOCK_RESTAURANTS } from '../src/catalogue/mockRestaurants';
import { applyRemoteCart, canUseRemoteCart, parseRemoteCart, remoteCartUser } from '../src/cart/remoteCart';

const aloha = MOCK_RESTAURANTS.find((item) => item.slug === 'aloha-chartrons')!;
const autre = MOCK_RESTAURANTS.find((item) => item.slug !== 'aloha-chartrons')!;

describe('accès au panier distant', () => {
  it('est ouvert à un client connecté', () => {
    expect(canUseRemoteCart('Client')).toBe(true);
  });

  it('est fermé à un livreur', () => {
    expect(canUseRemoteCart('Courier')).toBe(false);
  });

  it('est fermé sans session', () => {
    expect(canUseRemoteCart(null)).toBe(false);
  });

  it('suit l’utilisateur et non le jeton', () => {
    expect(remoteCartUser('Client', 'jeton-1', 'client-1')).toBe('client-1');
    expect(remoteCartUser('Client', 'jeton-2', 'client-1')).toBe('client-1');
  });

  it('ne désigne personne pour un livreur, sans jeton ou sans identifiant', () => {
    expect(remoteCartUser('Courier', 'jeton', 'livreur-1')).toBeNull();
    expect(remoteCartUser('Client', null, 'client-1')).toBeNull();
    expect(remoteCartUser('Client', 'jeton', undefined)).toBeNull();
  });
});

describe('lecture du panier distant', () => {
  it('ignore une réponse sans liste d’articles', () => {
    expect(parseRemoteCart({}, null)).toBeNull();
    expect(parseRemoteCart(null, null)).toBeNull();
  });

  it('vide le restaurant quand le panier est vide', () => {
    expect(parseRemoteCart({ items: [] }, aloha)).toEqual({ lines: [], restaurant: null });
  });

  it('reconnaît le restaurant du panier et traduit les articles', () => {
    const cart = parseRemoteCart({
      restaurantId: aloha.id,
      items: [{
        id: 'ligne-1', productId: 'poke-saumon', productName: 'Poké saumon', quantity: 2,
        unitPriceCents: 1350, choiceIds: ['riz'], choiceLabels: ['Riz vinaigré'],
      }],
    }, null);
    expect(cart?.restaurant).toBe(aloha);
    expect(cart?.lines).toEqual([{
      id: 'ligne-1', restaurantId: aloha.id, restaurantSlug: aloha.slug, restaurantName: aloha.name,
      productId: 'poke-saumon', name: 'Poké saumon', quantity: 2, unitPriceCents: 1350,
      choiceIds: ['riz'], choiceLabels: ['Riz vinaigré'],
    }]);
  });

  it('garde le restaurant courant quand celui du panier est inconnu', () => {
    const cart = parseRemoteCart({ items: [{ itemId: 7, productId: 'p', restaurantId: 'inconnu' }] }, autre);
    expect(cart?.restaurant).toBeUndefined();
    expect(cart?.lines[0]).toMatchObject({
      id: '7', restaurantId: 'inconnu', restaurantSlug: autre.slug, restaurantName: autre.name,
      name: 'Article', quantity: 1, unitPriceCents: 0, choiceIds: [], choiceLabels: [],
    });
  });

  it('lit le restaurant imbriqué et les noms fournis par la Commande', () => {
    const cart = parseRemoteCart({
      restaurant: { id: aloha.id }, restaurantSlug: 'slug-api', restaurantName: 'Nom API',
      items: [{ id: 'l', productId: 'p', name: 'Mochi' }],
    }, null);
    expect(cart?.restaurant).toBe(aloha);
    expect(cart?.lines[0]).toMatchObject({ restaurantSlug: 'slug-api', restaurantName: 'Nom API', name: 'Mochi' });
  });

  it('laisse les noms vides sans restaurant connu', () => {
    const cart = parseRemoteCart({ items: [{ id: 'l', productId: 'p' }] }, null);
    expect(cart?.lines[0]).toMatchObject({ restaurantId: '', restaurantSlug: '', restaurantName: '' });
  });
});

describe('application du panier distant à l’écran', () => {
  it('met à jour les lignes et le restaurant', () => {
    const setLines = vi.fn();
    const setRestaurant = vi.fn();
    expect(applyRemoteCart({ restaurantId: aloha.id, items: [{ id: 'l', productId: 'p' }] }, null, setLines, setRestaurant)).toBe(true);
    expect(setRestaurant).toHaveBeenCalledWith(aloha);
    expect(setLines).toHaveBeenCalledWith([expect.objectContaining({ id: 'l', restaurantSlug: aloha.slug })]);
  });

  it('garde le restaurant courant quand celui du panier est inconnu', () => {
    const setRestaurant = vi.fn();
    expect(applyRemoteCart({ items: [{ id: 'l', productId: 'p' }] }, autre, vi.fn(), setRestaurant)).toBe(true);
    expect(setRestaurant).not.toHaveBeenCalled();
  });

  it('ne touche à rien si la réponse est invalide', () => {
    const setLines = vi.fn();
    expect(applyRemoteCart({ erreur: true }, null, setLines, vi.fn())).toBe(false);
    expect(setLines).not.toHaveBeenCalled();
  });
});
