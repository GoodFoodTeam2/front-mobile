import { vi } from 'vitest';
import { Linking } from 'react-native';
import { call, canRelease, errorText, formatDateTime, formatTime, isFinished, openDirections } from './format';

describe('états de la course', () => {
  it.each(['scheduled', 'preparing', 'ready'] as const)('le livreur peut se désister à l’état %s', (status) => {
    expect(canRelease(status)).toBe(true);
  });

  it.each(['in_delivery', 'delivered', 'failed', 'cancelled'] as const)('le livreur ne peut plus se désister à l’état %s', (status) => {
    expect(canRelease(status)).toBe(false);
  });

  it.each(['delivered', 'failed', 'cancelled'] as const)('%s clôt la course', (status) => {
    expect(isFinished(status)).toBe(true);
  });

  it('une course en cours n’est pas terminée', () => {
    expect(isFinished('in_delivery')).toBe(false);
  });
});

describe('liens externes', () => {
  beforeEach(() => {
    vi.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  });

  it('ouvre l’itinéraire vers l’adresse encodée', () => {
    void openDirections('9 rue du Taur, 31000 Toulouse');

    expect(Linking.openURL).toHaveBeenCalledWith(expect.stringContaining('destination=9%20rue%20du%20Taur%2C%2031000%20Toulouse'));
  });

  it('compose le numéro sans espaces', () => {
    void call('06 12 34 56 78');

    expect(Linking.openURL).toHaveBeenCalledWith('tel:0612345678');
  });
});

describe('affichage', () => {
  it('formate l’heure et la date en français', () => {
    expect(formatTime('2026-12-10T12:05:00Z')).toMatch(/\d{2}:\d{2}/);
    expect(formatDateTime('2026-12-10T12:05:00Z')).toMatch(/déc/);
  });

  it('donne le message d’une erreur ou un texte par défaut', () => {
    expect(errorText(new Error('Livraison introuvable'))).toBe('Livraison introuvable');
    expect(errorText('autre')).toBe('Service momentanément indisponible. Réessayez.');
    expect(errorText(null, 'Repli')).toBe('Repli');
  });
});
