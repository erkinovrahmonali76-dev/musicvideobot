// src/bot.ts

import { config } from "./config";
import {
  saveUser,
  saveSearch,
  getSearchHistory,
  getStats,
} from "./database";

import {
  tg,
  sendMessage,
  editMessage,
  answerCallback,
  sendAudio,
  getUpdates,
  deleteWebhook,
  getMe,
  mainKeyboard,
  searchMusic,
  formatDuration,
  type Track,
} from "./utils";

// =====================================
// SETTINGS
// =====================================

let offset = 0;
let running = true;
let botUsername = "";
const startedAt = Date.now();

// Har bir foydalanuvchining qidiruv natijalari
const userTracks = new Map<number, Track[]>();

// =====================================
// START
// =====================================

async function start(message: any) {
  const user = message.from;
  const chatId = message.chat.id;

  saveUser({
    id: user.id,
    first_name: user.first_name,
    username: user.username,
  });

  await sendMessage(
    chatId,
    `🎵 <b>${config.BOT_NAME}</b>

Assalomu alaykum, ${escapeHtml(user.first_name || "do'stim")}!

🔎 Qo'shiq nomi yoki ijrochi ismini yozing.

Masalan:
<code>Jungkook Seven</code>
<code>Imagine Dragons</code>
<code>Sevara Nazarkhan</code>

Men sizga 10 ta qidiruv natijasini chiqaraman.
Natijani tanlab, mavjud audio previewni tinglashingiz mumkin.`,
    {
      reply_markup: mainKeyboard,
    }
  );
}

// =====================================
// HTML ESCAPE
// =====================================

function escapeHtml(text: string) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

// =====================================
// MUSIC SEARCH
// =====================================

async function searchHandler(
  chatId: number,
  userId: number,
  query: string
) {
  const cleanQuery = query.trim();

  if (!cleanQuery || cleanQuery.length < 2) {
    await sendMessage(chatId, "⚠️ Qidirish uchun qo'shiq nomini yozing.");
    return;
  }

  if (cleanQuery.length > 100) {
    await sendMessage(chatId, "⚠️ Qidiruv matni juda uzun.");
    return;
  }

  await sendMessage(
    chatId,
    `🔎 <b>Qidirilmoqda...</b>\n\n🎵 ${escapeHtml(cleanQuery)}`
  );

  try {
    const tracks = await searchMusic(cleanQuery);

    saveSearch(userId, cleanQuery);

    userTracks.set(userId, tracks);

    if (!tracks.length) {
      await sendMessage(
        chatId,
        `😕 <b>Natija topilmadi.</b>

Boshqa nom bilan qidirib ko'ring.`,
        {
          reply_markup: mainKeyboard,
        }
      );

      return;
    }

    const buttons = tracks.map((track, index) => {
      const name = track.trackName.slice(0, 50);
      const artist = track.artistName.slice(0, 35);

      return [{
        text: `${index + 1}. ${name} — ${artist}`.slice(0, 64),
        callback_data: `preview:${index}`,
      }];
    });

    await sendMessage(
      chatId,
      `🎵 <b>QIDIRUV NATIJALARI</b>

🔎 So'rov: <b>${escapeHtml(cleanQuery)}</b>
📊 Topildi: <b>${tracks.length} ta</b>

👇 Tinglash uchun tanlang:`,
      {
        reply_markup: {
          inline_keyboard: [
            ...buttons,
            [{
              text: "🔄 Yangi qidiruv",
              callback_data: "newsearch",
            }],
          ],
        },
      }
    );
  } catch (error) {
    console.error("Search error:", error);

    await sendMessage(
      chatId,
      `⚠️ Musiqa qidiruv xizmati vaqtincha ishlamayapti.

Birozdan keyin qayta urinib ko'ring.`
    );
  }
}

// =====================================
// PREVIEW SELECT
// =====================================

