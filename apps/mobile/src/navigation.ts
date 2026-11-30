import { router as expoRouter } from 'expo-router';
import { Platform } from 'react-native';

export function releaseWebFocus() {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return;
  const current = document.activeElement;
  if (current instanceof HTMLElement && current !== document.body) current.blur();
}

function beforeNavigation<Args extends unknown[], Result>(move: (...args: Args) => Result) {
  return (...args: Args) => {
    releaseWebFocus();
    return move(...args);
  };
}

export const router = {
  ...expoRouter,
  push: beforeNavigation(expoRouter.push),
  navigate: beforeNavigation(expoRouter.navigate),
  replace: beforeNavigation(expoRouter.replace),
  back: beforeNavigation(expoRouter.back),
};
