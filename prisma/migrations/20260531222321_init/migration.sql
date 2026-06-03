-- CreateEnum
CREATE TYPE "EventSourceKind" AS ENUM ('PSP', 'GSP');

-- CreateEnum
CREATE TYPE "RawEventStatus" AS ENUM ('RECEIVED', 'DUPLICATE', 'FAILED');

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "brandId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sessions" (
    "id" TEXT NOT NULL,
    "brandId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "raw_events" (
    "id" TEXT NOT NULL,
    "brandId" TEXT NOT NULL,
    "sourceKind" "EventSourceKind" NOT NULL,
    "provider" TEXT NOT NULL,
    "externalEventId" TEXT,
    "idempotencyKey" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "headers" JSONB,
    "status" "RawEventStatus" NOT NULL DEFAULT 'RECEIVED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "raw_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "idempotency_keys" (
    "id" TEXT NOT NULL,
    "brandId" TEXT NOT NULL,
    "sourceKind" "EventSourceKind" NOT NULL,
    "provider" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "rawEventId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "idempotency_keys_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "users_brandId_idx" ON "users"("brandId");

-- CreateIndex
CREATE UNIQUE INDEX "users_brandId_email_key" ON "users"("brandId", "email");

-- CreateIndex
CREATE UNIQUE INDEX "sessions_tokenHash_key" ON "sessions"("tokenHash");

-- CreateIndex
CREATE INDEX "sessions_brandId_idx" ON "sessions"("brandId");

-- CreateIndex
CREATE INDEX "sessions_userId_idx" ON "sessions"("userId");

-- CreateIndex
CREATE INDEX "raw_events_brandId_idx" ON "raw_events"("brandId");

-- CreateIndex
CREATE INDEX "raw_events_sourceKind_provider_idx" ON "raw_events"("sourceKind", "provider");

-- CreateIndex
CREATE UNIQUE INDEX "raw_events_brandId_sourceKind_provider_idempotencyKey_key" ON "raw_events"("brandId", "sourceKind", "provider", "idempotencyKey");

-- CreateIndex
CREATE UNIQUE INDEX "idempotency_keys_rawEventId_key" ON "idempotency_keys"("rawEventId");

-- CreateIndex
CREATE INDEX "idempotency_keys_brandId_idx" ON "idempotency_keys"("brandId");

-- CreateIndex
CREATE UNIQUE INDEX "idempotency_keys_brandId_sourceKind_provider_key_key" ON "idempotency_keys"("brandId", "sourceKind", "provider", "key");

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "idempotency_keys" ADD CONSTRAINT "idempotency_keys_rawEventId_fkey" FOREIGN KEY ("rawEventId") REFERENCES "raw_events"("id") ON DELETE CASCADE ON UPDATE CASCADE;