async function previewHandler(
  chatId: number,
  userId: number,
  index: number
) {
  const tracks = userTracks.get(userId);

  if (!tracks || !tracks[index]) {
    await sendMessage(
      chatId,
      "⚠️ Qidiruv natijalari eskirgan. Qaytadan qidiring."
    );

    return;
  }

  const track = tracks[index];

  const title = track.trackName || "Noma'lum qo'shiq";
  const artist = track.artistName || "Noma'lum ijrochi";

  if (!track.previewUrl) {
    await sendMessage(
      chatId,
      `🎵 <b>${escapeHtml(title)}</b>
👤 ${escapeHtml(artist)}

⚠️ Bu qo'shiq uchun preview audio mavjud emas.`,
      {
        reply_markup: {
          inline_keyboard: [
            [{
              text: "⬅️ Natijalarga qaytish",
              callback_data: "backresults",
            }],
          ],
        },
      }
    );

    return;
  }

  await sendMessage(
    chatId,
    `🎧 <b>Tanlangan musiqa</b>

🎵 ${escapeHtml(title)}
👤 ${escapeHtml(artist)}
💿 ${escapeHtml(track.collectionName || "—")}
⏱ ${formatDuration(track.duration)}

ℹ️ Quyida 30 soniyalik preview yuboriladi.`,
    {
      reply_markup: {
        inline_keyboard: [
          [{
            text: "⬅️ Natijalarga qaytish",
            callback_data: "backresults",
          }],
          ...(track.trackViewUrl
            ? [{
                text: "🍎 Apple Music sahifasi",
                url: track.trackViewUrl,
              }]
            : []),
        ],
      },
    }
  );

  try {
    await sendAudio(
      chatId,
      track.previewUrl,
      title,
      artist
    );
  } catch (error) {
    console.error("Preview send error:", error);

    await sendMessage(
      chatId,
      `⚠️ Audio preview yuborilmadi.

Uni quyidagi havola orqali ochishingiz mumkin:
${track.previewUrl}`
    );
  }
}

// =====================================
// RESULTS AGAIN
// =====================================

async function showResults(chatId: number, userId: number) {
  const tracks = userTracks.get(userId);

  if (!tracks?.length) {
    await sendMessage(chatId, "Qidiruvni qaytadan boshlang.");
    return;
  }

  const buttons = tracks.map((track, index) => [{
    text: `${index + 1}. ${track.trackName} — ${track.artistName}`.slice(0, 64),
    callback_data: `preview:${index}`,
  }]);

  buttons.push([{
    text: "🔄 Yangi qidiruv",
    callback_data: "newsearch",
  }]);

  await sendMessage(
    chatId,
    "🎵 <b>QIDIRUV NATIJALARI</b>\n\n👇 Tanlang:",
    {
      reply_markup: {
        inline_keyboard: buttons,
      },
    }
  );
}

// =====================================
// HISTORY
// =====================================

async function historyHandler(chatId: number, userId: number) {
  const history = getSearchHistory(userId);

  if (!history.length) {
    await sendMessage(chatId, "🕘 Hali qidiruv tarixingiz bo'sh.");
    return;
  }

  let text = "🕘 <b>OXIRGI QIDIRUVLARINGIZ</b>\n\n";

  history.forEach((item, index) => {
    text += `${index + 1}. ${escapeHtml(item.query)}\n`;
  });

  text += "\nQidiruvni qaytarish uchun nomini yuboring.";

  await sendMessage(chatId, text, {
    reply_markup: mainKeyboard,
  });
}

// =====================================
// ADMIN
// =====================================

async function statsHandler(chatId: number, userId: number) {
  if (!config.ADMIN_ID || userId !== config.ADMIN_ID) {
    await sendMessage(chatId, "⛔ Admin uchun.");
    return;
  }

  const stats = getStats();
  const uptime = Math.floor((Date.now() - startedAt) / 1000);

  const hours = Math.floor(uptime / 3600);
  const minutes = Math.floor((uptime % 3600) / 60);

  await sendMessage(
    chatId,
    `📊 <b>ADMIN STATISTIKASI</b>

👥 Foydalanuvchilar: ${stats.users}
🔎 Qidiruvlar: ${stats.searches}
⏱ Ishlash vaqti: ${hours} soat ${minutes} daqiqa
🤖 Bot: @${botUsername}
🟢 Status: Online`
  );
}

// =====================================
// MESSAGE ROUTER
// =====================================

