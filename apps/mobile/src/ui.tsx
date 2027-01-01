import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect } from 'expo-router';
import {
  Children, Fragment, createContext, useCallback, useContext, useEffect, useRef,
  type ComponentProps, type ComponentRef, type ReactNode, type RefObject,
} from 'react';
import {
  AccessibilityInfo, ActivityIndicator, Animated, Easing, Image, Platform, Pressable,
  ScrollView, StyleSheet, Text, TextInput, View,
  type StyleProp, type TextInputProps, type TextStyle, type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { usePrefs, type Theme } from './state';
import { router } from './navigation';
import { Arrow } from './arrow';
import { memberTones, type MemberTone } from './member-tones';
import { brandDates, brandTiles } from './brand-theme';

export type IconName = ComponentProps<typeof Ionicons>['name'];
export const logo = require('../assets/logo hope.png');
const headerLogo = require('../assets/hope-logo.png');

/* ───────────── Tipografia ───────────── */
export const fonts = {
  serif: Platform.select({ web: '"Cormorant Garamond", Cormorant, Georgia, serif', ios: 'Georgia', default: 'serif' }) as string,
  sans: Platform.select({ web: '"Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif', default: 'System' }) as string,
} as const;

/* ───────────── Cores e formas ───────────── */
export const radius = { card: 28, row: 20, input: 18, pill: 999, tile: 28 } as const;
/** Cards de destaque em degradês profundos das cores da marca. */
export const tilePalettes = brandTiles;
export type TileColor = keyof typeof tilePalettes;

/** Degradê compatível com web (backgroundImage) e nativo (experimental_backgroundImage). */
export function gradient(from: string, to: string, angle = 145): ViewStyle {
  const value = `linear-gradient(${angle}deg, ${from}, ${to})`;
  return (Platform.OS === 'web' ? { backgroundImage: value } : { experimental_backgroundImage: value }) as unknown as ViewStyle;
}
/** Degradê dourado dos botões, pílulas e do dia selecionado na Agenda. */
export const goldGradient = (angle = 100) => gradient('#FBECC0', '#E3B662', angle);

/** Sombra suave tingida de roxo no claro; no escuro a separação vem da borda. */
export function lift(theme: Theme, strength: 1 | 2 = 1): ViewStyle {
  if (Platform.OS === 'web') return { boxShadow: theme.dark ? '0 14px 34px -18px rgba(0,0,0,0.8)' : '0 10px 30px -18px rgba(54,31,86,0.35)' };
  if (theme.dark) return {};
  const y = strength === 2 ? 12 : 5, blur = strength === 2 ? 26 : 14, opacity = strength === 2 ? 0.12 : 0.05;
  return { shadowColor: theme.shadow, shadowOpacity: opacity, shadowRadius: blur / 2, shadowOffset: { width: 0, height: y / 2 }, elevation: strength === 2 ? 4 : 1 };
}
const press = (pressed: boolean) => ({ transform: [{ scale: pressed ? 0.97 : 1 }], opacity: pressed ? 0.92 : 1 });

/* ───────────── Anéis coloridos dos ícones ───────────── */
export const ringPairs = {
  blueCyan: ['#22D3EE', '#6366F1'],
  indigoCyan: ['#8B5CF6', '#22D3EE'],
  purpleCyan: ['#8B5CF6', '#22D3EE'],
  purpleBlue: ['#8B5CF6', '#22D3EE'],
  purplePink: ['#8B5CF6', '#EC4899'],
  pinkPurple: ['#8B5CF6', '#EC4899'],
  pinkOrange: ['#EC4899', '#F97316'],
  amberOrange: ['#FBBF24', '#F97316'],
  orangeYellow: ['#FBBF24', '#F97316'],
  amberPink: ['#FBBF24', '#EC4899'],
  greenCyan: ['#84E34B', '#22D3EE'],
  greenTeal: ['#22C55E', '#2DD4BF'],
  limeOrange: ['#A3E635', '#F59E0B'],
} as const;
export type RingName = keyof typeof ringPairs;
export type RingColors = readonly [string, string];

const RING_BY_TONE: Record<string, RingColors> = {
  '#00C4E0': ringPairs.blueCyan,
  '#984DFF': ringPairs.purpleCyan,
  '#FFC93C': ringPairs.amberOrange,
  '#76E043': ringPairs.greenCyan,
  '#91C4FF': ringPairs.blueCyan,
  '#C5A5F6': ringPairs.purpleBlue,
  '#89D9AE': ringPairs.greenCyan,
  '#F5D76C': ringPairs.amberOrange,
  '#FFB27C': ringPairs.amberPink,
  '#6FDDEB': ringPairs.greenCyan,
  '#0E5F6B': ringPairs.greenCyan,
  '#8FE3EE': ringPairs.greenCyan,
  '#B596F7': ringPairs.purplePink,
  '#4B2BA8': ringPairs.purplePink,
  '#CDB8FF': ringPairs.purplePink,
  '#8FDE8C': ringPairs.greenCyan,
  '#2F6B3A': ringPairs.greenCyan,
  '#9FE3A0': ringPairs.greenCyan,
  '#FFC27A': ringPairs.amberOrange,
  '#7A4A12': ringPairs.amberOrange,
  '#FFD08A': ringPairs.amberOrange,
  '#FFBC42': ringPairs.amberOrange,
  '#F6B64F': ringPairs.amberOrange,
  '#FFC66B': ringPairs.amberOrange,
};
function ringForTone(tone?: string): RingColors {
  if (!tone) return ringPairs.purpleCyan;
  return RING_BY_TONE[tone.toUpperCase()] ?? ringPairs.purpleCyan;
}

/** Ícone dentro de um anel em degradê (o detalhe vitral da nova identidade). */
export function RingIcon({ name, ring = 'blueCyan', colors, size = 46, iconSize }: { name: IconName; ring?: RingName; colors?: RingColors; size?: number; iconSize?: number }) {
  const { theme } = usePrefs();
  const [from, to] = colors ?? ringPairs[ring];
  const angle = from === '#22D3EE' ? 140 : to === '#22D3EE' && from === '#8B5CF6' ? 160 : from === '#FBBF24' && to === '#EC4899' ? 170 : 150;
  return <View aria-hidden style={[{ width: size, height: size, borderRadius: size / 2, padding: 3 }, gradient(`${from} 10%`, `${to} 90%`, angle)]}>
    <View style={{ flex: 1, borderRadius: size / 2, backgroundColor: theme.dark ? '#130A20' : theme.surface, alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name={name} size={iconSize ?? 18} color={theme.ringInk} />
    </View>
  </View>;
}

/* ───────────── Primitivas ───────────── */
export function Icon({ name, size = 22, color }: { name: IconName; size?: number; color?: string }) {
  const { theme } = usePrefs();
  return <Ionicons name={name} size={size} color={color ?? theme.accent} accessible={false} accessibilityElementsHidden importantForAccessibility="no" aria-hidden />;
}
export function Copy({ children, size = 15, muted, bold, color, lines, center, italic, serif, style }: { children: ReactNode; size?: number; muted?: boolean; bold?: boolean; color?: string; lines?: number; center?: boolean; italic?: boolean; serif?: boolean; style?: StyleProp<TextStyle> }) {
  const { theme } = usePrefs();
  return <Text numberOfLines={lines} style={[{ color: color ?? (muted ? theme.muted : theme.text), fontSize: size, lineHeight: Math.round(size * 1.5), fontFamily: serif ? fonts.serif : fonts.sans, fontWeight: bold ? '700' : '400', ...(center ? { textAlign: 'center' as const } : null), ...(italic ? { fontStyle: 'italic' as const } : null) }, style]}>{children}</Text>;
}
/** Título serifado de impacto, como as manchetes do app. */
export function Display({ children, size = 30, color, dot }: { children: ReactNode; size?: number; color?: string; dot?: string }) {
  const { theme } = usePrefs();
  return <Text style={{ color: color ?? theme.text, fontSize: size, lineHeight: Math.round(size * 1.14), fontFamily: fonts.serif, fontWeight: '700', letterSpacing: -size * 0.012 }}>{children}{!!dot && <Text style={{ color: dot }}>.</Text>}</Text>;
}
/** Sobretítulo em caixa-alta espaçada, dourado por padrão. */
export function Kicker({ children, color, center, style }: { children: ReactNode; color?: string; center?: boolean; style?: StyleProp<TextStyle> }) {
  const { theme } = usePrefs();
  const tone = color ?? theme.goldText;
  return <Text style={[{ color: tone, fontSize: 11.52, lineHeight: 16, fontFamily: fonts.sans, fontWeight: '400', letterSpacing: 3.92, textTransform: 'uppercase' }, center && { textAlign: 'center' }, style]}>{children}</Text>;
}
/** Entrada suave (fade + subida). Respeita "reduzir movimento" do sistema. */
export function Reveal({ children, delay = 0, style, compact = false }: { children: ReactNode; delay?: number; style?: ViewStyle; compact?: boolean }) {
  const progress = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled().catch(() => true).then((reduce) => {
      if (!alive || reduce) return;
      progress.setValue(0);
      Animated.timing(progress, { toValue: 1, duration: compact ? 150 : 230, delay: Math.min(delay, 70), easing: Easing.out(Easing.cubic), isInteraction: false, useNativeDriver: Platform.OS !== 'web' }).start();
    });
    return () => { alive = false; progress.stopAnimation(); };
  }, [delay, progress, compact]);
  const range = [0, 1];
  return <Animated.View style={[style, {
    opacity: progress.interpolate({ inputRange: range, outputRange: [compact ? 0.8 : 0.65, 1] }),
    transform: [{ translateY: progress.interpolate({ inputRange: range, outputRange: [compact ? 3 : 7, 0] }) }],
  }]}>{children}</Animated.View>;
}
/** Título de seção centralizado entre filetes finos, como nas referências. */
export function SectionHeading({ title, kicker, action, onAction }: { title: string; kicker?: string; action?: string; onAction?: () => void; dot?: string }) {
  const { theme } = usePrefs();
  const heading = <Text accessibilityRole="header" style={{ color: theme.text, fontSize: 22, lineHeight: 28, fontFamily: fonts.serif, fontWeight: '600', textAlign: 'center', flexShrink: 1 }}>{title}</Text>;
  return <View style={{ gap: 6, alignItems: 'center', width: '100%', paddingTop: 4 }}>
    {!!kicker && <Kicker center>{kicker}</Kicker>}
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, width: '100%' }}>
      <View style={{ flex: 1, height: 1, backgroundColor: theme.cardBorder }} />
      {heading}
      <View style={{ flex: 1, height: 1, backgroundColor: theme.cardBorder }} />
    </View>
    {!!action && !!onAction && <Pressable accessibilityRole="button" accessibilityLabel={action} onPress={onAction} hitSlop={8} style={({ pressed }) => [{ minHeight: 36, flexDirection: 'row', alignItems: 'center', gap: 5 }, press(pressed)]}>
      <Copy bold size={13.5} color={theme.goldText}>{action}</Copy><Ionicons name="arrow-forward" size={15} color={theme.goldText} />
    </Pressable>}
  </View>;
}

