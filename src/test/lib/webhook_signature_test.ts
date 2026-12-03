import { expect } from 'chai'

import {
  computeSignature,
  deriveAccountSecret,
  signatureHeaders,
  verifySignature,
  SIGNATURE_HEADER
} from '@/lib/webhook_signature'
import { amountPaid } from '@/lib/amount_paid'

describe('webhook signing', () => {

  const key = 'test-signing-key-not-a-secret'

  it('derives a different secret per account, deterministically', () => {
    const a = deriveAccountSecret(1, key)
    const b = deriveAccountSecret(2, key)

    expect(a).to.match(/^[0-9a-f]{64}$/)
    expect(a).to.not.equal(b)
    expect(deriveAccountSecret(1, key)).to.equal(a)
    expect(deriveAccountSecret(1, 'another-key')).to.not.equal(a)
  })

  it('has no secret without a key or an account', () => {
    expect(deriveAccountSecret(1, '')).to.equal(null)
    expect(deriveAccountSecret('', key)).to.equal(null)
  })

  it('sends no signature header when signing is not configured (backward compatible)', () => {
    // WEBHOOK_SIGNING_KEY is not set in the test environment
    expect(signatureHeaders(1, '{"a":1}')).to.deep.equal({})
  })

  it('signs t.body with the account secret and verifies it', () => {
    const body = '{"topic":"payment.confirmed"}'
    const secret = deriveAccountSecret(7, key) as string
    const t = 1_800_000_000
    const header = `t=${t},v1=${computeSignature(secret, t, body)}`

    expect(verifySignature({ secret, header, body, now: t })).to.equal(true)
    expect(verifySignature({ secret, header, body: body + ' ', now: t })).to.equal(false)
    expect(verifySignature({ secret: deriveAccountSecret(8, key) as string, header, body, now: t })).to.equal(false)
    expect(verifySignature({ secret, header, body, now: t + 301 })).to.equal(false)
    expect(verifySignature({ secret, header: 'garbage', body, now: t })).to.equal(false)
  })

  it('names the header X-Anypay-Signature', () => {
    expect(SIGNATURE_HEADER).to.equal('X-Anypay-Signature')
  })

  it('reports amount_paid only for paid invoices', () => {
    expect(amountPaid({ status: 'paid', amount: '12.5' })).to.equal('12.5')
    expect(amountPaid({ status: 'confirming', amount: '12.5' })).to.equal('0')
    expect(amountPaid({ status: 'paid', amount: null })).to.equal('0')
  })

})
