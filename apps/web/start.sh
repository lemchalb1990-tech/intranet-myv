#!/bin/sh

prisma migrate deploy --schema=prisma/schema.prisma > /tmp/migrate.log 2>&1
STATUS=$?
cat /tmp/migrate.log

if [ $STATUS -ne 0 ]; then
  if grep -q "P3005" /tmp/migrate.log; then
    echo "Database not empty, baselining existing migrations..."
    for dir in /app/prisma/migrations/*/; do
      [ -d "$dir" ] && prisma migrate resolve --applied "$(basename "$dir")" || true
    done
    prisma migrate deploy --schema=prisma/schema.prisma || exit 1
  elif grep -q "P3009" /tmp/migrate.log; then
    echo "Found failed migration, applying schema manually and marking as applied..."
    prisma db execute --stdin 2>&1 <<'ENDSQL' || true
DO $$
BEGIN
  CREATE TYPE "DeliveryStatus" AS ENUM ('VERDE', 'EN_BLANCO', 'ENTREGA_INMEDIATA');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
ALTER TABLE "Proyecto" ADD COLUMN IF NOT EXISTS "deliveryStatus" "DeliveryStatus";
ENDSQL
    FAILED=$(sed -n 's/.*`\([^`]*\)` migration.*/\1/p' /tmp/migrate.log | head -1)
    echo "Marking as applied: [$FAILED]"
    if [ -n "$FAILED" ]; then
      prisma migrate resolve --applied "$FAILED"
    fi
    prisma migrate deploy --schema=prisma/schema.prisma || exit 1
  else
    exit $STATUS
  fi
fi

# Nota: aquí había una "verificación" que consultaba la tabla "projects" (no existe: es "Unidad")
# y, si fallaba, vaciaba _prisma_migrations para volver a correr todo. En Prisma 7
# `db execute --schema` ya no existe, así que siempre fallaba sin efecto; se quitó porque,
# de llegar a funcionar, borraría el historial de migraciones de producción.

exec node server.js
