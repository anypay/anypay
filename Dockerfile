# Production image for the Anypay API (used by fly.toml; see docs/DEPLOY_FLY.md).
FROM node:22-bookworm-slim

# openssl for Prisma; rabbitmq-server is the in-machine AMQP broker used when
# AMQP_URL points at 127.0.0.1 (set AMQP_URL to an external broker to skip it).
RUN apt-get update \
 && apt-get install -y --no-install-recommends openssl ca-certificates rabbitmq-server \
 && rm -rf /var/lib/apt/lists/*

# Trust the Supabase Postgres root CA system-wide so Prisma can verify the
# database certificate (DATABASE_URL uses sslaccept=strict).
COPY src/config/supabase/prod-ca-2021.crt /usr/local/share/ca-certificates/supabase-root-2021.crt
RUN update-ca-certificates

WORKDIR /usr/src/app

COPY package.json package-lock.json ./
COPY prisma ./prisma
RUN npm ci --no-audit --no-fund && npx prisma generate && npm cache clean --force

COPY . .

ENV NODE_ENV=production \
    TS_NODE_TRANSPILE_ONLY=true \
    PORT=5200

EXPOSE 5200

CMD ["./scripts/fly-start.sh"]
