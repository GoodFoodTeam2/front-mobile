import { useFocusEffect } from 'expo-router';
import * as Location from 'expo-location';
import { useCallback, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { ApiError, parseApiError } from '../services/apiClient';
import type { AuthenticatedRequest } from './api';

const INTERVAL = 5_000;
const SIGNAL_TIMEOUT = 30_000;

type LocationStatus = 'waiting' | 'sharing' | 'permission' | 'signal' | 'network' | 'closed';

export function useCourierLocation(path: string | null, request: AuthenticatedRequest) {
  const [status, setStatus] = useState<LocationStatus>('waiting');
  const [retry, setRetry] = useState(0);
  const latestRequest = useRef(request);
  latestRequest.current = request;

  useFocusEffect(useCallback(() => {
    if (!path) return;
    let stop: (() => void) | undefined;

    function start() {
      const session = new AbortController();
      let subscription: Location.LocationSubscription | undefined;
      let signalTimer: ReturnType<typeof setTimeout>;
      let sending = false;
      let lastSentAt = 0;

      stop = () => {
        session.abort();
        subscription?.remove();
        clearTimeout(signalTimer);
      };

      function waitForSignal() {
        clearTimeout(signalTimer);
        signalTimer = setTimeout(() => setStatus('signal'), SIGNAL_TIMEOUT);
      }

      async function send(position: Location.LocationObject) {
        if (session.signal.aborted || Date.now() - position.timestamp >= SIGNAL_TIMEOUT) return;
        waitForSignal();
        const now = Date.now();
        if (sending || now - lastSentAt < INTERVAL) return;
        sending = true;
        lastSentAt = now;
        try {
          const response = await latestRequest.current(`/delivery/v1/deliveries${path}/position`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              latitude: position.coords.latitude,
              longitude: position.coords.longitude,
              recordedAt: new Date(position.timestamp).toISOString(),
            }),
            signal: session.signal,
          });
          if (!response.ok) throw await parseApiError(response);
          if (!session.signal.aborted) setStatus('sharing');
        } catch (reason) {
          if (session.signal.aborted) return;
          if (reason instanceof ApiError && [401, 403, 404, 409].includes(reason.status)) {
            setStatus('closed');
            session.abort();
            subscription?.remove();
            clearTimeout(signalTimer);
          } else {
            setStatus('network');
          }
        } finally {
          sending = false;
        }
      }

      async function watch() {
        try {
          const permission = await Location.getForegroundPermissionsAsync();
          if (session.signal.aborted) return;
          if (!permission.granted) {
            setStatus('permission');
            return;
          }
          setStatus('waiting');
          waitForSignal();
          const watcher = await Location.watchPositionAsync(
            {
              accuracy: Location.Accuracy.High,
              timeInterval: INTERVAL,
              distanceInterval: 0,
              mayShowUserSettingsDialog: false,
            },
            (position) => { void send(position); },
            () => { if (!session.signal.aborted) setStatus('signal'); },
          );
          if (session.signal.aborted) watcher.remove();
          else subscription = watcher;
        } catch {
          if (!session.signal.aborted) setStatus('signal');
        }
      }
      void watch();
    }

    if (AppState.currentState === 'active' || AppState.currentState == null) start();
    const lifecycle = AppState.addEventListener('change', (state) => {
      stop?.();
      if (state === 'active') start();
    });
    return () => {
      lifecycle.remove();
      stop?.();
    };
  }, [path, retry]));

  async function enable() {
    try {
      await Location.requestForegroundPermissionsAsync();
      setRetry((previous) => previous + 1);
    } catch {
      setStatus('signal');
    }
  }

  return { status, enable };
}
