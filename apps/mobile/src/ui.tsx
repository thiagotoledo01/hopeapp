import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, type ComponentProps, type ComponentRef, type ReactNode } from 'react';
import { AccessibilityInfo, ActivityIndicator, Animated, Easing, Image, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { usePrefs, type Theme } from './state';
import { router } from './navigation';
import { memberTones, type MemberTone } from './member-tones';

export type IconName = ComponentProps<typeof Ionicons>['name'];
export const logo = require('../assets/logo hope.png');
const headerLogoDark = require('../assets/hope-header.png');
const headerLogoLight = require('../assets/hope-header-light.png');

/* ───────────── Design tokens ───────────── */
export const radius = { card: 24, row: 20, input: 16, pill: 999, tile: 28 } as const;
/** Pares de cores (início → fim do degradê) dos cards de destaque. Todos têm contraste ≥ 4.5:1 com texto branco. */
export const tilePalettes = {
  purple: ['#6D28D9', '#3B0F86'],
  cyan: ['#0E7C95', '#064257'],
  lime: ['#3F7D1A', '#1F4A0A'],
  amber: ['#B45309', '#78350F'],
  rose: ['#B0245F', '#6E0F3A'],
} as const;
export type TileColor = keyof typeof tilePalettes;

/** Degradê compatível com web (backgroundImage) e nativo (experimental_backgroundImage). */
export function gradient(from: string, to: string, angle = 145): ViewStyle {
  const value = `linear-gradient(${angle}deg, ${from}, ${to})`;
  return (Platform.OS === 'web' ? { backgroundImage: value } : { experimental_backgroundImage: value }) as unknown as ViewStyle;
}
/** Sombra suave tingida de roxo no claro; no escuro a separação vem da borda. */
export function lift(theme: Theme, strength: 1 | 2 = 1): ViewStyle {
  if (theme.dark) return {};
  const y = strength === 2 ? 14 : 6, blur = strength === 2 ? 28 : 16, opacity = strength === 2 ? 0.16 : 0.07;
  if (Platform.OS === 'web') return { boxShadow: `0 ${y}px ${blur}px ${theme.shadow}${Math.round(opacity * 255).toString(16).padStart(2, '0')}` } as unknown as ViewStyle;
  return { shadowColor: theme.shadow, shadowOpacity: opacity, shadowRadius: blur / 2, shadowOffset: { width: 0, height: y / 2 }, elevation: strength === 2 ? 5 : 2 };
}
const press = (pressed: boolean) => ({ transform: [{ scale: pressed ? 0.97 : 1 }], opacity: pressed ? 0.92 : 1 });

/* ───────────── Primitivas ───────────── */
export function Icon({ name, size = 22, color }: { name: IconName; size?: number; color?: string }) {
  const { theme } = usePrefs();
  return <Ionicons name={name} size={size} color={color ?? theme.accent} accessible={false} accessibilityElementsHidden importantForAccessibility="no" aria-hidden />;
}
export function Copy({ children, size = 15, muted, bold, color, lines }: { children: ReactNode; size?: number; muted?: boolean; bold?: boolean; color?: string; lines?: number }) {
  const { theme } = usePrefs();
  return <Text numberOfLines={lines} style={{ color: color ?? (muted ? theme.muted : theme.text), fontSize: size, lineHeight: Math.round(size * 1.4), fontWeight: bold ? '700' : '400' }}>{children}</Text>;
}
/** Título de impacto: peso máximo, entrelinha apertada, como as manchetes do site de referência. */
export function Display({ children, size = 30, color, dot }: { children: ReactNode; size?: number; color?: string; dot?: string }) {
  const { theme } = usePrefs();
  return <Text style={{ color: color ?? theme.text, fontSize: size, lineHeight: Math.round(size * 1.08), fontWeight: '900', letterSpacing: -size * 0.03 }}>{children}{!!dot && <Text style={{ color: dot }}>.</Text>}</Text>;
}
export function Kicker({ children, color }: { children: ReactNode; color?: string }) {
  const { theme } = usePrefs();
  return <Text style={{ color: color ?? theme.accent, fontWeight: '800', fontSize: 11, letterSpacing: 2.2 }}>{children}</Text>;
}
/** Entrada suave (fade + subida). Respeita "reduzir movimento" do sistema. */
export function Reveal({ children, delay = 0, style }: { children: ReactNode; delay?: number; style?: ViewStyle }) {
  const progress = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled().catch(() => false).then((reduce) => {
      if (!alive) return;
      if (reduce) { progress.setValue(1); return; }
      Animated.timing(progress, { toValue: 1, duration: 460, delay, easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== 'web' }).start();
    });
    return () => { alive = false; };
  }, [delay, progress]);
  return <Animated.View style={[style, { opacity: progress, transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) }] }]}>{children}</Animated.View>;
}
export function SectionHeading({ title, kicker, action, onAction, dot }: { title: string; kicker?: string; action?: string; onAction?: () => void; dot?: string }) {
  const { theme } = usePrefs();
  return <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12, paddingTop: 6 }}>
    <View style={{ flex: 1, gap: 4 }}>{!!kicker && <Kicker>{kicker}</Kicker>}<Text accessibilityRole="header" style={{ color: theme.text, fontSize: 24, lineHeight: 28, fontWeight: '900', letterSpacing: -0.7 }}>{title}{!!dot && <Text style={{ color: dot }}>.</Text>}</Text></View>
    {!!action && !!onAction && <Pressable accessibilityRole="button" accessibilityLabel={action} onPress={onAction} hitSlop={8} style={({ pressed }) => [{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 4 }, press(pressed)]}>
      <Copy bold size={14} color={theme.accent}>{action}</Copy><Icon name="arrow-forward" size={15} />
    </Pressable>}
  </View>;
}

