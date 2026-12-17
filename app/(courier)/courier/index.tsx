import { jwtDecode } from 'jwt-decode';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import { RefreshControl, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../../src/auth/AuthContext';
import { ProfileClaims } from '../../../src/auth/types';
import { colors } from '../../../src/config/theme';
import { AvailableDelivery, courierApi, CourierDelivery } from '../../../src/courier/api';
import { COURIER_STATUS, errorText, formatTime } from '../../../src/courier/format';
import { useInterval, useRestaurant } from '../../../src/courier/hooks';
import { Button, CourierHeader, ErrorBox, shared } from '../../../src/courier/ui';

export default function CourierHomeScreen() {
  const { request, accessToken } = useAuth();
  const api = useMemo(() => courierApi(request), [request]);
  const firstName = useMemo(() => {
    try { return accessToken ? jwtDecode<ProfileClaims>(accessToken).given_name : ''; } catch { return ''; }
  }, [accessToken]);
  const [mine, setMine] = useState<CourierDelivery[] | null>(null);
  const [offers, setOffers] = useState<AvailableDelivery[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const [current, available] = await Promise.all([api.mine(), api.available()]);
      setMine(current.items);
      setOffers(available.items);
      setError(null);
    } catch (reason) {
      setError(errorText(reason));
    }
  }, [api]);

  // Rechargé au retour sur l'écran (après une livraison) puis toutes les 15 s
  useFocusEffect(useCallback(() => { void load(); }, [load]));
  useInterval(load);

  async function refresh() { setRefreshing(true); await load(); setRefreshing(false); }

  return (
    <SafeAreaView style={shared.safe}>
      <ScrollView contentContainerStyle={shared.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} />}>
        <CourierHeader />
        <Text style={shared.title}>Bonjour {firstName}</Text>
        <Text style={shared.subtitle}>Vos courses en cours et les commandes prêtes à partir. Tirez vers le bas pour actualiser.</Text>
        <ErrorBox message={error} onRetry={() => void load()} />

        <Text style={shared.section}>Mes livraisons</Text>
        {mine?.length === 0 && <Text style={shared.empty}>Aucune livraison en cours.</Text>}
        {mine?.map((delivery) => <MyDelivery key={delivery.id} delivery={delivery} />)}

        <Text style={shared.section}>Commandes disponibles</Text>
        {offers?.length === 0 && <Text style={shared.empty}>Aucune commande prête pour le moment.</Text>}
        {offers?.map((offer) => <Offer key={offer.id} offer={offer} api={api} onTaken={load} />)}
      </ScrollView>
    </SafeAreaView>
  );
}

function MyDelivery({ delivery }: { delivery: CourierDelivery }) {
  const restaurant = useRestaurant(delivery.restaurantId);
  return (
    <TouchableOpacity accessibilityRole="button" style={shared.card} onPress={() => router.push(`/courier/${delivery.id}`)}>
      <View style={shared.row}>
        <Text style={shared.strong}>{delivery.orderNumber}</Text>
        <Text style={shared.pill}>{COURIER_STATUS[delivery.status]}</Text>
      </View>
      <Text style={[shared.muted, { marginTop: 8 }]}>
        {restaurant?.name ?? 'Restaurant'} → {delivery.address.city} · {formatTime(delivery.scheduledAt)}
      </Text>
      <Text style={{ color: colors.primary, fontWeight: '800', marginTop: 8 }}>Ouvrir  ›</Text>
    </TouchableOpacity>
  );
}

function Offer({ offer, api, onTaken }: { offer: AvailableDelivery; api: ReturnType<typeof courierApi>; onTaken: () => void }) {
  const restaurant = useRestaurant(offer.restaurantId);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function claim() {
    setPending(true); setError(null);
    try {
      const delivery = await api.claim(offer.id);
      router.push(`/courier/${delivery.id}`);
    } catch (reason) {
      setError(errorText(reason));
      onTaken();
    } finally {
      setPending(false);
    }
  }

  return (
    <View style={shared.card} accessibilityLabel={`Commande ${offer.orderNumber}`}>
      <View style={shared.row}>
        <Text style={shared.strong}>{offer.orderNumber}</Text>
        <Text style={[shared.pill, offer.late && shared.late]}>
          {offer.late ? `En retard de ${offer.delayMinutes} min` : formatTime(offer.scheduledAt)}
        </Text>
      </View>
      <Text style={[shared.muted, { marginTop: 8 }]}>
        Retrait : {restaurant ? `${restaurant.name} (${restaurant.address.city})` : 'restaurant'}{'\n'}
        Livraison : {offer.postalCode} {offer.city}
      </Text>
      <ErrorBox message={error} />
      <Button title={pending ? 'Un instant…' : 'Prendre la course'} disabled={pending} onPress={() => void claim()} />
    </View>
  );
}
