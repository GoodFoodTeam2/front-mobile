import { Redirect, router } from 'expo-router';
import React, { useState } from 'react';
import { useAuth } from '../../src/auth/AuthContext';
import { changeClientPassword } from '../../src/auth/clientProfile';
import { AuthScreen, AuthTitle, Field, FormError, PrimaryButton, TextLink } from '../../src/components/AuthScreen';

export default function ChangePasswordScreen() {
  const { request, completePasswordChange, role } = useAuth();
  const [current, setCurrent] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function submit() {
    if (submitting) return;
    if (password.length < 12) {
      setError('Le mot de passe doit contenir au moins 12 caractères.');
      return;
    }
    if (password !== confirmation) {
      setError('Les deux mots de passe ne correspondent pas.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await changeClientPassword(request, current, password);
      await completePasswordChange();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Le mot de passe n’a pas pu être modifié.');
    } finally {
      setSubmitting(false);
    }
  }

  if (role && role !== 'Client') return <Redirect href="/catalogue" />;

  return (
    <AuthScreen eyebrow="MON COMPTE">
      <TextLink title="‹  Retour au profil" onPress={() => router.back()} />
      <AuthTitle title="Changer le mot de passe" subtitle="Choisissez un nouveau mot de passe d’au moins 12 caractères." />
      <FormError message={error} />
      <Field label="Ancien mot de passe" value={current} onChangeText={setCurrent}
        maxLength={128} editable={!submitting} secureTextEntry autoComplete="current-password" />
      <Field label="Nouveau mot de passe" value={password} onChangeText={setPassword}
        maxLength={128} editable={!submitting} secureTextEntry autoComplete="new-password" />
      <Field label="Confirmer le nouveau mot de passe" value={confirmation} onChangeText={setConfirmation}
        maxLength={128} editable={!submitting} secureTextEntry autoComplete="new-password" />
      <PrimaryButton title="Modifier le mot de passe" onPress={submit} loading={submitting}
        disabled={!current || !password || !confirmation} />
    </AuthScreen>
  );
}
