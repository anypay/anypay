-- Runs once, the first time the named Docker volume `pgdata` is initialised
-- (see docker-compose.yml). The schema itself is created by `npx prisma db push`
-- or `npm run db:migrate`.
CREATE EXTENSION IF NOT EXISTS postgis;
