import { Redirect, Stack } from 'expo-router';
import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useAuth } from '../../src/auth/AuthContext';
import { COURIER_ROLE } from '../../src/auth/types';
import { colors } from '../../src/config/theme';

export default function AppLayout() {
  const { accessToken, isLoading, role } = useAuth();
  if (isLoading) return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color={colors.primary} /></View>;
  if (!accessToken) return <Redirect href="/login" />;
  // Le livreur n'a accès qu'à son espace
  if (role === COURIER_ROLE) return <Redirect href="/courier" />;
  return <Stack screenOptions={{ headerShown: false }} />;
}
