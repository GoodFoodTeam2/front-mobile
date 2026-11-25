import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppHeader } from '../../../../../src/components/AppHeader';
import { API_BASE_URL } from '../../../../../src/config/api';
import { MOCK_RESTAURANTS } from '../../../../../src/catalogue/mockRestaurants';
import { ProductDetail, ProductOption, Restaurant } from '../../../../../src/catalogue/types';
import { formatPrice, useCart } from '../../../../../src/cart/CartContext';
import { colors } from '../../../../../src/config/theme';

export default function ProductScreen() {
  const { slug, productId } = useLocalSearchParams<{ slug: string; productId: string }>();
  const restaurant = MOCK_RESTAURANTS.find((item) => item.slug === slug) ?? MOCK_RESTAURANTS[0];
  const { add } = useCart();
  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch(`${API_BASE_URL}/catalogue/v1/restaurants/${encodeURIComponent(restaurant.slug)}/products/${encodeURIComponent(productId)}`)
      .then(async (response) => {
        if (!response.ok) throw new Error(response.status === 404 ? 'Ce plat n’est plus disponible.' : 'La fiche du plat est indisponible.');
        return response.json();
      })
      .then((detail) => { if (active) setProduct(detail); })
      .catch((reason) => { if (active) setError(reason instanceof Error ? reason.message : 'La fiche du plat est indisponible.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [productId, restaurant.slug]);

  const selectedChoices = useMemo(() => product?.options.flatMap((option) => option.choices.filter((choice) => selected.includes(choice.id))) ?? [], [product, selected]);
  const totalCents = product ? (product.priceCents + selectedChoices.reduce((sum, choice) => sum + choice.priceDeltaCents, 0)) * quantity : 0;

  function toggle(choiceId: string, option: ProductOption) {
    const isSelected = selected.includes(choiceId);
    if (!isSelected && selected.filter((id) => option.choices.some((choice) => choice.id === id)).length >= option.maxSelections) return;
    setSelected((current) => isSelected ? current.filter((id) => id !== choiceId) : [...current, choiceId]);
  }

  async function addToCart() {
    if (!product) return;
    const missing = product.options.find((option) => selected.filter((id) => option.choices.some((choice) => choice.id === id)).length < option.minSelections);
    if (missing) { setError(`Choisissez au moins ${missing.minSelections} option${missing.minSelections > 1 ? 's' : ''} : ${missing.label}.`); return; }
    const added = await add(restaurant, product, quantity, selected);
    if (!added) {
      Alert.alert('Un restaurant à la fois', 'Votre panier contient déjà des produits d’un autre restaurant.', [
        { text: 'Garder le panier', style: 'cancel' },
        { text: 'Voir le panier', onPress: () => router.push('/cart') },
      ]);
      return;
    }
    router.back();
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <AppHeader title="Le plat" />
        <TouchableOpacity onPress={() => router.back()} style={styles.back}><Text style={styles.backText}>‹  {restaurant.name}</Text></TouchableOpacity>
        {loading ? <ActivityIndicator color={colors.primary} style={{ marginTop: 90 }} /> : error && !product ? <Text style={styles.error}>{error}</Text> : product ? <>
          <View style={styles.art}><Text style={styles.emoji}>{product.isVegetarian ? '🥗' : '🍽️'}</Text></View>
          <Text style={styles.category}>{product.category.name}</Text>
          <Text style={styles.title}>{product.name}</Text>
          <Text style={styles.description}>{product.description}</Text>
          <Text style={styles.price}>{formatPrice(product.priceCents)}</Text>
          {!!product.allergens?.length && <Text style={styles.allergens}>Allergènes : {product.allergens.map((item) => item.name).join(', ')}</Text>}
          {product.options.map((option) => <View key={option.id} style={styles.optionGroup}>
            <Text style={styles.optionTitle}>{option.label}</Text>
            <Text style={styles.optionNote}>{option.description || `${option.minSelections === 0 ? 'Facultatif' : `${option.minSelections} minimum`} · ${option.maxSelections} maximum`}</Text>
            {option.choices.map((choice) => {
              const active = selected.includes(choice.id);
              return <TouchableOpacity key={choice.id} disabled={!choice.isAvailable} onPress={() => toggle(choice.id, option)} style={styles.choice}>
                <View style={[styles.check, active && styles.checkActive]}>{active && <Text style={styles.checkMark}>✓</Text>}</View>
                <Text style={[styles.choiceName, !choice.isAvailable && styles.unavailable]}>{choice.label}</Text>
                <Text style={styles.choicePrice}>{choice.priceDeltaCents > 0 ? `+ ${formatPrice(choice.priceDeltaCents)}` : 'Inclus'}</Text>
              </TouchableOpacity>;
            })}
          </View>)}
          {!!error && <Text style={styles.error}>{error}</Text>}
          <View style={styles.footer}>
            <View style={styles.quantity}><TouchableOpacity onPress={() => setQuantity(Math.max(1, quantity - 1))}><Text style={styles.quantityAction}>−</Text></TouchableOpacity><Text style={styles.quantityValue}>{quantity}</Text><TouchableOpacity onPress={() => setQuantity(Math.min(99, quantity + 1))}><Text style={styles.quantityAction}>+</Text></TouchableOpacity></View>
            <TouchableOpacity disabled={!product.isAvailable} onPress={() => void addToCart()} style={styles.addButton}><Text style={styles.addText}>Ajouter · {formatPrice(totalCents)}</Text></TouchableOpacity>
          </View>
        </> : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: 20, paddingBottom: 30 },
  back: { alignSelf: 'flex-start', paddingVertical: 12, marginBottom: 6 },
  backText: { color: colors.primary, fontWeight: '800', fontSize: 13 },
  art: { height: 210, borderRadius: 25, backgroundColor: '#E8F0E6', alignItems: 'center', justifyContent: 'center' },
  emoji: { fontSize: 76 },
  category: { color: colors.primary, fontWeight: '900', textTransform: 'uppercase', fontSize: 10, letterSpacing: 1.2, marginTop: 21 },
  title: { color: colors.text, fontWeight: '900', fontSize: 27, marginTop: 5 },
  description: { color: colors.muted, fontSize: 14, lineHeight: 21, marginTop: 9 },
  price: { color: colors.primaryDark, fontSize: 19, fontWeight: '900', marginTop: 12 },
  allergens: { color: colors.muted, fontSize: 11, marginTop: 10 },
  optionGroup: { marginTop: 23, backgroundColor: '#fff', borderRadius: 18, paddingHorizontal: 15, paddingVertical: 14, borderWidth: 1, borderColor: colors.border },
  optionTitle: { color: colors.text, fontSize: 16, fontWeight: '800' },
  optionNote: { color: colors.muted, fontSize: 11, marginTop: 4, marginBottom: 8 },
  choice: { flexDirection: 'row', alignItems: 'center', minHeight: 43, borderTopWidth: 1, borderTopColor: '#EFF1EC', gap: 9 },
  check: { width: 19, height: 19, borderRadius: 6, borderWidth: 1.5, borderColor: '#BFC9BF', alignItems: 'center', justifyContent: 'center' },
  checkActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  checkMark: { color: '#fff', fontSize: 12, fontWeight: '900' },
  choiceName: { flex: 1, color: colors.text, fontSize: 13 },
  unavailable: { color: '#A0A79F', textDecorationLine: 'line-through' },
  choicePrice: { color: colors.muted, fontSize: 11, fontWeight: '700' },
  footer: { flexDirection: 'row', gap: 10, marginTop: 23 },
  quantity: { flexDirection: 'row', height: 54, backgroundColor: '#fff', borderRadius: 15, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'space-around', width: 112 },
  quantityAction: { color: colors.primary, fontSize: 22, fontWeight: '800', paddingHorizontal: 9 },
  quantityValue: { color: colors.text, fontSize: 16, fontWeight: '800' },
  addButton: { flex: 1, height: 54, borderRadius: 15, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  addText: { color: '#fff', fontSize: 14, fontWeight: '900' },
  error: { color: colors.danger, padding: 14, lineHeight: 20 },
});
