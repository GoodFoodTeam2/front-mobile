import { Stack } from 'expo-router';
import React from 'react';
import { useAuth } from '../../src/auth/AuthContext';

export default function AuthLayout() {
  const { accessToken } = useAuth();
  return <Stack screenOptions={{ headerShown: false, gestureEnabled: !accessToken }} />;
}
