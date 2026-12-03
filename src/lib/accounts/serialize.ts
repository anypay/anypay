import { accounts as Account } from '@prisma/client'

// Fields of an accounts row that must never be sent to a client.
const PRIVATE_ACCOUNT_FIELDS = ['password_hash'] as const

export type AccountResponse = Omit<Account, typeof PRIVATE_ACCOUNT_FIELDS[number]>

/**
 * Converts an accounts row into the JSON-safe object returned by the API,
 * without credential fields such as the password hash.
 */
export function toAccountResponse(account: Account): AccountResponse {

  const json = JSON.parse(JSON.stringify(account))

  for (const field of PRIVATE_ACCOUNT_FIELDS) {

    delete json[field]

  }

  return json

}
