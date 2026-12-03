import { expect, request, chance, createAccount, v0AuthRequest } from '@/test/utils'

import { toAccountResponse } from '@/lib/accounts/serialize'

function expectNoCredentials(user: any) {

  expect(user).to.be.an('object')

  expect(user).to.not.have.property('password_hash')

}

describe('Account responses omit credentials', () => {

  it('toAccountResponse drops password_hash and keeps the rest', async () => {

    const account = await createAccount()

    expect(account.password_hash).to.be.a('string')

    const response = toAccountResponse(account)

    expectNoCredentials(response)

    expect(response.id).to.be.equal(account.id)

    expect(response.email).to.be.equal(account.email)

  })

  it('POST /v1/api/account/register, /login and GET /my-account', async () => {

    const email = chance.email()

    const password = chance.word()

    const register = await request
      .post('/v1/api/account/register')
      .send({ email, password })

    expect(register.statusCode).to.be.equal(201)

    expectNoCredentials(register.body.user)

    expect(register.body.user.email).to.be.equal(email)

    const login = await request
      .post('/v1/api/account/login')
      .send({ email, password })

    expect(login.statusCode).to.be.equal(200)

    expectNoCredentials(login.body.user)

    expect(login.body.user.email).to.be.equal(email)

    const myAccount = await request
      .get('/v1/api/account/my-account')
      .set('Authorization', `Bearer ${login.body.accessToken}`)

    expect(myAccount.statusCode).to.be.equal(200)

    expectNoCredentials(myAccount.body.user)

    expect(myAccount.body.user.email).to.be.equal(email)

  })

  it('POST /accounts (v0)', async () => {

    const email = chance.email()

    const response = await request
      .post('/accounts')
      .send({ email, password: chance.word() })

    expect(response.statusCode).to.be.equal(200)

    expectNoCredentials(response.body)

    expect(response.body.email).to.be.equal(email)

  })

  it('PUT /account (v0)', async () => {

    const account = await createAccount()

    const response = await v0AuthRequest(account, {
      method: 'PUT',
      url: '/account',
      payload: { business_name: 'Test Business' }
    })

    expect(response.statusCode).to.be.equal(200)

    const body: any = response.result

    expectNoCredentials(body.account)

    expect(body.account.business_name).to.be.equal('Test Business')

  })

})
