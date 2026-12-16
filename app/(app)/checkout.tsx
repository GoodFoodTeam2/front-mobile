import { router } from 'expo-router';
import { jwtDecode } from 'jwt-decode';
import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useStripe } from '@stripe/stripe-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ProfileClaims } from '../../src/auth/types';
import { useAuth } from '../../src/auth/AuthContext';
import { API_BASE_URL } from '../../src/config/api';
import { useCart, formatPrice } from '../../src/cart/CartContext';
import { AppHeader } from '../../src/components/AppHeader';
import { AuthTitle, Field, FormError, PrimaryButton } from '../../src/components/AuthScreen';
import { MOCK_RESTAURANTS } from '../../src/catalogue/mockRestaurants';
import { colors } from '../../src/config/theme';
import { destinationQuery, DestinationCoordinates, geocodeDestination } from '../../src/delivery/geocodeDestination';
import { parseApiError } from '../../src/services/apiClient';

type DeliverySlot = { startsAt: string; endsAt: string };
type DeliverySlotResponse = { slots: DeliverySlot[] };
type OrderResponse = { id: string; orderNumber: string; grandTotalCents: number };
type PaymentResponse = { provider: string; status: 'pending' | 'accepted' | 'refused' | 'refunded'; clientSecret: string | null };

const stripeKey = process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? '';
const stripeConfigured = stripeKey.startsWith('pk_') && !stripeKey.includes('replace');

function dateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function shortDate(date: Date) {
  return date.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
}

