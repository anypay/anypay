import { Request } from '@hapi/hapi'

import { amountPaid } from '@/lib/amount_paid'

/**
 * What an unauthenticated caller (a payer, a wallet or a merchant's plugin verifying a
 * payment) may see of an invoice: only what is needed to pay it and to confirm it was paid.
 *
 * Internal fields (email, notes, metadata, memo, webhook_url, account_id, access_token, secret,
 * headers, external_id, tags, business/location/register ids, fee data, ...) are never included.
 */
export const PUBLIC_INVOICE_FIELDS = [
  'uid',
  'status',
  'amount',
  'currency',
  'denomination',
  'amount_paid',
  'uri',
  'createdAt',
  'expiresAt',
  'paidAt',
  'hash',
  'redirect_url',
  'payment_options'
] as const

export function toPublicInvoice(invoice: any, payment_options?: any[]) {

  const pub: any = {
    uid: invoice.uid,
    status: invoice.status,
    // if invoice.amount is a string or Decimal, convert it to a number
    amount: invoice.amount === null || invoice.amount === undefined ? null : parseFloat(String(invoice.amount)),
    currency: invoice.currency,
    denomination: invoice.currency,
    amount_paid: amountPaid(invoice),
    uri: invoice.uri,
    createdAt: invoice.createdAt,
    expiresAt: invoice.expiry,
    paidAt: invoice.paidAt
  }

  if (invoice.hash) { pub.hash = invoice.hash }

  if (invoice.redirect_url) { pub.redirect_url = invoice.redirect_url }

  if (payment_options) { pub.payment_options = payment_options }

  return pub
}

/**
 * True when the request carries valid merchant credentials (Basic access token or JWT)
 * for the account that owns the invoice.
 */
export function isInvoiceOwner(request: Request, invoice: { account_id?: number | null }): boolean {

  const req: any = request

  if (!req.auth || !req.auth.isAuthenticated) { return false }

  const accountId = req.account ? req.account.id : req.account_id

  return accountId !== undefined && accountId !== null && invoice.account_id === accountId
}

/** Authentication that is attempted but never required, so public requests still work. */
export const OPTIONAL_MERCHANT_AUTH = {
  mode: 'try' as const,
  strategies: ['token', 'jwt']
}
