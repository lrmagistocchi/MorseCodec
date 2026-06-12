import * as SQLite from 'expo-sqlite';
import { Message } from '../types';

let db: SQLite.SQLiteDatabase | null = null;

async function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!db) {
    db = await SQLite.openDatabaseAsync('morsecodec.db');
  }
  return db;
}

export async function initialize(): Promise<void> {
  const database = await getDb();
  await database.execAsync(`
    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      timestamp INTEGER NOT NULL,
      type TEXT NOT NULL,
      method TEXT NOT NULL,
      text TEXT NOT NULL,
      morse TEXT NOT NULL
    );
  `);
}

export async function saveMessage(
  type: 'sent' | 'received',
  method: string,
  text: string,
  morse: string
): Promise<number> {
  const database = await getDb();
  const timestamp = Date.now();
  const result = await database.runAsync(
    'INSERT INTO messages (timestamp, type, method, text, morse) VALUES (?, ?, ?, ?, ?)',
    [timestamp, type, method, text, morse]
  );
  return result.lastInsertRowId;
}

export async function getMessages(
  filter?: 'all' | 'sent' | 'received',
  search?: string
): Promise<Message[]> {
  const database = await getDb();
  let query = 'SELECT * FROM messages';
  const params: (string | number)[] = [];
  const conditions: string[] = [];

  if (filter && filter !== 'all') {
    conditions.push('type = ?');
    params.push(filter);
  }

  if (search && search.trim()) {
    conditions.push('(text LIKE ? OR morse LIKE ?)');
    params.push(`%${search}%`, `%${search}%`);
  }

  if (conditions.length > 0) {
    query += ' WHERE ' + conditions.join(' AND ');
  }

  query += ' ORDER BY timestamp DESC';

  return database.getAllAsync<Message>(query, params);
}

export async function deleteMessage(id: number): Promise<void> {
  const database = await getDb();
  await database.runAsync('DELETE FROM messages WHERE id = ?', [id]);
}

export async function deleteAll(): Promise<void> {
  const database = await getDb();
  await database.runAsync('DELETE FROM messages');
}

export async function searchMessages(query: string): Promise<Message[]> {
  return getMessages('all', query);
}
