import { vi } from 'vitest';
import { reply } from '../test/fetch';
import { deliveryDate, deliveryLabel, deliveryRequest } from './api';

describe('deliveryRequest', () => {
  it('appelle la route des livraisons et renvoie le JSON', async () => {
    const request = vi.fn().mockResolvedValue(reply({ body: { items: [] } }));

    await expect(deliveryRequest(request, '/available?page=1')).resolves.toEqual({ items: [] });
    expect(request).toHaveBeenCalledWith('/delivery/v1/deliveries/available?page=1', undefined);
  });

  it('lève l’erreur de l’API pour un refus', async () => {
    const request = vi.fn().mockResolvedValue(reply({ status: 403, body: { detail: 'Réservé aux livreurs' } }));

    await expect(deliveryRequest(request, '/available')).rejects.toMatchObject({ status: 403 });
  });
});

describe('deliveryLabel', () => {
  it('distingue une livraison attribuée de celle qui attend un livreur', () => {
    expect(deliveryLabel('ready', true)).toBe('Prise en charge');
    expect(deliveryLabel('ready')).toBe('En attente d’un livreur');
  });

  it.each([
    ['in_delivery', 'En cours de livraison'],
    ['delivered', 'Livrée'],
    ['failed', 'Livraison impossible'],
    ['cancelled', 'Annulée'],
    ['preparing', 'En préparation'],
    ['scheduled', 'Planifiée'],
    ['pending_payment', 'En attente de paiement'],
  ] as const)('%s s’affiche « %s »', (status, label) => {
    expect(deliveryLabel(status)).toBe(label);
  });
});

describe('deliveryDate', () => {
  it('formate la date en français', () => {
    expect(deliveryDate('2026-12-10T12:05:00Z')).toMatch(/déc/);
  });
});
