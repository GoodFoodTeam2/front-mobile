import { Redirect } from 'expo-router';
import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useAuth } from '../src/auth/AuthContext';
import { colors } from '../src/config/theme';

export default function Index() {
  const { accessToken, isLoading, profile } = useAuth();
  if (isLoading) return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color={colors.primary} /></View>;
  if (!accessToken) return <Redirect href="/login" />;
  return <Redirect href={profile?.role === 'Courier' ? '/courier' : '/catalogue'} />;
}
