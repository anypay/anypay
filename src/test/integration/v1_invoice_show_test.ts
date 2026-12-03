import { expect, server, createAccount, newInvoice } from '@/test/utils'

import prisma from '@/lib/prisma'

describe('GET /v1/api/invoices/{uid}', () => {

  it('returns the invoice whose uid was requested', async () => {

    const account = await createAccount()

    // Create two invoices so a lookup that ignores the uid cannot pass by luck
    await newInvoice({ account })

    const invoice = await newInvoice({ account, amount: 12.34 })

    const response = await server.inject({
      method: 'GET',
      url: `/v1/api/invoices/${invoice.uid}`
    })

    expect(response.statusCode).to.be.equal(200)

    const body: any = response.result

    expect(body.invoice.uid).to.be.equal(invoice.uid)

    expect(body.invoice.amount).to.be.equal(12.34)

  })

  it('returns 404 for an unknown uid', async () => {

    const account = await createAccount()

    await newInvoice({ account })

    const response = await server.inject({
      method: 'GET',
      url: '/v1/api/invoices/not-a-real-invoice-uid'
    })

    expect(response.statusCode).to.be.equal(404)

  })

  it('returns only public payment fields', async () => {

    const account = await createAccount()

    const invoice = await newInvoice({ account })

    await prisma.payments.create({
      data: {
        invoice_uid: invoice.uid,
        account_id: account.id,
        chain: 'BSV',
        currency: 'BSV',
        txid: 'a'.repeat(64),
        txhex: '00',
        ip_address: '203.0.113.7',
        wallet: 'test-wallet',
        tx_key: 'secret-tx-key',
        createdAt: new Date(),
        updatedAt: new Date()
      }
    })

    const response = await server.inject({
      method: 'GET',
      url: `/v1/api/invoices/${invoice.uid}`
    })

    expect(response.statusCode).to.be.equal(200)

    const body: any = response.result

    expect(body.invoice.uid).to.be.equal(invoice.uid)

    expect(body.payment.invoice_uid).to.be.equal(invoice.uid)

    expect(body.payment.txid).to.be.a('string')

    for (const field of ['id', 'account_id', 'ip_address', 'wallet', 'tx_key', 'txjson', 'txhex']) {

      expect(body.payment).to.not.have.property(field)

    }

    expect(body).to.not.have.property('kraken_deposits')

  })

})
