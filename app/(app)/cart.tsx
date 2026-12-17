import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppHeader } from '../../src/components/AppHeader';
import { formatPrice, useCart } from '../../src/cart/CartContext';
import { API_BASE_URL } from '../../src/config/api';
import { colors } from '../../src/config/theme';

export default function CartScreen() {
  const { lines, itemCount, itemsTotalCents, restaurant, syncError, setQuantity, remove } = useCart();
  const delivery = restaurant?.deliveryFeeCents ?? 0;
  const minimumCents = useMinimumOrder(restaurant?.id, restaurant?.minimumOrderCents);
  const missingCents = lines.length > 0 && minimumCents ? minimumCents - itemsTotalCents : 0;
  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <AppHeader title="Mon panier" />
        <TouchableOpacity onPress={() => router.back()} style={styles.back}><Text style={styles.backText}>‹  Continuer mes achats</Text></TouchableOpacity>
        <Text style={styles.title}>Mon panier</Text>
        <Text style={styles.subtitle}>{itemCount} article{itemCount > 1 ? 's' : ''}{restaurant ? ` · ${restaurant.name}` : ''}</Text>
        {!!syncError && <View style={styles.notice}><Text style={styles.noticeText}>Synchronisation du panier indisponible. Votre panier reste affiché sur cet appareil.</Text></View>}
        {lines.length === 0 ? <View style={styles.empty}><Text style={styles.emptyIcon}>⌑</Text><Text style={styles.emptyTitle}>Votre panier est vide</Text><Text style={styles.emptyText}>Une bonne adresse vous attend.</Text><TouchableOpacity onPress={() => router.replace('/catalogue')} style={styles.browse}><Text style={styles.browseText}>Découvrir les restaurants</Text></TouchableOpacity></View> : <>
          {lines.map((line) => <View key={line.id} style={styles.line}>
            <View style={styles.lineIcon}><Text style={styles.lineEmoji}>🍽️</Text></View>
            <View style={styles.lineInfo}><Text style={styles.lineName}>{line.name}</Text>{line.choiceLabels.length > 0 && <Text style={styles.lineChoices}>{line.choiceLabels.join(' · ')}</Text>}<Text style={styles.linePrice}>{formatPrice(line.unitPriceCents)}</Text></View>
            <View style={styles.adjust}><TouchableOpacity accessibilityLabel="Diminuer la quantité" onPress={() => void setQuantity(line.id, line.quantity - 1)}><Text style={styles.adjustText}>−</Text></TouchableOpacity><Text style={styles.quantity}>{line.quantity}</Text><TouchableOpacity accessibilityLabel="Augmenter la quantité" onPress={() => void setQuantity(line.id, line.quantity + 1)}><Text style={styles.adjustText}>+</Text></TouchableOpacity></View>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel={`Supprimer ${line.name}`} onPress={() => void remove(line.id)} style={styles.remove}><Text style={styles.removeText}>×</Text></TouchableOpacity>
          </View>)}
          <View style={styles.summary}>
            <SummaryRow label="Articles" value={formatPrice(itemsTotalCents)} />
            <SummaryRow label="Livraison" value={formatPrice(delivery)} />
            <View style={styles.divider} />
            <SummaryRow label="Total estimé" value={formatPrice(itemsTotalCents + delivery)} strong />
          </View>
          <View style={styles.deliveryInfo}><Text style={styles.deliveryIcon}>⌖</Text><View style={{ flex: 1 }}><Text style={styles.deliveryTitle}>Adresse de livraison</Text><Text style={styles.deliveryText}>Elle sera demandée à l’étape suivante.</Text></View></View>
          {missingCents > 0 && <View style={styles.minimum} accessibilityRole="alert"><Text style={styles.minimumText}>Encore {formatPrice(missingCents)} pour atteindre le minimum de commande de {formatPrice(minimumCents!)}{restaurant ? ` chez ${restaurant.name}` : ''}.</Text></View>}
          <TouchableOpacity accessibilityRole="button" accessibilityState={{ disabled: missingCents > 0 }} disabled={missingCents > 0} onPress={() => router.push('/checkout')} style={[styles.checkout, missingCents > 0 && styles.checkoutDisabled]}><Text style={styles.checkoutText}>Continuer vers la commande  ›</Text></TouchableOpacity>
        </>}
      </ScrollView>
    </SafeAreaView>
  );
}

