const firebaseOnly = ['app', 'app-check', 'auth', 'messaging'];
module.exports = process.env.EXPO_PUBLIC_BACKEND_PROVIDER === 'firebase' ? {} : {
  dependencies: Object.fromEntries(firebaseOnly.map(name => [
    `@react-native-firebase/${name}`, { platforms: { android: null, ios: null } },
  ])),
};
