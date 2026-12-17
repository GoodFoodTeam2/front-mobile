import { useEffect, useState } from 'react';
import { loadRestaurant, Restaurant } from './api';

export const REFRESH_MS = 15_000;

/** Relance `load` à intervalle régulier tant que `active` est vrai. */
export function useInterval(load: () => void, active = true) {
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(load, REFRESH_MS);
    return () => clearInterval(timer);
  }, [load, active]);
}

export function useRestaurant(id: string) {
  const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
  useEffect(() => {
    let active = true;
    void loadRestaurant(id).then((loaded) => { if (active) setRestaurant(loaded); });
    return () => { active = false; };
  }, [id]);
  return restaurant?.id === id ? restaurant : null;
}
