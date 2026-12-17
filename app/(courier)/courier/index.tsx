import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../../src/auth/AuthContext';
import { ApiError } from '../../../src/services/apiClient';
import {
  AvailableDelivery, CourierDelivery, DeliveryPage, deliveryDate, deliveryLabel, deliveryRequest,
} from '../../../src/delivery/api';
import { deliveryStyles as styles } from '../../../src/delivery/styles';
import { colors } from '../../../src/config/theme';
import { REFRESH_MS, useRestaurant } from '../../../src/courier/hooks';

export default function CourierListScreen() {
  const { request, signOut } = useAuth();
  const [available, setAvailable] = useState<DeliveryPage<AvailableDelivery> | null>(null);
  const [mine, setMine] = useState<DeliveryPage<CourierDelivery> | null>(null);
  const [availablePage, setAvailablePage] = useState(1);
  const [minePage, setMinePage] = useState(1);
  const [includeDelivered, setIncludeDelivered] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [claiming, setClaiming] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [claimError, setClaimError] = useState<string | null>(null);
  const [refresh, setRefresh] = useState(0);
  const reload = () => setRefresh((current) => current + 1);

  useFocusEffect(useCallback(() => {
    const controller = new AbortController();
    let nextRefresh: ReturnType<typeof setTimeout>;
    setLoading(true);
    setLoadError(null);
    async function load() {
      try {
        const options = { signal: controller.signal };
        // Les requêtes d'une session expirée peuvent provoquer une rotation du jeton.
        const offers = await deliveryRequest<DeliveryPage<AvailableDelivery>>(request, `/available?page=${availablePage}`, options);
        const assignments = await deliveryRequest<DeliveryPage<CourierDelivery>>(
          request, `/mine?page=${minePage}&includeDelivered=${includeDelivered}`, options,
        );
        if (controller.signal.aborted) return;
        setLoadError(null);
        setAvailable(offers);
        setMine(assignments);
        if (offers.items.length === 0 && availablePage > 1) setAvailablePage(Math.max(1, offers.totalPages));
        if (assignments.items.length === 0 && minePage > 1) setMinePage(Math.max(1, assignments.totalPages));
      } catch (reason) {
        if (!controller.signal.aborted) setLoadError(reason instanceof Error ? reason.message : 'Impossible de charger les livraisons.');
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
          nextRefresh = setTimeout(load, REFRESH_MS);
        }
      }
    }
    void load();
    return () => {
      controller.abort();
      clearTimeout(nextRefresh);
    };
  }, [request, availablePage, minePage, includeDelivered, refresh]));

  async function claim(id: string) {
    if (claiming) return;
    setClaiming(true);
    setClaimError(null);
    try {
      const delivery = await deliveryRequest<CourierDelivery>(request, `/${encodeURIComponent(id)}/claim`, { method: 'POST' });
      setSelectedId(null);
      router.push({ pathname: '/courier/[deliveryId]', params: { deliveryId: delivery.id } });
    } catch (reason) {
      if (reason instanceof ApiError && [404, 409].includes(reason.status)) {
        setClaimError('Cette commande n’est plus disponible. Choisissez une autre course.');
        setSelectedId(null);
        reload();
      } else {
        setClaimError(reason instanceof Error ? reason.message : 'La réservation a échoué. Réessayez.');
      }
    } finally {
      setClaiming(false);
    }
  }

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} />}>
        <View style={styles.row}>
          <Text style={styles.heading}>Mes courses</Text>
          <Pressable accessibilityRole="button" onPress={() => void signOut()}>
            <Text style={styles.link}>Se déconnecter</Text>
          </Pressable>
        </View>
        {loadError && <Text accessibilityRole="alert" style={styles.error}>{loadError}</Text>}
        {loadError && <Pressable accessibilityRole="button" onPress={reload}><Text style={styles.link}>Réessayer</Text></Pressable>}
        {claimError && <Text accessibilityRole="alert" style={styles.error}>{claimError}</Text>}
        {!available && loading && <ActivityIndicator color={colors.primary} />}
        <View style={styles.row}>
          <Text style={styles.section}>Prises en charge</Text>
          <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: includeDelivered }} onPress={() => {
            setMine(null);
            setMinePage(1);
            setIncludeDelivered((current) => !current);
          }}>
            <Text style={styles.link}>{includeDelivered ? 'Masquer les courses livrées' : 'Inclure les courses livrées'}</Text>
          </Pressable>
        </View>
        {mine?.items.length === 0 && <Text style={styles.secondary}>Vous n’avez aucune course à afficher.</Text>}
        {mine?.items.map((delivery) => (
          <Pressable key={delivery.id} accessibilityRole="button" style={styles.card}
            onPress={() => router.push({ pathname: '/courier/[deliveryId]', params: { deliveryId: delivery.id } })}>
            <Text style={styles.title}>{delivery.orderNumber}</Text>
            <RestaurantName restaurantId={delivery.restaurantId} />
            <Text style={styles.text}>{deliveryLabel(delivery.status, true)}</Text>
            <Text style={styles.secondary}>{delivery.address.city} · {deliveryDate(delivery.scheduledAt)}</Text>
          </Pressable>
        ))}
        <Pagination page={mine} change={setMinePage} />
        <Text style={styles.section}>Courses disponibles</Text>
        {available?.items.length === 0 && <Text style={styles.secondary}>Aucune commande prête à prendre en charge.</Text>}
        {available?.items.map((delivery) => (
          <View key={delivery.id} style={styles.card}>
            <Pressable accessibilityRole="button" accessibilityState={{ expanded: selectedId === delivery.id }}
              disabled={claiming} onPress={() => setSelectedId(selectedId === delivery.id ? null : delivery.id)}>
              <Text style={styles.title}>{delivery.orderNumber}</Text>
            <RestaurantName restaurantId={delivery.restaurantId} />
              <Text style={styles.text}>{deliveryLabel(delivery.status)}</Text>
              <Text style={styles.secondary}>{delivery.postalCode} {delivery.city} · {deliveryDate(delivery.scheduledAt)}</Text>
            </Pressable>
            {selectedId === delivery.id && <>
              <Text style={styles.secondary}>L’adresse complète est visible après la prise en charge.</Text>
              <Pressable accessibilityRole="button" accessibilityState={{ disabled: claiming, busy: claiming }}
                disabled={claiming} style={styles.button} onPress={() => void claim(delivery.id)}>
                <Text style={styles.buttonText}>{claiming ? 'Réservation…' : 'Prendre en charge'}</Text>
              </Pressable>
            </>}
          </View>
        ))}
        <Pagination page={available} change={setAvailablePage} />
      </ScrollView>
    </SafeAreaView>
  );
}

function RestaurantName({ restaurantId }: { restaurantId: string }) {
  const restaurant = useRestaurant(restaurantId);
  return restaurant ? <Text style={styles.secondary}>{restaurant.name}</Text> : null;
}

function Pagination({ page, change }: {
  page: DeliveryPage<unknown> | null; change: (page: number) => void;
}) {
  if (!page || page.totalPages < 2) return null;
  return (
    <View style={styles.row}>
      {page.page > 1 && <Pressable accessibilityRole="button" onPress={() => change(page.page - 1)}><Text style={styles.link}>Page précédente</Text></Pressable>}
      <Text style={styles.secondary}>Page {page.page} sur {page.totalPages}</Text>
      {page.page < page.totalPages && <Pressable accessibilityRole="button" onPress={() => change(page.page + 1)}><Text style={styles.link}>Page suivante</Text></Pressable>}
    </View>
  );
}
