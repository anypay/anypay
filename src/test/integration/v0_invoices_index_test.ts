import { expect, server, createAccount, newInvoice, v0AuthRequest } from '@/test/utils'

describe('GET /invoices', () => {

  it('lists only the authenticated account\'s invoices', async () => {

    const account = await createAccount()

    const otherAccount = await createAccount()

    const mine = await newInvoice({ account })

    const theirs = await newInvoice({ account: otherAccount })

    const response = await v0AuthRequest(account, {
      method: 'GET',
      url: '/invoices?limit=1000'
    })

    expect(response.statusCode).to.be.equal(200)

    const { invoices } = response.result as any

    const uids = invoices.map((invoice: any) => invoice.uid)

    expect(uids).to.include(mine.uid)

    expect(uids).to.not.include(theirs.uid)

    for (const invoice of invoices) {

      expect(invoice.account_id).to.be.equal(account.id)

    }

  })

  it('accepts limit and offset as query strings', async () => {

    const account = await createAccount()

    await newInvoice({ account })

    await newInvoice({ account })

    const response = await v0AuthRequest(account, {
      method: 'GET',
      url: '/invoices?limit=1&offset=1'
    })

    expect(response.statusCode).to.be.equal(200)

    expect((response.result as any).invoices.length).to.be.equal(1)

  })

  it('applies both start and end date filters', async () => {

    const account = await createAccount()

    const invoice = await newInvoice({ account })

    const before = new Date(invoice.createdAt.getTime() - 60_000).toISOString()

    const after = new Date(invoice.createdAt.getTime() + 60_000).toISOString()

    const inside = await v0AuthRequest(account, {
      method: 'GET',
      url: `/invoices?start_date_created=${before}&end_date_created=${after}`
    })

    expect((inside.result as any).invoices.map((i: any) => i.uid)).to.include(invoice.uid)

    const outside = await v0AuthRequest(account, {
      method: 'GET',
      url: `/invoices?start_date_created=${after}`
    })

    expect((outside.result as any).invoices.map((i: any) => i.uid)).to.not.include(invoice.uid)

  })

  it('requires authentication', async () => {

    const response = await server.inject({ method: 'GET', url: '/invoices' })

    expect(response.statusCode).to.be.equal(401)

  })

})
