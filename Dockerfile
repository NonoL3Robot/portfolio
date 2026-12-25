# syntax=docker/dockerfile:1

# ---- Build: install every dependency, build the front and bundle the API ----
FROM oven/bun:1.5.0 AS build
WORKDIR /app

# Manifests first: this layer stays cached as long as dependencies do not change.
COPY package.json bun.lock ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
RUN bun install --frozen-lockfile

COPY tsconfig.base.json ./
COPY apps apps

ENV NODE_ENV=production
RUN bun run --filter @portfolio/web build \
 && bun build apps/api/src/index.ts \
      --target bun \
      --minify-whitespace \
      --minify-syntax \
      --outfile out/server.js

# ---- Runtime: only the API bundle and the built front, no sources, no node_modules ----
FROM oven/bun:1.5.0-slim AS runtime
WORKDIR /app

ENV NODE_ENV=production \
    PORT=3000 \
    WEB_DIST=/app/public

# Files stay owned by root and read-only for the app: a compromised process cannot rewrite them.
COPY --from=build /app/out/server.js ./server.js
COPY --from=build /app/apps/web/dist ./public

# Never run as root inside the container.
USER bun
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD ["bun", "-e", "const r = await fetch('http://localhost:3000/api/health'); process.exit(r.ok ? 0 : 1)"]

CMD ["bun", "server.js"]
