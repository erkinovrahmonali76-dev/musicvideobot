// src/utils.ts

import { TELEGRAM_API, config } from "./config";

export async function tg(method: string, data: any = {}) {
  const response = await fetch(`${TELEGRAM_API}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });

  const result = await response.json() as any;

  if (!result.ok) {
    throw new Error(result.description || `${method} xatosi`);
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
  track: Track
) {
  if (!track.downloadAllowed || !track.downloadUrl) {
    throw new Error("Ushbu trekni yuklab olishga ruxsat yo'q.");
  }

  return tg("sendAudio", {
    chat_id: chatId,
    audio: track.downloadUrl,
    title: track.name.slice(0, 64),
    performer: track.artist.slice(0, 64),
    caption:
      `🎵 ${track.name}\n` +
      `👤 ${track.artist}\n` +
      `📥 Jamendo — yuklab olishga ruxsat berilgan trek`,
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
  id: string;
  name: string;
  artist: string;
  album: string;
  duration: number;
  image: string;
  downloadUrl: string;
  downloadAllowed: boolean;
  licenseUrl: string;
}

export async function searchMusic(
  query: string,
  offset = 0
): Promise<Track[]> {
  if (!config.JAMENDO_CLIENT_ID) {
    throw new Error("JAMENDO_CLIENT_ID sozlanmagan!");
  }

  const url = new URL("https://api.jamendo.com/v3.0/tracks/");

  url.searchParams.set("client_id", config.JAMENDO_CLIENT_ID);
  url.searchParams.set("format", "json");
  url.searchParams.set("limit", "10");
  url.searchParams.set("offset", String(offset));
  url.searchParams.set("namesearch", query);
  url.searchParams.set("audioformat", "mp32");
  url.searchParams.set("audiodlformat", "mp32");
  url.searchParams.set("order", "relevance");

  const response = await fetch(url.toString());

  if (!response.ok) {
    throw new Error(`Jamendo API HTTP ${response.status}`);
  }

  const data = await response.json() as any;

  if (data.headers?.status !== "success") {
    throw new Error(data.headers?.error_message || "Jamendo qidiruv xatosi");
  }

  return (data.results || []).map((item: any) => ({
    id: String(item.id),
    name: item.name || "Nomsiz trek",
    artist: item.artist_name || "Noma'lum ijrochi",
    album: item.album_name || "",
    duration: Number(item.duration || 0),
    image: item.album_image || item.image || "",
    downloadUrl: item.audiodownload || "",
    downloadAllowed: Boolean(item.audiodownload_allowed && item.audiodownload),
    licenseUrl: item.license_ccurl || "",
  }));
}

export function formatDuration(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const remaining = seconds % 60;

  return `${minutes}:${String(remaining).padStart(2, "0")}`;
}

export function escapeHtml(text: string) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}
