import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppHeader } from '../../../src/components/AppHeader';
import { useAuth } from '../../../src/auth/AuthContext';
import { colors } from '../../../src/config/theme';
import { formatPrice } from '../../../src/cart/CartContext';
import { parseApiError } from '../../../src/services/apiClient';

type OrderSummary = { id: string; orderNumber: string; status: string; restaurantName: string; grandTotalCents: number; submittedAt: string };
type OrderPage = { items: OrderSummary[]; totalPages: number };

const orderStatus: Record<string, string> = { created: 'En attente de paiement', paid: 'Payée', preparing: 'En préparation', completed: 'Préparation terminée', delivered: 'Livrée', cancelled: 'Annulée' };

export default function OrdersScreen() {
  const { request } = useAuth();
  const [orders, setOrders] = useState<OrderSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadOrders = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const response = await request('/order/v1/orders?page=1&limit=50');
      if (!response.ok) throw await parseApiError(response);
      const page = await response.json() as OrderPage;
      setOrders(page.items ?? []);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'L’historique ne peut pas être chargé.'); }
    finally { setLoading(false); }
  }, [request]);

  // Rechargée à chaque retour sur l'écran : statuts à jour après un paiement ou une livraison
  useFocusEffect(useCallback(() => { void loadOrders(); }, [loadOrders]));

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <AppHeader title="Mes commandes" />
        <TouchableOpacity onPress={() => router.back()} style={styles.back}><Text style={styles.backText}>‹  Mon profil</Text></TouchableOpacity>
        <Text style={styles.title}>Mes commandes</Text>
        <Text style={styles.subtitle}>Retrouvez vos commandes et leur suivi.</Text>
        {loading ? <ActivityIndicator color={colors.primary} style={{ marginTop: 48 }} /> : error ? <View style={styles.empty}><Text style={styles.emptyTitle}>Historique indisponible</Text><Text style={styles.emptyText}>{error}</Text><TouchableOpacity onPress={() => void loadOrders()}><Text style={styles.retry}>Réessayer</Text></TouchableOpacity></View> : orders.length === 0 ? <View style={styles.empty}><Text style={styles.emptyIcon}>◷</Text><Text style={styles.emptyTitle}>Aucune commande pour le moment</Text><Text style={styles.emptyText}>Vos prochaines commandes apparaîtront ici.</Text><TouchableOpacity onPress={() => router.replace('/catalogue')} style={styles.browse}><Text style={styles.browseText}>Découvrir les restaurants</Text></TouchableOpacity></View> : orders.map((order) => <TouchableOpacity key={order.id} accessibilityRole="button" onPress={() => router.push(`/orders/${order.id}`)} style={styles.card}>
          <View style={styles.orderHead}><Text style={styles.orderNumber}>{order.orderNumber}</Text><View style={styles.status}><Text style={styles.statusText}>{orderStatus[order.status] ?? order.status}</Text></View></View>
          <Text style={styles.restaurant}>{order.restaurantName}</Text>
          <View style={styles.orderFooter}><Text style={styles.date}>{new Date(order.submittedAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })}</Text><Text style={styles.amount}>{formatPrice(order.grandTotalCents)}  ›</Text></View>
        </TouchableOpacity>)}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: 20, paddingBottom: 35 },
  back: { alignSelf: 'flex-start', paddingVertical: 8, marginTop: 5 },
  backText: { color: colors.primary, fontWeight: '800', fontSize: 13 },
  title: { color: colors.text, fontSize: 29, fontWeight: '900', marginTop: 10 },
  subtitle: { color: colors.muted, fontSize: 13, marginTop: 5, marginBottom: 14 },
  card: { backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border, borderRadius: 17, padding: 15, marginTop: 10 },
  orderHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  orderNumber: { color: colors.text, fontSize: 14, fontWeight: '900' },
  status: { backgroundColor: colors.softGreen, borderRadius: 9, paddingHorizontal: 9, paddingVertical: 6 },
  statusText: { color: colors.primary, fontSize: 9, fontWeight: '900' },
  restaurant: { color: colors.muted, fontSize: 12, marginTop: 9 },
  orderFooter: { borderTopWidth: 1, borderTopColor: '#EFF1EC', flexDirection: 'row', justifyContent: 'space-between', paddingTop: 11, marginTop: 11 },
  date: { color: colors.muted, fontSize: 11 },
  amount: { color: colors.primaryDark, fontSize: 12, fontWeight: '900' },
  empty: { backgroundColor: '#fff', borderRadius: 20, alignItems: 'center', padding: 25, marginTop: 25 },
  emptyIcon: { color: colors.primary, fontSize: 35 },
  emptyTitle: { color: colors.text, fontSize: 16, fontWeight: '800', marginTop: 8, textAlign: 'center' },
  emptyText: { color: colors.muted, fontSize: 12, lineHeight: 18, textAlign: 'center', marginTop: 6 },
  retry: { color: colors.primary, fontWeight: '800', padding: 12 },
  browse: { backgroundColor: colors.primary, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 13, marginTop: 16 },
  browseText: { color: '#fff', fontWeight: '800', fontSize: 12 },
});