/* ───────────── Fundos por tela ───────────── */
export type ScreenVariant = 'home' | 'prayer' | 'agenda' | 'pocket' | 'more' | 'settings' | 'credits' | 'news';
const glows = {
  lilac: ['#E6D5FC', '#351666'], blue: ['#D9E3FB', '#1D2059'],
  green: ['#DAF1DD', '#012115'], amber: ['#FCE9C6', '#472400'],
} as const;
const screenGlow: Record<ScreenVariant, keyof typeof glows> = {
  home: 'lilac', more: 'lilac', settings: 'lilac', prayer: 'blue',
  news: 'blue', agenda: 'green', pocket: 'amber', credits: 'amber',
};
const TONE_VARIANT: Record<MemberTone, ScreenVariant> = { cyan: 'more', purple: 'prayer', lime: 'agenda', amber: 'pocket' };

function Backdrop({ theme, variant }: { theme: Theme; variant: ScreenVariant }) {
  const color = glows[screenGlow[variant]][theme.dark ? 1 : 0];
  const glow = Platform.OS === 'web'
    ? { backgroundImage: `radial-gradient(130% 540px at 50% 170px, ${color} 0%, transparent 74%)` } as ViewStyle
    : gradient(color, 'transparent', 180);
  return <View pointerEvents="none" aria-hidden style={[StyleSheet.absoluteFill, glow]} />;
}

