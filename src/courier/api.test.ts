import { vi } from 'vitest';
import { reply } from '../test/fetch';
import { courierApi, loadRestaurant } from './api';

describe('courierApi', () => {
  it('lit une livraison en encodant son identifiant', async () => {
    const request = vi.fn().mockResolvedValue(reply({ body: { id: 'd/1' } }));

    await courierApi(request).get('d/1');

    expect(request.mock.calls[0][0]).toBe('/delivery/v1/deliveries/d%2F1');
  });

  it('se désiste en supprimant la prise en charge', async () => {
    const request = vi.fn().mockResolvedValue(reply({ status: 204 }));

    await expect(courierApi(request).release('d1')).resolves.toBeUndefined();
    expect(request).toHaveBeenCalledWith('/delivery/v1/deliveries/d1/claim', expect.objectContaining({ method: 'DELETE' }));
  });

  it('change le statut sans motif', async () => {
    const request = vi.fn().mockResolvedValue(reply({ body: { id: 'd1' } }));

    await courierApi(request).changeStatus('d1', 'in_delivery');

    expect(JSON.parse(request.mock.calls[0][1].body)).toEqual({ status: 'in_delivery' });
  });

  it('transmet le motif d’un échec', async () => {
    const request = vi.fn().mockResolvedValue(reply({ body: { id: 'd1' } }));

    await courierApi(request).changeStatus('d1', 'failed', 'Client absent');

    expect(JSON.parse(request.mock.calls[0][1].body)).toEqual({ status: 'failed', reason: 'Client absent' });
  });

  it('lève l’erreur de l’API quand le changement est refusé', async () => {
    const request = vi.fn().mockResolvedValue(reply({ status: 409, body: { detail: 'Transition interdite' } }));

    await expect(courierApi(request).changeStatus('d1', 'delivered')).rejects.toMatchObject({
      status: 409,
      message: 'Transition interdite',
    });
  });
});

describe('loadRestaurant', () => {
  const restaurant = { id: 'r1', name: 'Smash', address: { city: 'Toulouse', latitude: 1, longitude: 2 } };

  it('mémorise un restaurant déjà chargé', async () => {
    const fetchMock = vi.fn().mockResolvedValue(reply({ body: restaurant }));
    global.fetch = fetchMock as unknown as typeof fetch;

    await expect(loadRestaurant('r1')).resolves.toEqual(restaurant);
    await loadRestaurant('r1');

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('retente après un échec au lieu de mémoriser l’absence', async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new Error('réseau coupé'))
      .mockResolvedValueOnce(reply({ body: { ...restaurant, id: 'r2' } }));
    global.fetch = fetchMock as unknown as typeof fetch;

    await expect(loadRestaurant('r2')).resolves.toBeNull();
    await expect(loadRestaurant('r2')).resolves.toMatchObject({ id: 'r2' });
  });

  it('renvoie null pour un restaurant inconnu', async () => {
    global.fetch = vi.fn().mockResolvedValue(reply({ status: 404 })) as unknown as typeof fetch;

    await expect(loadRestaurant('inconnu')).resolves.toBeNull();
  });
});
