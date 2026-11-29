FROM oven/bun:1-slim

RUN apt-get update && apt-get install -y ca-certificates && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json ./
COPY src ./src

RUN echo "===== APP FILES =====" && find /app -maxdepth 4 -type f -print

RUN test -f /app/src/bot.ts || (echo "BOT.TS TOPILMADI!" && exit 1)

RUN mkdir -p /app/data

ENV NODE_ENV=production
ENV TZ=Asia/Tashkent
ENV DATA_DIR=/app/data

EXPOSE 10000

CMD ["bun", "run", "/app/src/bot.ts"]