export const InstallSlot = createContext<ReactNode>(null);
export function Screen({ title, subtitle, children, back = false, admin = false, settings = false, hideNotifications = false, tone, tabbed = false, variant, titleSize, subtitleSize }: { title?: string; subtitle?: string; children: ReactNode; back?: boolean; admin?: boolean; settings?: boolean; hideNotifications?: boolean; tone?: MemberTone; tabbed?: boolean; hero?: { kicker: string; icon: IconName; color?: TileColor }; variant?: ScreenVariant; titleSize?: number; subtitleSize?: number }) {
  const install = useContext(InstallSlot);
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
  const screenVariant = variant ?? (tone ? TONE_VARIANT[tone] : admin ? 'more' : 'home');
  const headingSize = titleSize ?? ((title?.length ?? 0) >= 13 ? 36 : 40);
  const subSize = subtitleSize ?? 17;
  return <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: theme.dark ? '#0C0716' : '#FAF5ED' }}>
    <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1 }}>
      <Backdrop theme={theme} variant={screenVariant} />
      <View style={styles.header}>
      {back && <Pressable accessibilityRole="button" accessibilityLabel="Voltar" hitSlop={8} onPress={() => router.canGoBack() ? router.back() : router.replace('/')} style={({ pressed }) => [styles.backButton, press(pressed)]}>
        <Arrow back color={theme.goldText} />
      </Pressable>}
      <Pressable accessibilityRole="link" accessibilityLabel="Hope App, início" onPress={() => router.navigate('/')} style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={styles.headerLogoTile}><Image source={headerLogo} accessible={false} resizeMode="cover" style={{ width: 40, height: 40, transform: [{ scale: 1.7 }] }} /></View>
        <Text ref={title ? undefined : pageHeading} {...(!title ? webHeading : {})} numberOfLines={1} style={[styles.headerTitle, { color: theme.text }]}>Hope App</Text>
      </Pressable>
      {!admin && !back && <Action quiet icon="sunny-outline" label={theme.dark ? 'Ativar modo claro' : 'Ativar modo escuro'} disabled={!prefsReady} onPress={() => update((p) => ({ ...p, mode: p.mode === 'dark' ? 'light' : 'dark' }))} />}
      {!admin && !hideNotifications && <Action quiet icon="notifications-outline" label="Notificações" onPress={() => router.push('/conteudo/notificacoes')} />}
      {settings && <Action quiet icon="settings-outline" label="Configurações" onPress={() => router.push('/configuracoes')} />}
    </View>
      <View style={[styles.content, { paddingBottom: tabbed ? 128 : 56 }]}>
        {!!title && <View style={{ paddingTop: 10, paddingBottom: 18, alignItems: 'center' }}>
          <Text ref={pageHeading} {...webHeading} accessibilityRole="header" style={{ color: theme.text, fontSize: headingSize, lineHeight: Math.round(headingSize * 1.05), fontFamily: fonts.serif, fontWeight: '600', textAlign: 'center' }}>{title}</Text>
          {!!subtitle && <Text style={{ marginTop: -4, color: theme.muted, fontSize: subSize, lineHeight: Math.round(subSize * 1.375), fontFamily: fonts.serif, fontStyle: 'italic', fontWeight: '500', textAlign: 'center' }}>{subtitle}</Text>}
        </View>}
        {!admin && install}
        <Reveal style={{ gap: 20 }}>{children}</Reveal>
      </View>
    </ScrollView>
  </SafeAreaView>;
}

