import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, type ComponentProps, type ComponentRef, type ReactNode, type RefObject } from 'react';
import { AccessibilityInfo, ActivityIndicator, Animated, Easing, Image, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { usePrefs, type Theme } from './state';
import { router } from './navigation';
import { memberTones, type MemberTone } from './member-tones';
import { brandDates, brandTiles } from './brand-theme';

export type IconName = ComponentProps<typeof Ionicons>['name'];
export const logo = require('../assets/logo hope.png');
const headerLogoDark = require('../assets/hope-header.png');
const headerLogoLight = require('../assets/hope-header-light.png');

/* ───────────── Cores da Logo, edição sóbria ───────────── */
export const radius = { card: 24, row: 20, input: 16, pill: 999, tile: 28 } as const;
/** Cards de destaque em degradês profundos das cores da marca. */
export const tilePalettes = brandTiles;
export type TileColor = keyof typeof tilePalettes;

/** Filete de marca no topo da barra: ciano → violeta → âmbar. */
const BRAND_BAR = Platform.OS === 'web'
  ? { backgroundImage: 'linear-gradient(90deg, #50CDD5 0%, #9C56B4 52%, #F6B64F 100%)' }
  : { experimental_backgroundImage: 'linear-gradient(90deg, #50CDD5 0%, #9C56B4 52%, #F6B64F 100%)' };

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
export function Copy({ children, size = 15, muted, bold, color, lines, center }: { children: ReactNode; size?: number; muted?: boolean; bold?: boolean; color?: string; lines?: number; center?: boolean }) {
  const { theme } = usePrefs();
  return <Text numberOfLines={lines} style={{ color: color ?? (muted ? theme.muted : theme.text), fontSize: size, lineHeight: Math.round(size * 1.4), fontWeight: bold ? '700' : '400', ...(center ? { textAlign: 'center' } : null) }}>{children}</Text>;
}
/** Título de impacto: peso máximo, entrelinha apertada, como as manchetes do app oficial. */
export function Display({ children, size = 30, color, dot }: { children: ReactNode; size?: number; color?: string; dot?: string }) {
  const { theme } = usePrefs();
  return <Text style={{ color: color ?? theme.text, fontSize: size, lineHeight: Math.round(size * 1.08), fontWeight: '900', letterSpacing: -size * 0.03 }}>{children}{!!dot && <Text style={{ color: dot }}>.</Text>}</Text>;
}
/** Sobretítulo com um pequeno traço na cor de destaque: detalhe editorial da identidade do app. */
export function Kicker({ children, color }: { children: ReactNode; color?: string }) {
  const { theme } = usePrefs();
  const tone = color ?? theme.accent;
  return <View style={{ flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 7, maxWidth: '100%' }}>
    <View aria-hidden style={{ width: 14, height: 2.5, borderRadius: 2, backgroundColor: tone }} />
    <Text style={{ color: tone, fontSize: 11, lineHeight: 15, fontWeight: '800', letterSpacing: 2.1, textTransform: 'uppercase', flexShrink: 1 }}>{children}</Text>
  </View>;
}
/** Entrada suave (fade + subida). Respeita "reduzir movimento" do sistema. */
export function Reveal({ children, delay = 0, style }: { children: ReactNode; delay?: number; style?: ViewStyle }) {
  const progress = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled().catch(() => false).then((reduce) => {
      if (!alive) return;
      if (reduce) { progress.setValue(1); return; }
      Animated.timing(progress, { toValue: 1, duration: 420, delay, easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== 'web' }).start();
    });
    return () => { alive = false; };
  }, [delay, progress]);
  return <Animated.View style={[style, { opacity: progress, transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }] }]}>{children}</Animated.View>;
}
export function SectionHeading({ title, kicker, action, onAction, dot }: { title: string; kicker?: string; action?: string; onAction?: () => void; dot?: string }) {
  const { theme } = usePrefs();
  return <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12, paddingTop: 6 }}>
    <View style={{ flex: 1, gap: 4 }}>
      {!!kicker && <Kicker>{kicker}</Kicker>}
      <Text accessibilityRole="header" style={{ color: theme.text, fontSize: 24, lineHeight: 28, fontWeight: '900', letterSpacing: -0.7 }}>{title}{!!dot && <Text style={{ color: dot }}>.</Text>}</Text>
    </View>
    {!!action && !!onAction && <Pressable accessibilityRole="button" accessibilityLabel={action} onPress={onAction} hitSlop={8} style={({ pressed }) => [{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 4 }, press(pressed)]}>
      <Copy bold size={14} color={theme.accent}>{action}</Copy><Icon name="arrow-forward" size={15} />
    </Pressable>}
  </View>;
}

