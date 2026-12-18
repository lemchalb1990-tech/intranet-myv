-- Entidades financieras, ejecutivos bancarios y solicitudes de crédito; simulación y entrega de la unidad.
DO $$ BEGIN
  CREATE TYPE "TipoEntidad" AS ENUM ('BANCO', 'MUTUARIA');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

ALTER TABLE "projects" ADD COLUMN IF NOT EXISTS "simulacion" JSONB;
ALTER TABLE "projects" ADD COLUMN IF NOT EXISTS "entrega" JSONB;

CREATE TABLE IF NOT EXISTS "EntidadFinanciera" (
  "id" TEXT NOT NULL,
  "nombre" TEXT NOT NULL,
  "tipo" "TipoEntidad" NOT NULL DEFAULT 'BANCO',
  "tasaAnual" DOUBLE PRECISION NOT NULL DEFAULT 0.045,
  "plazoMin" INTEGER NOT NULL DEFAULT 15,
  "plazoMax" INTEGER NOT NULL DEFAULT 30,
  "financiamiento" DOUBLE PRECISION NOT NULL DEFAULT 0.8,
  "cargaDividendo" DOUBLE PRECISION NOT NULL DEFAULT 0.25,
  "cargaTotal" DOUBLE PRECISION NOT NULL DEFAULT 0.5,
  "edadMaxima" INTEGER NOT NULL DEFAULT 75,
  "rentaMinima" INTEGER,
  "aceptaCodeudorIndependiente" BOOLEAN NOT NULL DEFAULT true,
  "notas" TEXT,
  "activa" BOOLEAN NOT NULL DEFAULT true,
  "orden" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "EntidadFinanciera_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "EntidadFinanciera_nombre_key" ON "EntidadFinanciera"("nombre");

CREATE TABLE IF NOT EXISTS "EjecutivoBancario" (
  "id" TEXT NOT NULL,
  "entidadId" TEXT NOT NULL,
  "nombre" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "telefono" TEXT,
  "activo" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "EjecutivoBancario_pkey" PRIMARY KEY ("id")
);
DO $$ BEGIN
  ALTER TABLE "EjecutivoBancario" ADD CONSTRAINT "EjecutivoBancario_entidadId_fkey" FOREIGN KEY ("entidadId") REFERENCES "EntidadFinanciera"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "SolicitudCredito" (
  "id" TEXT NOT NULL,
  "unidadId" TEXT NOT NULL,
  "entidadId" TEXT NOT NULL,
  "ejecutivoId" TEXT,
  "para" TEXT NOT NULL,
  "montoUF" DOUBLE PRECISION NOT NULL,
  "plazoAnios" INTEGER NOT NULL,
  "adjuntos" INTEGER NOT NULL DEFAULT 0,
  "estado" TEXT NOT NULL DEFAULT 'ENVIADA',
  "respuesta" TEXT,
  "enviadoPorId" TEXT,
  "enviadoPorNombre" TEXT,
  "aprobadoUF" DOUBLE PRECISION,
  "tasaAprobada" DOUBLE PRECISION,
  "plazoAprobado" INTEGER,
  "dividendoUF" DOUBLE PRECISION,
  "condiciones" TEXT,
  "aprobadaAt" TIMESTAMP(3),
  "avisoClienteAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SolicitudCredito_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "SolicitudCredito_unidadId_createdAt_idx" ON "SolicitudCredito"("unidadId", "createdAt");
DO $$ BEGIN
  ALTER TABLE "SolicitudCredito" ADD CONSTRAINT "SolicitudCredito_unidadId_fkey" FOREIGN KEY ("unidadId") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "SolicitudCredito" ADD CONSTRAINT "SolicitudCredito_entidadId_fkey" FOREIGN KEY ("entidadId") REFERENCES "EntidadFinanciera"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "SolicitudCredito" ADD CONSTRAINT "SolicitudCredito_ejecutivoId_fkey" FOREIGN KEY ("ejecutivoId") REFERENCES "EjecutivoBancario"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Entidades de partida con valores referenciales (el administrador los ajusta con cada entidad).
INSERT INTO "EntidadFinanciera" ("id", "nombre", "tipo", "tasaAnual", "plazoMin", "plazoMax", "financiamiento", "cargaDividendo", "cargaTotal", "edadMaxima", "orden", "notas") VALUES
  ('ent_bancoestado', 'BancoEstado', 'BANCO', 0.043, 15, 30, 0.8, 0.25, 0.5, 75, 1, 'Valores referenciales: confírmalos con la entidad.'),
  ('ent_bci', 'Banco BCI', 'BANCO', 0.045, 15, 30, 0.8, 0.25, 0.45, 75, 2, 'Valores referenciales: confírmalos con la entidad.'),
  ('ent_santander', 'Banco Santander', 'BANCO', 0.044, 20, 30, 0.8, 0.25, 0.5, 80, 3, 'Valores referenciales: confírmalos con la entidad.'),
  ('ent_chile', 'Banco de Chile', 'BANCO', 0.045, 15, 30, 0.8, 0.25, 0.45, 75, 4, 'Valores referenciales: confírmalos con la entidad.'),
  ('ent_itau', 'Banco Itaú', 'BANCO', 0.046, 15, 30, 0.8, 0.25, 0.45, 75, 5, 'Valores referenciales: confírmalos con la entidad.'),
  ('ent_scotiabank', 'Scotiabank', 'BANCO', 0.045, 15, 30, 0.8, 0.25, 0.5, 75, 6, 'Valores referenciales: confírmalos con la entidad.')
ON CONFLICT ("nombre") DO NOTHING;