/** Selo de data em degradê âmbar. */
export function DateBadge({ date, size = 'md' }: { date: Date; size?: 'sm' | 'md' }) {
  const small = size === 'sm';
  const [from, to] = brandDates.amber;
  return <View aria-hidden style={[styles.dateBadge, { minWidth: small ? 48 : 64, paddingVertical: small ? 6 : 8, borderRadius: small ? 14 : 18, backgroundColor: from }, gradient(from, to, 135)]}>
    <Text style={{ color: '#2A1250', fontSize: small ? 10 : 12, lineHeight: small ? 13 : 15, fontFamily: fonts.sans, fontWeight: '800', letterSpacing: small ? 0.5 : 0.2 }}>{date.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '').toUpperCase()}</Text>
    <Text style={{ color: '#2A1250', fontSize: small ? 21 : 30, lineHeight: small ? 23 : 32, fontFamily: fonts.serif, fontWeight: '700', letterSpacing: -0.4 }}>{date.getDate()}</Text>
  </View>;
}

/** Cabeçalho de destaque em degradê profundo, usado no painel administrativo. */
export function PageHero({ title, subtitle, kicker, icon, color = 'purple', dot: _dot, headingRef, webHeading, children, style }: { title: string; subtitle?: string; kicker?: string; icon: IconName; color?: TileColor; dot?: string; headingRef?: RefObject<ComponentRef<typeof Text> | null>; webHeading?: { tabIndex?: number }; children?: ReactNode; style?: ViewStyle }) {
  const { theme } = usePrefs();
  const [from, to] = tilePalettes[color];
  return <View style={[styles.pageHero, { backgroundColor: from, borderColor: theme.dark ? 'rgba(231, 198, 139, 0.42)' : '#3A2069' }, gradient(from, to, 145), lift(theme, 2), style]}>
    <View pointerEvents="none" aria-hidden style={styles.heroGlowAmber} />
    <View pointerEvents="none" aria-hidden style={styles.heroGlowCyan} />
    <View pointerEvents="none" aria-hidden style={styles.heroIcon}><Ionicons name={icon} size={124} color="#FFFFFF" /></View>
    <View style={{ gap: 5, maxWidth: '84%' }}>
      {!!kicker && <Kicker color="#E7C68B">{kicker}</Kicker>}
      <Text ref={headingRef} {...webHeading} accessibilityRole="header" style={{ color: '#FFFFFF', fontSize: 28, lineHeight: 34, fontFamily: fonts.serif, fontWeight: '700', letterSpacing: -0.3 }}>{title}</Text>
      {!!subtitle && <Text style={{ color: '#EDE4F8', fontSize: 15, lineHeight: 22, fontFamily: fonts.serif, fontStyle: 'italic' }}>{subtitle}</Text>}
    </View>
    {children}
  </View>;
}

