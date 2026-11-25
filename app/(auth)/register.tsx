import { Link, router } from 'expo-router';
import React, { useState } from 'react';
import { Text } from 'react-native';
import { useAuth } from '../../src/auth/AuthContext';
import { AuthScreen, AuthTitle, Field, FormError, PrimaryButton } from '../../src/components/AuthScreen';
import { colors } from '../../src/config/theme';

export default function RegisterScreen() {
  const { register } = useAuth();
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit() {
    if (password.length < 12) { setError('Le mot de passe doit contenir au moins 12 caractères.'); return; }
    if (password !== confirmation) { setError('Les deux mots de passe ne correspondent pas.'); return; }
    setError(null);
    setLoading(true);
    try { await register({ firstName: firstName.trim(), lastName: lastName.trim(), email: email.trim(), password }); router.replace('/catalogue'); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Création du compte impossible. Réessayez.'); }
    finally { setLoading(false); }
  }

  return (
    <AuthScreen>
      <AuthTitle title="Créer un compte" subtitle="Quelques informations et vos bonnes adresses seront à portée de main." />
      <FormError message={error} />
      <Field label="Prénom" value={firstName} onChangeText={setFirstName} placeholder="Votre prénom" autoComplete="given-name" textContentType="givenName" />
      <Field label="Nom" value={lastName} onChangeText={setLastName} placeholder="Votre nom" autoComplete="family-name" textContentType="familyName" />
      <Field label="Adresse e-mail" value={email} onChangeText={setEmail} placeholder="vous@exemple.fr" keyboardType="email-address" autoCapitalize="none" autoComplete="email" textContentType="emailAddress" />
      <Field label="Mot de passe (12 caractères minimum)" value={password} onChangeText={setPassword} placeholder="Choisissez un mot de passe" secureTextEntry autoComplete="new-password" textContentType="newPassword" />
      <Field label="Confirmer le mot de passe" value={confirmation} onChangeText={setConfirmation} placeholder="Saisissez-le à nouveau" secureTextEntry returnKeyType="done" onSubmitEditing={submit} />
      <PrimaryButton title="Créer mon compte" onPress={submit} loading={loading} disabled={!firstName.trim() || !lastName.trim() || !email.trim() || !password || !confirmation} />
      <Text style={{ textAlign: 'center', color: colors.muted, marginTop: 20 }}>Vous avez déjà un compte ?</Text>
      <Link href="/login" asChild><Text style={{ textAlign: 'center', color: colors.primary, fontWeight: '800', padding: 12 }}>Se connecter</Text></Link>
    </AuthScreen>
  );
}
