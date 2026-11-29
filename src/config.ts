// src/config.ts

const token = process.env.BOT_TOKEN;

if (!token) {
  throw new Error("BOT_TOKEN Render Environment Variables'da yo'q!");
}

const jamendoId = process.env.JAMENDO_CLIENT_ID;

export const config = {
  BOT_TOKEN: token,
  ADMIN_ID: Number(process.env.ADMIN_ID || 0),
  BOT_NAME: process.env.BOT_NAME || "Music Finder",
  PORT: Number(process.env.PORT || 10000),
  DATA_DIR: process.env.DATA_DIR || "/app/data",
  SUPPORT_USERNAME: (process.env.SUPPORT_USERNAME || "akramovx7").replace(/^@/, ""),
  JAMENDO_CLIENT_ID: jamendoId || "",
};

export const TELEGRAM_API = `https://api.telegram.org/bot${config.BOT_TOKEN}`;
