import React, { useState, useRef, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Switch,
  useColorScheme,
  Alert,
  Pressable,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { useKeepAwake } from 'expo-keep-awake';
import { Colors } from '../constants/colors';
import { MORSE_CODE } from '../constants/morse';
import { textToMorse, getTimings } from '../core/MorseCodeEngine';
import { AudioTransmitter } from '../core/AudioTransmitter';
import { FlashlightTransmitter } from '../core/FlashlightTransmitter';
import { MorseDecoder } from '../core/MorseDecoder';
import { saveMessage } from '../storage/Database';
import { useSettings } from '../hooks/useSettings';
import { TransmissionMode } from '../types';

const audioTransmitter = new AudioTransmitter();
const flashlightTransmitter = new FlashlightTransmitter();
const manualDecoder = new MorseDecoder();

export default function SendScreen() {
  const colorScheme = useColorScheme();
  const theme = colorScheme === 'dark' ? Colors.dark : Colors.light;
  const { settings } = useSettings();

  const [inputText, setInputText] = useState('');
  const [morsePreview, setMorsePreview] = useState('');
  const [mode, setMode] = useState<TransmissionMode>('sound');
  const [wpm, setWpm] = useState(20);
  const [transmitting, setTransmitting] = useState(false);
  const [continuous, setContinuous] = useState(false);
  const [currentChar, setCurrentChar] = useState('');
  const [progress, setProgress] = useState(0);
  const [manualInput, setManualInput] = useState('');
  const [manualText, setManualText] = useState('');
  const [keyPressed, setKeyPressed] = useState(false);
  const pressStartRef = useRef<number>(0);

  const keepAwake = settings.keepScreenOn;
  if (keepAwake) useKeepAwake();

  useEffect(() => {
    setMode(settings.defaultTransmitMode);
    setWpm(settings.wpm);
  }, [settings.defaultTransmitMode, settings.wpm]);

  useEffect(() => {
    if (inputText) {
      setMorsePreview(textToMorse(inputText));
    } else {
      setMorsePreview('');
    }
  }, [inputText]);

  const handleTransmit = useCallback(async () => {
    if (!inputText.trim() || transmitting) return;
    setTransmitting(true);
    setProgress(0);

    const onComplete = async () => {
      setTransmitting(false);
      setCurrentChar('');
      setProgress(1);
      try {
        await saveMessage('sent', mode, inputText.trim(), textToMorse(inputText.trim()));
      } catch {}
    };

    if (mode === 'sound') {
      await audioTransmitter.start(
        inputText,
        wpm,
        settings.frequency,
        (idx) => setCurrentChar(inputText[idx] ?? ''),
        onComplete,
        continuous
      );
    } else if (mode === 'flashlight') {
      await flashlightTransmitter.start(
        inputText,
        wpm,
        (idx) => setCurrentChar(inputText[idx] ?? ''),
        onComplete,
        continuous
      );
    }
  }, [inputText, transmitting, mode, wpm, settings.frequency, continuous]);

  const handleStop = useCallback(async () => {
    if (mode === 'sound') {
      await audioTransmitter.stop();
    } else if (mode === 'flashlight') {
      await flashlightTransmitter.stop();
    }
    setTransmitting(false);
    setCurrentChar('');
  }, [mode]);

  const handleKeyPressIn = useCallback(() => {
    pressStartRef.current = Date.now();
    setKeyPressed(true);
    if (settings.haptics) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    }
  }, [settings.haptics]);

  const handleKeyPressOut = useCallback(() => {
    const duration = Date.now() - pressStartRef.current;
    setKeyPressed(false);
    const timings = getTimings(wpm);
    const symbol = duration < timings.dah * 0.6 ? '.' : '-';
    setManualInput((prev) => {
      const newInput = prev + symbol;
      const decoded = MORSE_CODE[newInput] ? undefined : undefined;
      return newInput;
    });
  }, [wpm]);

  const handleManualCharGap = useCallback(() => {
    if (!manualInput) return;
    const code = Object.entries(MORSE_CODE).find(([, v]) => v === manualInput);
    const char = code ? code[0] : '?';
    setManualText((prev) => prev + char);
    setManualInput('');
    if (settings.haptics) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
  }, [manualInput, settings.haptics]);

  const handleManualWordGap = useCallback(() => {
    handleManualCharGap();
    setManualText((prev) => prev + ' ');
  }, [handleManualCharGap]);

  const handleManualBackspace = useCallback(() => {
    if (manualInput.length > 0) {
      setManualInput((prev) => prev.slice(0, -1));
    } else {
      setManualText((prev) => prev.slice(0, -1));
    }
  }, [manualInput]);

  const handleManualSend = useCallback(async () => {
    if (!manualText.trim()) return;
    try {
      await saveMessage('sent', 'manual', manualText.trim(), textToMorse(manualText.trim()));
      Alert.alert('Saved', 'Message saved to history.');
    } catch {}
  }, [manualText]);

  const styles = makeStyles(theme);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={styles.sectionTitle}>Mode</Text>
      <View style={styles.modeSelector}>
        {(['flashlight', 'sound', 'manual'] as TransmissionMode[]).map((m) => (
          <TouchableOpacity
            key={m}
            style={[styles.modeButton, mode === m && styles.modeButtonActive]}
            onPress={() => setMode(m)}
          >
            <Text style={[styles.modeButtonText, mode === m && styles.modeButtonTextActive]}>
              {m.charAt(0).toUpperCase() + m.slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {mode !== 'manual' && (
        <>
          <Text style={styles.sectionTitle}>Message</Text>
          <View style={styles.inputWrapper}>
            <TextInput
              style={styles.input}
              value={inputText}
              onChangeText={(t) => setInputText(t.slice(0, 256))}
              placeholder="Type your message..."
              placeholderTextColor={theme.textTertiary}
              multiline
              maxLength={256}
            />
            <Text style={styles.charCount}>{inputText.length}/256</Text>
          </View>

          {morsePreview ? (
            <View style={styles.morsePreview}>
              <Text style={styles.morsePreviewText} numberOfLines={3}>{morsePreview}</Text>
            </View>
          ) : null}

          <Text style={styles.sectionTitle}>Speed: {wpm} WPM</Text>
          <View style={styles.sliderRow}>
            <Text style={styles.sliderLabel}>10</Text>
            <View style={styles.sliderTrack}>
              {Array.from({ length: 41 }, (_, i) => i + 10).map((v) => (
                <TouchableOpacity
                  key={v}
                  style={[styles.sliderTick, wpm === v && styles.sliderTickActive]}
                  onPress={() => setWpm(v)}
                />
              ))}
            </View>
            <Text style={styles.sliderLabel}>50</Text>
          </View>
          <View style={styles.sliderSteps}>
            {[10, 20, 30, 40, 50].map((v) => (
              <TouchableOpacity key={v} onPress={() => setWpm(v)} style={styles.wpmPreset}>
                <Text style={[styles.wpmPresetText, wpm === v && styles.wpmPresetTextActive]}>{v}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={styles.continuousRow}>
            <Text style={styles.label}>Continuously Transmit</Text>
            <Switch
              value={continuous}
              onValueChange={setContinuous}
              trackColor={{ false: theme.border, true: Colors.primary }}
              thumbColor="#fff"
            />
          </View>

          {transmitting && currentChar ? (
            <View style={styles.currentCharBox}>
              <Text style={styles.currentCharLabel}>Sending:</Text>
              <Text style={styles.currentChar}>{currentChar}</Text>
              <Text style={styles.currentCharMorse}>{MORSE_CODE[currentChar.toUpperCase()] ?? ''}</Text>
            </View>
          ) : null}

          {transmitting && (
            <View style={styles.progressBar}>
              <View style={[styles.progressFill, { width: `${progress * 100}%` }]} />
            </View>
          )}

          <View style={styles.buttonRow}>
            {!transmitting ? (
              <TouchableOpacity
                style={[styles.transmitButton, !inputText.trim() && styles.buttonDisabled]}
                onPress={handleTransmit}
                disabled={!inputText.trim()}
              >
                <Text style={styles.transmitButtonText}>Transmit</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity style={styles.stopButton} onPress={handleStop}>
                <Text style={styles.stopButtonText}>Stop</Text>
              </TouchableOpacity>
            )}
          </View>
        </>
      )}

      {mode === 'manual' && (
        <>
          <Text style={styles.sectionTitle}>Telegraph Key</Text>
          <View style={styles.manualDisplay}>
            <Text style={styles.manualText}>{manualText || 'Start tapping...'}</Text>
            {manualInput ? (
              <Text style={styles.manualInputIndicator}>{manualInput}</Text>
            ) : null}
          </View>

          <Pressable
            style={({ pressed }) => [styles.telegraphKey, (pressed || keyPressed) && styles.telegraphKeyActive]}
            onPressIn={handleKeyPressIn}
            onPressOut={handleKeyPressOut}
          >
            <Text style={styles.telegraphKeyText}>KEY</Text>
            <Text style={styles.telegraphKeyHint}>Short = dit  •  Long = dah</Text>
          </Pressable>

          <View style={styles.manualButtonRow}>
            <TouchableOpacity style={styles.manualButton} onPress={handleManualCharGap}>
              <Text style={styles.manualButtonText}>Char Gap</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.manualButton} onPress={handleManualWordGap}>
              <Text style={styles.manualButtonText}>Word Gap</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.manualButton} onPress={handleManualBackspace}>
              <Text style={styles.manualButtonText}>⌫</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={[styles.transmitButton, !manualText.trim() && styles.buttonDisabled]}
            onPress={handleManualSend}
            disabled={!manualText.trim()}
          >
            <Text style={styles.transmitButtonText}>Save to History</Text>
          </TouchableOpacity>
        </>
      )}
    </ScrollView>
  );
}

function makeStyles(theme: typeof Colors.light) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.background },
    content: { padding: 16, paddingBottom: 32 },
    sectionTitle: { fontSize: 13, fontWeight: '600', color: theme.textSecondary, marginTop: 16, marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.5 },
    modeSelector: { flexDirection: 'row', backgroundColor: theme.surface, borderRadius: 10, padding: 4 },
    modeButton: { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: 8 },
    modeButtonActive: { backgroundColor: Colors.primary },
    modeButtonText: { fontSize: 14, fontWeight: '600', color: theme.textSecondary },
    modeButtonTextActive: { color: '#fff' },
    inputWrapper: { backgroundColor: theme.inputBackground, borderRadius: 10, borderWidth: 1, borderColor: theme.border, padding: 12 },
    input: { fontSize: 16, color: theme.text, minHeight: 80 },
    charCount: { fontSize: 12, color: theme.textTertiary, textAlign: 'right', marginTop: 4 },
    morsePreview: { backgroundColor: theme.surface, borderRadius: 10, padding: 12, marginTop: 8 },
    morsePreviewText: { fontSize: 14, color: theme.textSecondary, fontFamily: 'monospace', letterSpacing: 1 },
    sliderRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    sliderLabel: { fontSize: 12, color: theme.textSecondary, width: 24, textAlign: 'center' },
    sliderTrack: { flex: 1, flexDirection: 'row', alignItems: 'center', height: 44, justifyContent: 'space-around' },
    sliderTick: { width: 6, height: 6, borderRadius: 3, backgroundColor: theme.border },
    sliderTickActive: { backgroundColor: Colors.primary, width: 12, height: 12, borderRadius: 6 },
    sliderSteps: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
    wpmPreset: { paddingHorizontal: 8, paddingVertical: 6, borderRadius: 6, minWidth: 44, alignItems: 'center' },
    wpmPresetText: { fontSize: 13, color: theme.textSecondary },
    wpmPresetTextActive: { color: Colors.primary, fontWeight: '700' },
    continuousRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: theme.border },
    label: { fontSize: 16, color: theme.text },
    currentCharBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: theme.surface, borderRadius: 10, padding: 12, marginTop: 12, gap: 12 },
    currentCharLabel: { fontSize: 14, color: theme.textSecondary },
    currentChar: { fontSize: 28, fontWeight: '700', color: Colors.accent },
    currentCharMorse: { fontSize: 20, color: Colors.primary, letterSpacing: 2 },
    progressBar: { height: 4, backgroundColor: theme.surface, borderRadius: 2, marginTop: 12, overflow: 'hidden' },
    progressFill: { height: '100%', backgroundColor: Colors.primary, borderRadius: 2 },
    buttonRow: { marginTop: 16 },
    transmitButton: { backgroundColor: Colors.primary, borderRadius: 12, paddingVertical: 16, alignItems: 'center', minHeight: 44 },
    stopButton: { backgroundColor: Colors.error, borderRadius: 12, paddingVertical: 16, alignItems: 'center', minHeight: 44 },
    buttonDisabled: { opacity: 0.4 },
    transmitButtonText: { fontSize: 16, fontWeight: '700', color: '#fff' },
    stopButtonText: { fontSize: 16, fontWeight: '700', color: '#fff' },
    manualDisplay: { backgroundColor: theme.surface, borderRadius: 10, padding: 16, minHeight: 80, marginBottom: 16 },
    manualText: { fontSize: 18, color: theme.text, fontWeight: '500' },
    manualInputIndicator: { fontSize: 24, color: Colors.accent, marginTop: 8, letterSpacing: 4 },
    telegraphKey: { backgroundColor: Colors.primary, borderRadius: 16, paddingVertical: 40, alignItems: 'center', marginBottom: 16, minHeight: 120, elevation: 4, shadowColor: Colors.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8 },
    telegraphKeyActive: { backgroundColor: Colors.accent, elevation: 8, transform: [{ scale: 0.97 }] },
    telegraphKeyText: { fontSize: 28, fontWeight: '900', color: '#fff', letterSpacing: 4 },
    telegraphKeyHint: { fontSize: 12, color: 'rgba(255,255,255,0.7)', marginTop: 8 },
    manualButtonRow: { flexDirection: 'row', gap: 8, marginBottom: 16 },
    manualButton: { flex: 1, backgroundColor: theme.surface, borderRadius: 10, paddingVertical: 12, alignItems: 'center', minHeight: 44 },
    manualButtonText: { fontSize: 14, fontWeight: '600', color: theme.text },
  });
}
