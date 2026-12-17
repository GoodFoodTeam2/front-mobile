export type TokenResponse = {
  tokenType: string;
  accessToken: string;
  accessTokenExpiresAtUtc: string;
  refreshToken: string;
  refreshTokenExpiresAtUtc: string;
};

export type ProfileClaims = {
  sub: string;
  email: string;
  given_name: string;
  family_name: string;
  role: string;
};

export type RegisterInput = {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
};

export const COURIER_ROLE = 'Courier';

/** Écran d'accueil selon le rôle : espace livreur ou catalogue. */
export const homeFor = (role: string | null) => (role === COURIER_ROLE ? '/courier' : '/catalogue');
