import { Tabs } from 'expo-router';
import { Platform, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, lift, type IconName } from '../../src/ui';
import { usePrefs } from '../../src/state';
import { RosaryIcon } from '../../src/rosary-icon';
import { releaseWebFocus } from '../../src/navigation';
import { memberTones, type MemberTone } from '../../src/member-tones';

const tabs: [string, string, IconName, IconName, MemberTone][] = [
  ['index', 'Início', 'home', 'home-outline', 'cyan'], ['oracao', 'Oração', 'book', 'book-outline', 'purple'],
  ['agenda', 'Agenda', 'calendar', 'calendar-outline', 'lime'], ['pocket', 'Pocket', 'layers', 'layers-outline', 'amber'],
  ['salvos', 'Salvos', 'bookmark', 'bookmark-outline', 'amber'], ['mais', 'Mais', 'grid', 'grid-outline', 'cyan'],
];
export default function MemberTabs() {
  const { theme } = usePrefs();
  const compact = tabs.length > 5;
  const { bottom } = useSafeAreaInsets();
  // Barra "pílula" flutuante, como o botão flutuante do site de referência.
  const floating: ViewStyle = {
    position: 'absolute', left: 14, right: 14, bottom: Math.max(bottom, 10) + 4, height: 66, paddingTop: 6, paddingBottom: 6, paddingHorizontal: 6,
    borderRadius: 33, borderTopWidth: 1, borderWidth: 1, borderColor: theme.line, backgroundColor: theme.surface,
    ...(Platform.OS === 'web' ? ({ maxWidth: 560, marginHorizontal: 'auto' } as ViewStyle) : {}),
    ...lift(theme, 2),
  };
  return <Tabs screenListeners={({ navigation }) => ({ tabPress: () => { if (!navigation.isFocused()) releaseWebFocus(); } })} screenOptions={{ headerShown: false, tabBarActiveTintColor: theme.accent, tabBarInactiveTintColor: theme.muted, tabBarStyle: floating, tabBarLabelStyle: { fontSize: compact ? 10 : 11, fontWeight: '800', marginBottom: 2 }, sceneStyle: { backgroundColor: theme.bg } }}>
    {tabs.map(([name, title, on, off, tone]) => <Tabs.Screen key={name} name={name} options={{ title, tabBarAccessibilityLabel:title, tabBarActiveTintColor: memberTones[tone][theme.dark ? 'dark' : 'light'], tabBarIcon: ({ focused, color }) => <View style={{ width: compact ? 44 : 52, height: 30, alignItems: 'center', justifyContent: 'center', borderRadius: 18, backgroundColor: focused ? `${memberTones[tone].bright}${theme.dark ? '38' : '5C'}` : 'transparent' }}>
      {name === 'oracao' ? <RosaryIcon color={color} size={23} active={focused} /> : <Icon name={focused ? on : off} size={21} color={color} />}
    </View> }} />)}
  </Tabs>;
}
