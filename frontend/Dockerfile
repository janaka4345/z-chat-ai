# Production frontend image — TanStack Start SSR via Node (D-22).
# Build: pnpm + vite build → dist/server/server.js (TanStack Start v8 in this repo).
# Verify output path after dependency upgrades: `pnpm build && ls dist/server/`

FROM node:22-slim AS build

WORKDIR /app

RUN corepack enable

# Slow networks during Docker builds: raise fetch retries/timeouts (Rule 3).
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

COPY --from=build /app/dist ./dist

ENV NODE_ENV=production

EXPOSE 3000

CMD ["node", "dist/server/server.js"]
