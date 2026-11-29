// src/bot.ts

import { config, API_URL } from "./config";
import {
  saveUser,
  saveAudio,
  getUserAudios,
  getAudioById,
  getStats,
} from "./database";

import {
  telegram,
  sendMessage,
  sendAudio,
  sendChatAction,
  getUpdates,
  deleteWebhook,
  mainKeyboard,
} from "./utils";

// ===============================
// BOT START
// ===============================

let botUsername = "";
let isRunning = true;
let offset = 0;

const startedAt = Date.now();

async function getMe() {
  const me = await telegram("getMe");
  botUsername = me.username || "";
  console.log(`Bot ishga tushdi: @${botUsername}`);
}

// ===============================
// START MESSAGE
// ===============================

async function startCommand(message: any) {
  const user = message.from;
  const chatId = message.chat.id;

  saveUser({
    id: user.id,
    first_name: user.first_name,
    username: user.username,
  });

  await sendMessage(
    chatId,
    `👋 <b>Salom, ${user.first_name || "foydalanuvchi"}!</b>

🎵 <b>${config.BOT_NAME}</b> botiga xush kelibsiz!

Bu bot orqali siz:
• 🎧 Audio fayllaringizni saqlashingiz
• 📁 Audio kutubxonangizni ko'rishingiz
• 🔄 Saqlangan audiolarni qayta olishingiz
• 🎼 Audio fayllarni botga yuborishingiz mumkin.

👇 Kerakli tugmani tanlang:`,
    {
      reply_markup: mainKeyboard,
    }
  );
}

// ===============================
// HELP
// ===============================

async function helpCommand(chatId: number) {
  await sendMessage(
    chatId,
    `❓ <b>YORDAM</b>

🎵 Audio saqlash:
Botga audio yoki audio fayl yuboring.

📁 Audio kutubxonasi:
"Audio kutubxonam" tugmasini bosing.

🔄 Audioni qayta olish:
/play ID

Masalan:
/play 5

🆔 Audio ID raqami kutubxonada ko'rsatiladi.

Muammo bo'lsa:
@${config.SUPPORT_USERNAME}`,
    {
      reply_markup: mainKeyboard,
    }
  );
}

// ===============================
// AUDIO LIBRARY
// ===============================

async function myFilesCommand(chatId: number, userId: number) {
  const audios = getUserAudios(userId, 20);

  if (!audios.length) {
    await sendMessage(
      chatId,
      `📁 <b>Audio kutubxonangiz bo'sh.</b>

🎵 Botga audio fayl yuboring.
Shunda audio kutubxonangizga saqlanadi.`,
      {
        reply_markup: mainKeyboard,
      }
    );

    return;
  }

  let text = `📁 <b>AUDIO KUTUBXONANGIZ</b>\n\n`;

  for (const audio of audios) {
    const title =
      audio.title ||
      audio.file_name ||
      "Nomsiz audio";

    const performer = audio.performer
      ? ` — ${audio.performer}`
      : "";

    text += `🎵 <b>${title}</b>${performer}\n`;
    text += `🆔 ID: <code>${audio.id}</code>\n`;
    text += `/play ${audio.id}\n\n`;
  }

  text += `\n🔄 Audioni qayta olish uchun ID dan foydalaning.`;

  await sendMessage(chatId, text, {
    reply_markup: mainKeyboard,
  });
}

// ===============================
// PLAY SAVED AUDIO
// ===============================

async function playCommand(
  chatId: number,
  userId: number,
  commandText: string
) {
  const parts = commandText.trim().split(/\s+/);
  const audioId = Number(parts[1]);

  if (!audioId || !Number.isInteger(audioId)) {
    await sendMessage(
      chatId,
      `❌ ID noto'g'ri.

Misol:
/play 5`
    );

    return;
  }

  const audio = getAudioById(audioId, userId);

  if (!audio) {
    await sendMessage(
      chatId,
      `❌ Audio topilmadi.

Audio ID faqat o'zingizning kutubxonangizdan bo'lishi kerak.

📁 /myfiles`
    );

    return;
  }

  await sendChatAction(chatId, "upload_audio");

  await sendAudio(
    chatId,
    audio.file_id,
    `🎵 ${audio.title || audio.file_name || "Audio"}`
  );
}

// ===============================
// SAVE AUDIO
// ===============================

async function handleAudio(message: any) {
  const chatId = message.chat.id;
  const user = message.from;

  saveUser({
    id: user.id,
    first_name: user.first_name,
    username: user.username,
  });

  const audio = message.audio || message.document;

  if (!audio) return;

  // Document orqali kelgan fayl audio ekanini tekshirish
  if (message.document) {
    const mime = message.document.mime_type || "";
    const fileName = message.document.file_name || "";

    const isAudio =
      mime.startsWith("audio/") ||
      /\.(mp3|m4a|aac|wav|ogg|flac|opus)$/i.test(fileName);

    if (!isAudio) {
      await sendMessage(
        chatId,
        `⚠️ Bu audio faylga o'xshamaydi.

🎵 MP3, M4A, AAC, WAV, OGG, FLAC yoki OPUS fayl yuboring.`
      );

      return;
    }
  }

  const audioId = saveAudio({
    user_id: user.id,
    file_id: audio.file_id,
    file_unique_id: audio.file_unique_id,
    file_name: audio.file_name || "",
    title: audio.title || "",
    performer: audio.performer || "",
  });

  const name =
    audio.title ||
    audio.file_name ||
    "Audio";

  await sendMessage(
    chatId,
    `✅ <b>Audio saqlandi!</b>

🎵 Nomi: ${name}
🆔 Audio ID: <code>${audioId}</code>

📁 Kutubxonangizga saqlandi.
Qayta olish: <code>/play ${audioId}</code>`,
    {
      reply_markup: mainKeyboard,
    }
  );
}

