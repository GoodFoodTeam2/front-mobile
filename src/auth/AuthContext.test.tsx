import { vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import * as SecureStore from 'expo-secure-store';
import React from 'react';
import { mockFetch } from '../test/fetch';
import { makeSession, makeToken } from '../test/session';
import { AuthProvider, useAuth } from './AuthContext';

const SESSION_KEY = 'goodfood.session.v1';
const wrapper = ({ children }: { children: React.ReactNode }) => <AuthProvider>{children}</AuthProvider>;

async function mount() {
  const hook = await renderHook(() => useAuth(), { wrapper });
  await waitFor(() => expect(hook.result.current.isLoading).toBe(false));
  return hook;
}

beforeEach(async () => {
  await SecureStore.deleteItemAsync(SESSION_KEY);
  vi.clearAllMocks();
});

describe('AuthProvider', () => {
  it('refuse useAuth hors du fournisseur', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    expect(() => renderHook(() => useAuth())).toThrow('AuthProvider');
  });

  it('démarre sans session quand rien n’est stocké', async () => {
    const { result } = await mount();

    expect(result.current.accessToken).toBeNull();
    expect(result.current.role).toBeNull();
  });

  it('restaure la session stockée et en lit le profil', async () => {
    const session = makeSession({ accessToken: makeToken({ role: 'Courier' }) });
    await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(session));

    const { result } = await mount();

    expect(result.current.accessToken).toBe(session.accessToken);
    expect(result.current.role).toBe('Courier');
    expect(result.current.profile?.email).toBe('cecile@goodfood.fr');
  });

  it('supprime une session dont le jeton de renouvellement a expiré', async () => {
    const expired = makeSession({ refreshTokenExpiresAtUtc: new Date(Date.now() - 1000).toISOString() });
    await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(expired));

    const { result } = await mount();

    expect(result.current.accessToken).toBeNull();
    expect(await SecureStore.getItemAsync(SESSION_KEY)).toBeNull();
  });

  it('supprime une session stockée illisible', async () => {
    await SecureStore.setItemAsync(SESSION_KEY, '{pas du json');

    const { result } = await mount();

    expect(result.current.accessToken).toBeNull();
    expect(await SecureStore.getItemAsync(SESSION_KEY)).toBeNull();
  });

  it('connecte l’utilisateur et conserve la session', async () => {
    const session = makeSession();
    const fetchMock = mockFetch({ body: session });
    const { result } = await mount();

    await act(() => result.current.signIn('cecile@goodfood.fr', 'secret'));

    expect(result.current.accessToken).toBe(session.accessToken);
    expect(JSON.parse((await SecureStore.getItemAsync(SESSION_KEY))!)).toEqual(session);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ email: 'cecile@goodfood.fr', password: 'secret' });
  });

  it('reste déconnecté quand les identifiants sont refusés', async () => {
    mockFetch({ status: 401, body: { detail: 'Identifiants invalides' } });
    const { result } = await mount();

    await act(async () => {
      await expect(result.current.signIn('a@b.fr', 'mauvais')).rejects.toThrow('Identifiants invalides');
    });

    expect(result.current.accessToken).toBeNull();
  });

  it('refuse une réponse de connexion vide', async () => {
    mockFetch({ status: 204 });
    const { result } = await mount();

    await act(async () => {
      await expect(result.current.signIn('a@b.fr', 'x')).rejects.toThrow('incomplète');
    });
  });

  it('inscrit puis connecte le nouveau client', async () => {
    const fetchMock = mockFetch({ status: 202 }, { body: makeSession() });
    const { result } = await mount();

    await act(() =>
      result.current.register({ email: 'n@b.fr', password: 'secret', firstName: 'N', lastName: 'B' }),
    );

    expect(fetchMock.mock.calls[0][0]).toMatch(/\/register$/);
    expect(fetchMock.mock.calls[1][0]).toMatch(/\/login$/);
    expect(result.current.accessToken).not.toBeNull();
  });

  it('efface la session locale même si la déconnexion échoue côté API', async () => {
    await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(makeSession()));
    mockFetch(new Error('réseau coupé'));
    const { result } = await mount();

    await act(() => result.current.signOut());

    expect(result.current.accessToken).toBeNull();
    expect(await SecureStore.getItemAsync(SESSION_KEY)).toBeNull();
  });

  it('déconnecte après un changement de mot de passe et le signale', async () => {
    await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(makeSession()));
    const { result } = await mount();

    await act(() => result.current.completePasswordChange());

    expect(result.current.accessToken).toBeNull();
    expect(result.current.passwordChanged).toBe(true);
  });

  describe('request', () => {
    it('refuse un appel sans session', async () => {
      const { result } = await mount();

      await expect(result.current.request('/order/v1/cart')).rejects.toMatchObject({ status: 401 });
    });

    it('joint le jeton d’accès à la requête', async () => {
      const session = makeSession();
      await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(session));
      const fetchMock = mockFetch({ body: {} });
      const { result } = await mount();

      await act(() => result.current.request('/order/v1/cart'));

      expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe(`Bearer ${session.accessToken}`);
    });

    it('renouvelle le jeton qui expire dans moins de 30 secondes', async () => {
      const stale = makeSession({ accessTokenExpiresAtUtc: new Date(Date.now() + 10_000).toISOString() });
      const fresh = makeSession({ accessToken: makeToken({ sub: 'u2' }), refreshToken: 'refresh-2' });
      await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(stale));
      const fetchMock = mockFetch({ body: fresh }, { body: {} });
      const { result } = await mount();

      await act(() => result.current.request('/order/v1/cart'));

      expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ refreshToken: 'refresh-1' });
      expect(fetchMock.mock.calls[1][1].headers.Authorization).toBe(`Bearer ${fresh.accessToken}`);
    });

    it('renouvelle puis rejoue la requête après un 401', async () => {
      const fresh = makeSession({ accessToken: makeToken({ sub: 'u3' }) });
      await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(makeSession()));
      const fetchMock = mockFetch({ status: 401 }, { body: fresh }, { body: { ok: true } });
      const { result } = await mount();

      let response!: Response;
      await act(async () => {
        response = await result.current.request('/order/v1/cart');
      });

      expect(response.ok).toBe(true);
      expect(fetchMock).toHaveBeenCalledTimes(3);
    });

    it('ferme la session quand le renouvellement est refusé', async () => {
      await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(makeSession()));
      mockFetch({ status: 401 }, { status: 401, body: { detail: 'Session expirée' } });
      const { result } = await mount();

      await act(async () => {
        await expect(result.current.request('/order/v1/cart')).rejects.toMatchObject({ status: 401 });
      });

      expect(result.current.accessToken).toBeNull();
      expect(await SecureStore.getItemAsync(SESSION_KEY)).toBeNull();
    });

    it('garde la session quand le renouvellement échoue par le réseau', async () => {
      await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(makeSession()));
      mockFetch({ status: 401 }, new Error('réseau coupé'));
      const { result } = await mount();

      await act(async () => {
        await expect(result.current.request('/order/v1/cart')).rejects.toThrow('réseau coupé');
      });

      expect(result.current.accessToken).not.toBeNull();
    });
  });

  it('renew sans session ne fait aucun appel', async () => {
    const fetchMock = mockFetch();
    const { result } = await mount();

    await act(() => result.current.renew());

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('ignore un jeton d’accès illisible', async () => {
    await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(makeSession({ accessToken: 'pas-un-jwt' })));

    const { result } = await mount();

    expect(result.current.profile).toBeNull();
  });
});
