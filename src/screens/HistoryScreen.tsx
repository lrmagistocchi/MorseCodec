import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  useColorScheme,
  Alert,
} from 'react-native';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Colors } from '../constants/colors';
import { getMessages, deleteMessage, deleteAll } from '../storage/Database';
import { Message } from '../types';

function formatDate(timestamp: number): string {
  const d = new Date(timestamp);
  return d.toLocaleDateString() + ' ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export default function HistoryScreen() {
  const colorScheme = useColorScheme();
  const theme = colorScheme === 'dark' ? Colors.dark : Colors.light;

  const [filter, setFilter] = useState<'all' | 'sent' | 'received'>('all');
  const [search, setSearch] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);

  const loadMessages = useCallback(async () => {
    try {
      const results = await getMessages(filter, search);
      setMessages(results);
    } catch {}
  }, [filter, search]);

  useEffect(() => {
    loadMessages();
  }, [loadMessages]);

  const handleDelete = useCallback((id: number) => {
    Alert.alert('Delete Message', 'Delete this message from history?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteMessage(id);
          loadMessages();
        },
      },
    ]);
  }, [loadMessages]);

  const handleClearAll = useCallback(() => {
    Alert.alert('Clear All History', 'This will permanently delete all messages. Continue?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Clear All',
        style: 'destructive',
        onPress: async () => {
          await deleteAll();
          loadMessages();
        },
      },
    ]);
  }, [loadMessages]);

  const handleExport = useCallback(async () => {
    try {
      const all = await getMessages(filter, search);
      if (all.length === 0) {
        Alert.alert('Nothing to export', 'No messages match the current filter.');
        return;
      }
      const lines = all.map((m) => {
        const date = formatDate(m.timestamp);
        return `[${date}] ${m.type.toUpperCase()} via ${m.method}\nText: ${m.text}\nMorse: ${m.morse}\n`;
      });
      const content = lines.join('\n---\n\n');
      const uri = FileSystem.cacheDirectory + `morsecodec_history_${Date.now()}.txt`;
      await FileSystem.writeAsStringAsync(uri, content, { encoding: FileSystem.EncodingType.UTF8 });
      await Sharing.shareAsync(uri, { mimeType: 'text/plain', dialogTitle: 'Export Morse History' });
    } catch (e) {
      Alert.alert('Export Failed', 'Could not export messages.');
    }
  }, [filter, search]);

  const styles = makeStyles(theme);

  const renderItem = ({ item }: { item: Message }) => (
    <TouchableOpacity
      style={styles.messageCard}
      onLongPress={() => handleDelete(item.id)}
      activeOpacity={0.8}
    >
      <View style={styles.messageHeader}>
        <View style={[styles.typeBadge, item.type === 'sent' ? styles.sentBadge : styles.receivedBadge]}>
          <Text style={styles.typeBadgeText}>{item.type.toUpperCase()}</Text>
        </View>
        <View style={styles.methodBadge}>
          <Text style={styles.methodText}>{item.method}</Text>
        </View>
        <Text style={styles.timestamp}>{formatDate(item.timestamp)}</Text>
      </View>
      <Text style={styles.messageText} numberOfLines={2}>{item.text}</Text>
      <Text style={styles.morseText} numberOfLines={1}>{item.morse}</Text>
      <TouchableOpacity style={styles.deleteButton} onPress={() => handleDelete(item.id)}>
        <Text style={styles.deleteButtonText}>Delete</Text>
      </TouchableOpacity>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.filterRow}>
          {(['all', 'sent', 'received'] as const).map((f) => (
            <TouchableOpacity
              key={f}
              style={[styles.filterButton, filter === f && styles.filterButtonActive]}
              onPress={() => setFilter(f)}
            >
              <Text style={[styles.filterText, filter === f && styles.filterTextActive]}>
                {f.charAt(0).toUpperCase() + f.slice(1)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <TextInput
          style={styles.searchInput}
          value={search}
          onChangeText={setSearch}
          placeholder="Search messages..."
          placeholderTextColor={theme.textTertiary}
          returnKeyType="search"
        />

        <View style={styles.actionRow}>
          <TouchableOpacity style={styles.exportButton} onPress={handleExport}>
            <Text style={styles.exportButtonText}>Export</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.clearAllButton} onPress={handleClearAll}>
            <Text style={styles.clearAllText}>Clear All</Text>
          </TouchableOpacity>
        </View>
      </View>

      <FlatList
        data={messages}
        keyExtractor={(item) => String(item.id)}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Text style={styles.emptyText}>No messages found</Text>
          </View>
        }
      />
    </View>
  );
}

function makeStyles(theme: typeof Colors.light) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.background },
    header: { padding: 16, borderBottomWidth: 1, borderBottomColor: theme.border },
    filterRow: { flexDirection: 'row', backgroundColor: theme.surface, borderRadius: 10, padding: 4, marginBottom: 12 },
    filterButton: { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: 8 },
    filterButtonActive: { backgroundColor: Colors.primary },
    filterText: { fontSize: 14, fontWeight: '600', color: theme.textSecondary },
    filterTextActive: { color: '#fff' },
    searchInput: { backgroundColor: theme.inputBackground, borderRadius: 10, borderWidth: 1, borderColor: theme.border, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, color: theme.text, marginBottom: 12 },
    actionRow: { flexDirection: 'row', gap: 8 },
    exportButton: { flex: 1, backgroundColor: Colors.primary, borderRadius: 8, paddingVertical: 10, alignItems: 'center' },
    exportButtonText: { fontSize: 14, fontWeight: '600', color: '#fff' },
    clearAllButton: { flex: 1, backgroundColor: theme.surface, borderRadius: 8, paddingVertical: 10, alignItems: 'center', borderWidth: 1, borderColor: Colors.error },
    clearAllText: { fontSize: 14, fontWeight: '600', color: Colors.error },
    listContent: { padding: 16, paddingBottom: 32 },
    messageCard: { backgroundColor: theme.card, borderRadius: 12, padding: 12, marginBottom: 12, borderWidth: 1, borderColor: theme.border },
    messageHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 8, gap: 8, flexWrap: 'wrap' },
    typeBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
    sentBadge: { backgroundColor: Colors.primary + '22' },
    receivedBadge: { backgroundColor: Colors.success + '22' },
    typeBadgeText: { fontSize: 11, fontWeight: '700', color: Colors.primary },
    methodBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, backgroundColor: theme.surface },
    methodText: { fontSize: 11, color: theme.textSecondary },
    timestamp: { fontSize: 11, color: theme.textTertiary, marginLeft: 'auto' },
    messageText: { fontSize: 16, color: theme.text, marginBottom: 4 },
    morseText: { fontSize: 12, color: theme.textTertiary, fontFamily: 'monospace' },
    deleteButton: { alignSelf: 'flex-end', marginTop: 8, paddingHorizontal: 8, paddingVertical: 4 },
    deleteButtonText: { fontSize: 12, color: Colors.error },
    emptyState: { flex: 1, alignItems: 'center', paddingTop: 64 },
    emptyText: { fontSize: 16, color: theme.textTertiary },
  });
}
