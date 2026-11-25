import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { API_BASE_URL } from '../../../src/config/api';
import { AppHeader } from '../../../src/components/AppHeader';
import { MOCK_RESTAURANTS } from '../../../src/catalogue/mockRestaurants';
import { ProductSummary, Restaurant } from '../../../src/catalogue/types';
import { formatPrice } from '../../../src/cart/CartContext';
import { colors } from '../../../src/config/theme';

export default function RestaurantScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const restaurant = MOCK_RESTAURANTS.find((item) => item.slug === slug) ?? MOCK_RESTAURANTS[0];
  const [products, setProducts] = useState<ProductSummary[]>([]);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('Tout');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadProducts(search = '') {
    if (search.trim().length === 1) { setError('Saisissez au moins deux caractères pour rechercher un plat.'); return; }
    setLoading(true); setError(null);
    try {
      const suffix = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : '';
      const response = await fetch(`${API_BASE_URL}/catalogue/v1/restaurants/${encodeURIComponent(restaurant.slug)}/products${suffix}`);
      if (!response.ok) throw new Error(response.status === 404 ? 'Ce restaurant ne propose pas encore de carte.' : 'Le menu est momentanément indisponible.');
      setProducts(await response.json());
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Le menu est momentanément indisponible.');
      setProducts([]);
    } finally { setLoading(false); }
  }

  useEffect(() => { void loadProducts(); }, [restaurant.slug]);
  const categories = useMemo(() => ['Tout', ...Array.from(new Set(products.map((item) => item.category.name)))], [products]);
  const filtered = useMemo(() => products.filter((item) => category === 'Tout' || item.category.name === category), [category, products]);

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <AppHeader title="Menu" />
        <View style={styles.hero}>
          <TouchableOpacity onPress={() => router.back()} style={styles.back}><Text style={styles.backText}>‹  Adresses</Text></TouchableOpacity>
          <Text style={styles.eyebrow}>{restaurant.cityName.toUpperCase()} · {restaurant.cuisineTypeSlugs.join(' · ').toUpperCase()}</Text>
          <Text style={styles.title}>{restaurant.name}</Text>
          <Text style={styles.description}>{restaurant.description}</Text>
          <View style={styles.facts}><Text style={styles.fact}>{formatPrice(restaurant.deliveryFeeCents)} livraison</Text><Text style={styles.fact}>{restaurant.preparationMinutes}–{restaurant.preparationMinutes + 10} min</Text><Text style={styles.fact}>Min. {formatPrice(restaurant.minimumOrderCents)}</Text></View>
        </View>
        <Text style={styles.menuTitle}>À la carte</Text>
          <View style={styles.searchWrap}><Text style={styles.searchIcon}>⌕</Text><TextInput value={query} onChangeText={setQuery} onSubmitEditing={() => void loadProducts(query)} placeholder="Rechercher un plat" placeholderTextColor="#89938A" style={styles.search} returnKeyType="search" maxLength={100} /><TouchableOpacity onPress={() => void loadProducts(query)}><Text style={styles.searchAction}>OK</Text></TouchableOpacity></View>
        {products.length > 0 && <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categories}>{categories.map((item) => <TouchableOpacity key={item} onPress={() => setCategory(item)} style={[styles.chip, category === item && styles.chipSelected]}><Text style={[styles.chipText, category === item && styles.chipTextSelected]}>{item}</Text></TouchableOpacity>)}</ScrollView>}
        {loading ? <ActivityIndicator color={colors.primary} style={{ marginTop: 50 }} /> : error ? <View style={styles.message}><Text style={styles.messageTitle}>Carte indisponible</Text><Text style={styles.messageText}>{error}</Text><TouchableOpacity onPress={() => void loadProducts(query)}><Text style={styles.retry}>Réessayer</Text></TouchableOpacity></View> : filtered.map((product) => <ProductCard key={product.id} product={product} restaurant={restaurant} />)}
      </ScrollView>
    </SafeAreaView>
  );
}