// Minimum de commande du restaurant, lu dans le Catalogue (valeur locale en attendant ou en cas d'échec)
function useMinimumOrder(restaurantId: string | undefined, fallback: number | undefined) {
  const [loaded, setLoaded] = useState<{ id: string; minimumOrderCents: number } | null>(null);
  useEffect(() => {
    if (!restaurantId) return;
    let active = true;
    fetch(`${API_BASE_URL}/catalogue/v1/restaurants/${encodeURIComponent(restaurantId)}`, { headers: { Accept: 'application/json' } })
      .then((response) => (response.ok ? response.json() : null))
      .then((body) => {
        if (active && typeof body?.minimumOrderCents === 'number') setLoaded({ id: restaurantId, minimumOrderCents: body.minimumOrderCents });
      })
      .catch(() => undefined);
    return () => { active = false; };
  }, [restaurantId]);
  return loaded && loaded.id === restaurantId ? loaded.minimumOrderCents : fallback;
}

function SummaryRow({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return <View style={styles.summaryRow}><Text style={[styles.summaryLabel, strong && styles.strong]}>{label}</Text><Text style={[styles.summaryValue, strong && styles.strong]}>{value}</Text></View>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: 20, paddingBottom: 32 },
  back: { alignSelf: 'flex-start', paddingVertical: 10, marginTop: 7 },
  backText: { color: colors.primary, fontSize: 13, fontWeight: '800' },
  title: { color: colors.text, fontSize: 29, fontWeight: '900', marginTop: 9 },
  subtitle: { color: colors.muted, fontSize: 13, marginTop: 5, marginBottom: 14 },
  notice: { backgroundColor: '#FFF2DC', padding: 12, borderRadius: 12, marginBottom: 10 },
  noticeText: { color: '#875717', fontSize: 12, lineHeight: 17 },
  empty: { backgroundColor: '#fff', borderRadius: 22, padding: 25, alignItems: 'center', marginTop: 24 },
  emptyIcon: { color: colors.primary, fontSize: 42 },
  emptyTitle: { color: colors.text, fontSize: 18, fontWeight: '800', marginTop: 7 },
  emptyText: { color: colors.muted, fontSize: 13, marginTop: 5 },
  browse: { backgroundColor: colors.primary, borderRadius: 14, paddingVertical: 13, paddingHorizontal: 18, marginTop: 18 },
  browseText: { color: '#fff', fontWeight: '800', fontSize: 13 },
  line: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 17, padding: 12, marginTop: 10, borderWidth: 1, borderColor: colors.border, gap: 9 },
  lineIcon: { width: 46, height: 46, borderRadius: 14, backgroundColor: '#EFF3EA', alignItems: 'center', justifyContent: 'center' },
  lineEmoji: { fontSize: 23 },
  lineInfo: { flex: 1 },
  lineName: { color: colors.text, fontSize: 13, fontWeight: '800' },
  lineChoices: { color: colors.muted, fontSize: 10, marginTop: 2 },
  linePrice: { color: colors.primary, fontSize: 12, fontWeight: '800', marginTop: 5 },
  adjust: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  adjustText: { color: colors.primary, fontSize: 20, fontWeight: '800', paddingHorizontal: 4 },
  quantity: { color: colors.text, fontSize: 13, fontWeight: '800' },
  remove: { alignSelf: 'flex-start', marginLeft: -4 },
  removeText: { color: '#89938A', fontSize: 20, paddingHorizontal: 4 },
  summary: { backgroundColor: '#fff', borderRadius: 18, padding: 16, marginTop: 18, borderWidth: 1, borderColor: colors.border },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 7 },
  summaryLabel: { color: colors.muted, fontSize: 13 },
  summaryValue: { color: colors.text, fontSize: 13, fontWeight: '700' },
  strong: { color: colors.text, fontWeight: '900', fontSize: 16 },
  divider: { borderTopWidth: 1, borderTopColor: colors.border, marginTop: 4, marginBottom: 4 },
  deliveryInfo: { flexDirection: 'row', gap: 12, alignItems: 'center', backgroundColor: colors.softGreen, borderRadius: 16, padding: 14, marginTop: 14 },
  deliveryIcon: { color: colors.primary, fontSize: 23 },
  deliveryTitle: { color: colors.text, fontWeight: '800', fontSize: 13 },
  deliveryText: { color: colors.muted, fontSize: 11, marginTop: 3 },
  checkout: { height: 55, borderRadius: 15, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', marginTop: 16 },
  checkoutDisabled: { opacity: 0.5 },
  minimum: { backgroundColor: '#FFF2DC', padding: 12, borderRadius: 12, marginTop: 14 },
  minimumText: { color: '#875717', fontSize: 13, lineHeight: 18, fontWeight: '700' },
  checkoutText: { color: '#fff', fontSize: 14, fontWeight: '900' },
});
