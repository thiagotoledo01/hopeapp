import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack, useRootNavigationState } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { releaseWebFocus, router } from '../src/navigation';
import { listenForPush, setupNotifications } from '../src/notifications';
import { usePublicCache } from '../src/public-cache';
import { AdminSession, Preferences, usePrefs } from '../src/state';
import { InstallGuide } from '../src/install-hint';

const client = new QueryClient({ defaultOptions: { queries: { staleTime: 30000, retry: 1 } } });
function Navigation() {
  const { theme } = usePrefs();
  const root = useRootNavigationState();
  const ready = !!root?.key;
  useEffect(() => {
    if (!ready) return;
    return listenForPush((target) => {
      if (target === 'inicio') router.navigate('/');
      else if (target === 'oracao' || target === 'agenda' || target === 'pocket' || target === 'mais') router.navigate(`/${target}`);
    });
  }, [ready]);
  return <><StatusBar style={theme.dark ? 'light' : 'dark'} /><Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.bg } }} /></>;
}
export default function Layout() {
  useEffect(setupNotifications, []);
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    window.addEventListener('popstate', releaseWebFocus, true);
    return () => window.removeEventListener('popstate', releaseWebFocus, true);
  }, []);
  usePublicCache(client);
  return <QueryClientProvider client={client}><Preferences><AdminSession><InstallGuide><Navigation /></InstallGuide></AdminSession></Preferences></QueryClientProvider>;
}
