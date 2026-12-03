import { Tabs } from 'expo-router';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '../../src/ui';
import { usePrefs } from '../../src/state';
import { RosaryIcon } from '../../src/rosary-icon';
import { releaseWebFocus } from '../../src/navigation';
import { memberTones, type MemberTone } from '../../src/member-tones';

const tabs: [string, string, IconName, IconName, MemberTone][] = [
  ['index', 'Início', 'home', 'home-outline', 'cyan'], ['oracao', 'Oração', 'book', 'book-outline', 'purple'],
  ['agenda', 'Agenda', 'calendar', 'calendar-outline', 'lime'], ['pocket', 'Pocket', 'layers', 'layers-outline', 'amber'],
  ['mais', 'Mais', 'grid', 'grid-outline', 'cyan'],
];
export default function MemberTabs() {
  const { theme } = usePrefs();
  const { bottom } = useSafeAreaInsets();
  return <Tabs screenListeners={({ navigation }) => ({ tabPress: () => { if (!navigation.isFocused()) releaseWebFocus(); } })} screenOptions={{ headerShown: false, tabBarActiveTintColor: theme.accent, tabBarInactiveTintColor: theme.muted, tabBarStyle: { height: 58 + bottom, backgroundColor: theme.surface, borderTopColor: theme.line }, tabBarLabelStyle: { fontSize: 11, fontWeight: '700', marginBottom: 3 }, sceneStyle: { backgroundColor: theme.bg } }}>
    {tabs.map(([name, title, on, off, tone]) => <Tabs.Screen key={name} name={name} options={{ title, tabBarAccessibilityLabel:title, tabBarActiveTintColor: memberTones[tone][theme.dark ? 'dark' : 'light'], tabBarIcon: ({ focused, color }) => <View style={{ width: 46, height: 27, alignItems: 'center', justifyContent: 'center', borderRadius: 16, backgroundColor: focused ? `${memberTones[tone].bright}${theme.dark ? '34' : '56'}` : 'transparent' }}>
      {name === 'oracao' ? <RosaryIcon color={color} size={23} active={focused} /> : <Icon name={focused ? on : off} size={21} color={color} />}
    </View> }} />)}
  </Tabs>;
}
