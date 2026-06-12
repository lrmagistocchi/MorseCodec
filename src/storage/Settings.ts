import AsyncStorage from '@react-native-async-storage/async-storage';
import { Settings } from '../types';

export const DEFAULT_SETTINGS: Settings = {
  wpm: 20,
  frequency: 440,
  sensitivity: 50,
  darkMode: false,
  haptics: true,
  keepScreenOn: false,
  defaultTransmitMode: 'sound',
  defaultReceiveMode: 'microphone',
  autoStopTimeout: 5,
};

const SETTINGS_KEY = '@morsecodec_settings';

export async function getSettings(): Promise<Settings> {
  try {
    const stored = await AsyncStorage.getItem(SETTINGS_KEY);
    if (stored) {
      return { ...DEFAULT_SETTINGS, ...JSON.parse(stored) };
    }
    return DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(settings: Settings): Promise<void> {
  await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}
