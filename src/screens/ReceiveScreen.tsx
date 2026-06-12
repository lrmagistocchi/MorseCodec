import React, { useState, useRef, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  useColorScheme,
  Alert,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Colors } from '../constants/colors';
import { SignalProcessor } from '../core/SignalProcessor';
import { MorseDecoder } from '../core/MorseDecoder';
import { textToMorse } from '../core/MorseCodeEngine';
import { saveMessage } from '../storage/Database';
import { useSettings } from '../hooks/useSettings';
import { ReceiveMode } from '../types';

const signalProcessor = new SignalProcessor();
const decoder = new MorseDecoder();

export default function ReceiveScreen() {
  const colorScheme = useColorScheme();
  const theme = colorScheme === 'dark' ? Colors.dark : Colors.light;
  const { settings } = useSettings();
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();

  const [mode, setMode] = useState<ReceiveMode>('microphone');
  const [active, setActive] = useState(false);
  const [decodedText, setDecodedText] = useState('');
  const [signalOn, setSignalOn] = useState(false);
  const [signalLevel, setSignalLevel] = useState(0);

  useEffect(() => {
    decoder.setWpm(settings.wpm);
    signalProcessor.setSensitivity(settings.sensitivity);
  }, [settings.wpm, settings.sensitivity]);

  const handleSignal = useCallback((isOn: boolean) => {
    setSignalOn(isOn);
    decoder.processSignal(isOn, Date.now());
    setDecodedText(decoder.getCurrentBuffer());
  }, []);

  const startReceiving = useCallback(async () => {
    decoder.reset();
    setDecodedText('');
    setActive(true);

    if (mode === 'microphone') {
      await signalProcessor.startAudio(handleSignal);
    }
  }, [mode, handleSignal]);

  const stopReceiving = useCallback(async () => {
    setActive(false);
    if (mode === 'microphone') {
      await signalProcessor.stopAudio();
    }
    setSignalOn(false);
  }, [mode]);

  const handleSave = useCallback(async () => {
    const text = decoder.getDecodedText();
    if (!text.trim()) {
      Alert.alert('Nothing to save', 'No message has been decoded yet.');
      return;
    }
    try {
      await saveMessage('received', mode, text.trim(), textToMorse(text.trim()));
      Alert.alert('Saved', 'Message saved to history.');
    } catch {
      Alert.alert('Error', 'Failed to save message.');
    }
  }, [mode]);

  const requestCamera = useCallback(async () => {
    const result = await requestCameraPermission();
    if (!result.granted) {
      Alert.alert('Permission Required', 'Camera permission is needed for visual morse code detection.');
    }
  }, [requestCameraPermission]);

  const styles = makeStyles(theme);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.sectionTitle}>Mode</Text>
      <View style={styles.modeSelector}>
        {(['camera', 'microphone'] as ReceiveMode[]).map((m) => (
          <TouchableOpacity
            key={m}
            style={[styles.modeButton, mode === m && styles.modeButtonActive]}
            onPress={() => {
              if (active) stopReceiving();
              setMode(m);
            }}
          >
            <Text style={[styles.modeButtonText, mode === m && styles.modeButtonTextActive]}>
              {m.charAt(0).toUpperCase() + m.slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {mode === 'camera' && (
        <View style={styles.cameraContainer}>
          {!cameraPermission?.granted ? (
            <TouchableOpacity style={styles.permissionButton} onPress={requestCamera}>
              <Text style={styles.permissionButtonText}>Grant Camera Permission</Text>
            </TouchableOpacity>
          ) : (
            <CameraView style={styles.camera} facing="back">
              <View style={styles.cameraOverlay}>
                <View style={[styles.signalIndicator, signalOn && styles.signalIndicatorOn]} />
                <Text style={styles.cameraOverlayText}>{decodedText || 'Waiting for signal...'}</Text>
              </View>
            </CameraView>
          )}
        </View>
      )}

      {mode === 'microphone' && (
        <View style={styles.audioContainer}>
          <View style={styles.signalMeter}>
            <View style={[styles.signalMeterFill, { height: `${signalOn ? 80 : 10}%`, backgroundColor: signalOn ? Colors.success : theme.border }]} />
          </View>
          <View style={[styles.signalBadge, signalOn && styles.signalBadgeActive]}>
            <Text style={styles.signalBadgeText}>{signalOn ? 'SIGNAL' : 'SILENCE'}</Text>
          </View>
        </View>
      )}

      <View style={styles.decodedContainer}>
        <Text style={styles.sectionTitle}>Decoded Message</Text>
        <View style={styles.decodedBox}>
          <Text style={styles.decodedText}>{decodedText || 'Nothing decoded yet...'}</Text>
        </View>
      </View>

      <View style={styles.buttonRow}>
        {!active ? (
          <TouchableOpacity style={styles.startButton} onPress={startReceiving}>
            <Text style={styles.buttonText}>Start Receiving</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity style={styles.stopButton} onPress={stopReceiving}>
            <Text style={styles.buttonText}>Stop</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity
          style={[styles.saveButton, !decodedText.trim() && styles.buttonDisabled]}
          onPress={handleSave}
          disabled={!decodedText.trim()}
        >
          <Text style={styles.buttonText}>Save</Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity
        style={styles.clearButton}
        onPress={() => {
          decoder.reset();
          setDecodedText('');
        }}
      >
        <Text style={styles.clearButtonText}>Clear</Text>
      </TouchableOpacity>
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
    cameraContainer: { height: 240, borderRadius: 12, overflow: 'hidden', marginTop: 8, backgroundColor: '#000' },
    camera: { flex: 1 },
    cameraOverlay: { ...StyleSheet.absoluteFillObject, justifyContent: 'flex-end', padding: 12, backgroundColor: 'rgba(0,0,0,0.3)' },
    cameraOverlayText: { color: '#fff', fontSize: 16, fontWeight: '600' },
    signalIndicator: { width: 16, height: 16, borderRadius: 8, backgroundColor: '#888', marginBottom: 8 },
    signalIndicatorOn: { backgroundColor: Colors.success },
    permissionButton: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    permissionButtonText: { color: Colors.primary, fontSize: 16, fontWeight: '600' },
    audioContainer: { alignItems: 'center', paddingVertical: 24, gap: 16 },
    signalMeter: { width: 60, height: 120, backgroundColor: theme.surface, borderRadius: 8, overflow: 'hidden', justifyContent: 'flex-end' },
    signalMeterFill: { width: '100%', borderRadius: 8, transition: '0.1s' },
    signalBadge: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, backgroundColor: theme.surface },
    signalBadgeActive: { backgroundColor: Colors.success },
    signalBadgeText: { fontSize: 13, fontWeight: '700', color: '#fff' },
    decodedContainer: {},
    decodedBox: { backgroundColor: theme.surface, borderRadius: 10, padding: 16, minHeight: 100 },
    decodedText: { fontSize: 18, color: theme.text, lineHeight: 28 },
    buttonRow: { flexDirection: 'row', gap: 12, marginTop: 16 },
    startButton: { flex: 1, backgroundColor: Colors.success, borderRadius: 12, paddingVertical: 16, alignItems: 'center', minHeight: 44 },
    stopButton: { flex: 1, backgroundColor: Colors.error, borderRadius: 12, paddingVertical: 16, alignItems: 'center', minHeight: 44 },
    saveButton: { flex: 1, backgroundColor: Colors.primary, borderRadius: 12, paddingVertical: 16, alignItems: 'center', minHeight: 44 },
    buttonDisabled: { opacity: 0.4 },
    buttonText: { fontSize: 16, fontWeight: '700', color: '#fff' },
    clearButton: { marginTop: 12, alignItems: 'center', paddingVertical: 12 },
    clearButtonText: { fontSize: 14, color: theme.textSecondary },
  });
}
