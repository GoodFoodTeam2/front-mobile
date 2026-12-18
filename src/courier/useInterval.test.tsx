import { act, renderHook } from '@testing-library/react-native';
import { REFRESH_MS, useInterval } from './hooks';

describe('useInterval', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('relance le chargement à intervalle régulier', async () => {
    const load = jest.fn();
    await renderHook(() => useInterval(load));

    act(() => jest.advanceTimersByTime(REFRESH_MS * 2));

    expect(load).toHaveBeenCalledTimes(2);
  });

  it('s’arrête quand il est inactif', async () => {
    const load = jest.fn();
    await renderHook(() => useInterval(load, false));

    act(() => jest.advanceTimersByTime(REFRESH_MS * 2));

    expect(load).not.toHaveBeenCalled();
  });

  it('s’arrête au démontage', async () => {
    const load = jest.fn();
    const { unmount } = await renderHook(() => useInterval(load));

    await unmount();
    act(() => jest.advanceTimersByTime(REFRESH_MS));

    expect(load).not.toHaveBeenCalled();
  });
});
