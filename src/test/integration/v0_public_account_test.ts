import { expect, server, createAccount, newInvoice } from '@/test/utils'

import prisma from '@/lib/prisma'

const PUBLIC_PAYMENT_FIELDS = ['amount', 'currency', 'status', 'createdAt', 'paidAt', 'completed_at']

describe('GET /accounts/{id} (public)', () => {

  async function accountWithPaidInvoice() {

    const account = await createAccount()

    const invoice = await newInvoice({ account })

    await prisma.invoices.update({
      where: { id: invoice.id },
      data: {
        status: 'paid',
        email: 'payer@example.com',
        webhook_url: 'https://merchant.example.com/webhook',
        external_id: 'order-123'
      }
    })

    return { account, invoice }

  }

  for (const lookup of ['id', 'email'] as const) {

    it(`returns only public fields of paid invoices (lookup by ${lookup})`, async () => {

      const { account } = await accountWithPaidInvoice()

      const response = await server.inject({
        method: 'GET',
        url: `/accounts/${encodeURIComponent(String(account[lookup]))}`
      })

      expect(response.statusCode).to.be.equal(200)

      const body: any = response.result

      expect(body.id).to.be.equal(account.id)

      expect(body.payments.last_30_days).to.be.equal(1)

      expect(body.payments.latest.length).to.be.equal(1)

      const payment = JSON.parse(JSON.stringify(body.payments.latest[0]))

      expect(Object.keys(payment).sort()).to.deep.equal(Object.keys(payment).filter(k => PUBLIC_PAYMENT_FIELDS.includes(k)).sort())

      for (const field of ['uid', 'access_token', 'secret', 'email', 'webhook_url', 'external_id', 'headers', 'account_id']) {

        expect(payment).to.not.have.property(field)

      }

    })

  }

  it('returns 404 for an unknown account', async () => {

    const response = await server.inject({ method: 'GET', url: '/accounts/nobody@example.invalid' })

    expect(response.statusCode).to.be.equal(404)

  })

})
