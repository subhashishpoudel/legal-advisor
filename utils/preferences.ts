import * as FileSystem from 'expo-file-system';
import { Platform } from 'react-native';

const key = 'nyaya-preferences';
export const languages = { en: 'English', ne: 'Nepali', hi: 'Hindi', mai: 'Maithili', bho: 'Bhojpuri', new: 'Newari' };
export type Language = keyof typeof languages;

function path(name: string) {
  if (!FileSystem.documentDirectory) throw new Error('Device storage unavailable');
  return FileSystem.documentDirectory + key + '-' + name;
}

export async function readPreference(name: string) {
  if (Platform.OS === 'web') return localStorage.getItem(key + name);
  const uri = path(name);
  return (await FileSystem.getInfoAsync(uri)).exists ? FileSystem.readAsStringAsync(uri) : null;
}

export async function writePreference(name: string, value: string) {
  if (Platform.OS === 'web') localStorage.setItem(key + name, value);
  else await FileSystem.writeAsStringAsync(path(name), value);
}

export async function clearPreferences() {
  for (const name of ['language', 'app_theme']) {
    if (Platform.OS === 'web') localStorage.removeItem(key + name);
    else await FileSystem.deleteAsync(path(name), { idempotent: true });
  }
}

export async function replyLanguage(): Promise<Language> {
  const code = await readPreference('language').catch(() => null);
  return code && Object.hasOwn(languages, code) ? code as Language : 'en';
}
