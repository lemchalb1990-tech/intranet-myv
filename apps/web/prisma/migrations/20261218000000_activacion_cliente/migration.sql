-- Link de activación del cliente (pantallas 02 y 04 de la maqueta).
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "activationTokenHash" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "activationExpiresAt" TIMESTAMP(3);
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "activatedAt" TIMESTAMP(3);
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "notifyPreference" TEXT NOT NULL DEFAULT 'ALL';
CREATE UNIQUE INDEX IF NOT EXISTS "User_activationTokenHash_key" ON "User"("activationTokenHash");
-- Los clientes que ya ingresaron alguna vez quedan como activados.
UPDATE "User" SET "activatedAt" = "lastLoginAt" WHERE "activatedAt" IS NULL AND "lastLoginAt" IS NOT NULL;
ALTER TABLE "Settings" ADD COLUMN IF NOT EXISTS "welcomeVideoUrl" TEXT;
ALTER TABLE "Settings" ADD COLUMN IF NOT EXISTS "agendaUrl" TEXT;
