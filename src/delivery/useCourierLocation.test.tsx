import { act, renderHook } from '@testing-library/react-native';
import * as Location from 'expo-location';
import { AppState } from 'react-native';
import { reply } from '../test/fetch';
import { useCourierLocation } from './useCourierLocation';

const getPermission = Location.getForegroundPermissionsAsync as jest.Mock;
const requestPermission = Location.requestForegroundPermissionsAsync as jest.Mock;
const watch = Location.watchPositionAsync as jest.Mock;

let onPosition: (position: unknown) => void;
let onWatchError: () => void;
const removeWatcher = jest.fn();

const position = (timestamp = Date.now()) => ({ coords: { latitude: 43.6, longitude: 1.44 }, timestamp });

async function mount(request = jest.fn().mockResolvedValue(reply({ status: 204 })), path: string | null = '/d1') {
  const hook = await renderHook(() => useCourierLocation(path, request));
  await act(async () => undefined);
  return { ...hook, request };
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  getPermission.mockResolvedValue({ granted: true });
  watch.mockImplementation((_options: unknown, positionCallback: typeof onPosition, errorCallback: typeof onWatchError) => {
    onPosition = positionCallback;
    onWatchError = errorCallback;
    return Promise.resolve({ remove: removeWatcher });
  });
  jest.spyOn(AppState, 'addEventListener').mockReturnValue({ remove: jest.fn() } as never);
  Object.defineProperty(AppState, 'currentState', { configurable: true, value: 'active' });
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('useCourierLocation', () => {
  it('ne suit rien sans livraison à suivre', async () => {
    const { result } = await mount(undefined, null);

    expect(result.current.status).toBe('waiting');
    expect(getPermission).not.toHaveBeenCalled();
  });

  it('signale l’absence de permission de localisation', async () => {
    getPermission.mockResolvedValue({ granted: false });

    const { result } = await mount();

    expect(result.current.status).toBe('permission');
    expect(watch).not.toHaveBeenCalled();
  });

  it('attend le premier signal GPS puis partage la position', async () => {
    const { result, request } = await mount();
    expect(result.current.status).toBe('waiting');

    await act(async () => onPosition(position()));

    expect(result.current.status).toBe('sharing');
    const [path, init] = request.mock.calls[0];
    expect(path).toBe('/delivery/v1/deliveries/d1/position');
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body)).toMatchObject({ latitude: 43.6, longitude: 1.44 });
  });

  it('n’envoie pas plus d’une position toutes les 5 secondes', async () => {
    const { request } = await mount();

    await act(async () => onPosition(position()));
    await act(async () => onPosition(position()));
    expect(request).toHaveBeenCalledTimes(1);

    await act(() => jest.advanceTimersByTimeAsync(5_000));
    await act(async () => onPosition(position()));
    expect(request).toHaveBeenCalledTimes(2);
  });

  it('ignore une position trop ancienne', async () => {
    const { request } = await mount();

    await act(async () => onPosition(position(Date.now() - 31_000)));

    expect(request).not.toHaveBeenCalled();
  });

  it.each([401, 403, 404, 409])('arrête le suivi quand l’API répond %i', async (status) => {
    const request = jest.fn().mockResolvedValue(reply({ status, body: { detail: 'Course terminée' } }));
    const { result } = await mount(request);

    await act(async () => onPosition(position()));

    expect(result.current.status).toBe('closed');
    expect(removeWatcher).toHaveBeenCalled();
  });

  it('signale un problème réseau sans arrêter le suivi', async () => {
    const request = jest.fn().mockRejectedValue(new Error('réseau coupé'));
    const { result } = await mount(request);

    await act(async () => onPosition(position()));

    expect(result.current.status).toBe('network');
    expect(removeWatcher).not.toHaveBeenCalled();
  });

  it('signale une erreur serveur comme un problème réseau', async () => {
    const request = jest.fn().mockResolvedValue(reply({ status: 500 }));
    const { result } = await mount(request);

    await act(async () => onPosition(position()));

    expect(result.current.status).toBe('network');
  });

  it('signale l’absence de signal GPS après 30 secondes', async () => {
    const { result } = await mount();

    await act(() => jest.advanceTimersByTimeAsync(30_000));

    expect(result.current.status).toBe('signal');
  });

  it('signale une erreur du service de localisation', async () => {
    const { result } = await mount();

    await act(async () => onWatchError());

    expect(result.current.status).toBe('signal');
  });

  it('signale le signal perdu quand le démarrage de la localisation échoue', async () => {
    watch.mockRejectedValue(new Error('GPS indisponible'));

    const { result } = await mount();

    expect(result.current.status).toBe('signal');
  });

  it('libère le suivi au démontage', async () => {
    const { unmount } = await mount();

    await unmount();

    expect(removeWatcher).toHaveBeenCalled();
  });

  it('demande la permission puis relance le suivi', async () => {
    getPermission.mockResolvedValue({ granted: false });
    const { result } = await mount();
    expect(result.current.status).toBe('permission');
    getPermission.mockResolvedValue({ granted: true });
    requestPermission.mockResolvedValue({ granted: true });

    await act(() => result.current.enable());

    expect(requestPermission).toHaveBeenCalled();
    expect(watch).toHaveBeenCalledTimes(1);
  });

  it('signale le signal perdu quand la demande de permission échoue', async () => {
    requestPermission.mockRejectedValue(new Error('refusée'));
    const { result } = await mount();

    await act(() => result.current.enable());

    expect(result.current.status).toBe('signal');
  });

  it('libère le suivi si le démontage survient avant la fin de la demande de position', async () => {
    let resolveWatch!: (subscription: { remove: () => void }) => void;
    watch.mockReturnValue(new Promise((resolve) => (resolveWatch = resolve)));
    const { unmount } = await mount();

    await unmount();
    await act(async () => resolveWatch({ remove: removeWatcher }));

    expect(removeWatcher).toHaveBeenCalled();
  });

  it('ne change pas d’état si le démontage survient pendant la vérification de permission', async () => {
    let resolvePermission!: (value: { granted: boolean }) => void;
    getPermission.mockReturnValue(new Promise((resolve) => (resolvePermission = resolve)));
    const { unmount } = await mount();

    await unmount();
    await act(async () => resolvePermission({ granted: true }));

    expect(watch).not.toHaveBeenCalled();
  });

  it('ignore la réponse d’une position envoyée juste avant le démontage', async () => {
    let resolveRequest!: (response: Response) => void;
    const request = jest.fn().mockReturnValue(new Promise((resolve) => (resolveRequest = resolve)));
    const { result, unmount } = await mount(request);
    await act(async () => onPosition(position()));

    await unmount();
    await act(async () => resolveRequest(reply({ status: 500 })));

    expect(result.current.status).toBe('waiting');
  });

  it('relance le suivi quand l’application revient au premier plan', async () => {
    let lifecycle!: (state: string) => void;
    (AppState.addEventListener as jest.Mock).mockImplementation((_: string, listener: (state: string) => void) => {
      lifecycle = listener;
      return { remove: jest.fn() };
    });
    await mount();

    await act(async () => lifecycle('background'));
    expect(removeWatcher).toHaveBeenCalled();
    await act(async () => lifecycle('active'));

    expect(watch).toHaveBeenCalledTimes(2);
  });

  it('ne démarre pas le suivi quand l’application est en arrière-plan', async () => {
    Object.defineProperty(AppState, 'currentState', { configurable: true, value: 'background' });

    await mount();

    expect(watch).not.toHaveBeenCalled();
  });
});
