import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  destinationQuery,
  geocodeDestination,
} from '../src/delivery/geocodeDestination';

const location = vi.hoisted(() => ({
  geocodeAsync: vi.fn(),
  getForegroundPermissionsAsync: vi.fn(),
  requestForegroundPermissionsAsync: vi.fn(),
}));

vi.mock('expo-location', () => location);
vi.mock('react-native', () => ({ Platform: { OS: 'android' } }));

const query = 'Place du Capitole, 31000 Toulouse, France';

beforeEach(() => {
  vi.resetAllMocks();
  location.getForegroundPermissionsAsync.mockResolvedValue({ granted: true });
});

describe('géocodage de la destination sur Android', () => {
  it('formate l’adresse sans espaces superflus', () => {
    expect(
      destinationQuery({
        line1: ' Place du Capitole ',
        postalCode: '31000 ',
        city: ' Toulouse',
        countryIsoCode: 'FR',
      }),
    ).toBe(query);
  });

  it('laisse le géocodage désactivé si la permission est absente', async () => {
    location.getForegroundPermissionsAsync.mockResolvedValue({
      granted: false,
      canAskAgain: true,
    });

    await expect(geocodeDestination(query)).resolves.toBeNull();
    expect(location.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
    expect(location.geocodeAsync).not.toHaveBeenCalled();
  });

  it('retourne uniquement les coordonnées de la destination', async () => {
    const point = { latitude: 43.6045, longitude: 1.444 };
    location.geocodeAsync.mockResolvedValue([{ ...point, altitude: 0 }]);

    await expect(geocodeDestination(query)).resolves.toEqual(point);
    expect(location.geocodeAsync).toHaveBeenCalledWith(query);
  });

  it('ignore les coordonnées hors limites', async () => {
    location.geocodeAsync.mockResolvedValue([{ latitude: 91, longitude: 1 }]);

    await expect(geocodeDestination(query)).resolves.toBeNull();
  });
});
