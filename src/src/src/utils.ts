// src/utils.ts

import { API_URL } from "./config";

export async function telegram(method: string, data: any = {}) {
  const response = await fetch(`${API_URL}/${method}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(data),
  });

  const result = await response.json() as any;

  if (!result.ok) {
    throw new Error(result.description || "Telegram API xatosi");
  }

  return result.result;
}

export async function sendMessage(
  chatId: number,
  text: string,
  extra: any = {}
) {
  return telegram("sendMessage", {
    chat_id: chatId,
    text,
    parse_mode: "HTML",
    ...extra,
  });
}

export async function sendAudio(
  chatId: number,
  fileId: string,
  caption = ""
) {
  return telegram("sendAudio", {
    chat_id: chatId,
    audio: fileId,
    caption,
  });
}

export async function sendChatAction(
  chatId: number,
  action = "typing"
) {
  return telegram("sendChatAction", {
    chat_id: chatId,
    action,
  });
}

export async function getUpdates(offset?: number) {
  return telegram("getUpdates", {
    offset,
    timeout: 30,
    allowed_updates: ["message"],
  });
}

export async function deleteWebhook() {
  return telegram("deleteWebhook", {
    drop_pending_updates: false,
  });
}

export const mainKeyboard = {
  keyboard: [
    [
      { text: "🎵 Audio kutubxonam" },
      { text: "ℹ️ Bot haqida" },
    ],
    [
      { text: "❓ Yordam" },
    ],
  ],
  resize_keyboard: true,
};

export const removeKeyboard = {
  remove_keyboard: true,
};
