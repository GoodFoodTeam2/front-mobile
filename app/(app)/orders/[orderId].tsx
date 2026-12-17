import { router, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppHeader } from '../../../src/components/AppHeader';
import { useAuth } from '../../../src/auth/AuthContext';
import { colors } from '../../../src/config/theme';
import { formatPrice } from '../../../src/cart/CartContext';
import { parseApiError } from '../../../src/services/apiClient';

type Order = {
  id: string; orderNumber: string; status: string; restaurantName: string; customer: { firstName: string; lastName: string };
  shippingAddress: { line1: string; line2?: string | null; postalCode: string; city: string; countryIsoCode: string; instructions?: string | null };
  items: { productId: string; name: string; quantity: number; unitPriceCents: number; lineTotalCents: number }[];
  itemsTotalCents: number; shippingTotalCents: number; discountTotalCents: number; grandTotalCents: number; submittedAt: string;
};
type Delivery = {
  status: string; requestedAt: string | null; scheduledAt: string; statusHistory: { status: string; at: string; reason?: string }[];
  address: { line1: string; postalCode: string; city: string };
};

const deliveryStatus: Record<string, { label: string; detail: string }> = {
  pending_payment: { label: 'En attente de paiement', detail: 'Votre livraison sera planifiée après le paiement.' },
  scheduled: { label: 'Créneau confirmé', detail: 'La livraison est planifiée.' },
  preparing: { label: 'En préparation', detail: 'Le restaurant prépare votre commande.' },
  ready: { label: 'Commande prête', detail: 'Elle attend son livreur au restaurant.' },
  in_delivery: { label: 'En livraison', detail: 'Votre commande est en route.' },
  delivered: { label: 'Livrée', detail: 'Bon appétit !' },
  failed: { label: 'Livraison impossible', detail: 'Consultez la raison indiquée ci-dessous.' },
  cancelled: { label: 'Annulée', detail: 'Cette livraison a été annulée.' },
};
const REFRESH_MS = 10_000;
const orderStatus: Record<string, string> = { created: 'En attente de paiement', paid: 'Payée', preparing: 'En préparation', completed: 'Terminée', cancelled: 'Annulée' };

