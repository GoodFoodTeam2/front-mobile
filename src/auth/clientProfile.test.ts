import { vi } from 'vitest';
import { reply } from '../test/fetch';
import { changeClientPassword, fetchClientProfile, updateClientProfile } from './clientProfile';

const profile = { id: 'u1', email: 'a@b.fr', firstName: 'Cécile', lastName: 'Vexe' };

describe('profil client', () => {
  it('lit le profil avec le signal d’annulation', async () => {
    const request = vi.fn().mockResolvedValue(reply({ body: profile }));
    const signal = new AbortController().signal;

    await expect(fetchClientProfile(request, signal)).resolves.toEqual(profile);
    expect(request).toHaveBeenCalledWith(expect.stringMatching(/\/me$/), { signal });
  });

  it('lève l’erreur de l’API quand la lecture échoue', async () => {
    const request = vi.fn().mockResolvedValue(reply({ status: 404, body: { detail: 'Profil introuvable' } }));

    await expect(fetchClientProfile(request, new AbortController().signal)).rejects.toThrow('Profil introuvable');
  });

  it('met à jour le nom en PATCH', async () => {
    const request = vi.fn().mockResolvedValue(reply({ body: profile }));

    await updateClientProfile(request, { firstName: 'Cécile', lastName: 'Vexe' });

    const [, init] = request.mock.calls[0];
    expect(init.method).toBe('PATCH');
    expect(JSON.parse(init.body)).toEqual({ firstName: 'Cécile', lastName: 'Vexe' });
  });

  it('refuse une mise à jour invalide', async () => {
    const request = vi.fn().mockResolvedValue(reply({ status: 400, body: { errors: { firstName: ['Prénom requis'] } } }));

    await expect(updateClientProfile(request, { firstName: '', lastName: 'Vexe' })).rejects.toThrow('Prénom requis');
  });

  it('change le mot de passe en PUT', async () => {
    const request = vi.fn().mockResolvedValue(reply({ status: 204 }));

    await changeClientPassword(request, 'ancien', 'nouveau');

    const [path, init] = request.mock.calls[0];
    expect(path).toMatch(/\/me\/password$/);
    expect(init.method).toBe('PUT');
    expect(JSON.parse(init.body)).toEqual({ currentPassword: 'ancien', newPassword: 'nouveau' });
  });

  it('refuse un mot de passe actuel incorrect', async () => {
    const request = vi.fn().mockResolvedValue(reply({ status: 400, body: { detail: 'Mot de passe actuel incorrect' } }));

    await expect(changeClientPassword(request, 'faux', 'nouveau')).rejects.toThrow('incorrect');
  });
});
