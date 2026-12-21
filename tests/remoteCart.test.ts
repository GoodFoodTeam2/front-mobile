import { describe, expect, it } from 'vitest';
import { canUseRemoteCart } from '../src/cart/remoteCart';

describe('panier distant', () => {
  it('est lu pour un client connecté', () => {
    expect(canUseRemoteCart('Client')).toBe(true);
  });

  it('n’est jamais lu pour un livreur', () => {
    expect(canUseRemoteCart('Courier')).toBe(false);
  });

  it('n’est pas lu sans session', () => {
    expect(canUseRemoteCart(null)).toBe(false);
  });
});