export default function OrderDetailScreen() {
  const { orderId } = useLocalSearchParams<{ orderId: string }>();
  const { request } = useAuth();
  const [order, setOrder] = useState<Order | null>(null);
  const [delivery, setDelivery] = useState<Delivery | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // `silent` : rafraîchissement automatique, sans indicateur de chargement ni effacement de l'écran
  const load = useCallback(async (silent = false) => {
    if (!silent) { setLoading(true); setError(null); }
    try {
      const response = await request(`/order/v1/orders/${encodeURIComponent(orderId)}`);
      if (!response.ok) throw await parseApiError(response);
      setOrder(await response.json());
      if (silent) setError(null);
      try {
        const deliveryResponse = await request(`/delivery/v1/orders/${encodeURIComponent(orderId)}/delivery`);
        if (deliveryResponse.ok) setDelivery(await deliveryResponse.json());
        else if (deliveryResponse.status === 404) setDelivery(null);
        else throw await parseApiError(deliveryResponse);
      } catch (reason) {
        if (!(reason instanceof Error && /introuvable/i.test(reason.message))) {
          setError(reason instanceof Error ? `Suivi indisponible : ${reason.message}` : 'Suivi de livraison indisponible.');
        }
      }
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'La commande ne peut pas être chargée.'); }
    finally { setLoading(false); }
  }, [orderId, request]);

  useEffect(() => { void load(); }, [load]);

  // Paiement confirmé par Stripe, préparation, livraison : l'écran suit l'avancement toutes les 10 s
  const hasOrder = order !== null;
  const finished = order?.status === 'cancelled' || delivery?.status === 'delivered' || delivery?.status === 'failed';
  useEffect(() => {
    if (!hasOrder || finished) return;
    const timer = setInterval(() => { void load(true); }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [finished, hasOrder, load]);

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <AppHeader title="Suivi de commande" />
        <TouchableOpacity onPress={() => router.back()} style={styles.back}><Text style={styles.backText}>‹  Mes commandes</Text></TouchableOpacity>
        {loading ? <ActivityIndicator color={colors.primary} style={{ marginTop: 55 }} /> : error && !order ? <View style={styles.card}><Text style={styles.error}>{error}</Text><TouchableOpacity onPress={() => void load()}><Text style={styles.retry}>Réessayer</Text></TouchableOpacity></View> : order ? <>
          <Text style={styles.eyebrow}>{order.orderNumber}</Text>
          <Text style={styles.title}>{orderStatus[order.status] ?? order.status}</Text>
          <Text style={styles.subtitle}>{order.restaurantName}</Text>
          {!!error && <Text style={styles.inlineError}>{error}</Text>}
          {delivery ? <View style={styles.card}>
            <Text style={styles.sectionTitle}>Suivi de livraison</Text>
            <Text style={styles.deliveryStatus}>{deliveryStatus[delivery.status]?.label ?? delivery.status}</Text>
            <Text style={styles.deliveryDetail}>{deliveryStatus[delivery.status]?.detail ?? ''}</Text>
            <Text style={styles.eta}>Livraison estimée · {new Date(delivery.scheduledAt).toLocaleString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</Text>
            <View style={styles.timeline}>{delivery.statusHistory.map((entry, index) => <View key={`${entry.status}:${entry.at}`} style={styles.timelineRow}>
              <View style={styles.timelineRail}><View style={[styles.timelineDot, index === delivery.statusHistory.length - 1 && styles.timelineCurrent]} />{index < delivery.statusHistory.length - 1 && <View style={styles.timelineLine} />}</View>
              <View style={styles.timelineContent}><Text style={styles.timelineLabel}>{deliveryStatus[entry.status]?.label ?? entry.status}</Text><Text style={styles.timelineDate}>{new Date(entry.at).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</Text>{entry.reason && <Text style={styles.timelineDate}>{entry.reason}</Text>}</View>
            </View>)}</View>
          </View> : <View style={styles.pending}><Text style={styles.pendingTitle}>Le suivi arrive bientôt</Text><Text style={styles.pendingText}>La livraison sera visible dès que le service aura reçu la commande.</Text><TouchableOpacity onPress={() => void load()}><Text style={styles.retry}>Actualiser</Text></TouchableOpacity></View>}
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Articles</Text>
            {order.items.map((item, index) => <View key={`${item.productId}:${index}`} style={styles.item}><Text style={styles.itemName}>{item.quantity} × {item.name}</Text><Text style={styles.itemPrice}>{formatPrice(item.lineTotalCents)}</Text></View>)}
            <View style={styles.divider} />
            <Summary label="Articles" amount={order.itemsTotalCents} />
            <Summary label="Livraison" amount={order.shippingTotalCents} />
            {order.discountTotalCents > 0 && <Summary label="Réduction" amount={-order.discountTotalCents} />}
            <Summary label="Total" amount={order.grandTotalCents} strong />
          </View>
          <View style={styles.card}><Text style={styles.sectionTitle}>Adresse de livraison</Text><Text style={styles.address}>{order.shippingAddress.line1}{order.shippingAddress.line2 ? `, ${order.shippingAddress.line2}` : ''}</Text><Text style={styles.address}>{order.shippingAddress.postalCode} {order.shippingAddress.city} · {order.shippingAddress.countryIsoCode}</Text>{order.shippingAddress.instructions && <Text style={styles.addressNote}>{order.shippingAddress.instructions}</Text>}</View>
        </> : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function Summary({ label, amount, strong }: { label: string; amount: number; strong?: boolean }) {
  return <View style={styles.summaryRow}><Text style={[styles.summaryLabel, strong && styles.summaryStrong]}>{label}</Text><Text style={[styles.summaryLabel, strong && styles.summaryStrong]}>{formatPrice(amount)}</Text></View>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: 20, paddingBottom: 34 },
  back: { alignSelf: 'flex-start', paddingVertical: 8, marginTop: 4 },
  backText: { color: colors.primary, fontSize: 13, fontWeight: '800' },
  eyebrow: { color: colors.primary, fontWeight: '900', letterSpacing: 1.5, fontSize: 10, marginTop: 12 },
  title: { color: colors.text, fontSize: 26, fontWeight: '900', marginTop: 5 },
  subtitle: { color: colors.muted, fontSize: 13, marginTop: 4, marginBottom: 15 },
  card: { backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border, borderRadius: 18, padding: 16, marginTop: 11 },
  sectionTitle: { color: colors.text, fontSize: 15, fontWeight: '900', marginBottom: 12 },
  deliveryStatus: { color: colors.primary, fontSize: 17, fontWeight: '900' },
  deliveryDetail: { color: colors.muted, fontSize: 12, lineHeight: 18, marginTop: 5 },
  eta: { color: colors.primaryDark, fontSize: 12, fontWeight: '800', marginTop: 15, backgroundColor: colors.softGreen, borderRadius: 10, padding: 10 },
  timeline: { marginTop: 14 },
  timelineRow: { flexDirection: 'row', minHeight: 53 },
  timelineRail: { width: 21, alignItems: 'center' },
  timelineDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#BFC9BF', marginTop: 3 },
  timelineCurrent: { backgroundColor: colors.primary, width: 12, height: 12 },
  timelineLine: { flex: 1, width: 1, backgroundColor: colors.border, marginVertical: 3 },
  timelineContent: { flex: 1, paddingLeft: 8, paddingBottom: 11 },
  timelineLabel: { color: colors.text, fontSize: 12, fontWeight: '800' },
  timelineDate: { color: colors.muted, fontSize: 10, marginTop: 3 },
  pending: { backgroundColor: colors.softGreen, padding: 14, borderRadius: 15, marginTop: 11 },
  pendingTitle: { color: colors.primaryDark, fontSize: 13, fontWeight: '900' },
  pendingText: { color: colors.muted, fontSize: 11, lineHeight: 16, marginTop: 4 },
  retry: { color: colors.primary, fontWeight: '900', fontSize: 12, paddingTop: 12 },
  item: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, paddingVertical: 9 },
  itemName: { flex: 1, color: colors.text, fontSize: 12 },
  itemPrice: { color: colors.text, fontSize: 12, fontWeight: '800' },
  divider: { borderTopWidth: 1, borderTopColor: colors.border, marginVertical: 5 },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5 },
  summaryLabel: { color: colors.muted, fontSize: 12 },
  summaryStrong: { color: colors.text, fontSize: 15, fontWeight: '900', paddingTop: 4 },
  address: { color: colors.text, fontSize: 13, lineHeight: 19 },
  addressNote: { color: colors.muted, fontSize: 11, marginTop: 8 },
  error: { color: colors.danger, fontSize: 13, lineHeight: 19 },
  inlineError: { color: colors.danger, backgroundColor: '#FBEDEA', borderRadius: 10, padding: 10, fontSize: 11 },
});
