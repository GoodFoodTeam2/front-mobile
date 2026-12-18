import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import React from 'react';
import { MOCK_RESTAURANTS } from '../../src/catalogue/mockRestaurants';
import { CartLine } from '../../src/catalogue/types';
import { reply } from '../../src/test/fetch';
import { makeToken } from '../../src/test/session';

process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY = 'pk_test_ci';

const mockRestaurant = MOCK_RESTAURANTS[0];
const mockRequest = jest.fn();
const mockInit = jest.fn();
const mockPresent = jest.fn();

jest.mock('../../src/auth/AuthContext', () => ({
  useAuth: () => ({ accessToken: mockToken(), request: mockRequest }),
}));
jest.mock('../../src/cart/CartContext', () => ({
  ...jest.requireActual('../../src/cart/CartContext'),
  useCart: () => ({
    lines: [
      {
        id: 'l1',
        restaurantId: mockRestaurant.id,
        restaurantSlug: mockRestaurant.slug,
        restaurantName: mockRestaurant.name,
        productId: 'p1',
        name: 'Classic',
        quantity: 2,
        unitPriceCents: 1000,
        choiceIds: [],
        choiceLabels: [],
      } satisfies CartLine,
    ],
    itemsTotalCents: 2000,
    restaurant: mockRestaurant,
    syncError: null,
  }),
}));
jest.mock('@stripe/stripe-react-native', () => ({
  useStripe: () => ({ initPaymentSheet: mockInit, presentPaymentSheet: mockPresent }),
}));
jest.mock('../../src/delivery/geocodeDestination', () => ({
  ...jest.requireActual('../../src/delivery/geocodeDestination'),
  geocodeDestination: jest.fn().mockResolvedValue(null),
}));

const mockToken = () => makeToken();
const slot = { startsAt: '2026-12-18T12:00:00Z', endsAt: '2026-12-18T12:30:00Z' };
const stripePending = reply({ status: 201, body: { provider: 'stripe', status: 'pending', clientSecret: 'secret' } });

beforeEach(() => {
  jest.clearAllMocks();
  mockRequest.mockReset();
  mockInit.mockResolvedValue({});
  mockPresent.mockResolvedValue({});
  global.fetch = jest.fn().mockResolvedValue(reply({ body: { slots: [slot] } })) as unknown as typeof fetch;
});

async function placeOrder(orderId: string, number: string, payment = stripePending) {
  mockRequest
    .mockResolvedValueOnce(reply({ status: 201, body: { id: orderId, orderNumber: number, grandTotalCents: 2099 } }))
    .mockResolvedValueOnce(payment);
  const CheckoutScreen = (require('../../app/(app)/checkout') as { default: React.ComponentType }).default;
  await render(<CheckoutScreen />);
  await fireEvent.press(await screen.findByText(/–/));
  await fireEvent.changeText(screen.getByLabelText('Téléphone (format international)'), '+33612345678');
  await fireEvent.changeText(screen.getByLabelText('Adresse'), '9 rue du Taur');
  await fireEvent.changeText(screen.getByLabelText('Code postal'), '31000');
  await fireEvent.changeText(screen.getByLabelText('Ville'), 'Toulouse');
  await fireEvent.press(screen.getByRole('button', { name: /Commander et payer/ }));
}

describe('paiement par carte', () => {
  it('ouvre la feuille de paiement avec le secret du paiement puis ouvre la commande payée', async () => {
    mockRequest.mockResolvedValue(reply({ body: [{ status: 'accepted' }] }));
    await placeOrder('o1', 'GF-1');

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/orders/o1'));
    expect(mockInit).toHaveBeenCalledWith(expect.objectContaining({ paymentIntentClientSecret: 'secret' }));
    expect(mockPresent).toHaveBeenCalled();
  });

  it('revient à la commande quand le client annule le paiement', async () => {
    mockPresent.mockResolvedValue({ error: { code: 'Canceled', message: 'annulé' } });
    await placeOrder('o2', 'GF-2');

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/orders/o2'));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('signale un refus de la carte en conservant la commande', async () => {
    mockPresent.mockResolvedValue({ error: { code: 'Failed', message: 'Carte refusée' } });
    await placeOrder('o3', 'GF-3');

    expect(await screen.findByText(/Carte refusée.*GF-3/)).toBeOnTheScreen();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('signale une feuille de paiement impossible à initialiser', async () => {
    mockInit.mockResolvedValue({ error: { message: 'Initialisation impossible' } });
    await placeOrder('o4', 'GF-4');

    expect(await screen.findByText(/Initialisation impossible.*GF-4/)).toBeOnTheScreen();
    expect(mockPresent).not.toHaveBeenCalled();
  });
});
