// src/utils.ts

import { TELEGRAM_API } from "./config";

export async function tg(method: string, data: any = {}) {
  const response = await fetch(`${TELEGRAM_API}/${method}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(data),
  });

  const result = await response.json() as any;

  if (!result.ok) {
    throw new Error(result.description || `Telegram API: ${method} xato`);
  }

  return result.result;
}

export async function sendMessage(
  chatId: number,
  text: string,
  extra: any = {}
) {
  return tg("sendMessage", {
    chat_id: chatId,
    text,
    parse_mode: "HTML",
    ...extra,
  });
}

export async function editMessage(
  chatId: number,
  messageId: number,
  text: string,
  extra: any = {}
) {
  return tg("editMessageText", {
    chat_id: chatId,
    message_id: messageId,
    text,
    parse_mode: "HTML",
    ...extra,
  });
}

export async function answerCallback(
  callbackId: string,
  text = ""
) {
  return tg("answerCallbackQuery", {
    callback_query_id: callbackId,
    text,
  });
}

export async function sendAudio(
  chatId: number,
  audioUrl: string,
  title: string,
  performer: string
) {
  return tg("sendAudio", {
    chat_id: chatId,
    audio: audioUrl,
    title: title.slice(0, 64),
    performer: performer.slice(0, 64),
    caption: "🎧 30 soniyalik rasmiy musiqa preview",
  });
}

export async function getUpdates(offset: number) {
  return tg("getUpdates", {
    offset,
    timeout: 30,
    allowed_updates: ["message", "callback_query"],
  });
}

export async function deleteWebhook() {
  return tg("deleteWebhook", {
    drop_pending_updates: false,
  });
}

export async function getMe() {
  return tg("getMe");
}

export const mainKeyboard = {
  keyboard: [
    [{ text: "🔍 Musiqa qidirish" }],
    [
      { text: "🕘 Qidiruv tarixi" },
      { text: "ℹ️ Bot haqida" },
    ],
    [{ text: "❓ Yordam" }],
  ],
  resize_keyboard: true,
};

export interface Track {
  trackId: number;
  trackName: string;
  artistName: string;
  collectionName?: string;
  artworkUrl100?: string;
  previewUrl?: string;
  trackViewUrl?: string;
  duration?: number;
}

export async function searchMusic(query: string): Promise<Track[]> {
  const url = new URL("https://itunes.apple.com/search");

  url.searchParams.set("term", query);
  url.searchParams.set("media", "music");
  url.searchParams.set("entity", "song");
  url.searchParams.set("limit", "10");

  const response = await fetch(url.toString(), {
    headers: {
      "User-Agent": "MusicFinderBot/1.0",
    },
  });

  if (!response.ok) {
    throw new Error(`Music search API error: ${response.status}`);
  }

  const data = await response.json() as any;

  return (data.results || []).map((item: any) => ({
    trackId: item.trackId,
    trackName: item.trackName,
    artistName: item.artistName,
    collectionName: item.collectionName,
    artworkUrl100: item.artworkUrl100,
    previewUrl: item.previewUrl,
    trackViewUrl: item.trackViewUrl,
    duration: item.trackTimeMillis,
  }));
}

export function formatDuration(milliseconds?: number) {
  if (!milliseconds) return "—";

  const seconds = Math.floor(milliseconds / 1000);
  const minutes = Math.floor(seconds / 60);
  const remaining = seconds % 60;

  return `${minutes}:${String(remaining).padStart(2, "0")}`;
}
