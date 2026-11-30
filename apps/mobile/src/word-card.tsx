import { View } from 'react-native';
import { publicPath } from './member';
import { router } from './navigation';
import { usePrefs } from './state';
import { Card, Copy, Icon, Kicker, Row } from './ui';

export function WordCard() {
  const { theme } = usePrefs();
  return <Card style={{ backgroundColor: theme.dark ? '#31204B' : '#442765', borderColor: theme.dark ? '#684B83' : '#442765', overflow: 'hidden', padding: 18, gap: 15 }}>
    <View pointerEvents="none" aria-hidden style={{ position: 'absolute', width: 190, height: 190, right: -68, top: -82, borderRadius: 95, borderWidth: 1, borderColor: '#FFFFFF28' }} />
    <View pointerEvents="none" aria-hidden style={{ position: 'absolute', width: 150, height: 150, right: -50, top: -62, borderRadius: 75, backgroundColor: '#FFFFFF12' }} />
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 13 }}>
      <View style={{ width: 46, height: 46, borderRadius: 15, backgroundColor: '#FFFFFF1F', alignItems: 'center', justifyContent: 'center' }}><Icon name="book-outline" color="#F4DFFF" size={24} /></View>
      <View style={{ flex: 1, gap: 4 }}>
        <Kicker color="#E5C7FA">ORAÇÃO DIÁRIA</Kicker>
        <Copy color="#FFF" size={25} bold>Palavra do dia</Copy>
      </View>
    </View>
    <Row title="Liturgia Diária" subtitle="Leituras, salmo e Evangelho" icon="calendar-outline" onPress={() => router.push(publicPath('liturgia'))} />
  </Card>;
}
