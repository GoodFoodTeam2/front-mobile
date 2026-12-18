import type { TokenResponse } from '../auth/types';

const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');

export function makeToken(claims: Partial<Record<string, string>> = {}) {
  return `${encode({ alg: 'HS256' })}.${encode({
    sub: 'u1',
    email: 'cecile@goodfood.fr',
    given_name: 'Cécile',
    family_name: 'Vexe',
    role: 'Customer',
    ...claims,
  })}.signature`;
}

export function makeSession(overrides: Partial<TokenResponse> = {}): TokenResponse {
  const minutes = (count: number) => new Date(Date.now() + count * 60_000).toISOString();
  return {
    tokenType: 'Bearer',
    accessToken: makeToken(),
    accessTokenExpiresAtUtc: minutes(15),
    refreshToken: 'refresh-1',
    refreshTokenExpiresAtUtc: minutes(60 * 24),
    ...overrides,
  };
}
