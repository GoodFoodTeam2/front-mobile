import { vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { REFRESH_MS, useInterval } from './hooks';

describe('useInterval', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('relance le chargement à intervalle régulier', async () => {
    const load = vi.fn();
    await renderHook(() => useInterval(load));

    act(() => vi.advanceTimersByTime(REFRESH_MS * 2));

    expect(load).toHaveBeenCalledTimes(2);
  });

  it('s’arrête quand il est inactif', async () => {
    const load = vi.fn();
    await renderHook(() => useInterval(load, false));

    act(() => vi.advanceTimersByTime(REFRESH_MS * 2));

    expect(load).not.toHaveBeenCalled();
  });

  it('s’arrête au démontage', async () => {
    const load = vi.fn();
    const { unmount } = await renderHook(() => useInterval(load));

    await unmount();
    act(() => vi.advanceTimersByTime(REFRESH_MS));

    expect(load).not.toHaveBeenCalled();
  });
});
