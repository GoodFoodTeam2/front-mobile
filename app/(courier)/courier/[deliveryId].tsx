import { router, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../../src/auth/AuthContext';
import { colors } from '../../../src/config/theme';
import { courierApi, CourierDelivery } from '../../../src/courier/api';
import { call, canRelease, COURIER_STATUS, errorText, formatDateTime, isFinished, openDirections } from '../../../src/courier/format';
import { useInterval, useRestaurant } from '../../../src/courier/hooks';
import { useCourierLocation } from '../../../src/delivery/useCourierLocation';
import { Button, CourierHeader, ErrorBox, shared } from '../../../src/courier/ui';

const MAX_REASON = 500;

export default function CourierDeliveryScreen() {
  const { deliveryId } = useLocalSearchParams<{ deliveryId: string }>();
  const { request } = useAuth();
  const api = useMemo(() => courierApi(request), [request]);
  const [delivery, setDelivery] = useState<CourierDelivery | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const next = await api.get(deliveryId);
      // L'historique ne fait que s'allonger : une réponse plus ancienne qu'une action est ignorée
      setDelivery((current) => (current && current.statusHistory.length > next.statusHistory.length ? current : next));
      setLoadError(null);
    } catch (reason) {
      setLoadError(errorText(reason));
    }
  }, [api, deliveryId]);

  useEffect(() => { void load(); }, [load]);
  // Commande en préparation : on attend qu'elle soit prête
  useInterval(load, delivery !== null && ['scheduled', 'preparing'].includes(delivery.status));

  return (
    <SafeAreaView style={shared.safe}>
      <ScrollView contentContainerStyle={shared.content} keyboardShouldPersistTaps="handled">
        <CourierHeader />
        <TouchableOpacity onPress={() => router.replace('/courier')} style={styles.back}><Text style={styles.backText}>‹  Mes livraisons</Text></TouchableOpacity>
        <ErrorBox message={loadError} onRetry={() => void load()} />
        {!delivery ? (!loadError && <ActivityIndicator color={colors.primary} style={{ marginTop: 50 }} />)
          : <Details delivery={delivery} api={api} onUpdated={setDelivery} />}
      </ScrollView>
    </SafeAreaView>
  );
}

function Details({ delivery, api, onUpdated }: { delivery: CourierDelivery; api: ReturnType<typeof courierApi>; onUpdated: (d: CourierDelivery) => void }) {
  const restaurant = useRestaurant(delivery.restaurantId);
  const { address, contact } = delivery;
  const destination = [address.line1, address.line2, `${address.postalCode} ${address.city}`].filter(Boolean).join(', ');
  const origin = restaurant?.address;

  return (
    <>
      <Text style={styles.eyebrow}>{delivery.orderNumber}</Text>
      <Text style={shared.title}>{COURIER_STATUS[delivery.status]}</Text>
      {!isFinished(delivery.status) && (
        <Text style={[shared.pill, styles.eta, delivery.late && shared.late]}>
          {delivery.late ? `En retard de ${delivery.delayMinutes} min · prévue` : 'Prévue'} {formatDateTime(delivery.scheduledAt)}
        </Text>
      )}

      {delivery.requestedAt && <Text style={shared.muted}>Souhaitée par le client · {formatDateTime(delivery.requestedAt)}</Text>}
      <Actions delivery={delivery} api={api} onUpdated={onUpdated} />

      <View style={shared.card}>
        <Text style={styles.cardTitle}>Retrait</Text>
        <Text style={shared.strong}>{restaurant?.name ?? 'Restaurant'}</Text>
        {origin && <Text style={shared.muted}>{origin.city}</Text>}
        {origin?.latitude != null && origin.longitude != null && (
          <LinkButton title="Itinéraire vers le restaurant" onPress={() => void openDirections(`${origin.latitude},${origin.longitude}`)} />
        )}
      </View>

      <View style={shared.card}>
        <Text style={styles.cardTitle}>Livraison</Text>
        <Text style={shared.strong}>{contact.firstName} {contact.lastName}</Text>
        <Text style={styles.address}>{[address.line1, address.line2].filter(Boolean).join(', ')}{'\n'}{address.postalCode} {address.city}</Text>
        {!!address.instructions && <Text style={shared.notice}>{address.instructions}</Text>}
        <View style={styles.links}>
          <LinkButton title="Appeler le client" onPress={() => void call(contact.phone)} />
          <LinkButton title="Itinéraire vers le client" onPress={() => void openDirections(destination)} />
        </View>
      </View>

      <View style={shared.card}>
        <Text style={styles.cardTitle}>Contenu de la commande</Text>
        {!delivery.items?.length && <Text style={shared.muted}>Le contenu de cette course n’est pas disponible.</Text>}
        {delivery.items?.map((item, index) => (
          <View key={`${item.name}-${index}`}>
            <Text style={shared.strong}>{item.quantity} × {item.name}</Text>
            {item.choices.map((choice, key) => (
              <Text key={key} style={shared.muted}>{choice.optionLabel} · {choice.label}</Text>
            ))}
          </View>
        ))}
      </View>

      <View style={shared.card}>
        <Text style={styles.cardTitle}>Étapes</Text>
        {delivery.statusHistory.map((entry) => (
          <View key={`${entry.status}:${entry.at}`} style={styles.step}>
            <Text style={styles.stepLabel}>{COURIER_STATUS[entry.status]}</Text>
            <Text style={styles.stepDate}>{formatDateTime(entry.at)}{entry.reason ? ` · ${entry.reason}` : ''}</Text>
          </View>
        ))}
      </View>
    </>
  );
}

