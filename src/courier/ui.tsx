import { router } from 'expo-router';
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useAuth } from '../auth/AuthContext';
import { colors } from '../config/theme';

export function CourierHeader() {
  const { signOut } = useAuth();
  async function logout() { await signOut(); router.replace('/login'); }
  return (
    <View style={styles.header}>
      <TouchableOpacity accessibilityRole="button" onPress={() => router.replace('/courier')} style={styles.brand}>
        <View style={styles.mark}><Text style={styles.markText}>G</Text></View>
        <Text style={styles.brandName}>GoodFood</Text>
        <Text style={styles.tag}>Livreur</Text>
      </TouchableOpacity>
      <TouchableOpacity accessibilityRole="button" accessibilityLabel="Se déconnecter" onPress={logout} style={styles.logout}>
        <Text style={styles.logoutText}>Quitter</Text>
      </TouchableOpacity>
    </View>
  );
}

export function Button({ title, onPress, disabled, variant = 'primary' }: { title: string; onPress: () => void; disabled?: boolean; variant?: 'primary' | 'secondary' | 'danger' }) {
  return (
    <TouchableOpacity accessibilityRole="button" activeOpacity={0.85} disabled={disabled} onPress={onPress}
      style={[styles.button, variant === 'secondary' && styles.secondary, variant === 'danger' && styles.dangerButton, disabled && styles.disabled]}>
      <Text style={[styles.buttonText, variant === 'secondary' && styles.secondaryText, variant === 'danger' && styles.dangerText]}>{title}</Text>
    </TouchableOpacity>
  );
}

export function ErrorBox({ message, onRetry }: { message: string | null; onRetry?: () => void }) {
  if (!message) return null;
  return (
    <View accessibilityRole="alert" style={styles.error}>
      <Text style={styles.errorText}>{message}</Text>
      {onRetry && <TouchableOpacity onPress={onRetry}><Text style={styles.retry}>Réessayer</Text></TouchableOpacity>}
    </View>
  );
}

export const shared = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: 20, paddingBottom: 40 },
  title: { color: colors.text, fontSize: 26, fontWeight: '900', marginTop: 8 },
  subtitle: { color: colors.muted, fontSize: 13, lineHeight: 19, marginTop: 4 },
  section: { color: colors.text, fontSize: 17, fontWeight: '900', marginTop: 24, marginBottom: 4 },
  card: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 18, padding: 16, marginTop: 11 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  strong: { color: colors.text, fontSize: 15, fontWeight: '900' },
  muted: { color: colors.muted, fontSize: 13, lineHeight: 19 },
  pill: { color: colors.primaryDark, backgroundColor: colors.softGreen, borderRadius: 9, paddingHorizontal: 9, paddingVertical: 4, fontSize: 11, fontWeight: '800', overflow: 'hidden' },
  late: { color: '#875717', backgroundColor: '#FFF2DC' },
  notice: { color: '#875717', backgroundColor: '#FFF2DC', borderRadius: 12, padding: 12, fontSize: 13, lineHeight: 19, marginTop: 11, overflow: 'hidden' },
  empty: { color: colors.muted, fontSize: 13, textAlign: 'center', paddingVertical: 22 },
});

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 12 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  mark: { width: 36, height: 36, borderRadius: 13, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  markText: { color: '#fff', fontSize: 20, fontWeight: '900' },
  brandName: { color: colors.text, fontSize: 19, fontWeight: '800' },
  tag: { color: colors.primaryDark, backgroundColor: colors.softGreen, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3, fontSize: 11, fontWeight: '800', overflow: 'hidden' },
  logout: { paddingVertical: 10, paddingHorizontal: 12, borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  logoutText: { color: colors.danger, fontSize: 13, fontWeight: '800' },
  button: { minHeight: 56, borderRadius: 16, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', marginTop: 12, paddingHorizontal: 16 },
  secondary: { backgroundColor: colors.softGreen },
  dangerButton: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  disabled: { opacity: 0.6 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '800' },
  secondaryText: { color: colors.primaryDark },
  dangerText: { color: colors.danger },
  error: { backgroundColor: '#FBEDEA', borderRadius: 12, padding: 12, marginTop: 11 },
  errorText: { color: colors.danger, fontSize: 13, lineHeight: 19 },
  retry: { color: colors.primary, fontWeight: '900', fontSize: 13, paddingTop: 8 },
});
