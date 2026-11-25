import { Platform } from 'react-native';

const emulatorUrl = Platform.OS === 'android'
  ? 'http://10.0.2.2:8000'
  : 'http://localhost:8000';

export const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL ?? emulatorUrl;

export const AUTH_API_PREFIX = '/auth/api/auth';
