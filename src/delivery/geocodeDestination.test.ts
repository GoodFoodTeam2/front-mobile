import { vi, type Mock } from 'vitest';
import * as Location from 'expo-location';
import { Platform } from 'react-native';
import { destinationQuery, geocodeDestination } from './geocodeDestination';

const geocode = Location.geocodeAsync as Mock;
const getPermission = Location.getForegroundPermissionsAsync as Mock;
const requestPermission = Location.requestForegroundPermissionsAsync as Mock;

const setPlatform = (os: string) => Object.defineProperty(Platform, 'OS', { configurable: true, get: () => os });

beforeEach(() => {
  vi.clearAllMocks();
  setPlatform('ios');
});

describe('destinationQuery', () => {
  it('assemble l’adresse avec le nom du pays', () => {
    expect(
      destinationQuery({ line1: ' 9 rue du Taur ', postalCode: '31000', city: ' Toulouse ', countryIsoCode: 'FR' }),
    ).toBe('9 rue du Taur, 31000 Toulouse, France');
    expect(destinationQuery({ line1: 'a', postalCode: '1', city: 'b', countryIsoCode: 'BE' })).toContain('Belgique');
    expect(destinationQuery({ line1: 'a', postalCode: '1', city: 'b', countryIsoCode: 'LU' })).toContain('Luxembourg');
  });
});

describe('geocodeDestination', () => {
  it('renvoie les coordonnées trouvées', async () => {
    geocode.mockResolvedValue([{ latitude: 43.6, longitude: 1.44 }]);

    await expect(geocodeDestination('9 rue du Taur')).resolves.toEqual({ latitude: 43.6, longitude: 1.44 });
  });

  it('ne géocode pas sur le web', async () => {
    setPlatform('web');

    await expect(geocodeDestination('adresse')).resolves.toBeNull();
    expect(geocode).not.toHaveBeenCalled();
  });

  it('renvoie null quand aucune adresse ne correspond', async () => {
    geocode.mockResolvedValue([]);

    await expect(geocodeDestination('introuvable')).resolves.toBeNull();
  });

  it.each([
    [{ latitude: 91, longitude: 0 }],
    [{ latitude: 0, longitude: 181 }],
    [{ latitude: Number.NaN, longitude: 0 }],
  ])('rejette des coordonnées invalides %j', async (point) => {
    geocode.mockResolvedValue([point]);

    await expect(geocodeDestination('adresse')).resolves.toBeNull();
  });

  it('renvoie null quand le géocodeur échoue', async () => {
    geocode.mockRejectedValue(new Error('indisponible'));

    await expect(geocodeDestination('adresse')).resolves.toBeNull();
  });

  it('abandonne après 3 secondes sans réponse', async () => {
    vi.useFakeTimers();
    geocode.mockReturnValue(new Promise(() => undefined));

    const result = geocodeDestination('adresse');
    await vi.advanceTimersByTimeAsync(3_000);

    await expect(result).resolves.toBeNull();
    vi.useRealTimers();
  });

  describe('sur Android', () => {
    beforeEach(() => setPlatform('android'));

    it('géocode quand la permission est déjà accordée', async () => {
      getPermission.mockResolvedValue({ granted: true });
      geocode.mockResolvedValue([{ latitude: 1, longitude: 2 }]);

      await expect(geocodeDestination('adresse')).resolves.toEqual({ latitude: 1, longitude: 2 });
      expect(requestPermission).not.toHaveBeenCalled();
    });

    it('ne demande pas la permission sans y être invité', async () => {
      getPermission.mockResolvedValue({ granted: false, canAskAgain: true });

      await expect(geocodeDestination('adresse')).resolves.toBeNull();
      expect(requestPermission).not.toHaveBeenCalled();
    });

    it('ne redemande pas une permission définitivement refusée', async () => {
      getPermission.mockResolvedValue({ granted: false, canAskAgain: false });

      await expect(geocodeDestination('adresse', true)).resolves.toBeNull();
      expect(requestPermission).not.toHaveBeenCalled();
    });

    it('demande la permission puis géocode quand elle est accordée', async () => {
      getPermission.mockResolvedValue({ granted: false, canAskAgain: true });
      requestPermission.mockResolvedValue({ granted: true });
      geocode.mockResolvedValue([{ latitude: 1, longitude: 2 }]);

      await expect(geocodeDestination('adresse', true)).resolves.toEqual({ latitude: 1, longitude: 2 });
    });

    it('renvoie null quand la permission demandée est refusée', async () => {
      getPermission.mockResolvedValue({ granted: false, canAskAgain: true });
      requestPermission.mockResolvedValue({ granted: false });

      await expect(geocodeDestination('adresse', true)).resolves.toBeNull();
    });
  });
});