function ProductCard({ product, restaurant }: { product: ProductSummary; restaurant: Restaurant }) {
  return (
    <TouchableOpacity accessibilityRole="button" disabled={!product.isAvailable} activeOpacity={0.88} onPress={() => router.push(`/restaurant/${restaurant.slug}/product/${product.id}`)} style={[styles.product, !product.isAvailable && styles.productUnavailable]}>
      <View style={styles.productArt}><Text style={styles.productEmoji}>{product.isVegetarian ? '🥗' : '🍽️'}</Text></View>
      <View style={styles.productBody}><Text style={styles.category}>{product.category?.name}</Text><Text style={styles.productName}>{product.name}</Text><Text numberOfLines={2} style={styles.productDescription}>{product.description || (product.isVegetarian ? 'Une recette végétarienne pleine de saveurs.' : 'Préparé à la commande avec des produits sélectionnés.')}</Text><View style={styles.productFooter}><Text style={styles.productPrice}>{formatPrice(product.priceCents)}</Text><View style={styles.add}><Text style={styles.addText}>{product.isAvailable ? (product.hasOptions ? 'PERSONNALISER  ›' : 'AJOUTER  +') : 'ÉPUISÉ'}</Text></View></View></View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: 20, paddingBottom: 38 },
  hero: { backgroundColor: '#E7EEE5', borderRadius: 24, padding: 20, marginTop: 10 },
  back: { alignSelf: 'flex-start', paddingBottom: 17 },
  backText: { color: colors.primary, fontSize: 13, fontWeight: '800' },
  eyebrow: { color: colors.primary, fontSize: 9, letterSpacing: 1.2, fontWeight: '900' },
  title: { color: colors.text, fontSize: 27, fontWeight: '900', marginTop: 8 },
  description: { color: colors.muted, fontSize: 13, lineHeight: 19, marginTop: 6 },
  facts: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 16 },
  fact: { backgroundColor: '#FFFFFFC9', color: colors.primaryDark, fontSize: 10, fontWeight: '800', paddingHorizontal: 9, paddingVertical: 7, borderRadius: 9, overflow: 'hidden' },
  menuTitle: { color: colors.text, fontSize: 21, fontWeight: '900', marginTop: 23, marginBottom: 12 },
  searchWrap: { flexDirection: 'row', height: 48, borderRadius: 14, backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border, alignItems: 'center', paddingHorizontal: 13 },
  searchIcon: { fontSize: 23, color: colors.primary, marginRight: 9 },
  search: { flex: 1, color: colors.text, fontSize: 14 },
  searchAction: { color: colors.primary, fontWeight: '900', padding: 8 },
  categories: { gap: 8, paddingVertical: 14 },
  chip: { borderWidth: 1, borderColor: colors.border, borderRadius: 12, backgroundColor: '#fff', paddingHorizontal: 13, paddingVertical: 9 },
  chipSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { color: colors.muted, fontSize: 11, fontWeight: '700' },
  chipTextSelected: { color: '#fff' },
  product: { backgroundColor: '#fff', borderRadius: 18, flexDirection: 'row', overflow: 'hidden', marginTop: 11, borderWidth: 1, borderColor: '#E7EBE4' },
  productUnavailable: { opacity: 0.6 },
  productArt: { width: 88, minHeight: 130, alignItems: 'center', justifyContent: 'center', backgroundColor: '#EEF2E9' },
  productEmoji: { fontSize: 36 },
  productBody: { flex: 1, padding: 13 },
  category: { color: colors.primary, fontSize: 9, fontWeight: '900', letterSpacing: 0.7 },
  productName: { color: colors.text, fontSize: 15, fontWeight: '800', marginTop: 4 },
  productDescription: { color: colors.muted, fontSize: 11, lineHeight: 15, marginTop: 5 },
  productFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12, gap: 6 },
  productPrice: { color: colors.text, fontWeight: '900', fontSize: 14 },
  add: { backgroundColor: colors.softGreen, borderRadius: 9, paddingHorizontal: 9, paddingVertical: 7 },
  addText: { color: colors.primary, fontSize: 9, fontWeight: '900' },
  message: { marginTop: 40, alignItems: 'center', paddingHorizontal: 20 },
  messageTitle: { color: colors.text, fontWeight: '800', fontSize: 17 },
  messageText: { color: colors.muted, fontSize: 13, textAlign: 'center', marginTop: 7, lineHeight: 19 },
  retry: { color: colors.primary, fontWeight: '800', marginTop: 16, padding: 8 },
});
