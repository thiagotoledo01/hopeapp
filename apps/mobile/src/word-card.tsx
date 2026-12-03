import { Image, Pressable, StyleSheet, View } from 'react-native';
import { publicPath } from './member';
import { router } from './navigation';
import { Copy, Icon, Kicker } from './ui';
import { memberTones } from './member-tones';

const christ = require('../assets/cristo-sinai.jpg');
const aparecida = require('../assets/aparecida-santuario.jpg');

export function WordCard() {
  return <Pressable accessibilityRole="button" accessibilityLabel="Palavra do dia. Abrir Liturgia Diária" onPress={() => router.push(publicPath('liturgia'))}
    style={({ pressed }) => [styles.hero, pressed && { opacity: 0.86 }]}>
    <Image accessibilityIgnoresInvertColors source={christ} accessible={false} resizeMode="cover" style={styles.background} />
    <View style={styles.heroContent}>
      <Kicker color={memberTones.amber.bright}>ORAÇÃO DIÁRIA</Kicker>
      <Copy color="#FFF" size={24} bold>Palavra do dia</Copy>
      <Copy color="#F6E7F6" size={13}>Leituras, salmo e Evangelho</Copy>
      <View style={styles.heroLink}>
        <Copy color="#FFF" size={13} bold>Liturgia Diária</Copy><Icon name="arrow-forward" color="#FFF" size={15} />
      </View>
    </View>
  </Pressable>;
}

export function MarianCard() {
  return <View style={[styles.hero, styles.marianHero]}>
    <Image accessibilityIgnoresInvertColors source={aparecida} accessible={false} resizeMode="cover" style={styles.background} />
    <View style={styles.heroContent}>
      <Kicker color={memberTones.cyan.dark}>DEVOÇÃO MARIANA</Kicker>
      <Copy color="#FFF" size={23} bold>Nossa Senhora Aparecida</Copy>
      <Copy color="#FFF2CB" size={14}>Padroeira do Brasil</Copy>
    </View>
  </View>;
}

const styles = StyleSheet.create({
  hero: { overflow: 'hidden', borderRadius: 16, minHeight: 148, padding: 16, justifyContent: 'center', alignItems: 'flex-start', gap: 3, backgroundColor: '#302043' },
  background: { position: 'absolute', right: 0, top: 0, width: '57%', maxWidth: 205, height: '100%' },
  heroContent: { maxWidth: '64%', gap: 3 },
  heroLink: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingTop: 9 },
  marianHero: { backgroundColor: '#142847' },
});
