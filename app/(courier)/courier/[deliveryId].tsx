import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../../src/auth/AuthContext';
import { ApiError } from '../../../src/services/apiClient';
import { colors } from '../../../src/config/theme';
import { CourierDelivery, deliveryDate, deliveryLabel, deliveryRequest } from '../../../src/delivery/api';
import { useCourierLocation } from '../../../src/delivery/useCourierLocation';
import { deliveryStyles as styles } from '../../../src/delivery/styles';

export default function CourierDetailScreen() {
  const { deliveryId } = useLocalSearchParams<{ deliveryId: string }>();
  return <CourierDetail key={deliveryId} deliveryId={deliveryId} />;
}

function CourierDetail({ deliveryId }: { deliveryId: string }) {
  const { request, profile } = useAuth();
  const [delivery, setDelivery] = useState<CourierDelivery | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const [starting, setStarting] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const path = `/${encodeURIComponent(deliveryId)}`;
  const assignedToMe = delivery?.courierId != null && delivery.courierId === profile?.sub;
  const sharing = assignedToMe && delivery.status === 'in_delivery';
  const location = useCourierLocation(sharing ? path : null, request);

  async function startDelivery() {
    if (starting || !assignedToMe || delivery.status !== 'ready') return;
    setStarting(true);
    setError(null);
    try {
      const updated = await deliveryRequest<CourierDelivery>(request, `${path}/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'in_delivery' }),
      });
      setDelivery(updated);
      await location.enable();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Le démarrage de la livraison a échoué.');
    } finally {
      setStarting(false);
    }
  }

  function confirmDelivery() {
    if (!sharing || finishing) return;
    Alert.alert('Confirmer la livraison', 'Confirmez que la commande a été remise au client.', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Marquer comme livrée', onPress: () => void finishDelivery() },
    ]);
  }

  async function finishDelivery() {
    setFinishing(true);
    setError(null);
    try {
      const updated = await deliveryRequest<CourierDelivery>(request, `${path}/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'delivered' }),
      });
      setDelivery(updated);
      if (router.canGoBack()) router.back();
      else router.replace('/courier');
    } catch (reason) {
      if (reason instanceof ApiError && [403, 404, 409].includes(reason.status)) {
        setDelivery(null);
      }
      setError(reason instanceof Error ? reason.message : 'La livraison n’a pas pu être clôturée.');
    } finally {
      setFinishing(false);
    }
  }

  useFocusEffect(useCallback(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    deliveryRequest<CourierDelivery>(request, path, { signal: controller.signal })
      .then((result) => { if (!controller.signal.aborted) setDelivery(result); })
      .catch((reason) => {
        if (controller.signal.aborted) return;
        setDelivery(null);
        setError(reason instanceof Error ? reason.message : 'Impossible de charger cette course.');
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [path, request, retry]));

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable accessibilityRole="button" onPress={() => router.canGoBack() ? router.back() : router.replace('/courier')}>
          <Text style={styles.link}>‹ Mes courses</Text>
        </Pressable>
        {loading && <ActivityIndicator color={colors.primary} />}
        {error && <>
          <Text accessibilityRole="alert" style={styles.error}>{error}</Text>
          <Pressable accessibilityRole="button" onPress={() => setRetry((current) => current + 1)}>
            <Text style={styles.link}>Réessayer</Text>
          </Pressable>
        </>}
        {delivery && <>
          <Text style={styles.heading}>{delivery.orderNumber}</Text>
          <Text style={styles.title}>{deliveryLabel(delivery.status, Boolean(delivery.courierId))}</Text>
          <View style={styles.card}>
            <Text style={styles.title}>Créneau de livraison</Text>
            <Text style={styles.text}>{deliveryDate(delivery.scheduledAt)}</Text>
            {delivery.requestedAt && <Text style={styles.secondary}>Souhaité par le client · {deliveryDate(delivery.requestedAt)}</Text>}
          </View>
          {assignedToMe && delivery.status === 'ready' &&
            <Pressable accessibilityRole="button" disabled={starting} accessibilityState={{ busy: starting, disabled: starting }}
              style={styles.button} onPress={() => void startDelivery()}>
              <Text style={styles.buttonText}>{starting ? 'Démarrage…' : 'Démarrer la livraison'}</Text>
            </Pressable>}
          {sharing && <View style={styles.card}>
            <Text style={styles.title}>Partage de position</Text>
            <Text accessibilityLiveRegion="polite" style={styles.text}>{locationMessages[location.status]}</Text>
            <Text style={styles.secondary}>Gardez cet écran ouvert pour partager votre position pendant le trajet.</Text>
            {location.status === 'permission' && <>
              <Pressable accessibilityRole="button" onPress={() => void location.enable()}>
                <Text style={styles.link}>Autoriser la localisation</Text>
              </Pressable>
              <Pressable accessibilityRole="button" onPress={() => void Linking.openSettings()}>
                <Text style={styles.link}>Ouvrir les réglages</Text>
              </Pressable>
            </>}
            {location.status === 'signal' && <Pressable accessibilityRole="button" onPress={() => void location.enable()}>
              <Text style={styles.link}>Réessayer la localisation</Text>
            </Pressable>}
          </View>}
          {sharing && <Pressable accessibilityRole="button" disabled={finishing}
            accessibilityState={{ busy: finishing, disabled: finishing }} style={styles.button} onPress={confirmDelivery}>
            <Text style={styles.buttonText}>{finishing ? 'Clôture…' : 'Marquer comme livrée'}</Text>
          </Pressable>}
          <View style={styles.card}>
            <Text style={styles.title}>Adresse de livraison</Text>
            <Text style={styles.text}>{delivery.address.line1}</Text>
            {delivery.address.line2 && <Text style={styles.text}>{delivery.address.line2}</Text>}
            <Text style={styles.text}>{delivery.address.postalCode} {delivery.address.city}</Text>
            {delivery.address.instructions && <Text style={styles.secondary}>{delivery.address.instructions}</Text>}
          </View>
          <View style={styles.card}>
            <Text style={styles.title}>Contenu de la commande</Text>
            {!delivery.items?.length && <Text style={styles.secondary}>Le contenu de cette course n’est pas disponible.</Text>}
            {delivery.items?.map((item, index) => (
              <View key={`${item.name}-${index}`}>
                <Text style={styles.text}>{item.quantity} × {item.name}</Text>
                {item.choices.map((choice, choiceIndex) => (
                  <Text key={choiceIndex} style={styles.secondary}>{choice.optionLabel} · {choice.label}</Text>
                ))}
              </View>
            ))}
          </View>
        </>}
      </ScrollView>
    </SafeAreaView>
  );
}

const locationMessages = {
  waiting: 'Recherche de votre position GPS…',
  sharing: 'Votre position est partagée avec le client.',
  permission: 'La localisation est désactivée pour GoodFood.',
  signal: 'Signal GPS indisponible. Vérifiez la localisation de votre appareil.',
  network: 'La position n’a pas pu être envoyée. Une nouvelle tentative sera effectuée.',
  closed: 'Le partage de position est terminé.',
};