/* ───────────── Fundo e telas ───────────── */
function Backdrop({ theme }: { theme: Theme }) {
  const glows = theme.dark
    ? 'radial-gradient(ellipse 560px 420px at 100% -60px, rgba(156, 86, 180, 0.30) 0%, transparent 70%), radial-gradient(ellipse 440px 360px at -80px 260px, rgba(246, 182, 79, 0.10) 0%, transparent 72%), radial-gradient(ellipse 520px 420px at 100% 92%, rgba(80, 205, 213, 0.08) 0%, transparent 70%)'
    : 'radial-gradient(ellipse 560px 420px at 100% -60px, rgba(156, 86, 180, 0.15) 0%, transparent 70%), radial-gradient(ellipse 440px 360px at -80px 260px, rgba(246, 182, 79, 0.17) 0%, transparent 72%), radial-gradient(ellipse 520px 420px at 100% 92%, rgba(80, 205, 213, 0.11) 0%, transparent 70%)';
  return <View pointerEvents="none" aria-hidden style={[StyleSheet.absoluteFill, { alignItems: 'center', overflow: 'hidden' }]}>
    <View style={{ width: '100%', maxWidth: 680, flex: 1, overflow: 'hidden' }}>
      {Platform.OS === 'web'
        ? <View style={[StyleSheet.absoluteFill, { backgroundImage: glows } as unknown as ViewStyle]} />
        : <>
          <View style={{ position: 'absolute', width: 320, height: 320, borderRadius: 160, backgroundColor: '#9C56B4', top: -140, right: -110, opacity: theme.dark ? 0.16 : 0.09 }} />
          <View style={{ position: 'absolute', width: 260, height: 260, borderRadius: 130, backgroundColor: '#F6B64F', top: 240, left: -130, opacity: theme.dark ? 0.08 : 0.10 }} />
          <View style={{ position: 'absolute', width: 280, height: 280, borderRadius: 140, backgroundColor: '#50CDD5', bottom: 120, right: -130, opacity: theme.dark ? 0.06 : 0.07 }} />
        </>}
    </View>
  </View>;
}

/** Selo de data em degradê âmbar: o detalhe que dá vida a eventos, ocasiões e resumos. */
export function DateBadge({ date, size = 'md' }: { date: Date; size?: 'sm' | 'md' }) {
  const small = size === 'sm';
  const [from, to] = brandDates.amber;
  return <View aria-hidden style={[styles.dateBadge, { minWidth: small ? 48 : 64, paddingVertical: small ? 6 : 8, borderRadius: small ? 14 : 18, backgroundColor: from }, gradient(from, to)]}>
    <Text style={{ color: '#2A1250', fontSize: small ? 10 : 12, lineHeight: small ? 13 : 15, fontWeight: '800', letterSpacing: small ? 0.5 : 0.2 }}>{date.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '').toUpperCase()}</Text>
    <Text style={{ color: '#2A1250', fontSize: small ? 21 : 30, lineHeight: small ? 23 : 32, fontWeight: '900', letterSpacing: -0.8 }}>{date.getDate()}</Text>
  </View>;
}

