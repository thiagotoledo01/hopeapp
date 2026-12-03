import { Image, Platform, Pressable, StyleSheet, View } from 'react-native';
import { publicPath } from './member';
import { router } from './navigation';
import { Copy, Icon, Kicker } from './ui';

export function WordCard() {
  return <Pressable accessibilityRole="button" accessibilityLabel="Palavra do dia. Abrir Liturgia Diária" onPress={() => router.push(publicPath('liturgia'))}
    style={({ pressed }) => [styles.hero, pressed && { opacity: 0.86 }]}>
    {Platform.OS === 'web' ?
      <Image accessibilityIgnoresInvertColors source={{ uri: '/palavra-do-dia.svg' }} accessible={false} resizeMode="cover" style={styles.background} /> :
      <View pointerEvents="none" aria-hidden style={styles.fallbackArt}>
        <View style={styles.sun} /><View style={styles.crossVertical} /><View style={styles.crossHorizontal} />
      </View>}
    <Kicker color="#FFDBAE">ORAÇÃO DIÁRIA</Kicker>
    <Copy color="#FFF" size={24} bold>Palavra do dia</Copy>
    <Copy color="#F6E7F6" size={13}>Leituras, salmo e Evangelho</Copy>
    <View style={styles.heroLink}>
      <Copy color="#FFF" size={13} bold>Liturgia Diária</Copy><Icon name="arrow-forward" color="#FFF" size={15} />
    </View>
  </Pressable>;
}

const styles = StyleSheet.create({
  hero: { overflow: 'hidden', borderRadius: 16, minHeight: 148, padding: 16, justifyContent: 'center', alignItems: 'flex-start', gap: 3, backgroundColor: '#302043' },
  background: { ...StyleSheet.absoluteFillObject, width: '100%', height: '100%' },
  heroLink: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingTop: 9 },
  fallbackArt: { position: 'absolute', right: 14, bottom: 0, width: 105, height: 118 },
  sun: { position: 'absolute', width: 64, height: 64, borderRadius: 32, backgroundColor: '#F0A779', right: 14, bottom: 13 },
  crossVertical: { position: 'absolute', right: 38, bottom: 0, width: 6, height: 90, borderRadius: 3, backgroundColor: '#281831' },
  crossHorizontal: { position: 'absolute', right: 19, bottom: 60, width: 44, height: 6, borderRadius: 3, backgroundColor: '#281831' },
});
