# nestBasicExample

NestJS service for the backend assessment.

## Requirements

- Node.js 20+
- Docker
- npm

## Setup

```bash
npm install
docker compose up -d
npm run db:migrate
npm run start:dev
```

The API runs at:

```text
http://localhost:3000
```

Swagger UI is available at:

```text
http://localhost:3000/docs
```

## Tests

Start PostgreSQL first:

```bash
docker compose up -d
npm run db:migrate
npm test
npm run test:e2e
```

The e2e tests clean the assessment tables before each test.

## Main Endpoints

- `POST /auth/register`
- `POST /auth/login`
- `GET /profile/me`
- `POST /webhooks/psp/:provider`
- `POST /webhooks/gsp/:provider`

## Behavior

- Webhook payloads are stored in `raw_events`.
- Duplicate webhooks use `brandId + sourceKind + provider + idempotencyKey`.
- Sessions are stored in the database and can be revoked by deleting the row.
- Webhook endpoints do not update balances.
- Errors include a `requestId`.

## Local Configuration

The default `.env` points to the PostgreSQL service in `docker-compose.yml`:

```text
DATABASE_URL="postgresql://app:app@localhost:5434/nestBasicExample?schema=public"
PORT=3000
SESSION_TTL_HOURS=24
```

## Project Structure

```text
src/
  common/       shared guards, pipes, errors, request id middleware
  callbacks/    PSP/GSP webhook endpoints
  identity/     register, login, profile, sessions
  persistence/  Prisma client setup
prisma/
  schema.prisma
test/
  e2e tests
```
