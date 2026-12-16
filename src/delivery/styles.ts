import { StyleSheet } from 'react-native';
import { colors } from '../config/theme';

export const deliveryStyles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: 20, paddingBottom: 42, gap: 12 },
  heading: { color: colors.text, fontSize: 28, fontWeight: '900' },
  section: { color: colors.text, fontSize: 18, fontWeight: '800', marginTop: 10 },
  card: { backgroundColor: colors.surface, borderRadius: 16, borderWidth: 1, borderColor: colors.border, padding: 15, gap: 6 },
  title: { color: colors.text, fontSize: 16, fontWeight: '800' },
  text: { color: colors.text, fontSize: 14, lineHeight: 20 },
  secondary: { color: colors.muted, fontSize: 14, lineHeight: 20 },
  error: { color: colors.danger, fontSize: 14, lineHeight: 20 },
  button: { minHeight: 44, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.primary, borderRadius: 12, padding: 10 },
  buttonText: { color: colors.surface, fontSize: 14, fontWeight: '800' },
  link: { color: colors.primaryDark, fontSize: 14, fontWeight: '700', paddingVertical: 10 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, alignItems: 'center', justifyContent: 'space-between' },
});
