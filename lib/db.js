import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

// shortcut: SQLite file on the server's disk; move to a hosted database (e.g. Postgres) before multi-server hosting
export function openDb(file = process.env.FARM_DB || 'data/farm.db') {
  if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY,
      username TEXT NOT NULL UNIQUE COLLATE NOCASE,
      name TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('owner', 'manager', 'worker')),
      plots TEXT NOT NULL DEFAULT '[]',
      pw TEXT NOT NULL,
      created INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS schedules (
      id INTEGER PRIMARY KEY,
      plot TEXT NOT NULL,
      time TEXT NOT NULL,
      days TEXT NOT NULL,
      minutes INTEGER NOT NULL,
      created INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS waterings (
      id INTEGER PRIMARY KEY,
      plot TEXT NOT NULL,
      at INTEGER NOT NULL,
      minutes INTEGER NOT NULL,
      litres INTEGER NOT NULL,
      source TEXT NOT NULL CHECK (source IN ('schedule', 'manual')),
      status TEXT NOT NULL CHECK (status IN ('done', 'skipped')),
      schedule_id INTEGER REFERENCES schedules(id) ON DELETE SET NULL,
      run_date TEXT,
      rain_prob INTEGER,
      rain_mm REAL,
      by_user TEXT,
      UNIQUE (schedule_id, run_date)
    );
    CREATE INDEX IF NOT EXISTS waterings_at ON waterings(at);
    CREATE TABLE IF NOT EXISTS devices (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      plot TEXT NOT NULL,
      key_hash TEXT NOT NULL UNIQUE,
      created INTEGER NOT NULL,
      last_seen INTEGER
    );
    CREATE TABLE IF NOT EXISTS readings (
      device_id INTEGER NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
      plot TEXT NOT NULL,
      at INTEGER NOT NULL,
      soil REAL NOT NULL,
      temp REAL NOT NULL,
      humidity REAL NOT NULL,
      PRIMARY KEY (device_id, at)
    );
    CREATE INDEX IF NOT EXISTS readings_plot_at ON readings(plot, at);
    CREATE TABLE IF NOT EXISTS plantings (
      id INTEGER PRIMARY KEY,
      plot TEXT NOT NULL,
      crop TEXT NOT NULL,
      planted TEXT NOT NULL,
      days INTEGER NOT NULL,
      harvested TEXT
    );
    CREATE TABLE IF NOT EXISTS commands (
      id INTEGER PRIMARY KEY,
      plot TEXT NOT NULL,
      minutes INTEGER NOT NULL,
      watering_id INTEGER REFERENCES waterings(id) ON DELETE SET NULL,
      created INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'done'))
    );
  `);
  return db;
}

let shared;
export const db = () => (shared ??= openDb());
