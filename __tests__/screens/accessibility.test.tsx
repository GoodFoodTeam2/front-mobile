import { vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import CartScreen from '../../app/(app)/cart';
import CheckoutScreen from '../../app/(app)/checkout';
import LoginScreen from '../../app/(auth)/login';
import RegisterScreen from '../../app/(auth)/register';
import { MOCK_RESTAURANTS } from '../../src/catalogue/mockRestaurants';
import { reply } from '../../src/test/fetch';

const mockRestaurant = MOCK_RESTAURANTS[0];

vi.mock('../../src/auth/AuthContext', () => ({
  useAuth: () => ({ accessToken: null, request: vi.fn(), signIn: vi.fn(), register: vi.fn(), passwordChanged: false }),
}));
vi.mock('../../src/cart/CartContext', async () => ({
  ...(await vi.importActual<object>('../../src/cart/CartContext')),
  useCart: () => ({
    lines: [
      {
        id: 'l1',
        restaurantId: mockRestaurant.id,
        restaurantSlug: mockRestaurant.slug,
        restaurantName: mockRestaurant.name,
        productId: 'p1',
        name: 'Classic',
        quantity: 1,
        unitPriceCents: 2500,
        choiceIds: [],
        choiceLabels: [],
      },
    ],
    itemCount: 1,
    itemsTotalCents: 2500,
    restaurant: mockRestaurant,
    syncError: null,
    setQuantity: vi.fn(),
    remove: vi.fn(),
  }),
}));
vi.mock('@stripe/stripe-react-native', () => ({
  useStripe: () => ({ initPaymentSheet: vi.fn(), presentPaymentSheet: vi.fn() }),
}));

beforeEach(() => {
  global.fetch = vi.fn().mockResolvedValue(reply({ status: 404 })) as unknown as typeof fetch;
});

const screens: [string, React.ComponentType, number][] = [
  ['connexion', LoginScreen, 2],
  ['inscription', RegisterScreen, 5],
  ['panier', CartScreen, 0],
  ['commande', CheckoutScreen, 9],
];

describe.each(screens)('accessibilité de l’écran %s', (_name, Screen, inputCount) => {
  it('nomme chaque bouton pour un lecteur d’écran', async () => {
    await render(<Screen />);

    const buttons = screen.queryAllByRole('button');
    expect(buttons.length).toBeGreaterThan(0);
    for (const button of buttons) {
      expect(button).toHaveAccessibleName();
    }
  });

  it('étiquette chaque champ de saisie', async () => {
    await render(<Screen />);

    const inputs = screen.queryAllByDisplayValue(/^/);
    expect(inputs).toHaveLength(inputCount);
    for (const input of inputs) {
      expect(input).toHaveAccessibleName();
    }
  });
});
