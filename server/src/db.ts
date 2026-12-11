import { Database } from "bun:sqlite";
import { drizzle, type BunSQLiteDatabase } from "drizzle-orm/bun-sqlite";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import * as schema from "./schema";

export type Db = BunSQLiteDatabase<typeof schema>;

// The blog tables (same shape as drizzle/0002_blog_tables.sql). Applied with
// IF NOT EXISTS on every start so a fresh database — local or on Render —
// always has the schema, and an existing database is left untouched.
const INIT_SQL = `
CREATE TABLE IF NOT EXISTS posts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  excerpt TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL DEFAULT '',
  cover_key TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT '未分類',
  tags TEXT NOT NULL DEFAULT '[]',
  pinned INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'published',
  published_date TEXT NOT NULL,
  updated_date TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS comments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  post_id INTEGER NOT NULL,
  nickname TEXT NOT NULL,
  content TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS site_stats (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  total_views INTEGER NOT NULL DEFAULT 0,
  total_visitors INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS contributions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  payload TEXT NOT NULL DEFAULT '',
  total INTEGER NOT NULL DEFAULT 0,
  fetched_at INTEGER NOT NULL DEFAULT 0
);
`;

export function openDb(): Db {
  // DATABASE_PATH is the only knob: Render free tier has an ephemeral
  // filesystem, so the default ./data/app.db resets on redeploy/restart.
  // Point it at a persistent disk (e.g. /data/app.db on a paid plan) to
  // keep posts, comments and stats across deploys.
  const dbPath = resolve(process.env.DATABASE_PATH ?? "./data/app.db");
  mkdirSync(dirname(dbPath), { recursive: true });
  const sqlite = new Database(dbPath);
  // WAL + a busy timeout: the single Render instance serves one request at
  // a time, but a slow scrape should not fail a concurrent write.
  sqlite.exec("PRAGMA journal_mode = WAL;");
  sqlite.exec("PRAGMA busy_timeout = 5000;");
  sqlite.exec(INIT_SQL);
  return drizzle(sqlite, { schema });
}