/** Cabeçalho de destaque em degradê profundo: mesma linguagem do "Próximo encontro" e dos cards da marca. */
export function PageHero({ title, subtitle, kicker, icon, color = 'purple', dot = '#FFD08A', headingRef, webHeading, children, style }: { title: string; subtitle?: string; kicker?: string; icon: IconName; color?: TileColor; dot?: string; headingRef?: RefObject<ComponentRef<typeof Text> | null>; webHeading?: { tabIndex?: number }; children?: ReactNode; style?: ViewStyle }) {
  const { theme } = usePrefs();
  const [from, to] = tilePalettes[color];
  const large = title.length <= 24;
  return <View style={[styles.pageHero, { backgroundColor: from }, gradient(from, to), lift(theme, 2), style]}>
    <View pointerEvents="none" aria-hidden style={styles.heroGlowAmber} />
    <View pointerEvents="none" aria-hidden style={styles.heroGlowCyan} />
    <View pointerEvents="none" aria-hidden style={styles.hairline} />
    <View pointerEvents="none" aria-hidden style={styles.heroIcon}><Ionicons name={icon} size={132} color="#FFFFFF" /></View>
    <View style={{ gap: 5, maxWidth: '80%' }}>
      {!!kicker && <Kicker color="#FFF2D6">{kicker}</Kicker>}
      <Text ref={headingRef} {...webHeading} accessibilityRole="header" style={{ color: '#FFFFFF', fontSize: large ? 32 : 28, lineHeight: large ? 35 : 31, fontWeight: '900', letterSpacing: large ? -1 : -0.8 }}>{title}<Text style={{ color: dot }}>.</Text></Text>
      {!!subtitle && <Text style={{ color: '#F8F2FF', fontSize: 14, lineHeight: 20, fontWeight: '500' }}>{subtitle}</Text>}
    </View>
    {children}
  </View>;
}

