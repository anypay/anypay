# Webhook signing

Webhooks are **unsigned unless the server sets `WEBHOOK_SIGNING_KEY`**. With a key set, every webhook POST (the flat
invoice row and the typed `{topic, payload}` events) carries:

```
X-Anypay-Signature: t=<unix seconds>,v1=<hex>
```

`v1 = HMAC-SHA256(account_secret, "<t>." + <raw request body>)`, lower-case hex. Compute it over the exact bytes you
received, before parsing the JSON.

## Account secret

Each account has its own secret, derived from the server key, so nothing is stored in the database:

```
account_secret = HMAC-SHA256(WEBHOOK_SIGNING_KEY, "anypay-webhook-v1:" + account_id)   (hex)
```

A merchant reads theirs with their access token:

```
curl -u "$ANYPAY_ACCESS_TOKEN:" https://<server>/webhook_secret
# {"secret":"…","header":"X-Anypay-Signature"}      (404 when signing is not enabled)
```

Changing `WEBHOOK_SIGNING_KEY` rotates every account's secret at once. A per-account, individually rotatable secret
would need a database column and is not part of this change.

## Verifying (receiver)

1. Parse `t` and `v1` from the header. Reject if either is missing.
2. Reject if `|now - t|` is more than 5 minutes (replay protection).
3. Compute the HMAC over `"<t>." + rawBody` with your secret and compare in constant time.

```php
$header = $_SERVER['HTTP_X_ANYPAY_SIGNATURE'] ?? '';
parse_str( str_replace( ',', '&', $header ), $p );
$ok = isset( $p['t'], $p['v1'] ) && abs( time() - (int) $p['t'] ) <= 300
  && hash_equals( hash_hmac( 'sha256', $p['t'] . '.' . $raw_body, $secret ), $p['v1'] );
```

## Compatibility

- No key configured: no header, bodies unchanged. Receivers that do not check signatures keep working.
- Bodies are now serialized once and sent as `application/json`, the same content type as before.

## `amount_paid`

Webhook bodies now include `amount_paid`: a decimal string in the invoice's currency. The flat invoice row also has
`invoice_amount_paid` (same value), which the WooCommerce plugin reads. The server only accepts a transaction that pays
the exact required outputs, so this is the full invoice amount once the invoice is `paid`, and `"0"` before. Typed events
carry it as `payload.invoice.amount_paid`, plus `payload.invoice.external_id` when the invoice has one.
