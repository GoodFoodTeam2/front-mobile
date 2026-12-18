import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import React from 'react';
import CheckoutScreen from '../../app/(app)/checkout';
import { MOCK_RESTAURANTS } from '../../src/catalogue/mockRestaurants';
import { CartLine } from '../../src/catalogue/types';
import { reply } from '../../src/test/fetch';
import { makeToken } from '../../src/test/session';

const mockRestaurant = MOCK_RESTAURANTS[0];
const mockRequest = jest.fn();
let mockCart: { lines: CartLine[]; syncError: string | null };

jest.mock('../../src/auth/AuthContext', () => ({
  useAuth: () => ({ accessToken: mockToken(), request: mockRequest }),
}));
jest.mock('../../src/cart/CartContext', () => ({
  ...jest.requireActual('../../src/cart/CartContext'),
  useCart: () => ({
    lines: mockCart.lines,
    itemsTotalCents: mockCart.lines.reduce((total, line) => total + line.unitPriceCents * line.quantity, 0),
    restaurant: mockRestaurant,
    syncError: mockCart.syncError,
  }),
}));
jest.mock('@stripe/stripe-react-native', () => ({
  useStripe: () => ({ initPaymentSheet: jest.fn(), presentPaymentSheet: jest.fn() }),
}));
jest.mock('../../src/delivery/geocodeDestination', () => ({
  ...jest.requireActual('../../src/delivery/geocodeDestination'),
  geocodeDestination: jest.fn().mockResolvedValue({ latitude: 43.6, longitude: 1.44 }),
}));

const mockToken = () => makeToken();

const slot = { startsAt: '2026-12-18T12:00:00Z', endsAt: '2026-12-18T12:30:00Z' };
const line: CartLine = {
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
};

beforeEach(() => {
  jest.clearAllMocks();
  mockCart = { lines: [line], syncError: null };
  global.fetch = jest.fn().mockResolvedValue(reply({ body: { slots: [slot] } })) as unknown as typeof fetch;
});

const field = (label: string) => screen.getByLabelText(label);
const orderButton = () => screen.getByRole('button', { name: /Commander et payer/ });

async function fillForm({ phone = '+33612345678', postalCode = '31000' } = {}) {
  await fireEvent.changeText(field('Téléphone (format international)'), phone);
  await fireEvent.changeText(field('Adresse'), ' 9 rue du Taur ');
  await fireEvent.changeText(field('Code postal'), postalCode);
  await fireEvent.changeText(field('Ville'), 'Toulouse');
}

async function renderWithSlot() {
  await render(<CheckoutScreen />);
  await fireEvent.press(await screen.findByText(/–/));
}

describe('écran de commande', () => {
  it('préremplit l’identité depuis le jeton', async () => {
    await render(<CheckoutScreen />);

    expect(field('Prénom').props.value).toBe('Cécile');
    expect(field('Adresse e-mail').props.value).toBe('cecile@goodfood.fr');
  });

  it('désactive la commande tant qu’aucun créneau n’est choisi', async () => {
    await render(<CheckoutScreen />);
    await screen.findByText(/–/);

    expect(orderButton()).toBeDisabled();
  });

  it('affiche l’absence de créneau et l’erreur du service Livraison', async () => {
    global.fetch = jest.fn().mockResolvedValue(reply({ status: 503, body: { detail: 'Créneaux indisponibles' } })) as unknown as typeof fetch;

    await render(<CheckoutScreen />);

    expect(await screen.findByText('Créneaux indisponibles')).toBeOnTheScreen();
  });

  it('refuse un téléphone qui n’est pas au format international', async () => {
    await renderWithSlot();
    await fillForm({ phone: '0612345678' });

    await fireEvent.press(orderButton());

    expect(await screen.findByRole('alert')).toHaveTextContent(/format international/);
    expect(mockRequest).not.toHaveBeenCalled();
  });

  it('refuse un code postal invalide', async () => {
    await renderWithSlot();
    await fillForm({ postalCode: '!!' });

    await fireEvent.press(orderButton());

    expect(await screen.findByText('Saisissez un code postal valide.')).toBeOnTheScreen();
    expect(mockRequest).not.toHaveBeenCalled();
  });

  it('refuse de commander quand le panier n’est pas synchronisé', async () => {
    mockCart.syncError = 'Commande indisponible';
    await renderWithSlot();
    await fillForm();

    await fireEvent.press(orderButton());

    expect(await screen.findByText(/pas synchronisé/)).toBeOnTheScreen();
    expect(mockRequest).not.toHaveBeenCalled();
  });

  it('crée la commande, la paie puis ouvre son suivi', async () => {
    mockRequest
      .mockResolvedValueOnce(reply({ status: 201, body: { id: 'o1', orderNumber: 'GF-1', grandTotalCents: 2099 } }))
      .mockResolvedValueOnce(reply({ status: 201, body: { provider: 'fake', status: 'accepted', clientSecret: null } }));
    await renderWithSlot();
    await fillForm();

    await fireEvent.press(orderButton());

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/orders/o1'));
    const [path, init] = mockRequest.mock.calls[0];
    expect(path).toBe('/order/v1/orders');
    const body = JSON.parse(init.body);
    expect(body.customer).toEqual({ firstName: 'Cécile', lastName: 'Vexe', email: 'cecile@goodfood.fr', phone: '+33612345678' });
    expect(body.shippingAddress).toMatchObject({ line1: '9 rue du Taur', postalCode: '31000', city: 'Toulouse', countryIsoCode: 'FR', latitude: 43.6 });
    expect(body.requestedDeliveryAt).toBe(slot.startsAt);
    expect(mockRequest.mock.calls[1][0]).toBe('/order/v1/orders/o1/payments');
  });

  it('n’envoie pas de paiement quand la commande est refusée', async () => {
    mockRequest.mockResolvedValueOnce(reply({ status: 409, body: { detail: 'Restaurant fermé' } }));
    await renderWithSlot();
    await fillForm();

    await fireEvent.press(orderButton());

    expect(await screen.findByText('Restaurant fermé')).toBeOnTheScreen();
    expect(mockRequest).toHaveBeenCalledTimes(1);
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('retrouve la commande créée quand le paiement est refusé', async () => {
    mockRequest
      .mockResolvedValueOnce(reply({ status: 201, body: { id: 'o2', orderNumber: 'GF-2', grandTotalCents: 2099 } }))
      .mockResolvedValueOnce(reply({ status: 201, body: { provider: 'fake', status: 'refused', clientSecret: null } }));
    await renderWithSlot();
    await fillForm();

    await fireEvent.press(orderButton());

    expect(await screen.findByText(/Le paiement a été refusé\. Votre commande GF-2 a été créée/)).toBeOnTheScreen();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('signale un paiement par carte non configuré sans perdre la commande', async () => {
    mockRequest
      .mockResolvedValueOnce(reply({ status: 201, body: { id: 'o3', orderNumber: 'GF-3', grandTotalCents: 2099 } }))
      .mockResolvedValueOnce(reply({ status: 201, body: { provider: 'stripe', status: 'pending', clientSecret: 'secret' } }));
    await renderWithSlot();
    await fillForm();

    await fireEvent.press(orderButton());

    expect(await screen.findByText(/paiement par carte n’est pas configuré.*GF-3/)).toBeOnTheScreen();
  });

  it('localise l’adresse à la demande', async () => {
    await render(<CheckoutScreen />);
    await fillForm();

    await fireEvent.press(screen.getByRole('button', { name: 'Localiser l’adresse de livraison' }));

    expect(await screen.findByText('Destination localisée.')).toBeOnTheScreen();
  });
});
