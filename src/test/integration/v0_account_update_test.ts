import { expect, createAccount, v0AuthRequest } from '@/test/utils'

import prisma from '@/lib/prisma'

describe('PUT /account', () => {

  it('updates allowed profile fields', async () => {

    const account = await createAccount()

    const response = await v0AuthRequest(account, {
      method: 'PUT',
      url: '/account',
      payload: {
        business_name: 'Corner Shop',
        city: 'Portsmouth',
        tipjar_enabled: true
      }
    })

    expect(response.statusCode).to.be.equal(200)

    const updated = await prisma.accounts.findFirstOrThrow({ where: { id: account.id } })

    expect(updated.business_name).to.be.equal('Corner Shop')

    expect(updated.city).to.be.equal('Portsmouth')

    expect(updated.tipjar_enabled).to.be.equal(true)

  })

  it('ignores fields that are not on the allowlist', async () => {

    const account = await createAccount()

    const response = await v0AuthRequest(account, {
      method: 'PUT',
      url: '/account',
      payload: {
        business_name: 'Allowed Name',
        is_admin: true,
        email: 'someone-else@example.com',
        password_hash: 'not-a-real-hash',
        ambassador_percent: 50,
        email_valid: 'false'
      }
    })

    expect(response.statusCode).to.be.equal(200)

    const updated = await prisma.accounts.findFirstOrThrow({ where: { id: account.id } })

    expect(updated.business_name).to.be.equal('Allowed Name')

    expect(updated.is_admin).to.be.equal(account.is_admin)

    expect(updated.email).to.be.equal(account.email)

    expect(updated.password_hash).to.be.equal(account.password_hash)

    expect(String(updated.ambassador_percent)).to.be.equal(String(account.ambassador_percent))

    expect(updated.email_valid).to.be.equal(account.email_valid)

  })

})
