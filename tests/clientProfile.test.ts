import { describe, expect, it, vi } from 'vitest';
import {
  changeClientPassword,
  fetchClientProfile,
  updateClientProfile,
} from '../src/auth/clientProfile';

vi.mock('../src/config/api', () => ({ AUTH_API_PREFIX: '/auth/api/auth' }));

const profile = {
  id: 'client-test',
  email: 'profil@example.test',
  firstName: 'Camille',
  lastName: 'Bernard',
};

describe('profil client', () => {
  it('lit le profil avec le signal d’annulation fourni par l’écran', async () => {
    const request = vi.fn(async () => Response.json(profile));
    const { signal } = new AbortController();

    await expect(fetchClientProfile(request, signal)).resolves.toEqual(profile);
    expect(request).toHaveBeenCalledWith('/auth/api/auth/me', { signal });
  });

  it('met à jour uniquement le prénom et le nom', async () => {
    const request = vi.fn(async () => Response.json(profile));
    const update = { firstName: profile.firstName, lastName: profile.lastName };

    await expect(updateClientProfile(request, update)).resolves.toEqual(
      profile,
    );
    expect(request).toHaveBeenCalledWith('/auth/api/auth/me', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(update),
    });
  });

  it('affiche l’erreur renvoyée si l’ancien mot de passe est incorrect', async () => {
    const message = 'L’ancien mot de passe est incorrect.';
    const request = vi.fn(async () =>
      Response.json(
        {
          errors: { currentPassword: [message] },
        },
        { status: 400 },
      ),
    );

    await expect(
      changeClientPassword(request, 'ancien-test', 'nouveau-test'),
    ).rejects.toThrow(message);
  });

  it('accepte la réponse vide après un changement de mot de passe', async () => {
    const request = vi.fn(async () => new Response(null, { status: 204 }));

    await expect(
      changeClientPassword(request, 'ancien-test', 'nouveau-test'),
    ).resolves.toBeUndefined();
    expect(request).toHaveBeenCalledWith('/auth/api/auth/me/password', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        currentPassword: 'ancien-test',
        newPassword: 'nouveau-test',
      }),
    });
  });
});
