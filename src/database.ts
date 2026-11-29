// src/database.ts

import { Database } from "bun:sqlite";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { config } from "./config";

mkdirSync(config.DATA_DIR, { recursive: true });

const db = new Database(
  join(config.DATA_DIR, "musicbot.sqlite"),
  { create: true }
);

db.exec("PRAGMA journal_mode = WAL;");
db.exec("PRAGMA foreign_keys = ON;");

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY,
    first_name TEXT,
    username TEXT,
    joined_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS audios (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    file_id TEXT NOT NULL,
    file_unique_id TEXT,
    file_name TEXT,
    title TEXT,
    performer TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id)
  );
`);

export function saveUser(user: {
  id: number;
  first_name?: string;
  username?: string;
}) {
  db.query(`
    INSERT INTO users (id, first_name, username)
    VALUES (?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      first_name = excluded.first_name,
      username = excluded.username
  `).run(
    user.id,
    user.first_name || "",
    user.username || ""
  );
}

export function saveAudio(audio: {
  user_id: number;
  file_id: string;
  file_unique_id?: string;
  file_name?: string;
  title?: string;
  performer?: string;
}) {
  const result = db.query(`
    INSERT INTO audios (
      user_id,
      file_id,
      file_unique_id,
      file_name,
      title,
      performer
    )
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(
    audio.user_id,
    audio.file_id,
    audio.file_unique_id || "",
    audio.file_name || "",
    audio.title || "",
    audio.performer || ""
  );

  return Number(result.lastInsertRowid);
}

export function getUserAudios(userId: number, limit = 20) {
  return db.query(`
    SELECT * FROM audios
    WHERE user_id = ?
    ORDER BY id DESC
    LIMIT ?
  `).all(userId, limit) as any[];
}

export function getAudioById(id: number, userId: number) {
  return db.query(`
    SELECT * FROM audios
    WHERE id = ? AND user_id = ?
  `).get(id, userId) as any;
}

export function getStats() {
  const users = db.query(`
    SELECT COUNT(*) AS total FROM users
  `).get() as any;

  const audios = db.query(`
    SELECT COUNT(*) AS total FROM audios
  `).get() as any;

  return {
    users: users.total,
    audios: audios.total,
  };
}

export function getUserCount() {
  return (
    db.query("SELECT COUNT(*) AS total FROM users")
      .get() as any
  ).total;
}

export function getAudioCount() {
  return (
    db.query("SELECT COUNT(*) AS total FROM audios")
      .get() as any
  ).total;
}

export default db;
