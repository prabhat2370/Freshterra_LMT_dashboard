# syntax=docker/dockerfile:1
# ──────────────────────────────────────────────────────────────────────────────
# LMT Dashboard — production image (Next.js standalone output)
#
# Build-time config is REQUIRED. NEXT_PUBLIC_* is inlined into the browser bundle
# and the next.config rewrite destination is baked at build — both need the real
# values here, not just at runtime. A PROD build with no API_PROXY_TARGET fails
# loudly (see next.config.ts guard) instead of silently defaulting to staging.
#
#   docker build \
#     --build-arg NEXT_PUBLIC_APP_ENV=PROD \
#     --build-arg API_PROXY_TARGET=https://api.freshterra.in \
#     -t lmt-dashboard:latest .
#
# API_PROXY_TARGET must ALSO be present at runtime (server-side reads it live):
#   docker run --env-file /home/frappe/lmt-dashboard/.env.production ...
# ──────────────────────────────────────────────────────────────────────────────

# ---- deps: install with a clean, reproducible lockfile ----
FROM node:20-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# ---- builder ----
FROM node:20-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

ARG NEXT_PUBLIC_APP_ENV=PROD
ARG NEXT_PUBLIC_API_BASE_URL=
ARG API_PROXY_TARGET
ENV NEXT_PUBLIC_APP_ENV=$NEXT_PUBLIC_APP_ENV \
    NEXT_PUBLIC_API_BASE_URL=$NEXT_PUBLIC_API_BASE_URL \
    API_PROXY_TARGET=$API_PROXY_TARGET \
    NEXT_TELEMETRY_DISABLED=1
RUN npm run build

# ---- runner: minimal standalone server ----
FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0
RUN addgroup -g 1001 -S nodejs && adduser -S nextjs -u 1001
COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
USER nextjs
EXPOSE 3000
CMD ["node", "server.js"]
