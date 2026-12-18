-- Mi perfil del cliente: dirección y avisos elegidos.
ALTER TABLE "Client" ADD COLUMN IF NOT EXISTS "address" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "notifyPrefs" JSONB;
