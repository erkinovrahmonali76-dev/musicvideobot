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
  answerCallback,
  sendAudio,
  getUpdates,
  deleteWebhook,
  getMe,
  mainKeyboard,
  searchMusic,
  formatDuration,
  escapeHtml,
  type Track,
} from "./utils";

// =============================
// BOT STATE
// =============================

let offset = 0;
let running = true;
let botUsername = "";
const startedAt = Date.now();

interface SearchState {
  query: string;
  offset: number;
  tracks: Track[];
}

const searches = new Map<number, SearchState>();

// =============================
// START
// =============================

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

🔎 Musiqa nomi yoki ijrochi ismini yuboring.

Masalan:
<code>Jaloliddin Ahmadaliyev</code>
<code>Imagine Dragons</code>
<code>Jungkook</code>

👇 Qidiruvni boshlash uchun nom yozing.`,
    { reply_markup: mainKeyboard }
  );
}

// =============================
// SEARCH RESULTS
// =============================

async function showResults(
  chatId: number,
  userId: number,
  query: string,
  pageOffset = 0
) {
  await sendMessage(
    chatId,
    `🔎 <b>Qidirilmoqda...</b>\n\n${escapeHtml(query)}`
  );

  try {
    const tracks = await searchMusic(query, pageOffset);

    searches.set(userId, {
      query,
      offset: pageOffset,
      tracks,
    });

    if (!tracks.length) {
      await sendMessage(
        chatId,
        `😕 <b>Natijalar topilmadi.</b>

Boshqa nom bilan qidirib ko'ring.`,
        { reply_markup: mainKeyboard }
      );
      return;
    }

    let text =
      `🎵 <b>MUSIQA QIDIRUV</b>\n\n` +
      `🔎 ${escapeHtml(query)}\n` +
      `📄 Sahifa: ${Math.floor(pageOffset / 10) + 1}\n\n`;

    tracks.forEach((track, index) => {
      const number = pageOffset + index + 1;
      const available = track.downloadAllowed ? "📥" : "🔒";

      text +=
        `<b>${number}.</b> ${escapeHtml(track.name)}\n` +
        `👤 ${escapeHtml(track.artist)}\n` +
        `⏱ ${formatDuration(track.duration)} ${available}\n\n`;
    });

    text += `👇 Raqamini bosib tanlang`;

    const numberButtons = tracks.map((track, index) => ({
      text: String(pageOffset + index + 1),
      callback_data: `pick:${index}`,
    }));

    const rows: any[][] = [];

    // Raqamli tanlovlar: 5 tadan 2 qator
    for (let i = 0; i < numberButtons.length; i += 5) {
      rows.push(numberButtons.slice(i, i + 5));
    }

    // Navigatsiya tugmalari
    rows.push([
      {
        text: "⬅️",
        callback_data: pageOffset > 0
          ? `page:${Math.max(0, pageOffset - 10)}`
          : "noop",
      },
      {
        text: "❌",
        callback_data: "cancel",
      },
      {
        text: "➡️",
        callback_data: tracks.length === 10
          ? `page:${pageOffset + 10}`
          : "noop",
      },
    ]);

    rows.push([
      {
        text: "🔍 Yangi qidiruv",
        callback_data: "newsearch",
      },
    ]);

    await sendMessage(chatId, text, {
      reply_markup: {
        inline_keyboard: rows,
      },
    });
  } catch (error) {
    console.error("Search error:", error);

    await sendMessage(
      chatId,
      `⚠️ Musiqa qidiruv xizmati vaqtincha ishlamayapti.

Qaytadan urinib ko'ring.`,
      { reply_markup: mainKeyboard }
    );
  }
}

// =============================
// PICK TRACK
// =============================

async function pickTrack(
  chatId: number,
  userId: number,
  index: number
) {
  const state = searches.get(userId);
  const track = state?.tracks[index];

  if (!track) {
    await sendMessage(
      chatId,
      "⚠️ Bu qidiruv natijasi eskirgan. Qaytadan qidiring."
    );
    return;
  }

  if (!track.downloadAllowed || !track.downloadUrl) {
    await sendMessage(
      chatId,
      `🔒 <b>Yuklab olish ruxsati mavjud emas.</b>

🎵 ${escapeHtml(track.name)}
👤 ${escapeHtml(track.artist)}

Bu trekni ijrochi yuklab olishga ruxsat bermagan. Boshqa trekni tanlang.`,
      {
        reply_markup: {
          inline_keyboard: [
            [{
              text: "⬅️ Natijalarga qaytish",
              callback_data: "back",
            }],
          ],
        },
      }
    );
    return;
  }

  await sendMessage(
    chatId,
    `⏳ <b>Audio tayyorlanmoqda...</b>

🎵 ${escapeHtml(track.name)}
👤 ${escapeHtml(track.artist)}`
  );

  try {
    await sendAudio(chatId, track);

    if (track.licenseUrl) {
      await sendMessage(
        chatId,
        `📜 Trek litsenziyasi:\n${escapeHtml(track.licenseUrl)}`
      );
    }
  } catch (error) {
    console.error("Send audio error:", error);

    await sendMessage(
      chatId,
      `⚠️ Audio Telegram orqali yuborilmadi.

Trek sahifasiga qaytib urinishingiz mumkin.`,
      {
        reply_markup: {
          inline_keyboard: [
            [{
              text: "⬅️ Natijalarga qaytish",
              callback_data: "back",
            }],
          ],
        },
      }
    );
  }
}

