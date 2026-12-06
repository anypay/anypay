import { expect, server, createAccount, newInvoice, v0AuthRequest, authRequest } from '@/test/utils'

import prisma from '@/lib/prisma'

import { secureUid, INVOICE_UID_LENGTH } from '@/lib/uid'

const SENSITIVE = [
  'email', 'notes', 'metadata', 'memo', 'webhook_url', 'account_id', 'access_token', 'secret',
  'headers', 'external_id', 'tags', 'business_id', 'location_id', 'register_id', 'wordpress_site_url',
  'app_id', 'id', 'fee', 'fee_rate', 'item_uid'
]

const ROUTES = [
  (uid: string) => `/invoices/${uid}`,
  (uid: string) => `/api/v1/invoices/${uid}`,
  (uid: string) => `/v1/api/invoices/${uid}`
]

// Collects every key that appears anywhere in the response body
function allKeys(value: any, keys = new Set<string>()): Set<string> {
  if (Array.isArray(value)) { value.forEach(v => allKeys(v, keys)) }
  else if (value && typeof value === 'object') {
    for (const k of Object.keys(value)) { keys.add(k); allKeys(value[k], keys) }
  }
  return keys
}

describe('public invoice endpoints expose only payment details', () => {

  let account: any
  let invoice: any

  before(async () => {

    account = await createAccount()

    invoice = await newInvoice({ account, amount: 21.5 })

    await prisma.invoices.update({
      where: { id: invoice.id },
      data: {
        email: 'payer@example.com',
        metadata: { customer: 'private-customer-name' },
        memo: 'private memo',
        external_id: 'order-12345',
        redirect_url: 'https://merchant.example/thanks',
        tags: ['internal-tag']
      }
    })

    await prisma.invoice_notes.create({
      data: { invoice_uid: invoice.uid, content: 'private merchant note', created_at: new Date(), updated_at: new Date() }
    })

  })

  ROUTES.forEach(route => {

    describe(`GET ${route('{uid}')}`, () => {

      it('returns payment details and no internal fields without authentication', async () => {

        const response = await server.inject({ method: 'GET', url: route(invoice.uid) })

        expect(response.statusCode).to.be.equal(200)

        const body: any = JSON.parse(response.payload)

        const pub = body.invoice

        expect(pub.uid).to.be.equal(invoice.uid)
        expect(pub.status).to.be.equal('unpaid')
        expect(pub.amount).to.be.equal(21.5)
        expect(pub.currency).to.be.equal('USD')
        expect(pub.amount_paid).to.be.equal('0')
        expect(pub.redirect_url).to.be.equal('https://merchant.example/thanks')

        const keys = allKeys(body)

        for (const field of SENSITIVE) {
          // `memo` also exists inside payment-request payment options (shown to payers by the protocol)
          if (field === 'memo') { continue }
          expect(keys.has(field), `${field} must not be public`).to.be.equal(false)
        }

        const text = response.payload

        for (const secret of ['payer@example.com', 'private-customer-name', 'private merchant note', 'order-12345', 'internal-tag', 'anypayx.com/api/v1/test/webhooks']) {
          expect(text).to.not.include(secret)
        }

      })

      it('ignores invalid credentials and still serves the public view', async () => {

        const response = await server.inject({
          method: 'GET',
          url: route(invoice.uid),
          headers: { Authorization: 'Basic ' + Buffer.from('not-a-token:').toString('base64') }
        })

        expect(response.statusCode).to.be.equal(200)

        expect(response.payload).to.not.include('payer@example.com')

      })

      it("does not show the full record to another merchant's credentials", async () => {

        const other = await createAccount()

        const response: any = await v0AuthRequest(other, { method: 'GET', url: route(invoice.uid) })

        expect(response.statusCode).to.be.equal(200)

        expect(response.payload).to.not.include('payer@example.com')

        expect(response.payload).to.not.include('private merchant note')

      })

      it('returns the full record to the merchant that owns the invoice (access token)', async () => {

        const response: any = await v0AuthRequest(account, { method: 'GET', url: route(invoice.uid) })

        expect(response.statusCode).to.be.equal(200)

        expect(response.payload).to.include('payer@example.com')

        expect(response.payload).to.include('private merchant note')

      })

    })

  })

  it('returns the full record to the owner on /v1/api/invoices/{uid} with a JWT', async () => {

    const response: any = await authRequest(account, { method: 'GET', url: `/v1/api/invoices/${invoice.uid}` })

    expect(response.statusCode).to.be.equal(200)

    expect(response.payload).to.include('payer@example.com')

    expect(response.payload).to.not.include('webhook_url')

  })

  it('reports amount_paid and status for a paid invoice (WooCommerce verification)', async () => {

    await prisma.invoices.update({ where: { id: invoice.id }, data: { status: 'paid', paidAt: new Date() } })

    const response = await server.inject({ method: 'GET', url: `/api/v1/invoices/${invoice.uid}` })

    const body: any = JSON.parse(response.payload)

    expect(body.invoice.status).to.be.equal('paid')

    expect(body.invoice.amount_paid).to.be.equal('21.5')

    expect(body.invoice.uid).to.be.equal(invoice.uid)

    await prisma.invoices.update({ where: { id: invoice.id }, data: { status: 'unpaid', paidAt: null } })

  })

  it('still resolves existing short uids', async () => {

    const legacy = await newInvoice({ account })

    await prisma.invoices.update({ where: { id: legacy.id }, data: { uid: 'FoDZjvyJ_' } })

    const response = await server.inject({ method: 'GET', url: '/v1/api/invoices/FoDZjvyJ_' })

    expect(response.statusCode).to.be.equal(200)

  })

})

describe('invoice uids', () => {

  it(`are ${INVOICE_UID_LENGTH} character alphanumeric strings from a secure generator`, async () => {

    const account = await createAccount()

    const invoice = await newInvoice({ account })

    expect(invoice.uid).to.match(new RegExp(`^[A-Za-z0-9]{${INVOICE_UID_LENGTH}}$`))

  })

  it('leave password-reset uids at the full 22 character default', () => {

    expect(secureUid()).to.match(/^[A-Za-z0-9]{22}$/)

  })

  it('do not repeat and use the whole alphabet evenly enough', () => {

    const seen = new Set<string>()

    const counts: Record<string, number> = {}

    for (let i = 0; i < 5000; i++) {

      const uid = secureUid()

      expect(seen.has(uid)).to.be.equal(false)

      seen.add(uid)

      for (const c of uid) { counts[c] = (counts[c] || 0) + 1 }

    }

    expect(Object.keys(counts).length).to.be.equal(62)

  })

})
