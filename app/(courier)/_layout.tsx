import { Redirect, Stack } from 'expo-router';
import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useAuth } from '../../src/auth/AuthContext';
import { homeFor } from '../../src/auth/types';
import { colors } from '../../src/config/theme';

// Espace livreur : réservé au rôle Courier
export default function CourierLayout() {
  const { accessToken, isLoading, role } = useAuth();
  if (isLoading) return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color={colors.primary} /></View>;
  if (!accessToken) return <Redirect href="/login" />;
  if (homeFor(role) !== '/courier') return <Redirect href="/catalogue" />;
  return <Stack screenOptions={{ headerShown: false }} />;
}
