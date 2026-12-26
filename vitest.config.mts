import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { alias: { 'react-native': 'react-native-web' } },
  oxc: { jsx: { runtime: 'automatic' } },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./vitest.setup.ts'],
    include: ['tests/**/*.test.ts', 'src/**/*.test.{ts,tsx}', '__tests__/**/*.test.{ts,tsx}'],
    testTimeout: 30_000,
    coverage: {
      provider: 'v8',
      include: ['app/**/*.{ts,tsx}', 'src/**/*.{ts,tsx}'],
      exclude: [
        '**/*.test.{ts,tsx}',
        'src/test/**',
        'src/catalogue/mockRestaurants.ts',
        'src/config/theme.ts',
        'src/delivery/styles.ts',
        'src/delivery/trackingMapDocument.ts',
        'src/**/types.ts',
      ],
      reporter: ['text-summary', 'text', 'lcov'],
      thresholds: Object.fromEntries(
        [
          'src/auth/**',
          'src/cart/**',
          'src/services/**',
          'src/delivery/geocodeDestination.ts',
          'src/delivery/useCourierLocation.ts',
          'src/delivery/api.ts',
          'src/courier/api.ts',
          'src/courier/format.ts',
          'app/(auth)/login.tsx',
          'app/(auth)/register.tsx',
          'app/(app)/cart.tsx',
          'app/(app)/checkout.tsx',
        ].map((glob) => [glob, { lines: 80, branches: 80 }]),
      ),
    },
  },
});
