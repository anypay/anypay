#!/usr/bin/env bash
# Create an invoice, pay it from a regtest wallet and mine a block. See docs/REGTEST.md.
#
#   ANYPAY_TOKEN=<access token uid> scripts/regtest-pay.sh [external_id] [webhook_url]
#
# Needs a running server (BITCOIN_NETWORK=regtest) and the bitcoind from docker-compose.regtest.yml
# with a funded wallet named "payer" (createwallet payer; generatetoaddress 101 <its address>).
set -euo pipefail
API=${ANYPAY_API:-http://127.0.0.1:5200}
RPC=${BITCOIND_RPC:-http://127.0.0.1:18443}
RPC_AUTH=${BITCOIND_RPC_AUTH:-anypay:regtest}
: "${ANYPAY_TOKEN:?set ANYPAY_TOKEN to an account access token}"
EXT=${1:-1}
HOOK=${2:-}

rpc() { curl -s --user "$RPC_AUTH" --data-binary "{\"jsonrpc\":\"1.0\",\"id\":\"x\",\"method\":\"$1\",\"params\":$2}" "$RPC/${3:-}"; }
field() { python3 -c "import sys,json;d=json.load(sys.stdin);print($1)"; }

INV=$(curl -s -X POST "$API/invoices" -u "$ANYPAY_TOKEN:" -H 'content-type: application/x-www-form-urlencoded' \
  -d "amount=5&external_id=$EXT${HOOK:+&webhook_url=$HOOK}")
UID_=$(echo "$INV" | field "d['uid']")
echo "invoice $UID_"

REQ=$(curl -s -X POST "$API/i/$UID_" -H 'x-content-type: application/payment-request' -H 'x-paypro-version: 2' \
  -H 'content-type: application/json' -d '{"chain":"BTC","currency":"BTC"}')
read -r ADDR SATS < <(echo "$REQ" | field "' '.join(map(str,[d['instructions'][0]['outputs'][0]['address'], d['instructions'][0]['outputs'][0]['amount']]))")
AMT=$(python3 -c "print('%.8f' % ($SATS / 1e8))")
echo "paying $SATS sats to $ADDR"

RAW=$(rpc createrawtransaction "[[],{\"$ADDR\":$AMT}]" wallet/payer | field "d['result']")
FUND=$(rpc fundrawtransaction "[\"$RAW\",{\"feeRate\":0.00002}]" wallet/payer | field "d['result']['hex']")
TX=$(rpc signrawtransactionwithwallet "[\"$FUND\"]" wallet/payer | field "d['result']['hex']")

curl -s -X POST "$API/i/$UID_" -H 'x-content-type: application/payment' -H 'x-paypro-version: 2' \
  -H 'content-type: application/json' \
  -d "{\"payment\":{\"chain\":\"BTC\",\"currency\":\"BTC\",\"transactions\":[{\"tx\":\"$TX\"}]},\"chain\":\"BTC\",\"currency\":\"BTC\",\"transactions\":[{\"tx\":\"$TX\"}]}" >/dev/null

MINE=$(rpc getnewaddress '[]' wallet/payer | field "d['result']")
rpc generatetoaddress "[1,\"$MINE\"]" >/dev/null
echo "mined 1 block; the confirmation loop marks the invoice paid within a minute"
echo "status: $(curl -s "$API/api/v1/invoices/$UID_" | field "d['invoice']['status']")"
