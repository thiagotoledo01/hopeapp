import Constants from 'expo-constants';
import { Platform } from 'react-native';
import {supabaseMode} from './supabase-auth';

const nativeAvailable = !supabaseMode && Platform.OS !== 'web' && Constants.executionEnvironment !== 'storeClient';
const debug = __DEV__ && process.env.EXPO_PUBLIC_APP_CHECK_DEBUG === 'true';
let appCheck: Promise<import('@react-native-firebase/app-check').AppCheck | null> | undefined;

export async function appCheckToken() {
  if (!nativeAvailable) return undefined;
  try {
    const app = require('@react-native-firebase/app') as typeof import('@react-native-firebase/app');
    const sdk = require('@react-native-firebase/app-check') as typeof import('@react-native-firebase/app-check');
    appCheck ??= (async () => {
      const provider = sdk.default().newReactNativeFirebaseAppCheckProvider();
      provider.configure({
        android: { provider: debug ? 'debug' : 'playIntegrity' },
        apple: { provider: debug ? 'debug' : 'appAttestWithDeviceCheckFallback' },
      });
      return await sdk.initializeAppCheck(app.getApp(), { provider, isTokenAutoRefreshEnabled: true });
    })().catch(() => null);
    const check = await appCheck;
    if (check) return (await sdk.getToken(check, false)).token;
  } catch {
    // Expo Go, web and builds without native Firebase use the public API as configured.
  }
  return undefined;
}

export function nativeAuth() {
  if (!nativeAvailable || (__DEV__ && process.env.EXPO_PUBLIC_FIREBASE_AUTH_EMULATOR_URL)) return undefined;
  try {
    const sdk = require('@react-native-firebase/auth') as typeof import('@react-native-firebase/auth');
    return { sdk, auth: sdk.getAuth() };
  } catch {
    return undefined;
  }
}

export async function setTopic(enabled: boolean) {
  if (!nativeAvailable) return false;
  try {
    const sdk = require('@react-native-firebase/messaging') as typeof import('@react-native-firebase/messaging');
    const messaging = sdk.getMessaging();
    if (enabled) {
      if (Platform.OS === 'ios') {
        const permission = await sdk.requestPermission(messaging);
        if (permission !== sdk.AuthorizationStatus.AUTHORIZED && permission !== sdk.AuthorizationStatus.PROVISIONAL) return false;
        await sdk.registerDeviceForRemoteMessages(messaging);
      }
      await sdk.subscribeToTopic(messaging, 'hope-geral');
      await sdk.setAutoInitEnabled(messaging, true).catch(() => {});
    } else {
      await sdk.unsubscribeFromTopic(messaging, 'hope-geral');
      await sdk.setAutoInitEnabled(messaging, false).catch(() => {});
      await sdk.deleteToken(messaging).catch(() => {});
    }
    return true;
  } catch {
    return false;
  }
}

export function observePush(onMessage: (title: string, body: string, target: unknown) => void, onOpen: (target: unknown) => void) {
  if (!nativeAvailable) return;
  try {
    const sdk = require('@react-native-firebase/messaging') as typeof import('@react-native-firebase/messaging');
    const messaging = sdk.getMessaging();
    const unsubscribeMessages = sdk.onMessage(messaging, (message) => {
      if (message.notification?.title) onMessage(message.notification.title, message.notification.body ?? '', message.data?.destino);
    });
    const unsubscribeOpens = sdk.onNotificationOpenedApp(messaging, (message) => onOpen(message.data?.destino));
    void sdk.getInitialNotification(messaging).then((message) => { if (message) onOpen(message.data?.destino); }).catch(() => {});
    return () => { unsubscribeMessages(); unsubscribeOpens(); };
  } catch { return undefined; }
}