export function Screen({ title, subtitle, children, back = false, admin = false, settings = false, hideNotifications = false, tone, tabbed = false, hero }: { title?: string; subtitle?: string; children: ReactNode; back?: boolean; admin?: boolean; settings?: boolean; hideNotifications?: boolean; tone?: MemberTone; tabbed?: boolean; hero?: { kicker: string; icon: IconName; color?: TileColor } }) {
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
    <Backdrop theme={theme} />
    <View style={styles.header}>
      <View pointerEvents="none" aria-hidden style={[styles.brandBar, BRAND_BAR as unknown as ViewStyle]} />
      {back && <Action quiet icon="arrow-back" label="Voltar" onPress={() => router.canGoBack() ? router.back() : router.replace('/')} />}
      <Image source={theme.dark ? headerLogoDark : headerLogoLight} accessible={false} resizeMode="contain" style={styles.headerLogo} />
      <View style={{ flex: 1, paddingLeft: 6, justifyContent: 'center' }}>
        <Text ref={title ? undefined : pageHeading} {...(!title && webHeading)} accessibilityRole={title ? undefined : 'header'} style={{ color: theme.text, fontSize: 17, lineHeight: 21, fontWeight: '900', letterSpacing: -0.3 }}>Hope App</Text>
        {admin && <Kicker>Administrativo</Kicker>}
      </View>
      {!admin && !back && <Action quiet icon={theme.dark ? 'sunny-outline' : 'moon-outline'} label={theme.dark ? 'Ativar modo claro' : 'Ativar modo escuro'} disabled={!prefsReady} onPress={() => update((p) => ({ ...p, mode: p.mode === 'dark' ? 'light' : 'dark' }))} />}
      {!admin && !hideNotifications && <Action quiet icon="notifications-outline" label="Notificações" onPress={() => router.push('/conteudo/notificacoes')} />}
      {settings && <Action quiet icon="settings-outline" label="Configurações" onPress={() => router.push('/configuracoes')} />}
    </View>
    <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} style={{ flex: 1, zIndex: 1 }} contentContainerStyle={[styles.content, { paddingBottom: tabbed ? 128 : 40 }]}>
      <Reveal style={{ gap: 18 }}>
        {title && (hero
          ? <PageHero title={title} subtitle={subtitle} kicker={hero.kicker} icon={hero.icon} color={hero.color} dot={dotColor} headingRef={pageHeading} webHeading={webHeading} />
          : <View style={{ gap: 6, paddingTop: 4 }}>
            <Text ref={pageHeading} {...webHeading} accessibilityRole="header" style={{ color: theme.text, fontSize: title.length > 24 ? 28 : 36, lineHeight: title.length > 24 ? 32 : 39, fontWeight: '900', letterSpacing: title.length > 24 ? -0.8 : -1.2 }}>{title}<Text style={{ color: dotColor }}>.</Text></Text>
            {subtitle && <Copy size={15} muted>{subtitle}</Copy>}
          </View>)}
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
  const fg = light ? '#2A1250' : '#FFFFFF';
  return <View aria-hidden style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 7, borderRadius: radius.pill, paddingVertical: 9, paddingHorizontal: 15, backgroundColor: light ? '#FFF6E5' : '#1F1631' }}>
    <Text style={{ color: fg, fontSize: 13, fontWeight: '800' }}>{label}</Text><Ionicons name={icon} size={14} color={fg} />
  </View>;
}
/** Card de destaque grande em degradê profundo da marca, com brilho suave e ícone em marca-d'água. */
export function FeatureTile({ title, subtitle, icon, color = 'purple', cta = 'Explorar', onPress, tall = false, kicker }: { title: string; subtitle?: string; icon: IconName; color?: TileColor; cta?: string; onPress: () => void; tall?: boolean; kicker?: string }) {
  const [from, to] = tilePalettes[color];
  const titleSize = tall ? 30 : title.length >= 12 ? 19 : title.length >= 11 ? 21 : 23;
  const fitOneLine = !tall && !title.trim().includes(' ');
  return <Pressable accessibilityRole="button" accessibilityLabel={[title, subtitle].filter(Boolean).join('. ')} onPress={onPress}
    style={({ pressed }) => [{ flexGrow: 1, flexBasis: tall ? '100%' : '47%', minHeight: tall ? 188 : 176, borderRadius: radius.tile, padding: 18, overflow: 'hidden', justifyContent: 'space-between', backgroundColor: from }, gradient(from, to), press(pressed)]}>
    <View pointerEvents="none" aria-hidden style={[StyleSheet.absoluteFill, gradient('rgba(255,255,255,0.16)', 'rgba(255,255,255,0)', 165)]} />
    <View pointerEvents="none" aria-hidden style={{ position: 'absolute', width: 150, height: 150, borderRadius: 75, backgroundColor: 'rgba(255,255,255,0.10)', right: -52, top: -64 }} />
    <View pointerEvents="none" aria-hidden style={styles.hairline} />
    <View aria-hidden pointerEvents="none" style={{ position: 'absolute', right: -14, bottom: -18, transform: [{ rotate: '-12deg' }], opacity: 0.18 }}><Ionicons name={icon} size={tall ? 150 : 118} color="#FFFFFF" /></View>
    <View style={{ gap: 8 }}>
      {!!kicker && <Kicker color="#FFF2D6">{kicker}</Kicker>}
      <Text numberOfLines={fitOneLine ? 1 : undefined} adjustsFontSizeToFit={fitOneLine || undefined} minimumFontScale={fitOneLine ? 0.75 : undefined} style={{ color: '#FFFFFF', fontSize: titleSize, lineHeight: tall ? 32 : titleSize + 2, fontWeight: '900', letterSpacing: -0.8, maxWidth: tall ? '72%' : '100%' }}>{title}</Text>
      {!!subtitle && <Text numberOfLines={2} style={{ color: '#F8F2FF', fontSize: 13, lineHeight: 18, maxWidth: tall ? '68%' : '92%' }}>{subtitle}</Text>}
    </View>
    <Pill label={cta} />
  </Pressable>;
}
export function TileGrid({ children }: { children: ReactNode }) {
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>{children}</View>;
}
export function Row({ title, subtitle, meta, icon, tone, onPress, trailing, tag }: { title: string; subtitle?: string; meta?: string; icon?: IconName; tone?: string; onPress?: () => void; trailing?: ReactNode; tag?: string }) {
  const { theme } = usePrefs();
  const inner = <>{icon && <View style={[styles.badge, { backgroundColor: tone ? `${tone}${theme.dark ? '34' : '49'}` : theme.soft, borderWidth: tone ? 1 : 0, borderColor: tone ? `${tone}88` : 'transparent' }]}><Icon name={icon} color={tone ? (theme.dark ? '#FFFFFF' : '#302147') : theme.accent} size={21} /></View>}<View style={{ flex: 1, gap: 2 }}>{!!tag && <View style={[styles.tag, { backgroundColor: theme.dark ? 'rgba(255, 198, 107, 0.20)' : '#FFF0D2' }]}><Text style={{ color: theme.dark ? theme.pop : '#7A4A12', fontSize: 10, lineHeight: 13, fontWeight: '800', letterSpacing: 0.9, textTransform: 'uppercase' }}>{tag}</Text></View>}<Copy bold size={16}>{title}</Copy>{!!subtitle && <Copy muted size={13} lines={meta ? 2 : undefined}>{subtitle}</Copy>}{!!meta && <Copy muted size={12}>{meta}</Copy>}</View>{trailing ?? (onPress && <View aria-hidden style={{ width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: tone ? `${tone}${theme.dark ? '26' : '22'}` : theme.soft }}><Icon name="chevron-forward" size={15} /></View>)}</>;
  const style = [styles.row, { backgroundColor: theme.surface, borderColor: theme.line }, lift(theme)];
  return onPress ? <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [...style, press(pressed)]}>{inner}</Pressable> : <View style={style}>{inner}</View>;
}
export function Input({ label, ...props }: TextInputProps & { label: string }) {
  const { theme } = usePrefs();
  return <View style={{ gap: 6 }}><Copy size={13} bold>{label}</Copy><TextInput accessibilityLabel={label} placeholderTextColor={theme.muted} {...props} style={[styles.input, { color: theme.text, backgroundColor: theme.bg, borderColor: theme.line }, props.multiline && { minHeight: 116, textAlignVertical: 'top' }, props.style]} /></View>;
}
export function Chips({ values, current, select }: { values: string[]; current: string; select: (s: string) => void }) {
  const { theme } = usePrefs();
  return <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>{values.map((value) => <Pressable key={value} accessibilityRole="button" accessibilityLabel={value === current ? `${value}, selecionado` : value} accessibilityState={{ selected: value === current }} onPress={() => select(value)} style={({ pressed }) => [styles.chip, { backgroundColor: current === value ? theme.accent : theme.surface, borderColor: current === value ? theme.accent : theme.line }, press(pressed)]}><Copy bold size={13} color={current === value ? theme.onAccent : theme.text}>{value}</Copy></Pressable>)}</View>;
}
export function Feedback({ loading, error, retry, empty }: { loading?: boolean; error?: unknown; retry?: () => void; empty?: string }) {
  const { theme } = usePrefs();
  if (loading) return <Card style={{ alignItems: 'center', paddingVertical: 22 }}><ActivityIndicator accessibilityLabel="Carregando" color={theme.accent} /></Card>;
  if (error) return <Card><Copy bold>Não foi possível carregar</Copy><Copy muted>{error instanceof Error ? error.message : 'Tente novamente mais tarde.'}</Copy>{retry && <Button variant="secondary" label="Tentar novamente" onPress={retry} />}</Card>;
  return empty ? <Card style={{ alignItems: 'center', paddingVertical: 22, gap: 10 }}><View aria-hidden style={{ width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.soft }}><Icon name="sparkles-outline" size={22} /></View><Copy muted center>{empty}</Copy></Card> : null;
}
export const styles = StyleSheet.create({
  header: { position: 'relative', minHeight: 64, width: '100%', maxWidth: 680, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 5, gap: 3, zIndex: 2 },
  brandBar: { position: 'absolute', top: 0, left: 16, right: 16, height: 3, borderRadius: 2, backgroundColor: '#9C56B4' },
  headerLogo: { width: 35, height: 40 },
  content: { padding: 16, paddingTop: 6, width: '100%', alignSelf: 'center', maxWidth: 680 },
  card: { borderWidth: 1, borderRadius: radius.card, padding: 18, gap: 12 },
  row: { borderWidth: 1, borderRadius: radius.row, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 68 },
  action: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  badge: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  tag: { alignSelf: 'flex-start', borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 3, marginBottom: 2 },
  dateBadge: { alignItems: 'center' },
  pageHero: { position: 'relative', borderRadius: radius.tile, padding: 20, gap: 10, overflow: 'hidden' },
  heroGlowAmber: { position: 'absolute', width: 190, height: 190, borderRadius: 95, backgroundColor: 'rgba(246, 182, 79, 0.18)', right: -66, top: -100 },
  heroGlowCyan: { position: 'absolute', width: 170, height: 170, borderRadius: 85, backgroundColor: 'rgba(80, 205, 213, 0.13)', left: -80, bottom: -104 },
  heroIcon: { position: 'absolute', right: -12, bottom: -26, transform: [{ rotate: '-10deg' }], opacity: 0.16 },
  hairline: { position: 'absolute', left: 18, right: 18, top: 0, height: 1, backgroundColor: 'rgba(255, 255, 255, 0.22)' },
  button: { flexDirection: 'row', minHeight: 52, paddingVertical: 12, paddingHorizontal: 20, gap: 8, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill },
  input: { minHeight: 52, borderRadius: radius.input, borderWidth: 1, padding: 14, fontSize: 15 },
  chip: { paddingHorizontal: 16, paddingVertical: 8, minHeight: 44, justifyContent: 'center', borderRadius: radius.pill, borderWidth: 1 },
});
