import { Pressable, StyleSheet, Text, View } from 'react-native';
import { publicPath } from '../../src/member';
import { router } from '../../src/navigation';
import { Group, Reveal, Row, Screen, fonts, goldGradient } from '../../src/ui';
import { MarianCard } from '../../src/word-card';
import { Arrow } from '../../src/arrow';

export default function Prayer() {
  return <Screen title="Oração" subtitle="Reserve um momento para Deus" tone="purple" tabbed variant="prayer">
    <Reveal>
      <MarianCard />
    </Reveal>
    <Reveal delay={70}>
      <Pressable accessibilityRole="button" accessibilityLabel="Liturgia Diária. A Palavra para a sua caminhada" onPress={() => router.push(publicPath('liturgia'))}
        style={({ pressed }) => [styles.liturgy, pressed && { opacity: 0.95, transform: [{ scale: 0.985 }] }]}>
        <View style={[StyleSheet.absoluteFill, goldGradient(100)]} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={styles.liturgyTitle}>Liturgia Diária</Text>
          <Text style={styles.liturgySubtitle}>A Palavra para a sua caminhada</Text>
        </View>
        <Arrow color="#1A1029" />
      </Pressable>
    </Reveal>
    <Reveal delay={150}>
      <Group>
        <Row title="Roteiros de Oração" icon="heart-outline" ring="greenCyan" onPress={() => router.push(publicPath('oracoes'))} style={styles.prayerRow} />
        <Row title="Novenas" icon="flame-outline" ring="pinkPurple" onPress={() => router.push(publicPath('novenas'))} style={styles.prayerRow} />
        <Row title="Intenções de Oração" icon="people-outline" ring="orangeYellow" onPress={() => router.push(publicPath('intencoes'))} style={styles.prayerRow} />
        <Row title="Indulgências" icon="star-outline" ring="blueCyan" onPress={() => router.push('/indulgencias')} style={styles.prayerRow} />
      </Group>
    </Reveal>
  </Screen>;
}

const styles = StyleSheet.create({
  liturgy: { minHeight: 72, borderRadius: 36, paddingVertical: 13, paddingHorizontal: 24, flexDirection: 'row', alignItems: 'center', gap: 16, overflow: 'hidden', backgroundColor: '#EFD08C' },
  liturgyTitle: { color: '#1A1029', fontFamily: fonts.serif, fontWeight: '600', fontSize: 22, lineHeight: 27.5 },
  liturgySubtitle: { color: '#1A1029', fontFamily: fonts.sans, fontWeight: '400', fontSize: 12.5, lineHeight: 18.75 },
  prayerRow: { paddingVertical: 13 },
});
