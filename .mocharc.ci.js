// Hermetic test suite used by `npm test` and CI (needs only Postgres + RabbitMQ).
//
// The files in `ignore` need things CI does not have: seeded live prices
// (`price`/`payment_options` tests) or live blockchain RPC / third-party API
// endpoints (`getConfirmation`, plugin tests). They still run via `npm run
// test:all` against a fully configured environment. Re-enable a file here as
// soon as it is made hermetic (fixtures for prices, mocked RPC).
module.exports = {
  require: ['ts-node/register', 'tsconfig-paths/register'],
  timeout: 20000,
  exit: true,
  spec: [
    'src/test/integration/*.ts',
    'src/test/models/*_test.ts',
    'src/test/lib/*_test.ts'
  ],
  ignore: [
    'src/test/integration/bip270_test.ts',
    'src/test/integration/bip70_test.ts',
    'src/test/integration/edge_wallet_test.ts',
    'src/test/integration/invoices_test.ts',
    'src/test/integration/json_v2_test.ts',
    'src/test/integration/supported_coins_test.ts',
    'src/test/lib/confirmations_test.ts',
    'src/test/lib/json_v2_test.ts',
    'src/test/lib/monero_test.ts',
    'src/test/lib/payments_test.ts',
    'src/test/lib/plugins_test.ts',
    'src/test/lib/refresh_invoice_test.ts'
  ]
};
