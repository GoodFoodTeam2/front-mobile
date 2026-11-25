import { Link } from 'expo-router';
import React, { useState } from 'react';
import { Text } from 'react-native';
import { AUTH_API_PREFIX } from '../../src/config/api';
import { AuthScreen, AuthTitle, Field, FormError, PrimaryButton } from '../../src/components/AuthScreen';
import { authRequest } from '../../src/services/apiClient';
import { colors } from '../../src/config/theme';

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  async function submit() {
    setLoading(true); setError(null);
    try { await authRequest(`${AUTH_API_PREFIX}/forgot-password`, { email: email.trim() }); setSent(true); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'La demande ne peut pas être envoyée.'); }
    finally { setLoading(false); }
  }

  return (
    <AuthScreen>
      <AuthTitle title={sent ? 'Vérifiez votre boîte mail' : 'Réinitialiser le mot de passe'} subtitle={sent ? 'Si un compte correspond à cette adresse, un lien de réinitialisation vient de vous être envoyé.' : 'Indiquez l’adresse associée à votre compte. Nous vous enverrons un lien sécurisé.'} />
      {!sent && <><FormError message={error} /><Field label="Adresse e-mail" value={email} onChangeText={setEmail} placeholder="vous@exemple.fr" keyboardType="email-address" autoCapitalize="none" autoComplete="email" textContentType="emailAddress" /><PrimaryButton title="Envoyer le lien" onPress={submit} loading={loading} disabled={!email.trim()} /></>}
      <Link href="/login" asChild><Text style={{ textAlign: 'center', color: colors.primary, fontWeight: '800', padding: 14 }}>Retour à la connexion</Text></Link>
    </AuthScreen>
  );
}
