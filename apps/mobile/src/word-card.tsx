import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { publicPath } from './member';
import { router } from './navigation';
import { fonts, goldGradient, gradient } from './ui';

const aparecida = require('../assets/aparecida-santuario.jpg');
const vitral = require('../assets/vitral-palavra-do-dia.webp');

export function WordCard() {
  return <Pressable accessibilityRole="button" accessibilityLabel="Palavra do dia. Abrir Liturgia Diária" onPress={() => router.push(publicPath('liturgia'))}
    style={({ pressed }) => [styles.wordCard, pressed && { opacity: 0.95, transform: [{ scale: 0.985 }] }]}>
    <Image accessibilityIgnoresInvertColors source={vitral} accessible={false} resizeMode="contain" style={styles.vitral} />
    <View style={styles.wordContent}>
      <Text style={styles.wordKicker}>ORAÇÃO DIÁRIA</Text>
      <Text style={styles.wordTitle}>Palavra do dia</Text>
      <Text style={styles.wordSubtitle}>Leituras, salmo e Evangelho</Text>
      <View style={[styles.wordButton, goldGradient(100)]}>
        <Text style={styles.wordButtonText}>Abrir liturgia</Text>
      </View>
    </View>
  </Pressable>;
}

export function MarianCard() {
  return <View style={styles.marianOuter}>
    <View style={styles.marianDots}>
      <View style={styles.marianFrame}>
        <Image accessibilityIgnoresInvertColors source={aparecida} accessibilityLabel="Imagem de Nossa Senhora Aparecida" resizeMode="cover" style={StyleSheet.absoluteFill} />
        <View pointerEvents="none" aria-hidden style={[{ position: 'absolute', bottom: 0, left: 0, right: 0, height: '40%' }, gradient('transparent', '#0D0B24', 180)]} />
        <View style={styles.marianContent}>
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.86} style={styles.marianTitle}>Nossa Senhora Aparecida</Text>
          <Text style={styles.marianKicker}>PADROEIRA DO BRASIL</Text>
        </View>
      </View>
    </View>
  </View>;
}

const styles = StyleSheet.create({
  wordCard: { width: '96%', aspectRatio: 676 / 1056, alignSelf: 'center' },
  vitral: { width: '100%', height: '100%' },
  wordContent: { position: 'absolute', left: 0, right: 0, bottom: '4.2%', alignItems: 'center', paddingHorizontal: 16 },
  wordKicker: { color: '#FBECC0', fontFamily: fonts.sans, fontSize: 11, lineHeight: 16.5, letterSpacing: 3.74, marginBottom: 6, textAlign: 'center' },
  wordTitle: { color: '#FFFFFF', fontFamily: fonts.serif, fontWeight: '700', fontSize: 35, lineHeight: 35, marginBottom: 8, textAlign: 'center' },
  wordSubtitle: { color: '#FFFFFF', fontFamily: fonts.sans, fontSize: 13, lineHeight: 19.5, marginBottom: 18, textAlign: 'center' },
  wordButton: { minHeight: 47, borderRadius: 999, paddingHorizontal: 36, alignItems: 'center', justifyContent: 'center' },
  wordButtonText: { color: '#1A1029', fontFamily: fonts.sans, fontWeight: '700', fontSize: 14, lineHeight: 21 },
  marianOuter: { width: '90%', alignSelf: 'center', borderWidth: 1, borderColor: 'rgba(229,195,121,0.6)', borderTopLeftRadius: 999, borderTopRightRadius: 999, padding: 4 },
  marianDots: { borderWidth: 4, borderStyle: 'dotted', borderColor: '#E5C379', borderTopLeftRadius: 999, borderTopRightRadius: 999, padding: 3 },
  marianFrame: { width: '100%', aspectRatio: 300 / 410, borderWidth: 2, borderColor: '#E5C379', borderTopLeftRadius: 999, borderTopRightRadius: 999, borderBottomLeftRadius: 8, borderBottomRightRadius: 8, overflow: 'hidden', backgroundColor: '#0E1630' },
  marianContent: { position: 'absolute', left: 12, right: 12, bottom: 20, alignItems: 'center', gap: 4 },
  marianTitle: { color: '#FFFFFF', fontFamily: fonts.serif, fontWeight: '700', fontSize: 23, lineHeight: 29, textAlign: 'center' },
  marianKicker: { color: '#FBECC0', fontFamily: fonts.sans, fontSize: 11, lineHeight: 16.5, letterSpacing: 3.3, textAlign: 'center' },
});
