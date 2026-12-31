# ---- Stage 1: build the server and the pages ----
FROM --platform=$BUILDPLATFORM oven/bun:1.5.0-alpine AS build
WORKDIR /app
COPY package.json bun.lock bunfig.toml ./
RUN bun install --frozen-lockfile
COPY . .
RUN bun run build

# ---- Stage 2: run it with Node.js, as a non-root user ----
FROM node:22-alpine AS run
ENV NODE_ENV=production
WORKDIR /app
COPY docker/start.sh ./
COPY --from=build /app/.output ./
USER node

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/healthz || exit 1

CMD ["sh", "start.sh"]
