import { Redirect, Stack } from 'expo-router';
import { ActivityIndicator } from 'react-native';
import { useAuth } from '../../src/auth/AuthContext';
import { colors } from '../../src/config/theme';

export default function CourierLayout() {
  const { accessToken, isLoading, profile } = useAuth();
  if (isLoading) return <ActivityIndicator color={colors.primary} />;
  if (!accessToken) return <Redirect href="/login" />;
  if (profile?.role !== 'Courier') return <Redirect href="/catalogue" />;
  return <Stack screenOptions={{ headerShown: false }} />;
}
