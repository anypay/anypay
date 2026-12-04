const Sequelize = require("sequelize");

import { join } from 'path'

import { readFileSync } from 'fs'
import { config } from '@/lib/config';

/*
 * TLS for the Postgres connection in production.
 *
 *   DATABASE_SSL_CA_PATH                 PEM bundle to trust (default: the bundled AWS RDS us-east-1 CA)
 *   DATABASE_SSL_REJECT_UNAUTHORIZED     'false' encrypts without verifying the server certificate
 *                                        (only for providers whose CA you cannot pin, e.g. a pooler)
 */
function productionSsl() {

  const rejectUnauthorized = String(config.get('DATABASE_SSL_REJECT_UNAUTHORIZED')) !== 'false'

  if (!rejectUnauthorized) {

    return { rejectUnauthorized: false }

  }

  const caPath = config.get('DATABASE_SSL_CA_PATH') || join(__dirname, '../config/rds/us-east-1-bundle.pem')

  return { rejectUnauthorized: true, ca: [readFileSync(caPath)] }
}

var database: any

if (config.get('NODE_ENV') === 'production') {

  database = new Sequelize(config.get('DATABASE_URL'), {
    logging: false,
    dialect: "postgres",
    dialectOptions: {
      ssl: productionSsl()
    }
  });

} else {

  database = new Sequelize(config.get('DATABASE_URL'), {
    logging: false,
    dialect: "postgres"
  });
}

module.exports = database

export async function query(statement: string) {
  return database.query(statement)
}

const sequelize = database

export { sequelize }

