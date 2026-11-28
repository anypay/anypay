// JWT signing keys are supplied at runtime (env/paths), never committed.
// src/lib/jwt.ts reads them at import time, so each scenario runs in a fresh process.
import { spawnSync } from 'child_process'
import { generateKeyPairSync } from 'crypto'
import { assert } from '@/test/utils'

const keys = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  publicKeyEncoding: { type: 'spki', format: 'pem' },
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' }
})

const script = `
  require('ts-node/register'); require('tsconfig-paths/register');
  const jwt = require('@/lib/jwt');
  jwt.generateAdminToken().then(t => jwt.verifyToken(t)).then(d => { console.log('OK admin=' + d.admin); process.exit(0) })
`

function run(env: { [key: string]: string | undefined }) {
  const base = { ...process.env }
  for (const k of ['JWT_PRIVATE_KEY', 'JWT_PUBLIC_KEY', 'JWT_PRIVATE_KEY_PATH', 'JWT_PUBLIC_KEY_PATH', 'JWT_ALLOW_EPHEMERAL_KEYS']) {
    delete base[k]
  }
  return spawnSync(process.execPath, ['-e', script], {
    cwd: process.cwd(),
    env: { ...base, ...env } as NodeJS.ProcessEnv,
    encoding: 'utf8'
  })
}

describe('JWT key configuration', function (this: Mocha.Suite) {

  this.timeout(60000)

  it('uses PEM keys from JWT_PRIVATE_KEY / JWT_PUBLIC_KEY', () => {
    const r = run({ NODE_ENV: 'production', JWT_PRIVATE_KEY: keys.privateKey, JWT_PUBLIC_KEY: keys.publicKey })
    assert.strictEqual(r.status, 0, r.stderr)
    assert(r.stdout.includes('OK admin=true'))
  })

  it('accepts escaped newlines in env var values', () => {
    const r = run({
      NODE_ENV: 'production',
      JWT_PRIVATE_KEY: keys.privateKey.replace(/\n/g, '\\n'),
      JWT_PUBLIC_KEY: keys.publicKey.replace(/\n/g, '\\n')
    })
    assert.strictEqual(r.status, 0, r.stderr)
  })

  it('fails fast with a clear error in production when no key is configured', () => {
    const r = run({ NODE_ENV: 'production' })
    assert.notStrictEqual(r.status, 0)
    assert(r.stderr.includes('JWT signing keys are not configured'), r.stderr)
  })

  it('also fails fast in staging', () => {
    const r = run({ NODE_ENV: 'staging' })
    assert.notStrictEqual(r.status, 0)
    assert(r.stderr.includes('JWT signing keys are not configured'), r.stderr)
  })

  it('generates throwaway keys in test and development', () => {
    for (const NODE_ENV of ['test', 'development']) {
      const r = run({ NODE_ENV })
      assert.strictEqual(r.status, 0, r.stderr)
    }
  })

  it('allows throwaway keys in production only when explicitly opted in', () => {
    const r = run({ NODE_ENV: 'production', JWT_ALLOW_EPHEMERAL_KEYS: 'true' })
    assert.strictEqual(r.status, 0, r.stderr)
  })

})
