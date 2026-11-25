import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppHeader } from '../../../src/components/AppHeader';
import { MOCK_RESTAURANTS } from '../../../src/catalogue/mockRestaurants';
import { Restaurant } from '../../../src/catalogue/types';
import { formatPrice } from '../../../src/cart/CartContext';
import { colors } from '../../../src/config/theme';

const accents = ['#E7EFE5', '#F4E6D9', '#E7E8F0', '#F3E8CC', '#DDECEB', '#F1E1E2'];
const cuisines: Record<string, string> = { burgers: '🍔', française: '🥘', poké: '🥗', italienne: '🍝', japonaise: '🍣', healthy: '🥑' };

export default function CatalogueScreen() {
  const [search, setSearch] = useState('');
  const restaurants = useMemo(() => MOCK_RESTAURANTS.filter((restaurant) =>
    `${restaurant.name} ${restaurant.cityName} ${restaurant.cuisineTypeSlugs.join(' ')}`.toLowerCase().includes(search.trim().toLowerCase())), [search]);

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <AppHeader />
        <View style={styles.hero}>
          <Text style={styles.kicker}>BONJOUR, ON MANGE QUOI ?</Text>
          <Text style={styles.title}>Le bon repas,{ '\n' }au bon endroit.</Text>
          <Text style={styles.subtitle}>Des adresses locales, sélectionnées pour vous.</Text>
          <View style={styles.searchWrap}><Text style={styles.searchIcon}>⌕</Text><TextInput value={search} onChangeText={setSearch} placeholder="Restaurant, cuisine ou ville" placeholderTextColor="#89938A" style={styles.search} returnKeyType="search" /></View>
        </View>
        <View style={styles.sectionHead}><View><Text style={styles.sectionTitle}>À découvrir</Text><Text style={styles.sectionNote}>{restaurants.length} adresses près de vous</Text></View><Text style={styles.seedTag}>SÉLECTION</Text></View>
        <Text style={styles.todoNote}>Restaurants de démonstration · connexion à l’API à venir</Text>
        {restaurants.map((restaurant, index) => <RestaurantCard key={restaurant.id} restaurant={restaurant} index={index} />)}
        {restaurants.length === 0 && <Text style={styles.empty}>Aucune adresse ne correspond à votre recherche.</Text>}
      </ScrollView>
    </SafeAreaView>
  );
}

function RestaurantCard({ restaurant, index }: { restaurant: Restaurant; index: number }) {
  const emoji = cuisines[restaurant.cuisineTypeSlugs[0]] ?? '🍽️';
  return (
    <TouchableOpacity accessibilityRole="button" activeOpacity={0.9} onPress={() => router.push(`/restaurant/${restaurant.slug}`)} style={styles.card}>
      <View style={[styles.foodArt, { backgroundColor: accents[index % accents.length] }]}><Text style={styles.foodEmoji}>{emoji}</Text><View style={styles.openPill}><View style={styles.openDot} /><Text style={styles.openText}>OUVERT</Text></View></View>
      <View style={styles.cardBody}>
        <View style={styles.nameRow}><Text style={styles.restaurantName} numberOfLines={1}>{restaurant.name}</Text><Text style={styles.rating}>★ 4,8</Text></View>
        <Text style={styles.description} numberOfLines={1}>{restaurant.description}</Text>
        <View style={styles.meta}><Text style={styles.metaText}>{restaurant.cuisineTypeSlugs.join(' · ')}</Text><View style={styles.metaDot} /><Text style={styles.metaText}>{restaurant.cityName}</Text></View>
        <View style={styles.delivery}><Text style={styles.deliveryText}>⌁  {formatPrice(restaurant.deliveryFeeCents)} livraison</Text><Text style={styles.deliveryText}>◷  {restaurant.preparationMinutes}–{restaurant.preparationMinutes + 10} min</Text></View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: 20, paddingBottom: 32 },
  hero: { backgroundColor: '#E7EEE5', borderRadius: 26, paddingHorizontal: 22, paddingTop: 25, paddingBottom: 20, marginTop: 10 },
  kicker: { color: colors.primary, fontSize: 10, fontWeight: '900', letterSpacing: 1.6 },
  title: { color: colors.text, fontSize: 30, fontWeight: '900', lineHeight: 35, marginTop: 9, letterSpacing: -0.7 },
  subtitle: { color: colors.muted, fontSize: 14, marginTop: 9 },
  searchWrap: { height: 50, borderRadius: 15, backgroundColor: '#fff', flexDirection: 'row', alignItems: 'center', marginTop: 20, paddingHorizontal: 14 },
  searchIcon: { fontSize: 24, color: colors.primary, marginRight: 9 },
  search: { flex: 1, color: colors.text, fontSize: 14 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 25, marginBottom: 2 },
  sectionTitle: { fontSize: 21, fontWeight: '800', color: colors.text },
  sectionNote: { color: colors.muted, fontSize: 12, marginTop: 4 },
  seedTag: { color: colors.primary, fontSize: 9, fontWeight: '900', letterSpacing: 1.3, backgroundColor: colors.softGreen, overflow: 'hidden', paddingHorizontal: 10, paddingVertical: 7, borderRadius: 8 },
  todoNote: { color: colors.muted, fontSize: 11, marginTop: 12, marginBottom: 8 },
  card: { backgroundColor: '#fff', borderRadius: 20, overflow: 'hidden', marginTop: 12, borderWidth: 1, borderColor: '#E8ECE5' },
  foodArt: { height: 130, alignItems: 'center', justifyContent: 'center' },
  foodEmoji: { fontSize: 58 },
  openPill: { position: 'absolute', right: 12, top: 12, backgroundColor: '#FFFFFFE8', borderRadius: 10, paddingHorizontal: 9, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', gap: 5 },
  openDot: { width: 6, height: 6, backgroundColor: colors.primary, borderRadius: 3 },
  openText: { color: colors.primary, fontSize: 9, fontWeight: '900', letterSpacing: 0.6 },
  cardBody: { paddingHorizontal: 15, paddingVertical: 14 },
  nameRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  restaurantName: { flex: 1, color: colors.text, fontSize: 17, fontWeight: '800' },
  rating: { color: '#986222', fontSize: 12, fontWeight: '800' },
  description: { color: colors.muted, fontSize: 12, marginTop: 5 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 10 },
  metaText: { color: colors.muted, fontSize: 11, textTransform: 'capitalize' },
  metaDot: { width: 3, height: 3, borderRadius: 2, backgroundColor: '#AAB3AA' },
  delivery: { flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: '#EDF0EA', marginTop: 12, paddingTop: 10 },
  deliveryText: { color: colors.primaryDark, fontSize: 11, fontWeight: '700' },
  empty: { color: colors.muted, textAlign: 'center', paddingVertical: 50 },
});
