import { reply, mockFetch } from '../test/fetch';
import { apiFetch, ApiError, authRequest, parseApiError } from './apiClient';

describe('parseApiError', () => {
  it('lit le détail renvoyé par l’API', async () => {
    const error = await parseApiError(reply({ status: 409, body: { detail: 'Email déjà utilisé' } }));

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(409);
    expect(error.message).toBe('Email déjà utilisé');
  });

  it('préfère la première erreur de validation du formulaire', async () => {
    const error = await parseApiError(
      reply({ status: 400, body: { title: 'Validation', errors: { password: ['Mot de passe trop court'] } } }),
    );

    expect(error.message).toBe('Mot de passe trop court');
  });

  it('utilise le titre puis le message à défaut de détail', async () => {
    expect((await parseApiError(reply({ status: 400, body: { title: 'Titre' } }))).message).toBe('Titre');
    expect((await parseApiError(reply({ status: 400, body: { message: 'Message' } }))).message).toBe('Message');
  });

  it('donne un message générique quand le corps est vide', async () => {
    const error = await parseApiError(reply({ status: 502 }));

    expect(error.message).toBe('La requête a échoué (502).');
  });
});

describe('authRequest', () => {
  it('poste le corps en JSON et renvoie la réponse', async () => {
    const fetchMock = mockFetch({ body: { accessToken: 'jeton' } });

    await expect(authRequest('/login', { email: 'a@b.fr' })).resolves.toEqual({ accessToken: 'jeton' });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/login$/);
    expect(init.method).toBe('POST');
    expect(init.body).toBe(JSON.stringify({ email: 'a@b.fr' }));
  });

  it.each([202, 204])('ne renvoie rien pour une réponse %i', async (status) => {
    mockFetch({ status });

    await expect(authRequest('/logout', {})).resolves.toBeUndefined();
  });

  it('lève l’erreur de l’API pour un refus', async () => {
    mockFetch({ status: 401, body: { detail: 'Identifiants invalides' } });

    await expect(authRequest('/login', {})).rejects.toMatchObject({ status: 401, message: 'Identifiants invalides' });
  });
});

describe('apiFetch', () => {
  it('ajoute le jeton sans écraser les en-têtes de l’appelant', async () => {
    const fetchMock = mockFetch({ body: {} });

    await apiFetch('/order/v1/cart', 'jeton', { headers: { 'Content-Type': 'application/json' } });

    expect(fetchMock.mock.calls[0][1].headers).toEqual({
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Authorization: 'Bearer jeton',
    });
  });
});
