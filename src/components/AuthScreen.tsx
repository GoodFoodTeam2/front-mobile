import React, { PropsWithChildren } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, TextInputProps, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors } from '../config/theme';

export function AuthScreen({ children, eyebrow = 'GOODFOOD' }: PropsWithChildren<{ eyebrow?: string }>) {
  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.brandMark}><Text style={styles.brandGlyph}>G</Text></View>
          <Text style={styles.eyebrow}>{eyebrow}</Text>
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function AuthTitle({ title, subtitle }: { title: string; subtitle: string }) {
  return <View style={styles.heading}><Text style={styles.title}>{title}</Text><Text style={styles.subtitle}>{subtitle}</Text></View>;
}

export function Field({ label, style, ...props }: TextInputProps & { label: string }) {
  return (
    <View style={styles.fieldWrap}>
      <Text style={styles.label}>{label}</Text>
      <TextInput placeholderTextColor="#89938A" style={[styles.field, style]} accessibilityLabel={label} {...props} />
    </View>
  );
}

export function PrimaryButton({ title, onPress, loading, disabled }: { title: string; onPress: () => void; loading?: boolean; disabled?: boolean }) {
  return (
    <TouchableOpacity accessibilityRole="button" activeOpacity={0.85} disabled={loading || disabled} onPress={onPress} style={[styles.button, (loading || disabled) && styles.buttonDisabled]}>
      <Text style={styles.buttonText}>{loading ? 'Un instant…' : title}</Text>
    </TouchableOpacity>
  );
}

export function TextLink({ title, onPress }: { title: string; onPress: () => void }) {
  return <TouchableOpacity accessibilityRole="button" onPress={onPress} style={styles.link}><Text style={styles.linkText}>{title}</Text></TouchableOpacity>;
}

export function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return <Text accessibilityRole="alert" style={styles.error}>{message}</Text>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  scroll: { flexGrow: 1, paddingHorizontal: 26, paddingTop: 24, paddingBottom: 36 },
  brandMark: { width: 46, height: 46, borderRadius: 16, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', marginBottom: 15 },
  brandGlyph: { color: 'white', fontSize: 25, fontWeight: '800' },
  eyebrow: { color: colors.primary, fontSize: 12, letterSpacing: 2.2, fontWeight: '800' },
  heading: { marginTop: 28, marginBottom: 26 },
  title: { color: colors.text, fontSize: 32, lineHeight: 38, fontWeight: '800', letterSpacing: -0.6 },
  subtitle: { color: colors.muted, fontSize: 15, lineHeight: 22, marginTop: 9 },
  fieldWrap: { marginBottom: 16 },
  label: { color: colors.text, fontSize: 13, fontWeight: '700', marginBottom: 8 },
  field: { minHeight: 54, borderWidth: 1, borderColor: colors.border, borderRadius: 15, paddingHorizontal: 16, color: colors.text, backgroundColor: colors.surface, fontSize: 16 },
  button: { minHeight: 56, borderRadius: 16, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', marginTop: 12 },
  buttonDisabled: { opacity: 0.6 },
  buttonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
  link: { alignSelf: 'center', padding: 12, marginTop: 8 },
  linkText: { color: colors.primary, fontSize: 14, fontWeight: '700' },
  error: { color: colors.danger, backgroundColor: '#FBEDEA', borderRadius: 12, padding: 12, fontSize: 14, lineHeight: 19, marginBottom: 12 },
});
