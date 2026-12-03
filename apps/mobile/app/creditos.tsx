import { Link } from 'expo-router';
import { View } from 'react-native';
import { memberTones, type MemberTone } from '../src/member-tones';
import { usePrefs } from '../src/state';
import { Card, Copy, Icon, Kicker, Screen } from '../src/ui';

const ideas = ['Thiago', 'Marina', 'Beatriz', 'Alice', 'Rodrigo', 'Lorenzo', 'Luigi'];
const colors: MemberTone[] = ['cyan', 'purple', 'lime', 'amber'];

export default function Credits() {
  const { theme } = usePrefs();
  return <Screen title="Créditos do app" subtitle="Quem contribuiu para a criação do Hope App." back tone="amber">
    <View aria-hidden style={{ flexDirection: 'row', gap: 5 }}>
      {colors.map(color => <View key={color} style={{ height: 5, flex: 1, borderRadius: 3, backgroundColor: memberTones[color].bright }} />)}
    </View>
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Icon name="bulb-outline" color={memberTones.amber[theme.dark ? 'dark' : 'light']} size={20} />
        <Kicker color={memberTones.amber[theme.dark ? 'dark' : 'light']}>IDEIAS DO APP</Kicker>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {ideas.map((name, index) => {
          const color = memberTones[colors[index % colors.length] ?? 'cyan'];
          return <View key={name} style={{ borderRadius: 12, paddingHorizontal: 11, paddingVertical: 7, backgroundColor: `${color.bright}${theme.dark ? '32' : '44'}` }}>
            <Copy size={15} color={color[theme.dark ? 'dark' : 'light']} bold>{name}</Copy>
          </View>;
        })}
      </View>
    </Card>
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Icon name="code-slash-outline" color={memberTones.cyan[theme.dark ? 'dark' : 'light']} size={20} />
        <Kicker color={memberTones.cyan[theme.dark ? 'dark' : 'light']}>PROGRAMAÇÃO DO SITE</Kicker>
      </View>
      <Copy size={22} bold>Thiago</Copy>
    </Card>
    <Card>
      <Kicker>IMAGENS SACRAS</Kicker>
      <Copy bold>Cristo Pantocrator do Sinai</Copy>
      <Copy size={13} muted>Ícone do século VI, de autor desconhecido. Reprodução de Michel Bakni, Wikimedia Commons. Domínio público. Recorte e adaptação para o cartão.</Copy>
      <Link href="https://commons.wikimedia.org/wiki/File:CHRIST_PANTOCRATOR-SINAI(6th_Century).jpg"><Copy color={theme.accent}>Ver fonte da imagem de Jesus</Copy></Link>
      <Copy bold>Nossa Senhora Aparecida</Copy>
      <Copy size={13} muted>Foto de Jaqueline Moia, Wikimedia Commons. Recorte e adaptação para o cartão, sob a mesma licença CC BY-SA 4.0.</Copy>
      <Link href="https://commons.wikimedia.org/wiki/File:Imagem_de_Nossa_Senhora_Aparecida.png"><Copy color={theme.accent}>Ver foto original</Copy></Link>
      <Link href="https://creativecommons.org/licenses/by-sa/4.0/"><Copy color={theme.accent}>Ver licença da foto</Copy></Link>
    </Card>
  </Screen>;
}
