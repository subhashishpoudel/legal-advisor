// Expo replaces __DEV__ with false in production bundles.
export const localMode = __DEV__ && process.env.EXPO_PUBLIC_LOCAL_MODE === 'true';
