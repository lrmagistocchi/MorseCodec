import React, { useState, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  FlatList,
  useColorScheme,
  Pressable,
} from 'react-native';
import { Colors } from '../constants/colors';
import { MORSE_CODE } from '../constants/morse';
import { AudioTransmitter } from '../core/AudioTransmitter';
import { getTimings } from '../core/MorseCodeEngine';
import { useSettings } from '../hooks/useSettings';

const audioTransmitter = new AudioTransmitter();

const CHAR_ENTRIES = Object.entries(MORSE_CODE).filter(([k]) => k.length === 1);

function groupEntries() {
  const letters = CHAR_ENTRIES.filter(([k]) => /[A-Z]/.test(k));
  const numbers = CHAR_ENTRIES.filter(([k]) => /[0-9]/.test(k));
  const punct = CHAR_ENTRIES.filter(([k]) => !/[A-Z0-9]/.test(k));
  return { letters, numbers, punct };
}

const PRACTICE_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'.split('');

export default function LearnScreen() {
  const colorScheme = useColorScheme();
  const theme = colorScheme === 'dark' ? Colors.dark : Colors.light;
  const { settings } = useSettings();

  const [tab, setTab] = useState<'reference' | 'practice'>('reference');
  const [practiceMode, setPracticeMode] = useState<'guided' | 'free'>('guided');
  const [targetChar, setTargetChar] = useState(() => PRACTICE_CHARS[Math.floor(Math.random() * PRACTICE_CHARS.length)]);
  const [currentInput, setCurrentInput] = useState('');
  const [stats, setStats] = useState({ correct: 0, attempts: 0, streak: 0 });
  const [lastResult, setLastResult] = useState<'correct' | 'wrong' | null>(null);
  const pressStartRef = useRef(0);
  const [keyActive, setKeyActive] = useState(false);

  const { letters, numbers, punct } = groupEntries();

  const playChar = useCallback(async (char: string) => {
    await audioTransmitter.stop();
    await audioTransmitter.start(char, settings.wpm, settings.frequency, () => {}, () => {}, false);
  }, [settings.wpm, settings.frequency]);

  const handleKeyDown = useCallback(() => {
    pressStartRef.current = Date.now();
    setKeyActive(true);
  }, []);

  const handleKeyUp = useCallback(() => {
    const duration = Date.now() - pressStartRef.current;
    setKeyActive(false);
    const timings = getTimings(settings.wpm);
    const symbol = duration < timings.dah * 0.6 ? '.' : '-';
    setCurrentInput((prev) => prev + symbol);
  }, [settings.wpm]);

  const checkAnswer = useCallback(() => {
    if (!currentInput) return;
    const expected = MORSE_CODE[targetChar];
    const correct = currentInput === expected;
    setLastResult(correct ? 'correct' : 'wrong');
    setStats((prev) => ({
      correct: prev.correct + (correct ? 1 : 0),
      attempts: prev.attempts + 1,
      streak: correct ? prev.streak + 1 : 0,
    }));
    setTimeout(() => {
      setCurrentInput('');
      setLastResult(null);
      if (correct) {
        setTargetChar(PRACTICE_CHARS[Math.floor(Math.random() * PRACTICE_CHARS.length)]);
      }
    }, 800);
  }, [currentInput, targetChar]);

  const accuracy = stats.attempts > 0 ? Math.round((stats.correct / stats.attempts) * 100) : 0;

  const styles = makeStyles(theme);

  const renderCharCard = ({ item }: { item: [string, string] }) => (
    <View style={styles.charCard}>
      <Text style={styles.charLetter}>{item[0]}</Text>
      <Text style={styles.charMorse}>{item[1]}</Text>
      <TouchableOpacity style={styles.playButton} onPress={() => playChar(item[0])}>
        <Text style={styles.playButtonText}>▶</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <View style={styles.container}>
      <View style={styles.tabBar}>
        {(['reference', 'practice'] as const).map((t) => (
          <TouchableOpacity
            key={t}
            style={[styles.tab, tab === t && styles.tabActive]}
            onPress={() => setTab(t)}
          >
            <Text style={[styles.tabText, tab === t && styles.tabTextActive]}>
              {t.charAt(0).toUpperCase() + t.slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {tab === 'reference' && (
        <ScrollView contentContainerStyle={styles.referenceContent}>
          <Text style={styles.groupTitle}>Letters</Text>
          <FlatList
            data={letters}
            renderItem={renderCharCard}
            keyExtractor={([k]) => k}
            numColumns={3}
            scrollEnabled={false}
          />
          <Text style={styles.groupTitle}>Numbers</Text>
          <FlatList
            data={numbers}
            renderItem={renderCharCard}
            keyExtractor={([k]) => k}
            numColumns={3}
            scrollEnabled={false}
          />
          <Text style={styles.groupTitle}>Punctuation</Text>
          <FlatList
            data={punct}
            renderItem={renderCharCard}
            keyExtractor={([k]) => k}
            numColumns={3}
            scrollEnabled={false}
          />
        </ScrollView>
      )}

      {tab === 'practice' && (
        <ScrollView contentContainerStyle={styles.practiceContent}>
          <View style={styles.practiceModeRow}>
            {(['guided', 'free'] as const).map((m) => (
              <TouchableOpacity
                key={m}
                style={[styles.practiceModeButton, practiceMode === m && styles.practiceModeButtonActive]}
                onPress={() => setPracticeMode(m)}
              >
                <Text style={[styles.practiceModeText, practiceMode === m && styles.practiceModeTextActive]}>
                  {m.charAt(0).toUpperCase() + m.slice(1)}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {practiceMode === 'guided' && (
            <View style={styles.guidedTarget}>
              <Text style={styles.guidedLabel}>Send this character:</Text>
              <Text style={styles.guidedChar}>{targetChar}</Text>
              <Text style={styles.guidedMorse}>{MORSE_CODE[targetChar]}</Text>
              <TouchableOpacity onPress={() => playChar(targetChar)} style={styles.listenButton}>
                <Text style={styles.listenButtonText}>▶ Listen</Text>
              </TouchableOpacity>
            </View>
          )}

          <View style={styles.inputDisplay}>
            <Text style={styles.inputDisplayText}>{currentInput || '—'}</Text>
            {lastResult && (
              <Text style={[styles.resultText, lastResult === 'correct' ? styles.correctText : styles.wrongText]}>
                {lastResult === 'correct' ? 'Correct!' : 'Wrong'}
              </Text>
            )}
          </View>

          <Pressable
            style={({ pressed }) => [styles.practiceKey, (pressed || keyActive) && styles.practiceKeyActive]}
            onPressIn={handleKeyDown}
            onPressOut={handleKeyUp}
          >
            <Text style={styles.practiceKeyText}>KEY</Text>
          </Pressable>

          <View style={styles.practiceButtons}>
            <TouchableOpacity style={styles.practiceAction} onPress={() => setCurrentInput('')}>
              <Text style={styles.practiceActionText}>Clear</Text>
            </TouchableOpacity>
            {practiceMode === 'guided' && (
              <TouchableOpacity style={[styles.practiceAction, styles.checkButton]} onPress={checkAnswer}>
                <Text style={[styles.practiceActionText, { color: '#fff' }]}>Check</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={styles.practiceAction}
              onPress={() => {
                setStats({ correct: 0, attempts: 0, streak: 0 });
                setCurrentInput('');
                setLastResult(null);
              }}
            >
              <Text style={styles.practiceActionText}>Reset</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.statsPanel}>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{accuracy}%</Text>
              <Text style={styles.statLabel}>Accuracy</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{stats.streak}</Text>
              <Text style={styles.statLabel}>Streak</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{stats.attempts}</Text>
              <Text style={styles.statLabel}>Total</Text>
            </View>
          </View>
        </ScrollView>
      )}
    </View>
  );
}

function makeStyles(theme: typeof Colors.light) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.background },
    tabBar: { flexDirection: 'row', backgroundColor: theme.surface, borderBottomWidth: 1, borderBottomColor: theme.border },
    tab: { flex: 1, paddingVertical: 14, alignItems: 'center' },
    tabActive: { borderBottomWidth: 2, borderBottomColor: Colors.primary },
    tabText: { fontSize: 15, fontWeight: '600', color: theme.textSecondary },
    tabTextActive: { color: Colors.primary },
    referenceContent: { padding: 12, paddingBottom: 32 },
    groupTitle: { fontSize: 13, fontWeight: '700', color: theme.textSecondary, marginTop: 16, marginBottom: 8, textTransform: 'uppercase' },
    charCard: { flex: 1, margin: 4, backgroundColor: theme.card, borderRadius: 10, padding: 10, alignItems: 'center', borderWidth: 1, borderColor: theme.border },
    charLetter: { fontSize: 22, fontWeight: '700', color: Colors.primary },
    charMorse: { fontSize: 13, color: theme.textSecondary, marginVertical: 4, letterSpacing: 2 },
    playButton: { marginTop: 4, width: 32, height: 32, borderRadius: 16, backgroundColor: Colors.primary + '22', alignItems: 'center', justifyContent: 'center' },
    playButtonText: { fontSize: 12, color: Colors.primary },
    practiceContent: { padding: 16, paddingBottom: 32 },
    practiceModeRow: { flexDirection: 'row', backgroundColor: theme.surface, borderRadius: 10, padding: 4, marginBottom: 16 },
    practiceModeButton: { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: 8 },
    practiceModeButtonActive: { backgroundColor: Colors.primary },
    practiceModeText: { fontSize: 14, fontWeight: '600', color: theme.textSecondary },
    practiceModeTextActive: { color: '#fff' },
    guidedTarget: { alignItems: 'center', backgroundColor: theme.surface, borderRadius: 12, padding: 24, marginBottom: 16 },
    guidedLabel: { fontSize: 14, color: theme.textSecondary, marginBottom: 8 },
    guidedChar: { fontSize: 64, fontWeight: '900', color: Colors.primary },
    guidedMorse: { fontSize: 24, color: theme.textSecondary, letterSpacing: 4, marginBottom: 12 },
    listenButton: { backgroundColor: Colors.primary + '22', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20 },
    listenButtonText: { color: Colors.primary, fontWeight: '600' },
    inputDisplay: { backgroundColor: theme.surface, borderRadius: 10, padding: 16, alignItems: 'center', marginBottom: 16, minHeight: 70 },
    inputDisplayText: { fontSize: 32, letterSpacing: 6, color: theme.text },
    resultText: { fontSize: 18, fontWeight: '700', marginTop: 8 },
    correctText: { color: Colors.success },
    wrongText: { color: Colors.error },
    practiceKey: { backgroundColor: Colors.primary, borderRadius: 16, paddingVertical: 40, alignItems: 'center', marginBottom: 16, elevation: 4, shadowColor: Colors.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8 },
    practiceKeyActive: { backgroundColor: Colors.accent, transform: [{ scale: 0.97 }] },
    practiceKeyText: { fontSize: 24, fontWeight: '900', color: '#fff', letterSpacing: 4 },
    practiceButtons: { flexDirection: 'row', gap: 8, marginBottom: 16 },
    practiceAction: { flex: 1, backgroundColor: theme.surface, borderRadius: 10, paddingVertical: 12, alignItems: 'center', minHeight: 44 },
    checkButton: { backgroundColor: Colors.success },
    practiceActionText: { fontSize: 14, fontWeight: '600', color: theme.text },
    statsPanel: { flexDirection: 'row', backgroundColor: theme.surface, borderRadius: 12, padding: 16 },
    statItem: { flex: 1, alignItems: 'center' },
    statValue: { fontSize: 28, fontWeight: '700', color: Colors.primary },
    statLabel: { fontSize: 12, color: theme.textSecondary, marginTop: 4 },
  });
}
