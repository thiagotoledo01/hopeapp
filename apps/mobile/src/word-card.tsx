import { Image, Platform, Pressable, StyleSheet, View } from 'react-native';
import { publicPath } from './member';
import { router } from './navigation';
import { usePrefs } from './state';
import { Copy, Display, Kicker, Pill, gradient, lift, radius } from './ui';
import { memberTones } from './member-tones';

const aparecida = require('../assets/aparecida-santuario.jpg');

export function WordCard() {
  const { theme } = usePrefs();
  return <Pressable accessibilityRole="button" accessibilityLabel="Palavra do dia. Abrir Liturgia Diária" onPress={() => router.push(publicPath('liturgia'))}
    style={({ pressed }) => [styles.hero, { backgroundColor: '#2B154C' }, gradient('#3B1E6E', '#1D0E38'), lift(theme, 2), pressed && { opacity: 0.94, transform: [{ scale: 0.985 }] }]}>
    {Platform.OS === 'web'
      ? <Image accessibilityIgnoresInvertColors source={{ uri: '/palavra-do-dia.svg' }} accessible={false} resizeMode="cover" style={styles.cover} />
      : <View pointerEvents="none" aria-hidden style={[styles.cover, gradient('#2A174D', '#5B2C5C')]}>
        <View style={styles.fallbackSun} /><View style={styles.fallbackCrossV} /><View style={styles.fallbackCrossH} />
      </View>}
    <View pointerEvents="none" aria-hidden style={[StyleSheet.absoluteFill, gradient('rgba(18, 9, 36, 0.58)', 'rgba(18, 9, 36, 0)', 90)]} />
    <View pointerEvents="none" aria-hidden style={styles.hairline} />
    <View style={styles.heroContent}>
      <Kicker color={memberTones.amber.bright}>Oração diária</Kicker>
      <Display size={34} color="#FFFFFF" dot={memberTones.amber.bright}>Palavra do dia</Display>
      <Copy color="#F6E7F6" size={14}>Leituras, salmo e Evangelho</Copy>
      <View style={styles.heroLink}><Pill label="Abrir liturgia" /></View>
    </View>
  </Pressable>;
}

export function MarianCard() {
  const { theme } = usePrefs();
  return <View style={[styles.hero, styles.marianHero, lift(theme, 2)]}>
    <Image accessibilityIgnoresInvertColors source={aparecida} accessible={false} resizeMode="cover" style={styles.marianImage} />
    <View pointerEvents="none" aria-hidden style={[StyleSheet.absoluteFill, gradient('#122A47', 'rgba(18, 42, 71, 0.38)', 90)]} />
    <View pointerEvents="none" aria-hidden style={[StyleSheet.absoluteFill, gradient('rgba(8, 16, 32, 0)', 'rgba(8, 16, 32, 0.50)', 180)]} />
    <View pointerEvents="none" aria-hidden style={styles.marianGlowAmber} />
    <View pointerEvents="none" aria-hidden style={styles.marianGlowCyan} />
    <View pointerEvents="none" aria-hidden style={styles.hairline} />
    <View style={styles.heroContent}>
      <Kicker color={memberTones.cyan.dark}>Devoção mariana</Kicker>
      <Display size={28} color="#FFFFFF" dot={memberTones.amber.bright}>Nossa Senhora Aparecida</Display>
      <Copy color="#FFF2CB" size={14}>Padroeira do Brasil</Copy>
    </View>
  </View>;
}

const styles = StyleSheet.create({
  hero: { overflow: 'hidden', borderRadius: radius.tile, minHeight: 220, padding: 22, justifyContent: 'center', alignItems: 'flex-start', gap: 3, backgroundColor: '#2B154C' },
  marianHero: { backgroundColor: '#122A47' },
  cover: { ...StyleSheet.absoluteFillObject, width: '100%', height: '100%' },
  marianImage: { position: 'absolute', right: 0, top: 0, width: '58%', height: '100%' },
  hairline: { position: 'absolute', left: 18, right: 18, top: 0, height: 1, backgroundColor: 'rgba(255, 255, 255, 0.22)' },
  marianGlowAmber: { position: 'absolute', width: 190, height: 190, borderRadius: 95, backgroundColor: 'rgba(246, 182, 79, 0.15)', left: -78, bottom: -100 },
  marianGlowCyan: { position: 'absolute', width: 150, height: 150, borderRadius: 75, backgroundColor: 'rgba(80, 205, 213, 0.12)', left: 112, top: -80 },
  heroContent: { maxWidth: '64%', gap: 5, zIndex: 2 },
  heroLink: { paddingTop: 12 },
  fallbackSun: { position: 'absolute', width: 78, height: 78, borderRadius: 39, backgroundColor: '#F6B64F', right: 26, bottom: 20, opacity: 0.9 },
  fallbackCrossV: { position: 'absolute', right: 59, bottom: 0, width: 7, height: 106, borderRadius: 4, backgroundColor: '#241236' },
  fallbackCrossH: { position: 'absolute', right: 36, bottom: 68, width: 53, height: 7, borderRadius: 4, backgroundColor: '#241236' },
});
