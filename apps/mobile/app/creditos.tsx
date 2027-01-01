import { Link } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { usePrefs } from '../src/state';
import { Card, Copy, Kicker, Screen, fonts } from '../src/ui';

const ideas = ['Thiago', 'Marina', 'Beatriz', 'Alice', 'Rodrigo', 'Lorenzo', 'Luigi'];
const chipColors = ['#22D3EE', '#A855F7', '#84CC16', '#F59E0B'];
const barColors = ['#22D3EE', '#A855F7', '#A3E635', '#FBBF24'];

export default function Credits() {
  const { theme } = usePrefs();
  return <Screen title="Créditos do app" subtitle="Quem contribuiu para a criação do Hope App" back variant="credits">
    <View aria-hidden style={{ flexDirection: 'row', gap: 8, marginTop: -8 }}>
      {barColors.map((color, index) => <View key={`${color}-${index}`} style={{ flex: 1, height: 3, borderRadius: 999, backgroundColor: color }} />)}
    </View>
    <Card style={{ alignItems: 'center', paddingVertical: 24 }}>
      <Kicker center>IDEIAS DO APP</Kicker>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 }}>
        {ideas.map((name, index) => {
          const color = chipColors[index % chipColors.length]!;
          return <View key={name} style={[styles.chip, { borderColor: color }]}>
            <Text style={{ color: theme.text, fontFamily: fonts.serif, fontSize: 19.5, lineHeight: 29, fontWeight: '600' }}>{name}</Text>
          </View>;
        })}
      </View>
    </Card>
    <Card style={{ alignItems: 'center', paddingVertical: 24, gap: 4 }}>
      <Kicker center>PROGRAMAÇÃO DO SITE</Kicker>
      <Text style={{ color: theme.text, fontFamily: fonts.serif, fontSize: 33, lineHeight: 40, fontWeight: '700', letterSpacing: -0.2, textAlign: 'center' }}>Thiago</Text>
    </Card>
    <Card style={{ gap: 6, paddingVertical: 24 }}>
      <Kicker>IMAGEM SACRA</Kicker>
      <Text style={{ color: theme.text, fontFamily: fonts.serif, fontSize: 22, lineHeight: 28, fontWeight: '600' }}>Nossa Senhora Aparecida</Text>
      <Copy size={14.5} muted style={{ lineHeight: 22 }}>Foto de Jaqueline Moia, Wikimedia Commons. Recorte e adaptação para o cartão, sob a mesma licença CC BY-SA 4.0.</Copy>
      <View style={{ gap: 6, paddingTop: 4 }}>
        <Link href="https://commons.wikimedia.org/wiki/File:Imagem_de_Nossa_Senhora_Aparecida.png"><Text style={[styles.link, { color: theme.goldText }]}>Ver foto original</Text></Link>
        <Link href="https://creativecommons.org/licenses/by-sa/4.0/"><Text style={[styles.link, { color: theme.goldText }]}>Ver licença da foto</Text></Link>
      </View>
    </Card>
  </Screen>;
}

const styles = StyleSheet.create({
  chip: { borderWidth: 1.5, borderRadius: 999, paddingHorizontal: 17, paddingVertical: 3, alignItems: 'center', justifyContent: 'center' },
  link: { fontFamily: fonts.sans, fontSize: 13.5, lineHeight: 21, fontWeight: '700' },
});
