// src/config.ts

const BOT_TOKEN = process.env.BOT_TOKEN;

if (!BOT_TOKEN) {
  throw new Error("BOT_TOKEN topilmadi! Render Environment'da kiriting.");
}

export const config = {
  BOT_TOKEN,
  ADMIN_ID: Number(process.env.ADMIN_ID || 0),
  BOT_NAME: process.env.BOT_NAME || "Music Finder",
  PORT: Number(process.env.PORT || 10000),
  DATA_DIR: process.env.DATA_DIR || "/app/data",
  SUPPORT_USERNAME: (process.env.SUPPORT_USERNAME || "akramovx7")
    .replace(/^@/, ""),
};

export const TELEGRAM_API =
  `https://api.telegram.org/bot${config.BOT_TOKEN}`;