/* ───────────── Cartões, grupos e linhas ───────────── */
type LayoutMode = 'group' | 'plain' | 'card';
const LayoutContext = createContext<LayoutMode | null>(null);
const RowPadding = createContext<number | undefined>(undefined);

/** Fundo dos cartões e grupos: branco no claro; vidro translúcido no escuro para deixar o brilho do fundo atravessar. */
export const cardSurface = (theme: Theme) => theme.dark ? 'rgba(28,20,45,0.6)' : theme.surface;

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { theme } = usePrefs();
  return <LayoutContext.Provider value="card">
    <View style={[styles.card, { backgroundColor: cardSurface(theme), borderColor: theme.cardBorder }, lift(theme), style as ViewStyle]}>{children}</View>
  </LayoutContext.Provider>;
}

/** Cartão que agrupa linhas com divisórias finas entre elas. `plain` remove o fundo e a borda externa. */
export function Group({ children, plain = false, style, rowPadding }: { children: ReactNode; plain?: boolean; style?: StyleProp<ViewStyle>; rowPadding?: number }) {
  const { theme } = usePrefs();
  const items = Children.toArray(children);
  const divider = (key: number) => <View key={`divider-${key}`} style={[styles.groupDivider, !plain && styles.groupDividerInset, { backgroundColor: theme.divider }]} />;
  const body: ReactNode[] = [];
  items.forEach((child, index) => {
    if (index > 0) body.push(divider(index));
    body.push(<Fragment key={`item-${index}`}>{child}</Fragment>);
  });
  return <LayoutContext.Provider value={plain ? 'plain' : 'group'}>
    <RowPadding.Provider value={rowPadding}>
      {plain ? <View style={style}>{body}</View> : <View style={[styles.group, { backgroundColor: cardSurface(theme), borderColor: theme.cardBorder }, lift(theme), style]}>{body}</View>}
    </RowPadding.Provider>
  </LayoutContext.Provider>;
}

export function Action({ icon, label, onPress, disabled = false, quiet = false }: { icon: IconName; label: string; onPress: () => void; disabled?: boolean; quiet?: boolean }) {
  const { theme } = usePrefs();
  return <Pressable style={({ pressed }) => [styles.action, { borderColor: theme.headerRing, backgroundColor: pressed ? theme.soft : quiet ? 'transparent' : theme.surface, opacity: disabled ? 0.5 : 1 }]} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}>
    <Ionicons name={icon} size={20} color={theme.goldText} />
  </Pressable>;
}