/* ───────────── Telas ───────────── */
export function Screen({ title, subtitle, children, back = false, admin = false, settings = false, hideNotifications = false, tone, tabbed = false }: { title?: string; subtitle?: string; children: ReactNode; back?: boolean; admin?: boolean; settings?: boolean; hideNotifications?: boolean; tone?: MemberTone; tabbed?: boolean }) {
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
  const dotColor = tone ? memberTones[tone].bright : theme.gold;
  return <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: theme.bg }}>
    <View style={styles.header}>
      {back && <Action quiet icon="arrow-back" label="Voltar" onPress={() => router.canGoBack() ? router.back() : router.replace('/')} />}
      <Image source={theme.dark ? headerLogoDark : headerLogoLight} accessible={false} resizeMode="contain" style={styles.headerLogo} />
      <View style={{ flex: 1, paddingLeft: 6 }}><Text ref={title ? undefined : pageHeading} {...(!title && webHeading)} accessibilityRole={title ? undefined : 'header'} style={{ color: theme.text, fontSize: 17, lineHeight: 22, fontWeight: '900', letterSpacing: -0.3 }}>Hope App</Text>{admin && <Kicker>ADMINISTRATIVO</Kicker>}</View>
      {!admin && !back && <Action quiet icon={theme.dark ? 'sunny-outline' : 'moon-outline'} label={theme.dark ? 'Ativar modo claro' : 'Ativar modo escuro'} disabled={!prefsReady} onPress={() => update((p) => ({ ...p, mode: p.mode === 'dark' ? 'light' : 'dark' }))} />}
      {!admin && !hideNotifications && <Action quiet icon="notifications-outline" label="Notificações" onPress={() => router.push('/conteudo/notificacoes')} />}
      {settings && <Action quiet icon="settings-outline" label="Configurações" onPress={() => router.push('/configuracoes')} />}
    </View>
    <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={[styles.content, { paddingBottom: tabbed ? 128 : 40 }]}>
      <Reveal style={{ gap: 18 }}>
        {title && <View style={{ gap: 6, paddingTop: 4 }}>
          <Text ref={pageHeading} {...webHeading} accessibilityRole="header" style={{ color: theme.text, fontSize: title.length > 24 ? 28 : 36, lineHeight: title.length > 24 ? 32 : 39, fontWeight: '900', letterSpacing: title.length > 24 ? -0.8 : -1.2 }}>{title}<Text style={{ color: dotColor }}>.</Text></Text>
          {subtitle && <Copy size={15} muted>{subtitle}</Copy>}
        </View>}
        {children}
      </Reveal>
    </ScrollView>
  </SafeAreaView>;
}
export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  const { theme } = usePrefs();
  return <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.line }, lift(theme), style]}>{children}</View>;
}
export function Action({ icon, label, onPress, disabled = false, quiet = false }: { icon: IconName; label: string; onPress: () => void; disabled?: boolean; quiet?: boolean }) {
  const { theme } = usePrefs();
  return <Pressable style={({ pressed }) => [styles.action, { backgroundColor: pressed ? theme.line : quiet ? 'transparent' : theme.soft, opacity: disabled ? 0.5 : 1 }]} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}><Icon name={icon} size={20} color={quiet ? theme.text : theme.accent} /></Pressable>;
}
export function Button({ label, onPress, icon, variant = 'primary', busy, disabled, tone }: { label: string; onPress: () => void; icon?: IconName; variant?: 'primary' | 'secondary' | 'green' | 'danger' | 'gold'; busy?: boolean; disabled?: boolean; tone?: MemberTone }) {
  const { theme } = usePrefs();
  const bg = tone ? memberTones[tone].bright : variant === 'gold' ? theme.gold : variant === 'green' ? theme.green : variant === 'secondary' ? theme.soft : variant === 'danger' ? theme.red : theme.accent;
  const fg = tone || variant === 'gold' ? '#1F1631' : variant === 'secondary' ? theme.accent : theme.onAccent;
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled: !!(busy || disabled), busy }} disabled={busy || disabled} onPress={onPress} style={({ pressed }) => [styles.button, { backgroundColor: bg }, variant === 'secondary' || tone ? null : lift(theme), { ...press(pressed), opacity: busy || disabled ? 0.55 : pressed ? 0.92 : 1 }]}>
    {busy ? <ActivityIndicator color={fg} /> : icon && <Icon name={icon} color={fg} size={18} />}<Copy bold color={fg}>{label}</Copy>
  </Pressable>;
}
/** Botão-pílula pequeno para dentro de cards de destaque (ex.: "Explorar →"). */
export function Pill({ label, light = true, icon = 'arrow-forward' }: { label: string; light?: boolean; icon?: IconName }) {
  return <View aria-hidden style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 7, borderRadius: radius.pill, paddingVertical: 9, paddingHorizontal: 15, backgroundColor: light ? '#FFF6E5' : '#1F1631' }}>
    <Text style={{ color: light ? '#2A1250' : '#FFF', fontSize: 13, fontWeight: '800' }}>{label}</Text><Ionicons name={icon} size={14} color={light ? '#2A1250' : '#FFF'} />
  </View>;
}
/** Card de destaque grande e colorido, no estilo das categorias do site de referência. */
export function FeatureTile({ title, subtitle, icon, color = 'purple', cta = 'Explorar', onPress, tall = false, kicker }: { title: string; subtitle?: string; icon: IconName; color?: TileColor; cta?: string; onPress: () => void; tall?: boolean; kicker?: string }) {
  const [from, to] = tilePalettes[color];
  return <Pressable accessibilityRole="button" accessibilityLabel={[title, subtitle].filter(Boolean).join('. ')} onPress={onPress}
    style={({ pressed }) => [{ flexGrow: 1, flexBasis: tall ? '100%' : '47%', minHeight: tall ? 188 : 176, borderRadius: radius.tile, padding: 18, overflow: 'hidden', justifyContent: 'space-between', backgroundColor: from }, gradient(from, to), press(pressed)]}>
    <View aria-hidden pointerEvents="none" style={{ position: 'absolute', right: -14, bottom: -18, transform: [{ rotate: '-14deg' }], opacity: 0.2 }}><Ionicons name={icon} size={tall ? 150 : 118} color="#FFFFFF" /></View>
    <View style={{ gap: 8 }}>
      {!!kicker && <Text style={{ color: '#FFE3A3', fontSize: 11, fontWeight: '800', letterSpacing: 2 }}>{kicker}</Text>}
      <Text style={{ color: '#FFFFFF', fontSize: tall ? 30 : 23, lineHeight: tall ? 32 : 25, fontWeight: '900', letterSpacing: -0.8, maxWidth: tall ? '70%' : '92%' }}>{title}</Text>
      {!!subtitle && <Text numberOfLines={2} style={{ color: '#F1E8FF', fontSize: 13, lineHeight: 18, maxWidth: tall ? '66%' : '90%' }}>{subtitle}</Text>}
    </View>
    <Pill label={cta} />
  </Pressable>;
}
export function TileGrid({ children }: { children: ReactNode }) {
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>{children}</View>;
}
export function Row({ title, subtitle, meta, icon, tone, onPress, trailing }: { title: string; subtitle?: string; meta?: string; icon?: IconName; tone?: string; onPress?: () => void; trailing?: ReactNode }) {
  const { theme } = usePrefs();
  const inner = <>{icon && <View style={[styles.badge, { backgroundColor: tone ? `${tone}${theme.dark ? '34' : '49'}` : theme.soft, borderWidth: tone ? 1 : 0, borderColor: tone ? `${tone}88` : 'transparent' }]}><Icon name={icon} color={tone ? (theme.dark ? '#FFF' : '#302147') : theme.accent} size={21} /></View>}<View style={{ flex: 1, gap: 2 }}><Copy bold size={16}>{title}</Copy>{!!subtitle && <Copy muted size={13} lines={meta ? 2 : undefined}>{subtitle}</Copy>}{!!meta && <Copy muted size={12}>{meta}</Copy>}</View>{trailing ?? (onPress && <View aria-hidden style={{ width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.soft }}><Icon name="chevron-forward" size={15} /></View>)}</>;
  const style = [styles.row, { backgroundColor: theme.surface, borderColor: theme.line }, lift(theme)];
  return onPress ? <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [...style, press(pressed)]}>{inner}</Pressable> : <View style={style}>{inner}</View>;
}
export function Input({ label, ...props }: TextInputProps & { label: string }) {
  const { theme } = usePrefs();
  return <View style={{ gap: 6 }}><Copy size={13} bold>{label}</Copy><TextInput accessibilityLabel={label} placeholderTextColor={theme.muted} {...props} style={[styles.input, { color: theme.text, backgroundColor: theme.bg, borderColor: theme.line }, props.multiline && { minHeight: 116, textAlignVertical: 'top' }, props.style]} /></View>;
}
export function Chips({ values, current, select }: { values: string[]; current: string; select: (s: string) => void }) {
  const { theme } = usePrefs();
  return <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>{values.map((value) => <Pressable key={value} accessibilityRole="button" accessibilityLabel={value===current?`${value}, selecionado`:value} accessibilityState={{ selected: value === current }} onPress={() => select(value)} style={({ pressed }) => [styles.chip, { backgroundColor: current === value ? theme.accent : theme.surface, borderColor: current === value ? theme.accent : theme.line }, press(pressed)]}><Copy bold size={13} color={current === value ? theme.onAccent : theme.text}>{value}</Copy></Pressable>)}</View>;
}
export function Feedback({ loading, error, retry, empty }: { loading?: boolean; error?: unknown; retry?: () => void; empty?: string }) {
  const { theme } = usePrefs();
  if (loading) return <Card><ActivityIndicator accessibilityLabel="Carregando" color={theme.accent} /></Card>;
  if (error) return <Card><Copy bold>Não foi possível carregar</Copy><Copy muted>{error instanceof Error ? error.message : 'Tente novamente mais tarde.'}</Copy>{retry && <Button variant="secondary" label="Tentar novamente" onPress={retry} />}</Card>;
  return empty ? <Card><Icon name="sparkles-outline" /><Copy muted>{empty}</Copy></Card> : null;
}
export const styles = StyleSheet.create({
  header: { minHeight: 64, width: '100%', maxWidth: 680, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 3 },
  headerLogo: { width: 35, height: 40 },
  content: { padding: 16, paddingTop: 6, width: '100%', alignSelf: 'center', maxWidth: 680 },
  card: { borderWidth: 1, borderRadius: radius.card, padding: 18, gap: 12 },
  row: { borderWidth: 1, borderRadius: radius.row, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 68 },
  action: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  badge: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  button: { flexDirection: 'row', minHeight: 52, paddingVertical: 12, paddingHorizontal: 20, gap: 8, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill },
  input: { minHeight: 52, borderRadius: radius.input, borderWidth: 1, padding: 14, fontSize: 15 },
  chip: { paddingHorizontal: 16, paddingVertical: 8, minHeight: 44, justifyContent: 'center', borderRadius: radius.pill, borderWidth: 1 },
});
