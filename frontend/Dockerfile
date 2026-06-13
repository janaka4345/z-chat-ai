# Production frontend image — TanStack Start SSR via srvx (D-22).
# Build: pnpm + vite build → dist/server/server.js (fetch handler) + dist/client static assets.
# Run: srvx serves static client and forwards dynamic requests to the server entry.

FROM node:22-slim AS build

WORKDIR /app

RUN corepack enable

ENV PNPM_FETCH_RETRIES=5 \
    PNPM_FETCH_RETRY_MINTIMEOUT=60000 \
    PNPM_FETCH_RETRY_MAXTIMEOUT=300000 \
    PNPM_NETWORK_CONCURRENCY=4

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

COPY . .
RUN pnpm build

FROM node:22-slim

WORKDIR /app

RUN corepack enable

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile --prod

COPY --from=build /app/dist ./dist

ENV NODE_ENV=production

EXPOSE 3000

CMD ["pnpm", "start"]