export function Button({ label, onPress, icon, variant = 'primary', busy, disabled, tone }: { label: string; onPress: () => void; icon?: IconName; variant?: 'primary' | 'secondary' | 'green' | 'danger' | 'gold'; busy?: boolean; disabled?: boolean; tone?: MemberTone }) {
  const { theme } = usePrefs();
  const isGold = variant === 'primary' || variant === 'gold';
  const outline = variant === 'secondary';
  const bg = isGold ? '#EFD08C' : variant === 'green' ? theme.green : variant === 'danger' ? theme.red : 'transparent';
  const fg = isGold ? theme.onGold : tone ? '#1F1631' : outline ? theme.text : theme.onAccent;
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled: !!(busy || disabled), busy }} disabled={busy || disabled} onPress={onPress} style={({ pressed }) => [styles.button, { backgroundColor: tone ? memberTones[tone].bright : bg, borderWidth: outline ? 1 : 0, borderColor: theme.cardBorder }, isGold && goldGradient(), isGold && lift(theme), { ...press(pressed), opacity: busy || disabled ? 0.55 : pressed ? 0.92 : 1 }]}>
    {busy ? <ActivityIndicator color={fg} /> : icon && <Ionicons name={icon} size={18} color={fg} />}<Text style={{ color: fg, fontFamily: fonts.sans, fontSize: 15.5, fontWeight: '700' }}>{label}</Text>
  </Pressable>;
}
/** Botão-pílula dourado para dentro de cards de destaque. */
export function Pill({ label, icon }: { label: string; light?: boolean; icon?: IconName }) {
  const { theme } = usePrefs();
  const fg = theme.onGold;
  return <View aria-hidden style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 7, borderRadius: radius.pill, paddingVertical: 11, paddingHorizontal: 22, backgroundColor: '#EFD08C', ...goldGradient(100) }}>
    <Text style={{ color: fg, fontFamily: fonts.sans, fontSize: 14.5, fontWeight: '700' }}>{label}</Text>{!!icon && <Ionicons name={icon} size={14} color={fg} />}
  </View>;
}
/** Card de destaque em degradê profundo da marca. */
export function FeatureTile({ title, subtitle, icon, color = 'purple', cta = 'Explorar', onPress, tall = false, kicker }: { title: string; subtitle?: string; icon: IconName; color?: TileColor; cta?: string; onPress: () => void; tall?: boolean; kicker?: string }) {
  const [from, to] = tilePalettes[color];
  const titleSize = tall ? 28 : title.length >= 12 ? 20 : title.length >= 11 ? 21 : 23;
  const fitOneLine = !tall && !title.trim().includes(' ');
  return <Pressable accessibilityRole="button" accessibilityLabel={[title, subtitle].filter(Boolean).join('. ')} onPress={onPress}
    style={({ pressed }) => [{ flexGrow: 1, flexBasis: tall ? '100%' : '47%', minHeight: tall ? 188 : 176, borderRadius: radius.card, padding: 18, overflow: 'hidden', justifyContent: 'space-between', backgroundColor: from, borderWidth: 1, borderColor: 'rgba(231, 198, 139, 0.35)' }, gradient(from, to, 145), press(pressed)]}>
    <View pointerEvents="none" aria-hidden style={[StyleSheet.absoluteFill, gradient('rgba(255,255,255,0.16)', 'rgba(255,255,255,0)', 165)]} />
    <View pointerEvents="none" aria-hidden style={{ position: 'absolute', width: 150, height: 150, borderRadius: 75, backgroundColor: 'rgba(255,255,255,0.10)', right: -52, top: -64 }} />
    <View pointerEvents="none" aria-hidden style={styles.hairline} />
    <View aria-hidden pointerEvents="none" style={{ position: 'absolute', right: -14, bottom: -18, transform: [{ rotate: '-12deg' }], opacity: 0.16 }}><Ionicons name={icon} size={tall ? 150 : 118} color="#FFFFFF" /></View>
    <View style={{ gap: 8 }}>
      {!!kicker && <Kicker color="#E7C68B">{kicker}</Kicker>}
      <Text numberOfLines={fitOneLine ? 1 : undefined} adjustsFontSizeToFit={fitOneLine || undefined} minimumFontScale={fitOneLine ? 0.75 : undefined} style={{ color: '#FFFFFF', fontSize: titleSize, lineHeight: tall ? 32 : titleSize + 4, fontFamily: fonts.serif, fontWeight: '700', letterSpacing: -0.3, maxWidth: tall ? '72%' : '100%' }}>{title}</Text>
      {!!subtitle && <Text numberOfLines={2} style={{ color: '#F8F2FF', fontSize: 13, lineHeight: 18, fontFamily: fonts.sans, maxWidth: tall ? '68%' : '92%' }}>{subtitle}</Text>}
    </View>
    <Pill label={cta} />
  </Pressable>;
}
export function TileGrid({ children }: { children: ReactNode }) {
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>{children}</View>;
}

