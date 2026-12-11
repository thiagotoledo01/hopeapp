import { Image, Platform, Pressable, StyleSheet, View } from 'react-native';
import { publicPath } from './member';
import { router } from './navigation';
import { Copy, Display, Kicker, Pill, radius } from './ui';
import { memberTones } from './member-tones';

const aparecida = require('../assets/aparecida-santuario.jpg');

export function WordCard() {
  return <Pressable accessibilityRole="button" accessibilityLabel="Palavra do dia. Abrir Liturgia Diária" onPress={() => router.push(publicPath('liturgia'))}
    style={({ pressed }) => [styles.hero, pressed && { opacity: 0.92, transform: [{ scale: 0.98 }] }]}>
    {Platform.OS === 'web'
      ? <Image accessibilityIgnoresInvertColors source={{ uri: '/palavra-do-dia.svg' }} accessible={false} resizeMode="cover" style={styles.sunset} />
      : <View pointerEvents="none" aria-hidden style={styles.fallbackArt}>
        <View style={styles.sun} /><View style={styles.crossVertical} /><View style={styles.crossHorizontal} />
      </View>}
    <View style={styles.heroContent}>
      <Kicker color={memberTones.amber.bright}>ORAÇÃO DIÁRIA</Kicker>
      <Display size={34} color="#FFF" dot={memberTones.amber.bright}>Palavra do dia</Display>
      <Copy color="#F6E7F6" size={14}>Leituras, salmo e Evangelho</Copy>
      <View style={styles.heroLink}><Pill label="Abrir liturgia" /></View>
    </View>
  </Pressable>;
}

export function MarianCard() {
  return <View style={[styles.hero, styles.marianHero]}>
    <Image accessibilityIgnoresInvertColors source={aparecida} accessible={false} resizeMode="cover" style={styles.background} />
    <View style={styles.heroContent}>
      <Kicker color={memberTones.cyan.dark}>DEVOÇÃO MARIANA</Kicker>
      <Display size={28} color="#FFF" dot={memberTones.amber.bright}>Nossa Senhora Aparecida</Display>
      <Copy color="#FFF2CB" size={14}>Padroeira do Brasil</Copy>
    </View>
  </View>;
}

const styles = StyleSheet.create({
  hero: { overflow: 'hidden', borderRadius: radius.tile, minHeight: 216, padding: 22, justifyContent: 'center', alignItems: 'flex-start', gap: 3, backgroundColor: '#302043' },
  sunset: { ...StyleSheet.absoluteFillObject, width: '100%', height: '100%' },
  fallbackArt: { position: 'absolute', right: 14, bottom: 0, width: 105, height: 118 },
  sun: { position: 'absolute', width: 64, height: 64, borderRadius: 32, backgroundColor: '#F0A779', right: 14, bottom: 13 },
  crossVertical: { position: 'absolute', right: 38, bottom: 0, width: 6, height: 90, borderRadius: 3, backgroundColor: '#281831' },
  crossHorizontal: { position: 'absolute', right: 19, bottom: 60, width: 44, height: 6, borderRadius: 3, backgroundColor: '#281831' },
  background: { position: 'absolute', right: 0, top: 0, width: '57%', maxWidth: 205, height: '100%' },
  heroContent: { maxWidth: '66%', gap: 5 },
  heroLink: { paddingTop: 12 },
  marianHero: { backgroundColor: '#142847' },
});
