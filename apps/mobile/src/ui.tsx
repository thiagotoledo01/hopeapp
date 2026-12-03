import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, type ComponentProps, type ComponentRef, type ReactNode } from 'react';
import { ActivityIndicator, Image, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { usePrefs } from './state';
import { router } from './navigation';
import { memberTones, type MemberTone } from './member-tones';

export type IconName = ComponentProps<typeof Ionicons>['name'];
export const logo = require('../assets/logo hope.png');
const headerLogoDark = require('../assets/hope-header.png');
const headerLogoLight = require('../assets/hope-header-light.png');
export function Icon({ name, size = 22, color }: { name: IconName; size?: number; color?: string }) {
  const { theme } = usePrefs();
  return <Ionicons name={name} size={size} color={color ?? theme.accent} accessible={false} accessibilityElementsHidden importantForAccessibility="no" aria-hidden />;
}
export function Copy({ children, size = 15, muted, bold, color, lines }: { children: ReactNode; size?: number; muted?: boolean; bold?: boolean; color?: string; lines?: number }) {
  const { theme } = usePrefs();
  return <Text numberOfLines={lines} style={{ color: color ?? (muted ? theme.muted : theme.text), fontSize: size, lineHeight: Math.round(size * 1.36), fontWeight: bold ? '700' : '400' }}>{children}</Text>;
}
export function Kicker({ children, color }: { children: ReactNode; color?: string }) {
  const { theme } = usePrefs();
  return <Text style={{ color: color ?? theme.accent, fontWeight: '800', fontSize: 11, letterSpacing: 2 }}>{children}</Text>;
}
export function Screen({ title, subtitle, children, back = false, admin = false, settings = false, hideNotifications = false, tone }: { title?: string; subtitle?: string; children: ReactNode; back?: boolean; admin?: boolean; settings?: boolean; hideNotifications?: boolean; tone?: MemberTone }) {
  const { theme, prefsReady, update } = usePrefs();
  const pageHeading = useRef<ComponentRef<typeof Text>>(null);
  const webHeading = Platform.OS === 'web' ? { tabIndex: -1 as const } : {};
  useFocusEffect(useCallback(() => {
    if (Platform.OS !== 'web') return;
    const frame = requestAnimationFrame(() => {
      pageHeading.current?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, []));
  return <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: theme.bg }}>
    <View style={{ borderBottomWidth: 1, borderColor: theme.line, backgroundColor: theme.surface }}><View style={styles.header}>
      {back && <Action quiet icon="arrow-back" label="Voltar" onPress={() => router.canGoBack() ? router.back() : router.replace('/')} />}
      <Image source={theme.dark ? headerLogoDark : headerLogoLight} accessible={false} resizeMode="contain" style={styles.headerLogo} />
      <View style={{ flex: 1, paddingLeft: 5 }}><Text ref={title ? undefined : pageHeading} {...(!title && webHeading)} accessibilityRole={title ? undefined : 'header'} style={{ color: theme.text, fontSize: 16, lineHeight: 22, fontWeight: '800' }}>Hope App</Text>{admin && <Kicker>ADMINISTRATIVO</Kicker>}</View>
      {!admin && !back && <Action quiet icon={theme.dark ? 'sunny-outline' : 'moon-outline'} label={theme.dark ? 'Ativar modo claro' : 'Ativar modo escuro'} disabled={!prefsReady} onPress={() => update((p) => ({ ...p, mode: p.mode === 'dark' ? 'light' : 'dark' }))} />}
      {!admin && !hideNotifications && <Action quiet icon="notifications-outline" label="Notificações" onPress={() => router.push('/conteudo/notificacoes')} />}
      {settings && <Action quiet icon="settings-outline" label="Configurações" onPress={() => router.push('/configuracoes')} />}
    </View>
    {!admin && !back && tone && <View aria-hidden style={{ flexDirection: 'row', gap: 2, width: '100%', maxWidth: 680, alignSelf: 'center', paddingHorizontal: 16, marginBottom: 3 }}>
      {Object.entries(memberTones).map(([name, color]) => <View key={name} style={{ flex: 1, height: 2, borderRadius: 2, opacity: name === tone ? 1 : 0.6, backgroundColor: color.bright }} />)}
    </View>}
    </View>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
      {title && <View style={{ gap: 2 }}>
        {tone && <View aria-hidden style={{ width: 30, height: 4, borderRadius: 2, marginBottom: 3, backgroundColor: memberTones[tone].bright }} />}
        <Text ref={pageHeading} {...webHeading} accessibilityRole="header" style={{ color: theme.text, fontSize: 28, lineHeight: 35, fontWeight: '800' }}>{title}</Text>{subtitle && <Copy size={14} muted>{subtitle}</Copy>}
      </View>}
      {children}
    </ScrollView>
  </SafeAreaView>;
}
export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  const { theme } = usePrefs();
  return <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.line }, style]}>{children}</View>;
}
export function Action({ icon, label, onPress, disabled = false, quiet = false }: { icon: IconName; label: string; onPress: () => void; disabled?: boolean; quiet?: boolean }) {
  const { theme } = usePrefs();
  return <Pressable style={({ pressed }) => [styles.action, { backgroundColor: pressed ? theme.line : quiet ? 'transparent' : theme.soft, opacity: disabled ? 0.5 : 1 }]} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}><Icon name={icon} size={20} color={quiet ? theme.text : theme.accent} /></Pressable>;
}
export function Button({ label, onPress, icon, variant = 'primary', busy, disabled, tone }: { label: string; onPress: () => void; icon?: IconName; variant?: 'primary' | 'secondary' | 'green' | 'danger'; busy?: boolean; disabled?: boolean; tone?: MemberTone }) {
  const { theme } = usePrefs();
  const bg = tone ? memberTones[tone].bright : variant === 'green' ? theme.green : variant === 'secondary' ? theme.soft : variant === 'danger' ? theme.red : theme.accent;
  const fg = tone ? '#1F1631' : variant === 'secondary' ? theme.accent : theme.onAccent;
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled: !!(busy || disabled), busy }} disabled={busy || disabled} onPress={onPress} style={({ pressed }) => [styles.button, { backgroundColor: bg, opacity: pressed || busy || disabled ? 0.62 : 1 }]}>
    {busy ? <ActivityIndicator color={fg} /> : icon && <Icon name={icon} color={fg} size={18} />}<Copy bold color={fg}>{label}</Copy>
  </Pressable>;
}
export function Row({ title, subtitle, meta, icon, tone, onPress, trailing }: { title: string; subtitle?: string; meta?: string; icon?: IconName; tone?: string; onPress?: () => void; trailing?: ReactNode }) {
  const { theme } = usePrefs();
  const inner = <>{icon && <View style={[styles.badge, { backgroundColor: tone ? `${tone}${theme.dark ? '34' : '49'}` : theme.soft, borderWidth: tone ? 1 : 0, borderColor: tone ? `${tone}88` : 'transparent' }]}><Icon name={icon} color={tone ? (theme.dark ? '#FFF' : '#302147') : theme.accent} size={19} /></View>}<View style={{ flex: 1, gap: 2 }}><Copy bold>{title}</Copy>{!!subtitle && <Copy muted size={13} lines={meta ? 2 : undefined}>{subtitle}</Copy>}{!!meta && <Copy muted size={12}>{meta}</Copy>}</View>{trailing ?? (onPress && <Icon name="chevron-forward" size={15} />)}</>;
  const style = [styles.row, { backgroundColor: theme.surface, borderColor: theme.line }];
  return onPress ? <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [...style, { opacity: pressed ? 0.72 : 1 }]}>{inner}</Pressable> : <View style={style}>{inner}</View>;
}
export function Input({ label, ...props }: TextInputProps & { label: string }) {
  const { theme } = usePrefs();
  return <View style={{ gap: 5 }}><Copy size={13} bold>{label}</Copy><TextInput accessibilityLabel={label} placeholderTextColor={theme.muted} {...props} style={[styles.input, { color: theme.text, backgroundColor: theme.bg, borderColor: theme.line }, props.multiline && { minHeight: 108, textAlignVertical: 'top' }, props.style]} /></View>;
}
export function Chips({ values, current, select }: { values: string[]; current: string; select: (s: string) => void }) {
  const { theme } = usePrefs();
  return <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>{values.map((value) => <Pressable key={value} accessibilityRole="button" accessibilityLabel={value===current?`${value}, selecionado`:value} accessibilityState={{ selected: value === current }} onPress={() => select(value)} style={[styles.chip, { backgroundColor: current === value ? theme.accent : theme.soft }]}><Copy bold size={12} color={current === value ? theme.onAccent : theme.accent}>{value}</Copy></Pressable>)}</View>;
}
export function Feedback({ loading, error, retry, empty }: { loading?: boolean; error?: unknown; retry?: () => void; empty?: string }) {
  const { theme } = usePrefs();
  if (loading) return <Card><ActivityIndicator accessibilityLabel="Carregando" color={theme.accent} /></Card>;
  if (error) return <Card><Copy bold>Não foi possível carregar</Copy><Copy muted>{error instanceof Error ? error.message : 'Tente novamente mais tarde.'}</Copy>{retry && <Button variant="secondary" label="Tentar novamente" onPress={retry} />}</Card>;
  return empty ? <Card><Icon name="sparkles-outline" /><Copy muted>{empty}</Copy></Card> : null;
}
export const styles = StyleSheet.create({
  header: { minHeight: 56, width: '100%', maxWidth: 680, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 3 },
  headerLogo: { width: 35, height: 40 },
  content: { padding: 16, gap: 14, width: '100%', alignSelf: 'center', maxWidth: 680, paddingBottom: 32 },
  card: { borderWidth: 1, borderRadius: 16, padding: 14, gap: 10 },
  row: { borderWidth: 1, borderRadius: 13, padding: 10, flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 56 },
  action: { width: 44, height: 44, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  badge: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  button: { flexDirection: 'row', minHeight: 46, paddingVertical: 10, paddingHorizontal: 12, gap: 8, alignItems: 'center', justifyContent: 'center', borderRadius: 11 },
  input: { minHeight: 47, borderRadius: 11, borderWidth: 1, padding: 11, fontSize: 15 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, minHeight:44, justifyContent:'center', borderRadius: 30 },
});
