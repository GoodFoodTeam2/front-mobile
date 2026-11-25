import { router } from 'expo-router';
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useCart } from '../cart/CartContext';
import { colors } from '../config/theme';

export function AppHeader({ title = 'GoodFood' }: { title?: string }) {
  const { itemCount } = useCart();
  return (
    <View style={styles.row}>
      <TouchableOpacity accessibilityRole="button" onPress={() => router.replace('/catalogue')} style={styles.brand}>
        <View style={styles.mark}><Text style={styles.markText}>G</Text></View>
        <Text style={styles.brandName}>{title}</Text>
      </TouchableOpacity>
      <View style={styles.actions}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel={`Panier, ${itemCount} article${itemCount > 1 ? 's' : ''}`} onPress={() => router.push('/cart')} style={styles.action}>
          <Text style={styles.actionIcon}>⌑</Text>{itemCount > 0 && <View style={styles.badge}><Text style={styles.badgeText}>{itemCount}</Text></View>}
        </TouchableOpacity>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Mon profil" onPress={() => router.push('/profile')} style={[styles.action, styles.avatar]}><Text style={styles.avatarText}>◉</Text></TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 12 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  mark: { width: 36, height: 36, borderRadius: 13, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  markText: { color: '#fff', fontSize: 20, fontWeight: '900' },
  brandName: { color: colors.text, fontSize: 19, fontWeight: '800' },
  actions: { flexDirection: 'row', gap: 9 },
  action: { width: 42, height: 42, borderRadius: 15, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border },
  actionIcon: { color: colors.primary, fontSize: 23, fontWeight: '700' },
  badge: { position: 'absolute', right: -4, top: -4, minWidth: 18, height: 18, paddingHorizontal: 4, borderRadius: 9, backgroundColor: '#D98235', alignItems: 'center', justifyContent: 'center' },
  badgeText: { color: '#fff', fontSize: 10, fontWeight: '800' },
  avatar: { backgroundColor: colors.softGreen },
  avatarText: { color: colors.primary, fontSize: 20 },
});
