import { Tabs } from 'expo-router';
import { Platform, Pressable, Text, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, Reveal, fonts, goldGradient, lift, type IconName } from '../../src/ui';
import { usePrefs } from '../../src/state';
import { RosaryIcon } from '../../src/rosary-icon';
import { releaseWebFocus } from '../../src/navigation';

const tabs: { name: string; title: string; icon: IconName }[] = [
  { name: 'index', title: 'Início', icon: 'home-outline' },
  { name: 'oracao', title: 'Oração', icon: 'book-outline' },
  { name: 'agenda', title: 'Agenda', icon: 'calendar-outline' },
  { name: 'pocket', title: 'Pocket', icon: 'layers-outline' },
  { name: 'mais', title: 'Mais', icon: 'grid-outline' },
];

type TabBarProps = {
  state: { index: number; routes: { key: string; name: string }[] };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  navigation: { emit: (event: any) => any; navigate: (...args: any[]) => void };
};

function FloatingTabBar({ state, navigation }: TabBarProps) {
  const { theme } = usePrefs();
  const { bottom } = useSafeAreaInsets();
  const bar: ViewStyle = {
    width: '100%', maxWidth: 448, alignSelf: 'center', height: 68, paddingHorizontal: 8,
    flexDirection: 'row', alignItems: 'center', borderRadius: 34, borderWidth: 1,
    borderColor: theme.navBorder, backgroundColor: theme.navSurface,
    ...(Platform.OS === 'web' ? ({ backdropFilter: 'blur(24px)' } as ViewStyle) : theme.dark ? { backgroundColor: '#1C142D' } : {}),
    ...lift(theme, 2),
  };
  return <View pointerEvents="box-none" style={{ position: 'absolute', left: 16, right: 16, bottom: Math.max(bottom, 14) }}>
    <View style={bar}>
      {state.routes.map((route, index) => {
        const tab = tabs.find((item) => item.name === route.name);
        if (!tab) return null;
        const focused = state.index === index;
        const color = focused ? theme.onGold : theme.navInactive;
        const icon = tab.name === 'oracao'
          ? <RosaryIcon color={color} size={19} active={focused} />
          : <Icon name={tab.icon} size={19} color={color} />;
        return <Pressable key={route.key} accessibilityRole="tab" accessibilityLabel={tab.title} accessibilityState={{ selected: focused }} onPress={() => {
          const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (!focused && !event.defaultPrevented) {
            releaseWebFocus();
            navigation.navigate(route.name);
          }
        }} style={({ pressed }) => [{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 4, opacity: pressed ? 0.85 : 1 }]}>
          <View style={[{ width: '100%', height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', gap: 4 }, focused && goldGradient(), focused && lift(theme)]}>
            {focused ? <Reveal compact>{icon}</Reveal> : icon}
            <Text style={{ fontFamily: fonts.sans, fontSize: 11, lineHeight: 16.5, fontWeight: focused ? '700' : '400', color }}>{tab.title}</Text>
          </View>
        </Pressable>;
      })}
    </View>
  </View>;
}

export default function MemberTabs() {
  const { theme } = usePrefs();
  return <Tabs
    screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: theme.bg } }}
    screenListeners={{ tabPress: () => { releaseWebFocus(); } }}
    tabBar={(props) => <FloatingTabBar state={props.state} navigation={props.navigation} />}
  >
    {tabs.map((tab) => <Tabs.Screen key={tab.name} name={tab.name} options={{ title: tab.title, tabBarAccessibilityLabel: tab.title }} />)}
  </Tabs>;
}
