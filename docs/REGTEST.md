# Running the server against Bitcoin regtest

Everything runs locally; no third-party APIs are needed except public price feeds.

```bash
docker compose -f docker-compose.yml -f docker-compose.regtest.yml up -d   # Postgres, RabbitMQ, bitcoind (regtest)
npm ci && npx prisma generate && npx prisma db push

cat > .env <<'ENV'
NODE_ENV=development
DATABASE_URL=postgres://anypay:anypay@127.0.0.1:5432/anypay
AMQP_URL=amqp://guest:guest@127.0.0.1:5672/
HOST=127.0.0.1
API_BASE=http://127.0.0.1:5200
BITCOIN_NETWORK=regtest
BITCOIND_RPC_HOST=http://127.0.0.1:18443/
BITCOIND_RPC_USERNAME=anypay
BITCOIND_RPC_PASSWORD=regtest
CHAIN_SO_BROADCAST_PROVIDER_ENABLED=false
BLOCKCHAIR_BROADCAST_PROVIDER_BTC_ENABLED=false
start_confirming_transactions=true
ENV
npm start
```

## Settings added for regtest

| Variable | Default | Purpose |
| --- | --- | --- |
| `BITCOIN_NETWORK` | `main` | `regtest` makes the BTC plugin accept `bcrt1…`/`m…` addresses and parse regtest transactions. |
| `start_confirming_transactions` | `false` | Starts the loop (every 60 s) that marks `confirming` payments `confirmed` and the invoice `paid`. |

With `BITCOIN_NETWORK=regtest` the BTC plugin broadcasts with `sendrawtransaction` through
`BITCOIND_RPC_*` and reads confirmations from bitcoind (needs `-txindex=1`, which the compose file sets).

## Pay an invoice

1. `POST /accounts`, then `POST /access_tokens` (Basic auth with the email and password).
2. `bitcoin-cli -regtest createwallet merchant`, then `PUT /addresses/BTC` with a `getnewaddress` address.
3. `POST /invoices` with the access token as Basic auth user, e.g. `amount=5&webhook_url=…`.
4. Fund a second wallet (`generatetoaddress 101`), build a transaction paying the output returned by
   `POST /i/{uid}` with `x-content-type: application/payment-request`, and submit it with
   `x-content-type: application/payment` (JSON protocol v2).
5. `generatetoaddress 1`. Within a minute the invoice becomes `paid` and the `payment.confirmed`
   webhook is posted to the invoice's `webhook_url`.

`scripts/regtest-pay.sh <external_id>` does steps 3–5 for a running local setup.
