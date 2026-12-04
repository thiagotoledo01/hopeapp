import type { ConfigContext, ExpoConfig } from 'expo/config';
import { version } from './package.json';

export default ({ config }: ConfigContext): ExpoConfig => {
  const isSupabase = process.env.EXPO_PUBLIC_BACKEND_PROVIDER !== 'firebase';
  const androidFile = isSupabase?undefined:process.env.GOOGLE_SERVICES_JSON;
  const iosFile = isSupabase?undefined:process.env.GOOGLE_SERVICE_INFO_PLIST;
  return {
    ...config,
    name: 'Hope App',
    slug: 'hope-app',
    version,
    scheme: 'hope',
    icon: './assets/hope-icon.png',
    ...(process.env.EXPO_PROJECT_ID ? {extra:{...config.extra,eas:{projectId:process.env.EXPO_PROJECT_ID}}} : {}),
    orientation: 'portrait',
    userInterfaceStyle: 'light',
    ios: { bundleIdentifier: 'br.org.hope.app', supportsTablet: true, ...(iosFile && {
      googleServicesFile: iosFile,
      entitlements: { 'aps-environment': process.env.EAS_BUILD_PROFILE === 'production' ? 'production' : 'development', 'com.apple.developer.devicecheck.appattest-environment': 'production' },
      infoPlist: { UIBackgroundModes: ['remote-notification'] },
    }) },
    android: { package: 'br.org.hope.app', ...(androidFile && { googleServicesFile: androidFile }) },
    plugins: [
      'expo-router',
      'expo-secure-store',
      'expo-notifications',
      ...(androidFile || iosFile ? ['@react-native-firebase/app', '@react-native-firebase/app-check', '@react-native-firebase/messaging'] : []),
      ...(iosFile ? [['expo-build-properties', { ios: { useFrameworks: 'static' } }] as [string, object]] : []),
    ],
  };
};
