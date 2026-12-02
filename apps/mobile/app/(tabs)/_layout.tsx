import { Tabs } from 'expo-router';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '../../src/ui';
import { usePrefs } from '../../src/state';
import { RosaryIcon } from '../../src/rosary-icon';
import { releaseWebFocus } from '../../src/navigation';

const tabs: [string, string, IconName, IconName][] = [
  ['index', 'Início', 'home', 'home-outline'], ['oracao', 'Oração', 'book', 'book-outline'],
  ['agenda', 'Agenda', 'calendar', 'calendar-outline'], ['pocket', 'Pocket', 'layers', 'layers-outline'],
  ['mais', 'Mais', 'grid', 'grid-outline'],
];
export default function MemberTabs() {
  const { theme } = usePrefs();
  const { bottom } = useSafeAreaInsets();
  return <Tabs screenListeners={({ navigation }) => ({ tabPress: () => { if (!navigation.isFocused()) releaseWebFocus(); } })} screenOptions={{ headerShown: false, tabBarActiveTintColor: theme.accent, tabBarInactiveTintColor: theme.muted, tabBarStyle: { height: 58 + bottom, backgroundColor: theme.surface, borderTopColor: theme.line }, tabBarLabelStyle: { fontSize: 11, fontWeight: '700', marginBottom: 3 }, sceneStyle: { backgroundColor: theme.bg } }}>
    {tabs.map(([name, title, on, off]) => <Tabs.Screen key={name} name={name} options={{ title, tabBarAccessibilityLabel:title, tabBarIcon: ({ focused, color }) => <View style={{ width: 46, height: 27, alignItems: 'center', justifyContent: 'center', borderRadius: 16, backgroundColor: focused ? theme.soft : 'transparent' }}>
      {name === 'oracao' ? <RosaryIcon color={color} size={23} active={focused} /> : <Icon name={focused ? on : off} size={21} color={color} />}
    </View> }} />)}
  </Tabs>;
}
