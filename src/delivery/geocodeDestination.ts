import { geocodeAsync, getForegroundPermissionsAsync, requestForegroundPermissionsAsync } from 'expo-location';
import { Platform } from 'react-native';

export type DestinationCoordinates = { latitude: number; longitude: number };

const countryNames = { FR: 'France', BE: 'Belgique', LU: 'Luxembourg' } as const;

export function destinationQuery(address: {
  line1: string;
  postalCode: string;
  city: string;
  countryIsoCode: keyof typeof countryNames;
}): string {
  return `${address.line1.trim()}, ${address.postalCode.trim()} ${address.city.trim()}, ${countryNames[address.countryIsoCode]}`;
}

/** Utilise le géocodeur du système sans relever la position actuelle du client. */
export async function geocodeDestination(
  query: string, requestPermission = false,
): Promise<DestinationCoordinates | null> {
  if (Platform.OS === 'web') return null;
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    if (Platform.OS === 'android') {
      const current = await getForegroundPermissionsAsync();
      if (!current.granted) {
        if (!requestPermission || !current.canAskAgain) return null;
        const permission = await requestForegroundPermissionsAsync();
        if (!permission.granted) return null;
      }
    }

    const deadline = new Promise<null>((resolve) => {
      timeout = setTimeout(() => resolve(null), 3_000);
    });
    const results = await Promise.race([geocodeAsync(query), deadline]);
    const point = results?.[0];
    if (!point) return null;
    const { latitude, longitude } = point;
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return null;
    return { latitude, longitude };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}
