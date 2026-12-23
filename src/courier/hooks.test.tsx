import { vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { reply } from '../test/fetch';
import { useRestaurant } from './hooks';

describe('useRestaurant', () => {
  it('charge le restaurant demandé', async () => {
    global.fetch = vi
      .fn()
      .mockResolvedValue(reply({ body: { id: 'hook-1', name: 'Smash', address: { city: 'T', latitude: 1, longitude: 2 } } })) as unknown as typeof fetch;

    const { result } = await renderHook(() => useRestaurant('hook-1'));

    await waitFor(() => expect(result.current?.name).toBe('Smash'));
  });

  it('ne garde pas le restaurant précédent quand l’identifiant change', async () => {
    global.fetch = vi.fn().mockImplementation((url: string) =>
      Promise.resolve(
        url.endsWith('hook-2')
          ? reply({ body: { id: 'hook-2', name: 'Deux', address: { city: 'T', latitude: 1, longitude: 2 } } })
          : reply({ status: 404 }),
      ),
    ) as unknown as typeof fetch;

    const { result, rerender } = await renderHook(({ id }: { id: string }) => useRestaurant(id), { initialProps: { id: 'hook-2' } });
    await waitFor(() => expect(result.current?.id).toBe('hook-2'));

    await rerender({ id: 'hook-3' });

    expect(result.current).toBeNull();
  });
});
