# 張博喻的 Blog — standalone image (Bun + React + SQLite)
FROM oven/bun:1.4.4

WORKDIR /app

# Install dependencies first (better layer caching).
COPY package.json ./
RUN bun install

# Copy the rest of the source and build the React client.
COPY . .
RUN bun run build

ENV NODE_ENV=production
ENV PORT=10000
# DATABASE_PATH is set by Render (see render.yaml). Locally it defaults to
# ./data/app.db, which is created on first start.
ENV DATABASE_PATH=/data/app.db

EXPOSE 10000

CMD ["bun", "run", "start"]
