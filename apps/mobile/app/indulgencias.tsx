import { useRef, useState } from 'react';
import { Linking, Platform, Text, View } from 'react-native';
import { indulgenceGuide, upcomingIndulgences } from '../src/indulgences';
import { memberTones } from '../src/member-tones';
import { cancelReminder, scheduleReminder } from '../src/notifications';
import { usePrefs } from '../src/state';
import { Button, Card, Copy, DateBadge, Kicker, Screen, SectionHeading, fonts } from '../src/ui';

const dateLabel = (date: Date) => date.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });
type Occurrence = ReturnType<typeof upcomingIndulgences>[number];

export default function Indulgences() {
  const { prefs, prefsReady, update, theme } = usePrefs();
  const now = new Date();
  const occasions = upcomingIndulgences(now);
  const lock = useRef(false);
  const [busy, setBusy] = useState('');
  const [status, setStatus] = useState<{ key: string; text: string }>();
  const openSource = (key: string, source: string) => {
    setStatus(undefined);
    void Linking.openURL(source).catch(() => setStatus({ key, text: 'Não foi possível abrir a fonte.' }));
  };
  async function changeReminder(occasion: Occurrence) {
    if (lock.current || !prefsReady || (Platform.OS === 'web' && !prefs.notifications)) return;
    lock.current = true;
    setBusy(occasion.key);
    setStatus(undefined);
    try {
      const previous = prefs.indulgenceReminders[occasion.key];
      if (previous) {
        await cancelReminder(previous);
        update(p => {
          const indulgenceReminders = { ...p.indulgenceReminders };
          delete indulgenceReminders[occasion.key];
          return { ...p, indulgenceReminders };
        });
        setStatus({ key: occasion.key, text: 'Lembrete cancelado.' });
      } else {
        const id = await scheduleReminder('Hope · Indulgências', `${occasion.title}: prepare-se para a ocasião. Confira os horários de confissão na sua paróquia.`, occasion.reminderAt);
        update(p => ({
          ...p, indulgenceReminders: {
            ...Object.fromEntries(Object.entries(p.indulgenceReminders).filter(([key]) => occasions.some(item => item.key === key))),
            [occasion.key]: id,
          },
        }));
        setStatus({ key: occasion.key, text: 'Lembrete ativado neste aparelho.' });
      }
    } catch (error) {
      setStatus({ key: occasion.key, text: error instanceof Error ? error.message : 'Não foi possível alterar o lembrete.' });
    } finally {
      lock.current = false;
      setBusy('');
    }
  }
  return <Screen title="Indulgências" subtitle="Datas e orientações para se preparar" back variant="credits">
    <Card>
      <Kicker>COMO SE PREPARAR</Kicker>
      <Text style={{ color: theme.text, fontFamily: fonts.serif, fontSize: 22, lineHeight: 28, fontWeight: '700', letterSpacing: -0.2 }}>Um caminho de misericórdia</Text>
      <Copy size={15} style={{ lineHeight: 23 }}>Para uma indulgência plenária, além da obra indicada, a Igreja pede estado de graça, desapego de todo pecado, confissão sacramental, comunhão eucarística e oração pelas intenções do Papa.</Copy>
      <Copy muted size={14} style={{ lineHeight: 21 }}>O lembrete ajuda a planejar a confissão. Não é preciso se confessar exatamente sete dias antes. Consulte sua paróquia em caso de dúvidas.</Copy>
      <Button label="Consultar orientação da Igreja" icon="open-outline" variant="secondary" onPress={() => openSource('guide', indulgenceGuide)} />
      {status?.key === 'guide' && <Copy>{status.text}</Copy>}
    </Card>
    <SectionHeading kicker="AGENDA DA MISERICÓRDIA" title="Próximas ocasiões" dot={memberTones.amber.bright} />
    <Copy muted center size={14}>Seleção de datas recorrentes. Pode haver outras ocasiões na sua diocese ou paróquia.</Copy>
    {Platform.OS === 'web' && !prefs.notifications && <Copy muted size={13.5} center>Ative os avisos em Configurações para agendar lembretes neste aparelho.</Copy>}
    {occasions.map(occasion => {
      const canSchedule = occasion.reminderAt > now;
      const hasReminder = canSchedule && !!prefs.indulgenceReminders[occasion.key];
      const range = occasion.end.getTime() === occasion.start.getTime()
        ? dateLabel(occasion.start)
        : `${occasion.start.getDate()} a ${dateLabel(occasion.end)}`;
      return <Card key={occasion.key}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <DateBadge date={occasion.start} />
          <View style={{ flex: 1, gap: 3 }}>
            <Kicker>{range.toUpperCase()}</Kicker>
            <Text style={{ color: theme.text, fontFamily: fonts.serif, fontSize: 21, lineHeight: 27, fontWeight: '700', letterSpacing: -0.2 }}>{occasion.title}</Text>
          </View>
        </View>
        {occasion.onlyDeceased && <Copy size={13} bold color={theme.goldText}>Aplicável somente aos defuntos</Copy>}
        <Copy size={15} style={{ lineHeight: 23 }}>{occasion.practice}</Copy>
        <Button label="Ver fonte" icon="open-outline" variant="secondary" onPress={() => openSource(occasion.key, occasion.source)} />
        {(Platform.OS !== 'web' || prefs.notifications) && (canSchedule ? <>
          <Copy size={13} muted>{hasReminder ? 'Lembrete ativado: ' : 'Lembrete opcional: '}{dateLabel(occasion.reminderAt)}, às 9h.</Copy>
          <Button label={hasReminder ? 'Cancelar lembrete' : 'Lembrar uma semana antes'} icon={hasReminder ? 'notifications-off-outline' : 'notifications-outline'} variant={hasReminder ? 'secondary' : 'primary'} busy={busy === occasion.key} disabled={!prefsReady || (!!busy && busy !== occasion.key)} onPress={() => void changeReminder(occasion)} />
        </> : <Copy size={13} muted>O horário do lembrete de uma semana antes já passou.</Copy>)}
        {status?.key === occasion.key && <Copy>{status.text}</Copy>}
      </Card>;
    })}
  </Screen>;
}
