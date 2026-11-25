import { Link, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Text } from 'react-native';
import { AUTH_API_PREFIX } from '../../src/config/api';
import { AuthScreen, AuthTitle, Field, FormError, PrimaryButton } from '../../src/components/AuthScreen';
import { authRequest } from '../../src/services/apiClient';
import { colors } from '../../src/config/theme';

export default function ResetPasswordScreen() {
  const params = useLocalSearchParams<{ email?: string; token?: string }>();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);

  async function submit() {
    if (!params.email || !params.token) { setError('Le lien est incomplet. Demandez un nouveau lien de réinitialisation.'); return; }
    if (password.length < 12) { setError('Le mot de passe doit contenir au moins 12 caractères.'); return; }
    if (password !== confirmation) { setError('Les deux mots de passe ne correspondent pas.'); return; }
    setLoading(true); setError(null);
    try { await authRequest(`${AUTH_API_PREFIX}/reset-password`, { email: params.email, token: params.token, newPassword: password }); setDone(true); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Le mot de passe ne peut pas être modifié.'); }
    finally { setLoading(false); }
  }

  return (
    <AuthScreen>
      <AuthTitle title={done ? 'Mot de passe modifié' : 'Choisir un nouveau mot de passe'} subtitle={done ? 'Vous pouvez maintenant vous connecter avec votre nouveau mot de passe.' : 'Choisissez au moins 12 caractères pour sécuriser votre compte.'} />
      {!done && <><FormError message={error} /><Field label="Nouveau mot de passe" value={password} onChangeText={setPassword} placeholder="12 caractères minimum" secureTextEntry autoComplete="new-password" textContentType="newPassword" /><Field label="Confirmer le mot de passe" value={confirmation} onChangeText={setConfirmation} placeholder="Saisissez-le à nouveau" secureTextEntry returnKeyType="done" onSubmitEditing={submit} /><PrimaryButton title="Modifier le mot de passe" onPress={submit} loading={loading} disabled={!password || !confirmation} /></>}
      <Link href="/login" asChild><Text style={{ textAlign: 'center', color: colors.primary, fontWeight: '800', padding: 14 }}>Aller à la connexion</Text></Link>
    </AuthScreen>
  );
}
