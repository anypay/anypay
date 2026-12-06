import { randomBytes } from 'crypto'

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'

/** Length of new invoice uids. ~71 bits, short enough for payment-URI QR codes. */
export const INVOICE_UID_LENGTH = 12

/**
 * Unguessable identifier from a cryptographically secure generator (crypto.randomBytes).
 * Rejection sampling keeps the distribution uniform over the 62-symbol alphabet.
 *
 * Defaults to 22 characters (~131 bits), used for password-reset tokens.
 * Invoice uids use INVOICE_UID_LENGTH (12 characters, ~71 bits) so the payment
 * URI QR stays a smaller version and is easier to scan.
 */
export function secureUid(length = 22): string {

  let out = ''

  while (out.length < length) {

    for (const byte of randomBytes(length * 2)) {

      // 248 = 62 * 4, the largest multiple of 62 that fits in a byte
      if (byte < 248 && out.length < length) {

        out += ALPHABET[byte % 62]

      }

    }

  }

  return out
}
