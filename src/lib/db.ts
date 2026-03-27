import "server-only";

import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";

import { appConfig } from "@/lib/config";

let db: DatabaseSync | null = null;

const initSchema = (database: DatabaseSync) => {
  database.exec("PRAGMA journal_mode = WAL;");
  database.exec("PRAGMA foreign_keys = ON;");

  database.exec(`
    CREATE TABLE IF NOT EXISTS users (
      uid TEXT PRIMARY KEY,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS questions (
      qid INTEGER PRIMARY KEY AUTOINCREMENT,
      text TEXT NOT NULL,
      attachment TEXT NOT NULL DEFAULT '',
      appendix TEXT NOT NULL DEFAULT '',
      options TEXT NOT NULL,
      correct_count INTEGER NOT NULL DEFAULT 0,
      wrong_count INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS options (
      oid INTEGER PRIMARY KEY AUTOINCREMENT,
      text TEXT NOT NULL,
      qid INTEGER NOT NULL,
      select_count INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (qid) REFERENCES questions(qid) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS images (
      iid TEXT PRIMARY KEY,
      src_url TEXT NOT NULL UNIQUE,
      cached_time INTEGER NOT NULL DEFAULT 0,
      data BLOB
    );

    CREATE TABLE IF NOT EXISTS records (
      rid TEXT PRIMARY KEY,
      uid TEXT NOT NULL,
      ip TEXT NOT NULL,
      start_time INTEGER NOT NULL,
      submit_time INTEGER,
      details TEXT NOT NULL,
      score INTEGER,
      FOREIGN KEY (uid) REFERENCES users(uid)
    );

    CREATE INDEX IF NOT EXISTS idx_records_uid_start_time ON records(uid, start_time);
    CREATE INDEX IF NOT EXISTS idx_records_ip_start_time ON records(ip, start_time);
    CREATE INDEX IF NOT EXISTS idx_options_qid ON options(qid);
    CREATE INDEX IF NOT EXISTS idx_images_src_url ON images(src_url);
  `);
};

export const getDb = () => {
  if (db) {
    return db;
  }

  const filePath = resolve(
    /*turbopackIgnore: true*/ process.cwd(),
    appConfig.dbFile,
  );
  mkdirSync(dirname(filePath), { recursive: true });

  db = new DatabaseSync(filePath);
  initSchema(db);
  return db;
};

export const nowMs = () => Date.now();