export function Row({ title, subtitle, meta, icon, tone, ring, onPress, trailing, tag, arrow = 'forward', style }: { title: string; subtitle?: string; meta?: string; icon?: IconName; tone?: string; ring?: RingName; onPress?: () => void; trailing?: ReactNode; tag?: string; arrow?: 'forward' | 'chevron'; style?: StyleProp<ViewStyle> }) {
  const { theme } = usePrefs();
  const layout = useContext(LayoutContext);
  const padding = useContext(RowPadding);
  const containerStyle: StyleProp<ViewStyle> = layout === 'group'
    ? [styles.rowInGroup, padding !== undefined && { paddingVertical: padding }]
    : layout === 'plain'
      ? styles.rowInPlain
      : layout === 'card'
        ? styles.rowInCard
        : [styles.rowStandalone, { borderColor: theme.divider }];
  const inner = <>
    {!!icon && <RingIcon name={icon} colors={ring ? ringPairs[ring] : ringForTone(tone)} size={46} />}
    <View style={{ flex: 1, gap: 2 }}>
      {!!tag && <Text style={{ color: theme.goldText, fontSize: 12, lineHeight: 16, fontFamily: fonts.sans, fontWeight: '700', letterSpacing: 0.2, marginBottom: 1 }}>{tag}</Text>}
      <Text style={{ color: theme.text, fontSize: 19.5, lineHeight: 24.4, fontFamily: fonts.serif, fontWeight: '600' }}>{title}</Text>
      {!!subtitle && <Copy muted size={12.5} style={{ lineHeight: 17.2 }}>{subtitle}</Copy>}
      {!!meta && <Copy muted size={12.5} style={{ lineHeight: 17.2 }}>{meta}</Copy>}
    </View>
    {trailing ?? (onPress ? <Arrow color={theme.goldText} chevron={arrow === 'chevron'} /> : undefined)}
  </>;
  return onPress
    ? <Pressable accessibilityRole="button" accessibilityLabel={[title, subtitle].filter(Boolean).join('. ')} onPress={onPress} style={({ pressed }) => [containerStyle, style, press(pressed)]}>{inner}</Pressable>
    : <View style={[containerStyle, style]}>{inner}</View>;
}

