import React from 'react';
import {
  View,
  Text,
  Switch,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  useColorScheme,
} from 'react-native';
import { Colors } from '../constants/colors';
import { useSettings } from '../hooks/useSettings';
import { TransmissionMode, ReceiveMode } from '../types';

export default function SettingsScreen() {
  const colorScheme = useColorScheme();
  const theme = colorScheme === 'dark' ? Colors.dark : Colors.light;
  const { settings, updateSettings } = useSettings();

  const styles = makeStyles(theme);

  const renderSlider = (
    label: string,
    value: number,
    min: number,
    max: number,
    step: number,
    unit: string,
    onValueChange: (v: number) => void
  ) => {
    const steps = Math.round((max - min) / step) + 1;
    return (
      <View style={styles.sliderRow}>
        <View style={styles.sliderLabelRow}>
          <Text style={styles.settingLabel}>{label}</Text>
          <Text style={styles.settingValue}>{value}{unit}</Text>
        </View>
        <View style={styles.sliderTrack}>
          {Array.from({ length: steps }, (_, i) => min + i * step).map((v) => (
            <TouchableOpacity
              key={v}
              style={[styles.sliderDot, Math.abs(value - v) < step / 2 && styles.sliderDotActive]}
              onPress={() => onValueChange(v)}
            />
          ))}
        </View>
        <View style={styles.sliderBounds}>
          <Text style={styles.boundText}>{min}{unit}</Text>
          <Text style={styles.boundText}>{max}{unit}</Text>
        </View>
      </View>
    );
  };

  const renderToggle = (label: string, value: boolean, onValueChange: (v: boolean) => void, subtitle?: string) => (
    <View style={styles.row}>
      <View style={styles.rowLeft}>
        <Text style={styles.settingLabel}>{label}</Text>
        {subtitle ? <Text style={styles.settingSubtitle}>{subtitle}</Text> : null}
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={{ false: theme.border, true: Colors.primary }}
        thumbColor="#fff"
      />
    </View>
  );

  const renderPicker = <T extends string>(
    label: string,
    value: T,
    options: T[],
    onChange: (v: T) => void
  ) => (
    <View style={styles.pickerRow}>
      <Text style={styles.settingLabel}>{label}</Text>
      <View style={styles.pickerOptions}>
        {options.map((o) => (
          <TouchableOpacity
            key={o}
            style={[styles.pickerOption, value === o && styles.pickerOptionActive]}
            onPress={() => onChange(o)}
          >
            <Text style={[styles.pickerOptionText, value === o && styles.pickerOptionTextActive]}>
              {o}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.sectionHeader}>Transmission</Text>
      <View style={styles.section}>
        {renderSlider('Default Speed', settings.wpm, 10, 50, 5, ' WPM', (v) => updateSettings({ wpm: v }))}
        {renderSlider('Sound Frequency', settings.frequency, 100, 2000, 100, ' Hz', (v) => updateSettings({ frequency: v }))}
        {renderPicker<TransmissionMode>(
          'Default Mode',
          settings.defaultTransmitMode,
          ['sound', 'flashlight', 'manual'],
          (v) => updateSettings({ defaultTransmitMode: v })
        )}
      </View>

      <Text style={styles.sectionHeader}>Reception</Text>
      <View style={styles.section}>
        {renderSlider('Sensitivity', settings.sensitivity, 0, 100, 10, '%', (v) => updateSettings({ sensitivity: v }))}
        {renderSlider('Auto-stop Timeout', settings.autoStopTimeout, 1, 30, 1, 's', (v) => updateSettings({ autoStopTimeout: v }))}
        {renderPicker<ReceiveMode>(
          'Default Receive Mode',
          settings.defaultReceiveMode,
          ['microphone', 'camera'],
          (v) => updateSettings({ defaultReceiveMode: v })
        )}
      </View>

      <Text style={styles.sectionHeader}>General</Text>
      <View style={styles.section}>
        {renderToggle('Dark Mode', settings.darkMode, (v) => updateSettings({ darkMode: v }), 'Override system setting')}
        {renderToggle('Haptic Feedback', settings.haptics, (v) => updateSettings({ haptics: v }))}
        {renderToggle('Keep Screen On', settings.keepScreenOn, (v) => updateSettings({ keepScreenOn: v }), 'During transmission')}
      </View>

      <Text style={styles.sectionHeader}>About</Text>
      <View style={styles.section}>
        <View style={styles.aboutRow}>
          <Text style={styles.aboutLabel}>Version</Text>
          <Text style={styles.aboutValue}>1.0.0</Text>
        </View>
        <View style={styles.aboutRow}>
          <Text style={styles.aboutLabel}>App</Text>
          <Text style={styles.aboutValue}>MorseCodec</Text>
        </View>
        <Text style={styles.aboutDescription}>
          A free, offline Morse code encoder and decoder. Supports sending via flashlight, sound beeps, or manual key. Receive via camera or microphone. Works completely offline.
        </Text>
      </View>
    </ScrollView>
  );
}

function makeStyles(theme: typeof Colors.light) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.background },
    content: { paddingBottom: 32 },
    sectionHeader: { fontSize: 13, fontWeight: '700', color: theme.textSecondary, paddingHorizontal: 16, paddingTop: 24, paddingBottom: 8, textTransform: 'uppercase', letterSpacing: 0.5 },
    section: { backgroundColor: theme.card, borderTopWidth: 1, borderBottomWidth: 1, borderColor: theme.border },
    row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: theme.border },
    rowLeft: { flex: 1, paddingRight: 8 },
    settingLabel: { fontSize: 16, color: theme.text },
    settingSubtitle: { fontSize: 12, color: theme.textTertiary, marginTop: 2 },
    settingValue: { fontSize: 15, color: Colors.primary, fontWeight: '600' },
    sliderRow: { paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: theme.border },
    sliderLabelRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
    sliderTrack: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, justifyContent: 'space-between' },
    sliderDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: theme.border, marginVertical: 2 },
    sliderDotActive: { backgroundColor: Colors.primary, width: 14, height: 14, borderRadius: 7 },
    sliderBounds: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
    boundText: { fontSize: 11, color: theme.textTertiary },
    pickerRow: { paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: theme.border },
    pickerOptions: { flexDirection: 'row', gap: 8, marginTop: 8, flexWrap: 'wrap' },
    pickerOption: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.border, minHeight: 44, justifyContent: 'center' },
    pickerOptionActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
    pickerOptionText: { fontSize: 14, color: theme.textSecondary, fontWeight: '500' },
    pickerOptionTextActive: { color: '#fff', fontWeight: '700' },
    aboutRow: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: theme.border },
    aboutLabel: { fontSize: 16, color: theme.text },
    aboutValue: { fontSize: 16, color: theme.textSecondary },
    aboutDescription: { padding: 16, fontSize: 14, color: theme.textSecondary, lineHeight: 22 },
  });
}