// ===============================
// ADMIN STATISTICS
// ===============================

async function statsCommand(chatId: number, userId: number) {
  if (userId !== config.ADMIN_ID) {
    await sendMessage(chatId, "⛔ Bu buyruq faqat admin uchun.");
    return;
  }

  const stats = getStats();

  const uptime = Math.floor(
    (Date.now() - startedAt) / 1000
  );

  const hours = Math.floor(uptime / 3600);
  const minutes = Math.floor((uptime % 3600) / 60);

  await sendMessage(
    chatId,
    `📊 <b>BOT STATISTIKASI</b>

👥 Foydalanuvchilar: ${stats.users}
🎵 Saqlangan audiolar: ${stats.audios}
⏱ Ishlagan vaqti: ${hours} soat ${minutes} daqiqa
🤖 Bot: @${botUsername}
🟢 Status: Ishlamoqda`
  );
}

// ===============================
// MESSAGE HANDLER
// ===============================

async function handleMessage(message: any) {
  if (!message || !message.chat || !message.from) return;

  const chatId = message.chat.id;
  const userId = message.from.id;
  const text = message.text || "";

  // Foydalanuvchini bazaga yozish
  saveUser({
    id: userId,
    first_name: message.from.first_name,
    username: message.from.username,
  });

  // Commands
  if (text.startsWith("/start")) {
    await startCommand(message);
    return;
  }

  if (text.startsWith("/help")) {
    await helpCommand(chatId);
    return;
  }

  if (text.startsWith("/myfiles")) {
    await myFilesCommand(chatId, userId);
    return;
  }

  if (text.startsWith("/play")) {
    await playCommand(chatId, userId, text);
    return;
  }

  if (text.startsWith("/stats")) {
    await statsCommand(chatId, userId);
    return;
  }

  // Keyboard
  if (text === "🎵 Audio kutubxonam") {
    await myFilesCommand(chatId, userId);
    return;
  }

  if (text === "ℹ️ Bot haqida") {
    await sendMessage(
      chatId,
      `ℹ️ <b>${config.BOT_NAME}</b>

🎵 Audio fayllaringizni saqlash va qayta olish uchun mo'ljallangan bot.

📁 Audio kutubxonasi
🔄 Audio qayta yuborish
💾 Saqlangan fayllar

/start — Bosh menyu`,
      {
        reply_markup: mainKeyboard,
      }
    );

    return;
  }

  if (text === "❓ Yordam") {
    await helpCommand(chatId);
    return;
  }

  // Audio handling
  if (message.audio || message.document) {
    await handleAudio(message);
    return;
  }

  // Unsupported content
  if (text && !text.startsWith("/")) {
    await sendMessage(
      chatId,
      `🤔 Bu xabarni tushunmadim.

🎵 Audio yuboring yoki menyudan foydalaning.`,
      {
        reply_markup: mainKeyboard,
      }
    );
  }
}

// ===============================
// POLLING LOOP
// ===============================

async function pollingLoop() {
  console.log("Telegram polling boshlandi...");

  while (isRunning) {
    try {
      const updates = await getUpdates(offset);

      for (const update of updates || []) {
        offset = update.update_id + 1;

        if (update.message) {
          try {
            await handleMessage(update.message);
          } catch (error) {
            console.error("Message handler xatosi:", error);

            try {
              await sendMessage(
                update.message.chat.id,
                "⚠️ Xatolik yuz berdi. Birozdan keyin qayta urinib ko'ring."
              );
            } catch {}
          }
        }
      }
    } catch (error) {
      console.error("Polling xatosi:", error);
      await new Promise((resolve) => setTimeout(resolve, 3000));
    }
  }
}

// ===============================
// HTTP SERVER FOR RENDER
// ===============================

Bun.serve({
  port: config.PORT,
  hostname: "0.0.0.0",

  async fetch(request) {
    const url = new URL(request.url);

    if (
      url.pathname === "/" ||
      url.pathname === "/health" ||
      url.pathname === "/healthz"
    ) {
      return Response.json({
        status: "ok",
        service: config.BOT_NAME,
        bot: botUsername,
        uptime: Math.floor((Date.now() - startedAt) / 1000),
        timestamp: new Date().toISOString(),
      });
    }

    if (url.pathname === "/status") {
      return Response.json({
        status: "running",
        bot: botUsername,
        users: getStats().users,
        audios: getStats().audios,
      });
    }

    return new Response("Not Found", {
      status: 404,
    });
  },
});

console.log(`HTTP server ${config.PORT} portda ishlamoqda`);

// ===============================
// MAIN
// ===============================

async function main() {
  try {
    await deleteWebhook();
    await getMe();
    await pollingLoop();
  } catch (error) {
    console.error("Bot ishga tushish xatosi:", error);
    process.exit(1);
  }
}

main();

// ===============================
// GRACEFUL SHUTDOWN
// ===============================

process.on("SIGTERM", () => {
  console.log("SIGTERM: Bot to'xtatilmoqda...");
  isRunning = false;
});

process.on("SIGINT", () => {
  console.log("SIGINT: Bot to'xtatilmoqda...");
  isRunning = false;
});
