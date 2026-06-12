import { useState, useEffect, useCallback } from 'react';
import { Settings } from '../types';
import { getSettings, saveSettings, DEFAULT_SETTINGS } from '../storage/Settings';

export function useSettings() {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    getSettings().then((s) => {
      setSettings(s);
      setLoaded(true);
    });
  }, []);

  const updateSettings = useCallback(async (updates: Partial<Settings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...updates };
      saveSettings(next).catch(() => {});
      return next;
    });
  }, []);

  return { settings, updateSettings, loaded };
}