function Actions({ delivery, api, onUpdated }: { delivery: CourierDelivery; api: ReturnType<typeof courierApi>; onUpdated: (d: CourierDelivery) => void }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [failing, setFailing] = useState(false);
  const [reason, setReason] = useState('');
  const { status } = delivery;
  const { request, profile } = useAuth();
  const isDelivering = status === 'in_delivery' && delivery.courierId === profile?.sub;
  const sharing = useCourierLocation(isDelivering ? `/${encodeURIComponent(delivery.id)}` : null, request);

  async function run(action: () => Promise<void>) {
    setPending(true); setError(null);
    try { await action(); } catch (cause) { setError(errorText(cause)); } finally { setPending(false); }
  }

  const change = (next: 'in_delivery' | 'delivered' | 'failed', why?: string) => run(async () => {
    onUpdated(await api.changeStatus(delivery.id, next, why));
    setFailing(false);
    if (next === 'in_delivery') await sharing.enable();
    if (next === 'delivered') router.replace('/courier');
  });

  function fail() {
    const trimmed = reason.trim();
    if (!trimmed) { setError('Indiquez pourquoi la commande n’a pas pu être remise.'); return; }
    void change('failed', trimmed);
  }

  function confirmDelivery() {
    Alert.alert('Confirmer la livraison', 'Confirmez que la commande a été remise au client.', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Marquer comme livrée', onPress: () => void change('delivered') },
    ]);
  }

  function release() {
    Alert.alert('Se désister ?', 'La commande redeviendra disponible pour les autres livreurs.', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Me désister', style: 'destructive', onPress: () => void run(async () => { await api.release(delivery.id); router.replace('/courier'); }) },
    ]);
  }

  return (
    <View style={{ marginTop: 6 }}>
      <ErrorBox message={error} />
      {(status === 'scheduled' || status === 'preparing') && (
        <Text style={shared.notice}>Le restaurant prépare la commande. Vous pourrez partir dès qu’elle sera prête.</Text>
      )}
      {status === 'ready' && <Button title="J’ai récupéré la commande, je pars" disabled={pending} onPress={() => void change('in_delivery')} />}
      {isDelivering && (
        <>
          <Text style={[shared.muted, { marginTop: 11 }]}>{sharingMessages[sharing.status]}</Text>
          {(sharing.status === 'permission' || sharing.status === 'signal') && (
            <LinkButton title="Réessayer la localisation" onPress={() => void sharing.enable()} />
          )}
          {!failing ? (
            <>
              <Button title="Commande remise au client" disabled={pending} onPress={confirmDelivery} />
              <Button title="Livraison impossible" variant="secondary" disabled={pending} onPress={() => setFailing(true)} />
            </>
          ) : (
            <View style={shared.card}>
              <Text style={styles.cardTitle}>Que s’est-il passé ?</Text>
              <TextInput accessibilityLabel="Que s’est-il passé ?" multiline maxLength={MAX_REASON} value={reason} onChangeText={setReason}
                placeholder="Client absent, adresse introuvable…" placeholderTextColor="#89938A" style={styles.input} />
              <Button title="Confirmer l’échec de livraison" disabled={pending} onPress={fail} />
              <LinkButton title="Annuler" onPress={() => setFailing(false)} />
            </View>
          )}
        </>
      )}
      {canRelease(status) && <Button title="Me désister de cette livraison" variant="danger" disabled={pending} onPress={release} />}
      {isFinished(status) && <Button title="Retour à mes livraisons" onPress={() => router.replace('/courier')} />}
    </View>
  );
}

const sharingMessages = {
  waiting: 'Recherche de votre position GPS…',
  sharing: 'Votre position est partagée avec le client.',
  permission: 'La localisation est désactivée pour GoodFood.',
  signal: 'Signal GPS indisponible. Vérifiez la localisation de votre appareil.',
  network: 'La position n’a pas pu être envoyée. Une nouvelle tentative sera effectuée.',
  closed: 'Le partage de position est terminé.',
};

function LinkButton({ title, onPress }: { title: string; onPress: () => void }) {
  return <TouchableOpacity accessibilityRole="button" onPress={onPress} style={styles.link}><Text style={styles.linkText}>{title}  ›</Text></TouchableOpacity>;
}

const styles = StyleSheet.create({
  back: { alignSelf: 'flex-start', paddingVertical: 8, marginTop: 4 },
  backText: { color: colors.primary, fontSize: 13, fontWeight: '800' },
  eyebrow: { color: colors.primary, fontWeight: '900', letterSpacing: 1.5, fontSize: 10, marginTop: 12 },
  eta: { alignSelf: 'flex-start', marginTop: 10, fontSize: 12 },
  cardTitle: { color: colors.text, fontSize: 15, fontWeight: '900', marginBottom: 10 },
  address: { color: colors.text, fontSize: 14, lineHeight: 20, marginTop: 4 },
  links: { marginTop: 4 },
  link: { paddingVertical: 10 },
  linkText: { color: colors.primary, fontSize: 14, fontWeight: '800' },
  step: { paddingVertical: 7, paddingLeft: 12, borderLeftWidth: 2, borderLeftColor: colors.border },
  stepLabel: { color: colors.text, fontSize: 13, fontWeight: '800' },
  stepDate: { color: colors.muted, fontSize: 11, marginTop: 2 },
  input: { minHeight: 90, borderWidth: 1, borderColor: colors.border, borderRadius: 15, padding: 14, color: colors.text, backgroundColor: colors.surface, fontSize: 15, textAlignVertical: 'top' },
});
