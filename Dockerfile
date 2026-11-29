FROM oven/bun:1-slim

RUN apt-get update && apt-get install -y ca-certificates && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json ./
COPY src ./src

RUN mkdir -p /app/data

ENV NODE_ENV=production
ENV TZ=Asia/Tashkent
ENV DATA_DIR=/app/data

EXPOSE 10000

CMD ["bun", "run", "src/bot.ts"]
