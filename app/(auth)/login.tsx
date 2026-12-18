import { Link, router } from 'expo-router';
import React, { useState } from 'react';
import { Text } from 'react-native';
import { AuthScreen, AuthTitle, Field, FormError, PrimaryButton, TextLink } from '../../src/components/AuthScreen';
import { colors } from '../../src/config/theme';
import { useAuth } from '../../src/auth/AuthContext';

export default function LoginScreen() {
  const { signIn, passwordChanged } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit() {
    setError(null);
    setLoading(true);
    try { await signIn(email.trim(), password); router.replace('/'); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Connexion impossible. Réessayez.'); }
    finally { setLoading(false); }
  }

  return (
    <AuthScreen>
      <AuthTitle title="Heureux de vous revoir" subtitle="Connectez-vous pour retrouver vos restaurants et vos commandes." />
      {passwordChanged && (
        <Text accessibilityRole="alert" style={{ color: colors.primary, marginBottom: 16 }}>
          Mot de passe modifié. Reconnectez-vous.
        </Text>
      )}
      <FormError message={error} />
      <Field label="Adresse e-mail" value={email} onChangeText={setEmail} placeholder="vous@exemple.fr" keyboardType="email-address" autoCapitalize="none" autoComplete="email" textContentType="emailAddress" returnKeyType="next" />
      <Field label="Mot de passe" value={password} onChangeText={setPassword} placeholder="Votre mot de passe" secureTextEntry autoComplete="current-password" textContentType="password" returnKeyType="done" onSubmitEditing={submit} />
      <TextLink title="Mot de passe oublié ?" onPress={() => router.push('/forgot-password')} />
      <PrimaryButton title="Se connecter" onPress={submit} loading={loading} disabled={!email.trim() || !password} />
      <Text style={{ textAlign: 'center', color: colors.muted, marginTop: 25 }}>Nouveau chez GoodFood ?</Text>
      <Link href="/register" asChild><Text style={{ textAlign: 'center', color: colors.primary, fontWeight: '800', padding: 12 }}>Créer un compte</Text></Link>
    </AuthScreen>
  );
}
