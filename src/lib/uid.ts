import { randomBytes } from 'crypto'

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'

/**
 * Unguessable identifier from a cryptographically secure generator (crypto.randomBytes).
 * 22 characters over a 62 symbol alphabet is about 131 bits of entropy. Rejection
 * sampling keeps the distribution uniform.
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
