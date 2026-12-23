import { vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { AppState } from 'react-native';
import { useFocusedPolling } from './useFocusedPolling';

let appStateListener: (state: string) => void;
const remove = vi.fn();

beforeEach(() => {
  vi.useFakeTimers();
  remove.mockClear();
  vi.spyOn(AppState, 'addEventListener').mockImplementation(((_: string, listener: (state: string) => void) => {
    appStateListener = listener;
    return { remove };
  }) as never);
  Object.defineProperty(AppState, 'currentState', { configurable: true, value: 'active' });
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('useFocusedPolling', () => {
  it('interroge tout de suite puis à chaque délai tant que la réponse demande de répéter', async () => {
    const poll = vi.fn().mockResolvedValue(true);
    await renderHook(() => useFocusedPolling(poll, 5_000));
    expect(poll).toHaveBeenCalledTimes(1);

    await act(() => vi.advanceTimersByTimeAsync(5_000));
    await act(() => vi.advanceTimersByTimeAsync(5_000));

    expect(poll).toHaveBeenCalledTimes(3);
  });

  it('s’arrête quand la réponse ne demande plus de répéter', async () => {
    const poll = vi.fn().mockResolvedValue(false);
    await renderHook(() => useFocusedPolling(poll, 5_000));

    await act(() => vi.advanceTimersByTimeAsync(20_000));

    expect(poll).toHaveBeenCalledTimes(1);
  });

  it('annule la requête en cours et arrête au démontage', async () => {
    let signal!: AbortSignal;
    const poll = vi.fn((received: AbortSignal) => {
      signal = received;
      return Promise.resolve(true);
    });
    const { unmount } = await renderHook(() => useFocusedPolling(poll, 5_000));

    await unmount();
    await act(() => vi.advanceTimersByTimeAsync(20_000));

    expect(signal.aborted).toBe(true);
    expect(remove).toHaveBeenCalled();
    expect(poll).toHaveBeenCalledTimes(1);
  });

  it('suspend l’interrogation en arrière-plan et la reprend au retour', async () => {
    const poll = vi.fn().mockResolvedValue(true);
    await renderHook(() => useFocusedPolling(poll, 5_000));

    await act(async () => appStateListener('background'));
    await act(() => vi.advanceTimersByTimeAsync(20_000));
    expect(poll).toHaveBeenCalledTimes(1);

    await act(async () => appStateListener('active'));
    expect(poll).toHaveBeenCalledTimes(2);
  });

  it('n’interroge pas au montage quand l’application est en arrière-plan', async () => {
    Object.defineProperty(AppState, 'currentState', { configurable: true, value: 'background' });
    const poll = vi.fn().mockResolvedValue(true);

    await renderHook(() => useFocusedPolling(poll, 5_000));

    expect(poll).not.toHaveBeenCalled();
  });

  it('utilise toujours la dernière fonction d’interrogation', async () => {
    const first = vi.fn().mockResolvedValue(true);
    const second = vi.fn().mockResolvedValue(true);
    const { rerender } = await renderHook(({ poll }: { poll: () => Promise<boolean> }) => useFocusedPolling(poll, 5_000), {
      initialProps: { poll: first },
    });

    await rerender({ poll: second });
    await act(() => vi.advanceTimersByTimeAsync(5_000));

    expect(second).toHaveBeenCalledTimes(1);
  });
});
