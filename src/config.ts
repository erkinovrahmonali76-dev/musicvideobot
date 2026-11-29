// src/config.ts

const token = process.env.BOT_TOKEN;

if (!token) {
  throw new Error("BOT_TOKEN .env orqali kiritilishi kerak!");
}

export const config = {
  BOT_TOKEN: token,
  ADMIN_ID: Number(process.env.ADMIN_ID || 0),
  BOT_NAME: process.env.BOT_NAME || "Music Video Bot",
  PORT: Number(process.env.PORT || 10000),
  DATA_DIR: process.env.DATA_DIR || "./data",
  SUPPORT_USERNAME: process.env.SUPPORT_USERNAME || "akramovx7",
};

export const API_URL = `https://api.telegram.org/bot${config.BOT_TOKEN}`;