export function Input({ label, ...props }: TextInputProps & { label: string }) {
  const { theme } = usePrefs();
  return <View style={{ gap: 6 }}><Text style={{ color: theme.text, fontFamily: fonts.sans, fontSize: 13, fontWeight: '600' }}>{label}</Text><TextInput accessibilityLabel={label} placeholderTextColor={theme.muted} {...props} style={[styles.input, { color: theme.text, backgroundColor: theme.dark ? 'rgba(255,255,255,0.04)' : '#FFFFFF', borderColor: theme.cardBorder }, props.multiline && { minHeight: 116, textAlignVertical: 'top' }, props.style]} /></View>;
}
export function Chips({ values, current, select }: { values: string[]; current: string; select: (s: string) => void }) {
  const { theme } = usePrefs();
  return <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>{values.map((value) => {
    const active = value === current;
    return <Pressable key={value} accessibilityRole="button" accessibilityLabel={active ? `${value}, selecionado` : value} accessibilityState={{ selected: active }} onPress={() => select(value)} style={({ pressed }) => [styles.chip, { backgroundColor: active ? '#EFD08C' : 'transparent', borderColor: active ? '#D9B36A' : theme.cardBorder }, active && goldGradient(), press(pressed)]}>
      <Text style={{ color: active ? theme.onGold : theme.text, fontFamily: fonts.sans, fontSize: 13, fontWeight: active ? '700' : '500' }}>{value}</Text>
    </Pressable>;
  })}</View>;
}
export function Feedback({ loading, error, retry, empty, emptyTitle, emptyIcon = 'layers-outline', emptyRing = 'amberPink', plain = false }: { loading?: boolean; error?: unknown; retry?: () => void; empty?: string; emptyTitle?: string; emptyIcon?: IconName; emptyRing?: RingName; plain?: boolean }) {
  const { theme } = usePrefs();
  if (loading) return <Card style={{ alignItems: 'center', paddingVertical: 26 }}><ActivityIndicator accessibilityLabel="Carregando" color={theme.goldText} /></Card>;
  if (error) return <Card><Text style={{ color: theme.text, fontFamily: fonts.serif, fontWeight: '700', fontSize: 20 }}>Não foi possível carregar</Text><Copy muted>{error instanceof Error ? error.message : 'Tente novamente mais tarde.'}</Copy>{retry && <Button variant="secondary" label="Tentar novamente" onPress={retry} />}</Card>;
  if (!empty) return null;
  if (plain) return <Copy muted center size={15.5}>{empty}</Copy>;
  return <Card style={{ alignItems: 'center', paddingTop: 48, paddingBottom: 52, paddingHorizontal: 24, gap: 10 }}>
    <RingIcon name={emptyIcon} ring={emptyRing} size={88} iconSize={28} />
    {!!emptyTitle && <Text style={{ color: theme.text, fontFamily: fonts.serif, fontWeight: '600', fontSize: 25, lineHeight: 31, textAlign: 'center', marginTop: 10 }}>{emptyTitle}</Text>}
    <Copy muted center size={14}>{empty}</Copy>
  </Card>;
}

export const styles = StyleSheet.create({
  header: { width: '100%', maxWidth: 480, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingTop: 20, gap: 12 },
  backButton: { width: 36, height: 44, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flexShrink: 1, fontSize: 21, lineHeight: 31, fontFamily: fonts.serif, fontWeight: '600', letterSpacing: 0.84 },
  headerLogoTile: { width: 40, height: 40, borderRadius: 10, backgroundColor: '#000000', overflow: 'hidden' },
  content: { paddingHorizontal: 20, width: '100%', alignSelf: 'center', maxWidth: 480 },
  card: { borderWidth: 1, borderRadius: radius.card, padding: 20, gap: 12 },
  group: { borderWidth: 1, borderRadius: radius.card, overflow: 'hidden' },
  groupDivider: { height: StyleSheet.hairlineWidth, minHeight: 1, opacity: 0.9 },
  groupDividerInset: { marginHorizontal: 17 },
  rowInGroup: { paddingHorizontal: 17, paddingVertical: 11, flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 68 },
  rowInPlain: { paddingHorizontal: 0, paddingVertical: 13, flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 72 },
  rowInCard: { paddingHorizontal: 0, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52 },
  rowStandalone: { borderBottomWidth: 1, paddingHorizontal: 0, paddingVertical: 13, flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 72 },
  action: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  dateBadge: { alignItems: 'center' },
  pageHero: { position: 'relative', borderWidth: 1, borderRadius: radius.card, padding: 20, gap: 10, overflow: 'hidden' },
  heroGlowAmber: { position: 'absolute', width: 190, height: 190, borderRadius: 95, backgroundColor: 'rgba(231, 198, 139, 0.16)', right: -66, top: -100 },
  heroGlowCyan: { position: 'absolute', width: 170, height: 170, borderRadius: 85, backgroundColor: 'rgba(80, 205, 213, 0.12)', left: -80, bottom: -104 },
  heroIcon: { position: 'absolute', right: -12, bottom: -26, transform: [{ rotate: '-10deg' }], opacity: 0.14 },
  hairline: { position: 'absolute', left: 18, right: 18, top: 0, height: 1, backgroundColor: 'rgba(255, 255, 255, 0.22)' },
  button: { flexDirection: 'row', minHeight: 48, paddingVertical: 12, paddingHorizontal: 24, gap: 8, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill },
  input: { minHeight: 52, borderRadius: radius.input, borderWidth: 1, padding: 14, fontSize: 15, fontFamily: fonts.sans },
  chip: { paddingHorizontal: 16, paddingVertical: 8, minHeight: 42, justifyContent: 'center', borderRadius: radius.pill, borderWidth: 1 },
});