function formatTime(value: string) {
  return new Date(value).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

export default function CheckoutScreen() {
  const { accessToken, request } = useAuth();
  const { initPaymentSheet, presentPaymentSheet } = useStripe();
  const { lines, itemsTotalCents, restaurant, syncError } = useCart();
  const claims = useMemo(() => {
    try { return accessToken ? jwtDecode<ProfileClaims>(accessToken) : null; } catch { return null; }
  }, [accessToken]);
  const selectedRestaurant = restaurant ?? MOCK_RESTAURANTS[0];

  const [firstName, setFirstName] = useState(claims?.given_name ?? '');
  const [lastName, setLastName] = useState(claims?.family_name ?? '');
  const [email, setEmail] = useState(claims?.email ?? '');
  const [phone, setPhone] = useState('');
  const [line1, setLine1] = useState('');
  const [line2, setLine2] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [city, setCity] = useState('');
  const [countryIsoCode, setCountryIsoCode] = useState<'FR' | 'BE' | 'LU'>(selectedRestaurant.countryIsoCode);
  const [instructions, setInstructions] = useState('');
  const [dates] = useState(() => Array.from({ length: 7 }, (_, index) => {
    const date = new Date(); date.setDate(date.getDate() + index); return date;
  }));
  const [selectedDate, setSelectedDate] = useState(() => dateKey(new Date()));
  const [slots, setSlots] = useState<DeliverySlot[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<DeliverySlot | null>(null);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [slotsError, setSlotsError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [located, setLocated] = useState<{ query: string; coordinates: DestinationCoordinates | null } | null>(null);
  const [locating, setLocating] = useState(false);
  const geocodeQuery = destinationQuery({ line1, postalCode, city, countryIsoCode });
  const currentLocation = located?.query === geocodeQuery ? located : null;
  const canLocate = Boolean(line1.trim() && city.trim() && /^[0-9A-Z -]{3,10}$/i.test(postalCode.trim()));

  async function locateAddress() {
    if (!canLocate || locating) return;
    setLocating(true);
    try {
      const coordinates = await geocodeDestination(geocodeQuery, true);
      setLocated({ query: geocodeQuery, coordinates });
    } finally {
      setLocating(false);
    }
  }


  useEffect(() => {
    let active = true;
    setSlotsLoading(true); setSlotsError(null); setSelectedSlot(null);
    fetch(`${API_BASE_URL}/delivery/v1/restaurants/${encodeURIComponent(selectedRestaurant.slug)}/delivery-slots?date=${selectedDate}`)
      .then(async (response) => {
        if (!response.ok) throw await parseApiError(response);
        return response.json() as Promise<DeliverySlotResponse>;
      })
      .then((result) => { if (active) setSlots(result.slots ?? []); })
      .catch((reason) => { if (active) { setSlots([]); setSlotsError(reason instanceof Error ? reason.message : 'Les créneaux ne sont pas disponibles.'); } })
      .finally(() => { if (active) setSlotsLoading(false); });
    return () => { active = false; };
  }, [selectedDate, selectedRestaurant.slug]);

  async function confirmOrder() {
    setError(null);
    if (!lines.length) { setError('Votre panier est vide.'); return; }
    if (syncError) { setError('Le panier n’est pas synchronisé avec le service Commande. Vérifiez la connexion puis réessayez.'); return; }
    if (!selectedSlot) { setError('Choisissez un créneau de livraison.'); return; }
    if (!/^\+[1-9]\d{7,14}$/.test(phone.trim())) { setError('Saisissez un téléphone au format international, par exemple +33612345678.'); return; }
    if (!/^[0-9A-Z -]{3,10}$/i.test(postalCode.trim())) { setError('Saisissez un code postal valide.'); return; }
    if (!firstName.trim() || !lastName.trim() || !email.trim() || !line1.trim() || !city.trim()) { setError('Complétez vos coordonnées et votre adresse de livraison.'); return; }
    if (slots.length === 0) { setError('Aucun créneau disponible pour cette date.'); return; }

    setLoading(true);
    let order: OrderResponse | null = null;
    try {
      const coordinates = currentLocation
        ? currentLocation.coordinates
        : await geocodeDestination(geocodeQuery);
      const createResponse = await request('/order/v1/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customer: { firstName: firstName.trim(), lastName: lastName.trim(), email: email.trim(), phone: phone.trim() },
          shippingAddress: {
            line1: line1.trim(), ...(line2.trim() ? { line2: line2.trim() } : {}),
            postalCode: postalCode.trim(), city: city.trim(), countryIsoCode,
            ...(coordinates ?? {}),
            ...(instructions.trim() ? { instructions: instructions.trim() } : {}),
          },
          requestedDeliveryAt: selectedSlot.startsAt,
        }),
      });
      if (!createResponse.ok) throw await parseApiError(createResponse);
      const createdOrder = await createResponse.json() as OrderResponse;
      order = createdOrder;

      const paymentResponse = await request(`/order/v1/orders/${encodeURIComponent(createdOrder.id)}/payments`, { method: 'POST' });
      if (!paymentResponse.ok) throw await parseApiError(paymentResponse);
      const payment = await paymentResponse.json() as PaymentResponse;

      if (payment.provider === 'stripe' && payment.clientSecret && payment.status === 'pending') {
        if (!stripeConfigured) throw new Error('Le paiement par carte n’est pas configuré.');
        const initialized = await initPaymentSheet({
          merchantDisplayName: 'GoodFood',
          paymentIntentClientSecret: payment.clientSecret,
          returnURL: 'goodfood://stripe-redirect',
        });
        if (initialized.error) throw new Error(initialized.error.message);
        const presented = await presentPaymentSheet();
        if (presented.error?.code === 'Canceled') { router.replace(`/orders/${createdOrder.id}`); return; }
        if (presented.error) throw new Error(presented.error.message);

      }
      const finalStatus = payment.status === 'pending' ? await waitForPayment(createdOrder.id) : payment.status;
      if (finalStatus === 'refused') throw new Error('Le paiement a été refusé.');
      router.replace(`/orders/${createdOrder.id}`);
    } catch (reason) {
      if (order) {
        setError(`${reason instanceof Error ? reason.message : 'Le paiement n’a pas abouti.'} Votre commande ${order.orderNumber} a été créée ; retrouvez-la dans Mes commandes.`);
      } else {
        setError(reason instanceof Error ? reason.message : 'La commande n’a pas pu être créée.');
      }
    } finally { setLoading(false); }
  }

  async function waitForPayment(orderId: string) {
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const response = await request(`/order/v1/orders/${encodeURIComponent(orderId)}/payments`);
      if (!response.ok) throw await parseApiError(response);
      const payments = await response.json() as PaymentResponse[];
      const status = payments.at(-1)?.status;
      if (status === 'accepted' || status === 'refused') return status;
      await new Promise((resolve) => setTimeout(resolve, 1_500));
    }
    return 'pending';
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <AppHeader title="Votre commande" />
        <TouchableOpacity onPress={() => router.back()} style={styles.back}><Text style={styles.backText}>‹  Retour au panier</Text></TouchableOpacity>
        <AuthTitle title="Dernière étape" subtitle={`Livraison avec ${selectedRestaurant.name}. Vérifiez vos coordonnées et choisissez un créneau.`} />
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Vos coordonnées</Text>
          <Field label="Prénom" value={firstName} onChangeText={setFirstName} autoComplete="given-name" textContentType="givenName" />
          <Field label="Nom" value={lastName} onChangeText={setLastName} autoComplete="family-name" textContentType="familyName" />
          <Field label="Adresse e-mail" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" textContentType="emailAddress" />
          <Field label="Téléphone (format international)" value={phone} onChangeText={setPhone} placeholder="+33612345678" keyboardType="phone-pad" autoComplete="tel" textContentType="telephoneNumber" />
        </View>
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Adresse de livraison</Text>
          <Field label="Adresse" value={line1} onChangeText={setLine1} placeholder="Numéro et rue" autoComplete="street-address" />
          <Field label="Complément (facultatif)" value={line2} onChangeText={setLine2} placeholder="Appartement, bâtiment…" />
          <View style={styles.inline}><Field label="Code postal" value={postalCode} onChangeText={setPostalCode} style={styles.halfField} autoCapitalize="characters" /><Field label="Ville" value={city} onChangeText={setCity} style={styles.halfField} /></View>
          <Text style={styles.label}>Pays</Text>
          <View style={styles.countries}>{(['FR', 'BE', 'LU'] as const).map((country) => <TouchableOpacity key={country} onPress={() => setCountryIsoCode(country)} style={[styles.country, countryIsoCode === country && styles.countrySelected]}><Text style={[styles.countryText, countryIsoCode === country && styles.countryTextSelected]}>{country}</Text></TouchableOpacity>)}</View>
          <Field label="Instructions pour le livreur (facultatif)" value={instructions} onChangeText={setInstructions} placeholder="Digicode, étage…" multiline />
          <TouchableOpacity accessibilityRole="button" disabled={!canLocate || locating || loading}
            accessibilityState={{ disabled: !canLocate || locating || loading, busy: locating }}
            onPress={() => void locateAddress()} style={styles.back}>
            <Text style={[styles.backText, !canLocate && { color: colors.muted }]}>
              {locating ? 'Localisation de l’adresse…' : 'Localiser l’adresse de livraison'}
            </Text>
          </TouchableOpacity>
          {currentLocation && <Text accessibilityLiveRegion="polite" style={styles.addressFeedback}>
            {currentLocation.coordinates ? 'Destination localisée.' : 'Adresse introuvable. Vous pouvez quand même commander.'}
          </Text>}
        </View>
        <View style={styles.card}>
          <View style={styles.slotHeading}><Text style={styles.sectionTitle}>Créneau de livraison</Text><Text style={styles.timezone}>Heure locale</Text></View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.dates}>{dates.map((date) => { const key = dateKey(date); return <TouchableOpacity key={key} onPress={() => setSelectedDate(key)} style={[styles.date, selectedDate === key && styles.dateSelected]}><Text style={[styles.dateText, selectedDate === key && styles.dateTextSelected]}>{shortDate(date)}</Text></TouchableOpacity>; })}</ScrollView>
          {slotsLoading ? <ActivityIndicator color={colors.primary} style={{ marginVertical: 24 }} /> : slotsError ? <Text style={styles.slotError}>{slotsError}</Text> : slots.length === 0 ? <Text style={styles.slotEmpty}>Aucun créneau disponible ce jour-là.</Text> : <View style={styles.slots}>{slots.map((slot) => { const active = selectedSlot?.startsAt === slot.startsAt; return <TouchableOpacity key={slot.startsAt} onPress={() => setSelectedSlot(slot)} style={[styles.slot, active && styles.slotSelected]}><Text style={[styles.slotText, active && styles.slotTextSelected]}>{formatTime(slot.startsAt)} – {formatTime(slot.endsAt)}</Text></TouchableOpacity>; })}</View>}
        </View>
        <View style={styles.total}><View><Text style={styles.totalLabel}>Articles</Text><Text style={styles.totalAmount}>{formatPrice(itemsTotalCents + selectedRestaurant.deliveryFeeCents)}</Text></View><Text style={styles.restaurantLabel}>{selectedRestaurant.name}</Text></View>
        <FormError message={error} />
        <PrimaryButton title={`Commander et payer · ${formatPrice(itemsTotalCents + selectedRestaurant.deliveryFeeCents)}`} onPress={() => void confirmOrder()} loading={loading} disabled={lines.length === 0 || slotsLoading || locating || !selectedSlot} />
        <Text style={styles.secureNote}>Paiement sécurisé par Stripe · vos données de carte ne transitent pas par GoodFood.</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  addressFeedback: { color: colors.muted, fontSize: 13, marginBottom: 8 },
  safe: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: 20, paddingBottom: 34 },
  back: { alignSelf: 'flex-start', paddingVertical: 8, marginTop: 4 },
  backText: { color: colors.primary, fontSize: 13, fontWeight: '800' },
  card: { backgroundColor: '#fff', borderRadius: 19, borderWidth: 1, borderColor: colors.border, padding: 15, marginBottom: 13 },
  sectionTitle: { color: colors.text, fontSize: 16, fontWeight: '900', marginBottom: 14 },
  inline: { flexDirection: 'row', gap: 10 },
  halfField: { width: 130 },
  label: { color: colors.text, fontSize: 13, fontWeight: '700', marginBottom: 8 },
  countries: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  country: { borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingVertical: 8, paddingHorizontal: 14 },
  countrySelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  countryText: { color: colors.muted, fontWeight: '700', fontSize: 12 },
  countryTextSelected: { color: '#fff' },
  slotHeading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  timezone: { color: colors.muted, fontSize: 10, marginBottom: 14 },
  dates: { gap: 7, paddingBottom: 14 },
  date: { paddingHorizontal: 10, paddingVertical: 9, borderRadius: 11, backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border },
  dateSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  dateText: { color: colors.muted, fontSize: 10, fontWeight: '700', textTransform: 'capitalize' },
  dateTextSelected: { color: '#fff' },
  slots: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  slot: { borderWidth: 1, borderColor: colors.border, borderRadius: 11, paddingHorizontal: 11, paddingVertical: 10, backgroundColor: '#fff' },
  slotSelected: { borderColor: colors.primary, backgroundColor: colors.softGreen },
  slotText: { color: colors.text, fontSize: 11, fontWeight: '700' },
  slotTextSelected: { color: colors.primaryDark },
  slotError: { color: colors.danger, fontSize: 12, lineHeight: 18 },
  slotEmpty: { color: colors.muted, fontSize: 12, paddingVertical: 8 },
  total: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: colors.softGreen, borderRadius: 15, padding: 15, marginBottom: 15 },
  totalLabel: { color: colors.muted, fontSize: 11 },
  totalAmount: { color: colors.text, fontSize: 17, fontWeight: '900', marginTop: 3 },
  restaurantLabel: { color: colors.primaryDark, fontSize: 11, fontWeight: '800' },
  secureNote: { textAlign: 'center', color: colors.muted, fontSize: 10, marginTop: 12, lineHeight: 15 },
});
