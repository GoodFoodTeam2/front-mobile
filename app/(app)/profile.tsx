import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../src/auth/AuthContext';
import { ClientProfile, fetchClientProfile, updateClientProfile } from '../../src/auth/clientProfile';
import { Field, FormError, PrimaryButton, TextLink } from '../../src/components/AuthScreen';
import { colors } from '../../src/config/theme';

export default function ProfileScreen() {
  const { request, renew, signOut } = useAuth();
  const [profile, setProfile] = useState<ClientProfile | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetchClientProfile(request, controller.signal)
      .then((value) => {
        if (controller.signal.aborted) return;
        setProfile(value);
        setFirstName(value.firstName);
        setLastName(value.lastName);
      })
      .catch((reason: unknown) => {
        if (controller.signal.aborted) return;
        setLoadError(reason instanceof Error ? reason.message : 'Le profil est indisponible.');
      });
    return () => controller.abort();
  }, [request, attempt]);

  function retry() {
    setLoadError(null);
    setAttempt((value) => value + 1);
  }

  async function saveProfile() {
    setSaved(false);
    const update = { firstName: firstName.trim(), lastName: lastName.trim() };
    if (!update.firstName || !update.lastName) {
      setSaveError('Le prénom et le nom sont obligatoires.');
      return;
    }

    setSaving(true);
    setSaveError(null);
    try {
      const updated = await updateClientProfile(request, update);
      setProfile(updated);
      setFirstName(updated.firstName);
      setLastName(updated.lastName);
      setSaved(true);
      // Actualise aussi le nom utilisé pour préremplir la livraison.
      await renew().catch(() => undefined);
    } catch (reason) {
      setSaveError(reason instanceof Error ? reason.message : 'Le profil n’a pas pu être enregistré.');
    } finally {
      setSaving(false);
    }
  }

  async function logout() {
    await signOut();
    router.replace('/login');
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <TextLink title="‹  Retour" onPress={() => router.back()} />
        <Text style={styles.title} accessibilityRole="header">Mon profil</Text>
        {profile ? (
          <View style={styles.card}>
            <FormError message={saveError} />
            {saved && <Text style={styles.success} accessibilityRole="alert">Profil mis à jour.</Text>}
            <Field label="Prénom" value={firstName} maxLength={100} editable={!saving} autoComplete="given-name"
              onChangeText={(text) => { setFirstName(text); setSaved(false); }} />
            <Field label="Nom" value={lastName} maxLength={100} editable={!saving} autoComplete="family-name"
              onChangeText={(text) => { setLastName(text); setSaved(false); }} />
            <Field label="Adresse e-mail" value={profile.email} editable={false} />
            <PrimaryButton title="Enregistrer" onPress={saveProfile} loading={saving} />
          </View>
        ) : loadError ? (
          <View>
            <FormError message={loadError} />
            <TextLink title="Réessayer" onPress={retry} />
          </View>
        ) : (
          <ActivityIndicator color={colors.primary} accessibilityLabel="Chargement du profil" />
        )}
        {profile && <TextLink title="Changer le mot de passe" onPress={() => router.push('/change-password')} />}
        <TextLink title="Mes commandes" onPress={() => router.push('/orders')} />
        <TextLink title="Se déconnecter" onPress={logout} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: 24, paddingBottom: 40 },
  title: { color: colors.text, fontSize: 32, fontWeight: '800', marginBottom: 20 },
  card: { backgroundColor: colors.surface, borderRadius: 20, padding: 18, marginBottom: 12 },
  success: { color: colors.primary, fontWeight: '700', marginBottom: 16 },
});
