import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";

import { parse } from "csv-parse/sync";

import { appConfig } from "../src/lib/config";

type ParsedQuestion = {
  text: string;
  attachment: string;
  appendix: string;
  correct: string;
  wrong: string[];
};

const initSchema = (db: DatabaseSync) => {
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = ON;");

  db.exec(`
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

const readArgValue = (name: string) => {
  const args = process.argv.slice(2);
  const index = args.indexOf(name);
  if (index === -1) {
    return null;
  }

  return args[index + 1] ?? null;
};

const hasArg = (name: string) => process.argv.slice(2).includes(name);

const normalizeRow = (row: string[]) => {
  const normalized = row.map((item) => item.trim());

  while (normalized.length > 0 && normalized[normalized.length - 1] === "") {
    normalized.pop();
  }

  return normalized;
};

const parseRow = (row: string[], rowIndex: number): ParsedQuestion => {
  if (row.length < 5) {
    throw new Error(`第 ${rowIndex + 1} 行列数不足，至少需要 5 列`);
  }

  const metadataCount = [2, 1, 0].find((count) => {
    const optionCount = row.length - 1 - count;
    return optionCount >= 4 && optionCount <= 6;
  });

  if (metadataCount === undefined) {
    throw new Error(
      `第 ${rowIndex + 1} 行格式异常，请检查可选字段和选项字段数量是否正确`,
    );
  }

  const text = row[0] ?? "";
  const attachment = metadataCount >= 1 ? (row[1] ?? "") : "";
  const appendix = metadataCount >= 2 ? (row[2] ?? "") : "";

  const optionStart = 1 + metadataCount;
  const optionTexts = row
    .slice(optionStart)
    .filter((item) => item.length > 0);

  if (optionTexts.length < 4) {
    throw new Error(`第 ${rowIndex + 1} 行选项不足，至少需要 4 个非空选项`);
  }

  const correct = optionTexts[0];
  const wrong = optionTexts.slice(1);

  if (wrong.length < 3) {
    throw new Error(`第 ${rowIndex + 1} 行错误选项不足，至少需要 3 个`);
  }

  if (!text || !correct) {
    throw new Error(`第 ${rowIndex + 1} 行存在空题干或空正确选项`);
  }

  return {
    text,
    attachment,
    appendix,
    correct,
    wrong,
  };
};

const main = () => {
  const rawQuestionFile = readArgValue("--file") ?? appConfig.questionFile;
  const rawDbFile = readArgValue("--db") ?? appConfig.dbFile;
  const appendMode = hasArg("--append");

  const questionFile = resolve(process.cwd(), rawQuestionFile);
  const dbFile = resolve(process.cwd(), rawDbFile);

  if (!existsSync(questionFile)) {
    throw new Error(`CSV 文件不存在: ${questionFile}`);
  }

  mkdirSync(dirname(dbFile), { recursive: true });

  const db = new DatabaseSync(dbFile);
  initSchema(db);

  const csvRaw = readFileSync(questionFile, "utf8");
  const rows = parse(csvRaw, {
    bom: true,
    skip_empty_lines: true,
    relax_column_count: true,
  }) as string[][];

  const normalizedRows = rows
    .map((row) => normalizeRow(row))
    .filter((row) => row.some((item) => item.length > 0));

  const parsedQuestions = normalizedRows.map((row, index) => parseRow(row, index));

  db.exec("BEGIN IMMEDIATE");
  try {
    if (!appendMode) {
      db.exec("DELETE FROM options;");
      db.exec("DELETE FROM questions;");
      db.exec("DELETE FROM sqlite_sequence WHERE name IN ('questions', 'options');");
    }

    const insertQuestionStmt = db.prepare(
      "INSERT INTO questions (text, attachment, appendix, options, correct_count, wrong_count) VALUES (?, ?, ?, ?, 0, 0)",
    );
    const insertOptionStmt = db.prepare(
      "INSERT INTO options (text, qid, select_count) VALUES (?, ?, 0)",
    );
    const updateQuestionOptionsStmt = db.prepare(
      "UPDATE questions SET options = ? WHERE qid = ?",
    );

    for (const item of parsedQuestions) {
      const insertedQuestion = insertQuestionStmt.run(
        item.text,
        item.attachment,
        item.appendix,
        "[]",
      );

      const qid = Number(insertedQuestion.lastInsertRowid);
      const optionOids: number[] = [];

      const correctInsert = insertOptionStmt.run(item.correct, qid);
      optionOids.push(Number(correctInsert.lastInsertRowid));

      for (const wrongText of item.wrong) {
        const wrongInsert = insertOptionStmt.run(wrongText, qid);
        optionOids.push(Number(wrongInsert.lastInsertRowid));
      }

      updateQuestionOptionsStmt.run(JSON.stringify(optionOids), qid);
    }

    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }

  console.log(
    `题库导入完成：${parsedQuestions.length} 道题，模式=${appendMode ? "追加" : "覆盖"}，DB=${dbFile}`,
  );
};

main();
