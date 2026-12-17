import { Redirect } from 'expo-router';
import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useAuth } from '../src/auth/AuthContext';
import { homeFor } from '../src/auth/types';
import { colors } from '../src/config/theme';

export default function Index() {
  const { accessToken, isLoading, role } = useAuth();
  if (isLoading) return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color={colors.primary} /></View>;
  return <Redirect href={accessToken ? homeFor(role) : '/login'} />;
}