async function handleMessage(message: any) {
  if (!message?.chat || !message?.from) return;

  const chatId = message.chat.id;
  const userId = message.from.id;
  const text = message.text?.trim() || "";

  saveUser({
    id: userId,
    first_name: message.from.first_name,
    username: message.from.username,
  });

  if (text.startsWith("/start")) {
    await start(message);
    return;
  }

  if (text.startsWith("/help")) {
    await sendMessage(
      chatId,
      `❓ <b>YORDAM</b>

1. Qo'shiq yoki ijrochi nomini yozing.
2. Qidiruv natijalaridan tanlang.
3. Preview audio mavjud bo'lsa tinglang.

🎧 Hozirgi versiya 30 soniyalik previewlarni qo'llaydi.

Admin: @${config.SUPPORT_USERNAME}`,
      {
        reply_markup: mainKeyboard,
      }
    );
    return;
  }

  if (text.startsWith("/stats")) {
    await statsHandler(chatId, userId);
    return;
  }

  if (text === "🔍 Musiqa qidirish") {
    await sendMessage(
      chatId,
      "🎵 Qo'shiq yoki ijrochi nomini yuboring:",
      {
        reply_markup: mainKeyboard,
      }
    );
    return;
  }

  if (text === "🕘 Qidiruv tarixi") {
    await historyHandler(chatId, userId);
    return;
  }

  if (text === "ℹ️ Bot haqida") {
    await sendMessage(
      chatId,
      `🎵 <b>${config.BOT_NAME}</b>

Qo'shiq va ijrochi qidirish boti.

🔎 Musiqa qidirish
📋 10 tagacha natija
🎧 Preview tinglash
🕘 Qidiruv tarixi`,
      {
        reply_markup: mainKeyboard,
      }
    );
    return;
  }

  if (text === "❓ Yordam") {
    await sendMessage(
      chatId,
      "Qo'shiq nomini yoki ijrochi ismini yozib yuboring.",
      {
        reply_markup: mainKeyboard,
      }
    );
    return;
  }

  if (text.startsWith("/")) {
    await sendMessage(chatId, "⚠️ Buyruq topilmadi. /help");
    return;
  }

  if (text) {
    await searchHandler(chatId, userId, text);
  }
}

// =====================================
// CALLBACK HANDLER
// =====================================

async function handleCallback(callback: any) {
  const data = callback.data || "";
  const chatId = callback.message?.chat?.id;
  const userId = callback.from.id;

  if (!chatId) {
    await answerCallback(callback.id);
    return;
  }

  if (data.startsWith("preview:")) {
    const index = Number(data.split(":")[1]);

    await answerCallback(callback.id, "Audio preview tayyorlanmoqda...");
    await previewHandler(chatId, userId, index);
    return;
  }

  if (data === "backresults") {
    await answerCallback(callback.id);
    await showResults(chatId, userId);
    return;
  }

  if (data === "newsearch") {
    await answerCallback(callback.id);
    await sendMessage(
      chatId,
      "🔍 Yangi qo'shiq yoki ijrochi nomini yuboring:",
      {
        reply_markup: mainKeyboard,
      }
    );
    return;
  }

  await answerCallback(callback.id);
}

// =====================================
// POLLING
// =====================================

async function polling() {
  console.log("Polling ishga tushdi.");

  while (running) {
    try {
      const updates = await getUpdates(offset);

      for (const update of updates || []) {
        offset = update.update_id + 1;

        try {
          if (update.message) {
            await handleMessage(update.message);
          }

          if (update.callback_query) {
            await handleCallback(update.callback_query);
          }
        } catch (error) {
          console.error("Update handler xatosi:", error);
        }
      }
    } catch (error) {
      console.error("Polling error:", error);

      await new Promise((resolve) => setTimeout(resolve, 3000));
    }
  }
}

// =====================================
// HTTP HEALTH SERVER
// =====================================

Bun.serve({
  hostname: "0.0.0.0",
  port: config.PORT,

  async fetch(request) {
    const url = new URL(request.url);

    if (url.pathname === "/" || url.pathname === "/health") {
      return Response.json({
        status: "ok",
        service: config.BOT_NAME,
        bot: botUsername,
        uptime: Math.floor((Date.now() - startedAt) / 1000),
        time: new Date().toISOString(),
      });
    }

    if (url.pathname === "/status") {
      return Response.json({
        status: "running",
        bot: botUsername,
        statistics: getStats(),
      });
    }

    return new Response("Not Found", { status: 404 });
  },
});

console.log(`HTTP server ${config.PORT} portda ishlamoqda`);

// =====================================
// MAIN
// =====================================

async function main() {
  try {
    await deleteWebhook();

    const me = await getMe();
    botUsername = me.username || "";

    console.log(`Bot ishga tushdi: @${botUsername}`);

    await polling();
  } catch (error) {
    console.error("Bot start error:", error);
    process.exit(1);
  }
}

main();

// =====================================
// SHUTDOWN
// =====================================

process.on("SIGTERM", () => {
  running = false;
  console.log("SIGTERM: to'xtatilmoqda...");
});

process.on("SIGINT", () => {
  running = false;
  console.log("SIGINT: to'xtatilmoqda...");
});
