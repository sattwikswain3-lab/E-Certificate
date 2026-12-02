import { mkdirSync } from 'fs';
import path from 'path';
import { DatabaseSync } from 'node:sqlite';
import { env } from './env.js';

let database = null;
let databasePath = null;

export function connectDatabase(filePath = env.databasePath) {
  if (database) {
    if (filePath !== databasePath) {
      throw new Error('Database is already open at a different path.');
    }
    return database;
  }

  if (filePath !== ':memory:') {
    mkdirSync(path.dirname(filePath), { recursive: true });
  }

  database = new DatabaseSync(filePath);
  databasePath = filePath;
  database.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 5000;

    CREATE TABLE IF NOT EXISTS certificates (
      id INTEGER PRIMARY KEY,
      full_name TEXT NOT NULL CHECK(length(full_name) BETWEEN 1 AND 120),
      normalized_email TEXT NOT NULL COLLATE NOCASE UNIQUE,
      certificate_id TEXT NOT NULL UNIQUE,
      access_token_hash TEXT NOT NULL,
      storage_reference TEXT,
      status TEXT NOT NULL DEFAULT 'processing'
        CHECK(status IN ('processing', 'generated', 'failed')),
      email_status TEXT NOT NULL DEFAULT 'pending'
        CHECK(email_status IN ('pending', 'sent', 'failed')),
      email_error TEXT,
      email_sent_at TEXT,
      retrieval_code_hash TEXT,
      retrieval_code_expires_at TEXT,
      retrieval_attempts INTEGER NOT NULL DEFAULT 0,
      generated_at TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    ) STRICT;
  `);

  return database;
}

export function getDatabase() {
  if (!database) {
    throw new Error('Database has not been initialized.');
  }
  return database;
}

export function disconnectDatabase() {
  if (database) {
    database.close();
    database = null;
    databasePath = null;
  }
}