// =============================
// SEARCH HISTORY
// =============================

async function historyHandler(chatId: number, userId: number) {
  const history = getSearchHistory(userId);

  if (!history.length) {
    await sendMessage(chatId, "🕘 Qidiruv tarixingiz hali bo'sh.");
    return;
  }

  let text = "🕘 <b>QIDIRUV TARIXI</b>\n\n";

  history.forEach((item, index) => {
    text += `${index + 1}. ${escapeHtml(item.query)}\n`;
  });

  await sendMessage(chatId, text, {
    reply_markup: mainKeyboard,
  });
}

// =============================
// ADMIN STATS
// =============================

async function statsHandler(chatId: number, userId: number) {
  if (!config.ADMIN_ID || userId !== config.ADMIN_ID) {
    await sendMessage(chatId, "⛔ Bu buyruq faqat admin uchun.");
    return;
  }

  const stats = getStats();
  const uptime = Math.floor((Date.now() - startedAt) / 1000);

  await sendMessage(
    chatId,
    `📊 <b>ADMIN STATISTIKA</b>

👥 Foydalanuvchilar: ${stats.users}
🔎 Qidiruvlar: ${stats.searches}
⏱ Ishlash vaqti: ${Math.floor(uptime / 3600)} soat ${Math.floor((uptime % 3600) / 60)} daqiqa
🤖 @${botUsername}
🟢 Bot ishlayapti`
  );
}

// =============================
// MESSAGE HANDLER
// =============================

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

1️⃣ Qo'shiq yoki ijrochi nomini yozing.
2️⃣ Natijalardan raqamini tanlang.
3️⃣ Yuklab olishga ruxsat berilgan audio bo'lsa, bot yuboradi.

🔒 Ruxsat bo'lmagan treklar yuklab berilmaydi.`,
      { reply_markup: mainKeyboard }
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
      { reply_markup: mainKeyboard }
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

🔎 Musiqa qidirish
🔟 Natijalar
🔢 Raqam bilan tanlash
📥 Ruxsatli treklarni audio qilib olish
🕘 Qidiruv tarixi`,
      { reply_markup: mainKeyboard }
    );
    return;
  }

  if (text === "❓ Yordam") {
    await sendMessage(chatId, "Qo'shiq yoki ijrochi nomini yozing.");
    return;
  }

  if (text.startsWith("/")) {
    await sendMessage(chatId, "❌ Buyruq topilmadi. /help");
    return;
  }

  if (text) {
    saveSearch(userId, text);
    await showResults(chatId, userId, text, 0);
  }
}

// =============================
// CALLBACKS
// =============================

async function handleCallback(callback: any) {
  const data = callback.data || "";
  const chatId = callback.message?.chat?.id;
  const userId = callback.from.id;

  await answerCallback(callback.id);

  if (!chatId) return;

  if (data.startsWith("pick:")) {
    const index = Number(data.split(":")[1]);
    await pickTrack(chatId, userId, index);
    return;
  }

  if (data.startsWith("page:")) {
    const state = searches.get(userId);
    const pageOffset = Number(data.split(":")[1]);

    if (!state) {
      await sendMessage(chatId, "Qidiruvni qaytadan boshlang.");
      return;
    }

    await showResults(chatId, userId, state.query, pageOffset);
    return;
  }

  if (data === "back") {
    const state = searches.get(userId);

    if (state) {
      await showResults(chatId, userId, state.query, state.offset);
    }
    return;
  }

  if (data === "newsearch") {
    await sendMessage(
      chatId,
      "🔍 Yangi qo'shiq yoki ijrochi nomini yuboring:",
      { reply_markup: mainKeyboard }
    );
    return;
  }

  if (data === "cancel") {
    searches.delete(userId);
    await sendMessage(
      chatId,
      "❌ Qidiruv bekor qilindi.",
      { reply_markup: mainKeyboard }
    );
    return;
  }
}

// =============================
// POLLING
// =============================

async function polling() {
  console.log("Polling boshlandi...");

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
          console.error("Update xatosi:", error);
        }
      }
    } catch (error) {
      console.error("Polling xatosi:", error);
      await new Promise((resolve) => setTimeout(resolve, 3000));
    }
  }
}

// =============================
// HTTP SERVER
// =============================

Bun.serve({
  hostname: "0.0.0.0",
  port: config.PORT,

  async fetch(request) {
    const url = new URL(request.url);

    if (url.pathname === "/" || url.pathname === "/health") {
      return Response.json({
        status: "ok",
        bot: botUsername,
        uptime: Math.floor((Date.now() - startedAt) / 1000),
        time: new Date().toISOString(),
      });
    }

    if (url.pathname === "/status") {
      return Response.json({
        status: "running",
        bot: botUsername,
        stats: getStats(),
      });
    }

    return new Response("Not Found", { status: 404 });
  },
});

// =============================
// MAIN
// =============================

async function main() {
  try {
    if (!config.JAMENDO_CLIENT_ID) {
      console.error("JAMENDO_CLIENT_ID yo'q. Environment variable qo'shing.");
    }

    await deleteWebhook();

    const me = await getMe();
    botUsername = me.username || "";

    console.log(`Bot ishga tushdi: @${botUsername}`);

    await polling();
  } catch (error) {
    console.error("Start error:", error);
    process.exit(1);
  }
}

main();

// =============================
// SHUTDOWN
// =============================

process.on("SIGTERM", () => {
  running = false;
});

process.on("SIGINT", () => {
  running = false;
});
