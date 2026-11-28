# One image for the API, the worker, the setup script and the producer (each runs a different command).
FROM node:24-alpine
WORKDIR /app

ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable

COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

COPY tsconfig.json ./
COPY src ./src
RUN pnpm build

ENV NODE_ENV=production
EXPOSE 5000
# On hosts without per-service commands (Railway), START_COMMAND picks what runs.
# eval: so a command with && (setup, then the server) runs both parts.
CMD ["sh", "-c", "eval \"${START_COMMAND:-node dist/server.js}\""]
