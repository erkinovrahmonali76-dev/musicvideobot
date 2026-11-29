// src/database.ts

import { Database } from "bun:sqlite";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { config } from "./config";

mkdirSync(config.DATA_DIR, { recursive: true });

const db = new Database(
  join(config.DATA_DIR, "musicfinder.sqlite"),
  { create: true }
);

db.exec("PRAGMA journal_mode = WAL;");
db.exec("PRAGMA foreign_keys = ON;");

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY,
    first_name TEXT DEFAULT '',
    username TEXT DEFAULT '',
    joined_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS searches (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    query TEXT NOT NULL,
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

export function saveSearch(userId: number, query: string) {
  db.query(`
    INSERT INTO searches (user_id, query)
    VALUES (?, ?)
  `).run(userId, query);
}

export function getSearchHistory(userId: number) {
  return db.query(`
    SELECT query, created_at
    FROM searches
    WHERE user_id = ?
    ORDER BY id DESC
    LIMIT 10
  `).all(userId) as Array<{
    query: string;
    created_at: string;
  }>;
}

export function getStats() {
  const users = db.query(`
    SELECT COUNT(*) AS total FROM users
  `).get() as { total: number };

  const searches = db.query(`
    SELECT COUNT(*) AS total FROM searches
  `).get() as { total: number };

  return {
    users: users.total,
    searches: searches.total,
  };
}

export function closeDatabase() {
  db.close();
}
