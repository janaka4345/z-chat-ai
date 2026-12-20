# Production frontend image — static Vite SPA served via nginx:alpine on port 3000.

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

FROM nginx:alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 3000

CMD ["nginx", "-g", "daemon off;"]
