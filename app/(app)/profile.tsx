import { router } from 'expo-router';
import { jwtDecode } from 'jwt-decode';
import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ProfileClaims } from '../../src/auth/types';
import { useAuth } from '../../src/auth/AuthContext';
import { colors } from '../../src/config/theme';

export default function ProfileScreen() {
  const { accessToken, signOut } = useAuth();
  const profile = useMemo(() => {
    if (!accessToken) return null;
    try { return jwtDecode<ProfileClaims>(accessToken); } catch { return null; }
  }, [accessToken]);
  const fullName = [profile?.given_name, profile?.family_name].filter(Boolean).join(' ');

  async function logout() { await signOut(); router.replace('/login'); }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <TouchableOpacity onPress={() => router.back()} style={styles.back}><Text style={styles.backText}>‹  Retour</Text></TouchableOpacity>
        <Text style={styles.eyebrow}>MON COMPTE</Text>
        <Text style={styles.title}>Mon profil</Text>
        <Text style={styles.subtitle}>Vos informations de compte.</Text>
        <View style={styles.avatar}><Text style={styles.avatarText}>{fullName ? fullName.charAt(0).toUpperCase() : 'G'}</Text></View>
        <View style={styles.card}>
          <ProfileRow label="Prénom" value={profile?.given_name} />
          <ProfileRow label="Nom" value={profile?.family_name} />
          <ProfileRow label="Adresse e-mail" value={profile?.email} last />
        </View>
        <Text style={styles.readOnly}>Ces informations sont affichées depuis votre compte. La modification du profil n’est pas disponible pour le moment.</Text>
        <TouchableOpacity accessibilityRole="button" style={styles.orders} onPress={() => router.push('/orders')}><Text style={styles.ordersText}>Mes commandes  ›</Text></TouchableOpacity>
        <TouchableOpacity accessibilityRole="button" style={styles.logout} onPress={logout}><Text style={styles.logoutText}>Se déconnecter</Text></TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

function ProfileRow({ label, value, last }: { label: string; value?: string; last?: boolean }) {
  return <View style={[styles.row, last && styles.lastRow]}><Text style={styles.rowLabel}>{label}</Text><Text style={styles.rowValue}>{value || '—'}</Text></View>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: 24, paddingBottom: 40 },
  back: { alignSelf: 'flex-start', marginBottom: 28, paddingVertical: 8, paddingRight: 16 },
  backText: { color: colors.primary, fontSize: 15, fontWeight: '700' },
  eyebrow: { color: colors.primary, fontWeight: '800', letterSpacing: 2, fontSize: 11 },
  title: { color: colors.text, fontSize: 32, fontWeight: '800', marginTop: 8 },
  subtitle: { color: colors.muted, fontSize: 15, marginTop: 8 },
  avatar: { width: 76, height: 76, borderRadius: 26, backgroundColor: colors.softGreen, alignItems: 'center', justifyContent: 'center', marginTop: 30, marginBottom: 20 },
  avatarText: { color: colors.primary, fontSize: 30, fontWeight: '800' },
  card: { backgroundColor: colors.surface, borderRadius: 20, paddingHorizontal: 18, paddingTop: 4 },
  row: { paddingVertical: 17, borderBottomWidth: 1, borderBottomColor: colors.border },
  lastRow: { borderBottomWidth: 0 },
  rowLabel: { color: colors.muted, fontSize: 12, fontWeight: '700' },
  rowValue: { color: colors.text, fontSize: 16, fontWeight: '600', marginTop: 6 },
  readOnly: { color: colors.muted, fontSize: 13, lineHeight: 19, marginTop: 16 },
  orders: { height: 54, backgroundColor: colors.primary, borderRadius: 16, alignItems: 'center', justifyContent: 'center', marginTop: 22 },
  ordersText: { color: '#fff', fontWeight: '800', fontSize: 15 },
  logout: { height: 54, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: 16, alignItems: 'center', justifyContent: 'center', marginTop: 28 },
  logoutText: { color: colors.danger, fontWeight: '800', fontSize: 15 },
});
