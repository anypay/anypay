# Deploying the API to Fly.io (api.anypayx.com)

The production API runs as one always-on Fly machine (`fly.toml`, app `anypay-api`, region `lhr`).
One machine is required because `src/main.ts` also runs long-lived work: the price cron, fee
detection, refunds, confirmation tracking, the AMQP actors and the websocket server (attached to the
HTTP listener, so `wss://api.anypayx.com` works on port 443).

## Pieces

| Piece | Where |
| --- | --- |
| HTTP API + websockets | Fly app `anypay-api`, `shared-cpu-1x` / 1 GB, `Dockerfile` + `scripts/fly-start.sh` |
| Postgres (PostGIS) | Supabase project `anypay`, session pooler, dedicated login role `anypay_api` (DML only, no DDL) |
| AMQP | RabbitMQ inside the same machine (`AMQP_URL=amqp://guest:guest@127.0.0.1:5672/`). Point `AMQP_URL` and `ANYPAY_AMQP_URL` at an external broker (e.g. CloudAMQP) to stop using it. |
| TLS | Fly certificate for `api.anypayx.com` (CNAME to `anypay-api.fly.dev`) |

## Secrets (set with `fly secrets set`, never committed)

`DATABASE_URL`, `AMQP_URL`, `ANYPAY_AMQP_URL`, `JWT_PRIVATE_KEY`, `JWT_PUBLIC_KEY`
(`scripts/generate-jwt-keys.sh`), `WEBHOOK_SIGNING_KEY`, `PRICES_JWT_SECRET`, `PROMETHEUS_PASSWORD`,
`DATABASE_URL` ends in `sslmode=require&sslaccept=strict`.

Postgres TLS is verified: the Supabase root CA (`src/config/supabase/prod-ca-2021.crt`, "Supabase Root 2021 CA",
valid to 2031) is in the image's system trust store for Prisma, and `DATABASE_SSL_CA_PATH` (fly.toml) points
Sequelize at it. `DATABASE_SSL_REJECT_UNAUTHORIZED=false` exists only as an escape hatch.

Features that need exchange, AWS or paid third-party keys (Kraken, Firebase, BlockCypher, GetBlock,
Infura, NowNodes, ...) stay unconfigured and therefore off.

## Deploy

```bash
fly deploy --remote-only
curl -sI https://api.anypayx.com/
curl -s https://api.anypayx.com/v1/api/system/coins
```

The schema is managed separately; the deploy never runs `prisma db push` or migrations.
