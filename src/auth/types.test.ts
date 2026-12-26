import { homeFor } from './types';

describe('homeFor', () => {
  it('envoie un livreur vers son espace', () => {
    expect(homeFor('Courier')).toBe('/courier');
  });

  it.each(['Customer', 'Admin', null])('envoie %s vers le catalogue', (role) => {
    expect(homeFor(role)).toBe('/catalogue');
  });
});
