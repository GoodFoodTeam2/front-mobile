import * as Location from 'expo-location';
import { useEffect, useState } from 'react';
import { courierApi, loadRestaurant, Restaurant } from './api';
import { errorText } from './format';

export const REFRESH_MS = 15_000;
const SEND_EVERY_MS = 10_000;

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

export type Sharing =
  | { state: 'waiting' }
  | { state: 'sharing' }
  | { state: 'denied' }
  | { state: 'error'; message: string };

/**
 * Pendant la livraison, envoie la position du téléphone au service Livraison (au plus toutes
 * les 10 s) : le client suit son livreur sur la carte. Application au premier plan seulement.
 */
export function useLocationSharing(api: ReturnType<typeof courierApi>, deliveryId: string, active: boolean) {
  const [sharing, setSharing] = useState<Sharing>({ state: 'waiting' });

  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    let subscription: Location.LocationSubscription | null = null;

    (async () => {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (cancelled) return;
      if (permission.status !== 'granted') {
        setSharing({ state: 'denied' });
        return;
      }
      const watch = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.High, timeInterval: SEND_EVERY_MS, distanceInterval: 10 },
        ({ coords, timestamp }) => {
          api.reportPosition(deliveryId, {
            latitude: coords.latitude,
            longitude: coords.longitude,
            recordedAt: new Date(timestamp).toISOString(),
          }).then(
            () => { if (!cancelled) setSharing({ state: 'sharing' }); },
            (reason) => { if (!cancelled) setSharing({ state: 'error', message: errorText(reason) }); },
          );
        },
      );
      if (cancelled) watch.remove();
      else subscription = watch;
    })().catch(() => {
      if (!cancelled) setSharing({ state: 'error', message: 'Position introuvable pour le moment.' });
    });

    return () => {
      cancelled = true;
      subscription?.remove();
    };
  }, [api, deliveryId, active]);

  return sharing;
}

export function sharingMessage(sharing: Sharing) {
  switch (sharing.state) {
    case 'waiting': return 'Recherche de votre position…';
    case 'sharing': return 'Position partagée avec le client.';
    case 'denied': return 'Localisation refusée : autorisez-la dans les réglages pour que le client vous suive.';
    case 'error': return sharing.message;
  }
}
