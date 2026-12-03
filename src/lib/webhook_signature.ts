/*
 * Webhook signing.
 *
 * When WEBHOOK_SIGNING_KEY is set, every webhook POST carries
 *
 *   X-Anypay-Signature: t=<unix seconds>,v1=<hex hmac-sha256>
 *
 * where v1 = HMAC-SHA256(account_secret, `${t}.${raw request body}`).
 *
 * The per-account secret is derived, not stored:
 *
 *   account_secret = HMAC-SHA256(WEBHOOK_SIGNING_KEY, `anypay-webhook-v1:${account_id}`)  (hex)
 *
 * so no database change is needed. A merchant reads their secret with GET /webhook_secret.
 * Without WEBHOOK_SIGNING_KEY nothing is signed and webhooks are sent exactly as before.
 * See docs/WEBHOOK_SIGNING.md.
 */
import { createHmac, timingSafeEqual } from 'crypto'

import { config } from '@/lib/config'

export const SIGNATURE_HEADER = 'X-Anypay-Signature'

export function signingEnabled(): boolean {
  return !!config.get('WEBHOOK_SIGNING_KEY')
}

export function deriveAccountSecret(accountId: number | string, key = String(config.get('WEBHOOK_SIGNING_KEY') || '')): string | null {
  if (!key || accountId === undefined || accountId === null || accountId === '') { return null }

  return createHmac('sha256', key).update(`anypay-webhook-v1:${accountId}`).digest('hex')
}

export function computeSignature(secret: string, timestamp: number, body: string): string {
  return createHmac('sha256', secret).update(`${timestamp}.${body}`).digest('hex')
}

/**
 * Headers to send with a webhook body (already serialized to a string).
 * Returns {} when signing is off or the webhook has no account.
 */
export function signatureHeaders(accountId: number | string | null | undefined, body: string, now = Math.floor(Date.now() / 1000)): Record<string, string> {
  const secret = deriveAccountSecret(accountId as any)

  if (!secret) { return {} }

  return { [SIGNATURE_HEADER]: `t=${now},v1=${computeSignature(secret, now, body)}` }
}

/** Verify a signature header (used by tests and available to receivers written in TypeScript). */
export function verifySignature({ secret, header, body, toleranceSeconds = 300, now = Math.floor(Date.now() / 1000) }: {
  secret: string, header: string, body: string, toleranceSeconds?: number, now?: number
}): boolean {
  const parts = Object.fromEntries(String(header || '').split(',').map(p => p.trim().split('=') as [string, string]))
  const t = Number(parts.t)

  if (!parts.v1 || !Number.isFinite(t) || Math.abs(now - t) > toleranceSeconds) { return false }

  const expected = Buffer.from(computeSignature(secret, t, body), 'hex')
  const given = Buffer.from(parts.v1, 'hex')

  return expected.length === given.length && timingSafeEqual(expected, given)
}

/** POST a JSON body, signed when signing is on. */
export async function postJSON(axios: any, url: string, payload: any, accountId?: number | string | null) {
  const body = JSON.stringify(payload)

  return axios.post(url, body, {
    headers: { 'Content-Type': 'application/json', ...signatureHeaders(accountId, body) }
  })
}
