import { useFocusEffect } from 'expo-router';
import { useCallback, useRef } from 'react';
import { AppState } from 'react-native';

type Poll = (signal: AbortSignal) => Promise<boolean>;

export function useFocusedPolling(poll: Poll, delay: number, retry: number = 0) {
  const latestPoll = useRef(poll);
  latestPoll.current = poll;

  useFocusEffect(useCallback(() => {
    let activeRequest: AbortController | undefined;
    let timeout: ReturnType<typeof setTimeout> | undefined;

    function stop() {
      activeRequest?.abort();
      activeRequest = undefined;
      clearTimeout(timeout);
    }

    async function run() {
      const request = new AbortController();
      activeRequest = request;
      const repeat = await latestPoll.current(request.signal);
      if (!request.signal.aborted && repeat) timeout = setTimeout(run, delay);
    }

    if (AppState.currentState === 'active' || AppState.currentState == null) void run();
    const subscription = AppState.addEventListener('change', (state) => {
      stop();
      if (state === 'active') void run();
    });

    return () => {
      subscription.remove();
      stop();
    };
  }, [delay, retry]));
}
