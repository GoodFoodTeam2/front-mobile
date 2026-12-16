import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../../src/auth/AuthContext';
import { colors } from '../../../src/config/theme';
import { CourierDelivery, deliveryDate, deliveryLabel, deliveryRequest } from '../../../src/delivery/api';
import { deliveryStyles as styles } from '../../../src/delivery/styles';

export default function CourierDetailScreen() {
  const { deliveryId } = useLocalSearchParams<{ deliveryId: string }>();
  return <CourierDetail key={deliveryId} deliveryId={deliveryId} />;
}

function CourierDetail({ deliveryId }: { deliveryId: string }) {
  const { request } = useAuth();
  const [delivery, setDelivery] = useState<CourierDelivery | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const path = `/${encodeURIComponent(deliveryId)}`;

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
