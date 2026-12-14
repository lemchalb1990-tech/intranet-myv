-- Fase 1: Estado de Situación, reservas, relación de ventas, requisitos,
-- biblioteca de contenidos, historial de correos y registro de accesos.
-- Idempotente: se puede reaplicar sin error.

DO $$ BEGIN
  CREATE TYPE "DeliveryType" AS ENUM ('INMEDIATA', 'FUTURA');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "BuyerProfile" AS ENUM ('DEPENDIENTE', 'INDEPENDIENTE', 'DUENO_EMPRESA', 'RENTISTA');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "ReservationStatus" AS ENUM ('PRE_RESERVA', 'RESERVADA', 'DEVOLUCION_SOLICITADA', 'DEVUELTA', 'ANULADA');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "ReservationChannel" AS ENUM ('CRM_INMOBILIARIA', 'CORREO');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "DocumentKind" AS ENUM ('REQUESTED', 'SHARED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "ContentType" AS ENUM ('VIDEO', 'GUIA', 'DOCUMENTO');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "consentAt" TIMESTAMP(3),
ADD COLUMN IF NOT EXISTS "consentVersion" TEXT,
ADD COLUMN IF NOT EXISTS "lastLoginAt" TIMESTAMP(3),
ADD COLUMN IF NOT EXISTS "microsoftOid" TEXT;

ALTER TABLE "Client" ADD COLUMN IF NOT EXISTS "buyerProfile" "BuyerProfile";

ALTER TABLE "Proyecto" ADD COLUMN IF NOT EXISTS "comuna" TEXT,
ADD COLUMN IF NOT EXISTS "deliveryType" "DeliveryType";

ALTER TABLE "projects" ADD COLUMN IF NOT EXISTS "deliveryType" "DeliveryType",
ADD COLUMN IF NOT EXISTS "modelo" TEXT,
ADD COLUMN IF NOT EXISTS "orientacion" TEXT,
ADD COLUMN IF NOT EXISTS "precioBodegaUF" DOUBLE PRECISION,
ADD COLUMN IF NOT EXISTS "precioEstacionamientoUF" DOUBLE PRECISION,
ADD COLUMN IF NOT EXISTS "precioListaUF" DOUBLE PRECISION,
ADD COLUMN IF NOT EXISTS "superficieM2" DOUBLE PRECISION,
ADD COLUMN IF NOT EXISTS "superficieTerrazaM2" DOUBLE PRECISION,
ADD COLUMN IF NOT EXISTS "tipologia" TEXT;

ALTER TABLE "Document" ADD COLUMN IF NOT EXISTS "category" TEXT,
ADD COLUMN IF NOT EXISTS "kind" "DocumentKind" NOT NULL DEFAULT 'REQUESTED',
ADD COLUMN IF NOT EXISTS "phase" INTEGER,
ADD COLUMN IF NOT EXISTS "requirementId" TEXT;

ALTER TABLE "EmailTemplate" ADD COLUMN IF NOT EXISTS "key" TEXT;

ALTER TABLE "Settings" ADD COLUMN IF NOT EXISTS "preReservaNotifyEmails" TEXT,
ADD COLUMN IF NOT EXISTS "reservaBankInfo" TEXT;

CREATE TABLE IF NOT EXISTS "EstadoSituacion" (
    "id" TEXT NOT NULL,
    "rut" TEXT NOT NULL,
    "clientId" TEXT,
    "data" JSONB NOT NULL DEFAULT '{}',
    "shareToken" TEXT,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EstadoSituacion_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "EstadoSituacionChange" (
    "id" TEXT NOT NULL,
    "estadoId" TEXT NOT NULL,
    "field" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "oldValue" TEXT,
    "newValue" TEXT,
    "changedById" TEXT,
    "changedByName" TEXT NOT NULL,
    "changedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EstadoSituacionChange_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "Reserva" (
    "id" TEXT NOT NULL,
    "unidadId" TEXT NOT NULL,
    "status" "ReservationStatus" NOT NULL DEFAULT 'PRE_RESERVA',
    "preReservaAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdById" TEXT,
    "montoReservaCLP" INTEGER,
    "fechaTransfClienteMyv" TIMESTAMP(3),
    "fechaTransfMyvInmobiliaria" TIMESTAMP(3),
    "fechaReservaInmobiliaria" TIMESTAMP(3),
    "ufDiaReserva" DOUBLE PRECISION,
    "canal" "ReservationChannel",
    "reservadaAt" TIMESTAMP(3),
    "reservadaById" TEXT,
    "procedimientoEnviadoAt" TIMESTAMP(3),
    "notas" TEXT,
    "devolucion" JSONB,
    "devolucionAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Reserva_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "Venta" (
    "id" TEXT NOT NULL,
    "unidadId" TEXT NOT NULL,
    "ejecutivoId" TEXT,
    "tipoVenta" TEXT,
    "fechaIngresoEmpresa" TIMESTAMP(3),
    "fechaSolicitudReserva" TIMESTAMP(3),
    "clienteOtorgadoMyv" BOOLEAN NOT NULL DEFAULT false,
    "campana" TEXT,
    "medioLlegada" TEXT,
    "medioLlegadaDetalle" TEXT,
    "destinoCompra" TEXT,
    "precioListaUF" DOUBLE PRECISION,
    "descuentoPct" DOUBLE PRECISION,
    "bonoPiePct" DOUBLE PRECISION,
    "piePct" DOUBLE PRECISION,
    "creditoPct" DOUBLE PRECISION,
    "precioTotalUF" DOUBLE PRECISION,
    "estadoVenta" TEXT,
    "fechaFirmaPromesa" TIMESTAMP(3),
    "fechaFirmaEscritura" TIMESTAMP(3),
    "extra" JSONB NOT NULL DEFAULT '{}',
    "observaciones" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Venta_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "RequirementTemplate" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "phase" INTEGER NOT NULL,
    "deliveryType" "DeliveryType",
    "buyerProfile" "BuyerProfile",
    "order" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "contentId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RequirementTemplate_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "ContentItem" (
    "id" TEXT NOT NULL,
    "code" TEXT,
    "title" TEXT NOT NULL,
    "type" "ContentType" NOT NULL,
    "description" TEXT,
    "url" TEXT,
    "fileUrl" TEXT,
    "fileName" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "updatedByName" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ContentItem_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "ContentVersion" (
    "id" TEXT NOT NULL,
    "contentId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "url" TEXT,
    "fileUrl" TEXT,
    "fileName" TEXT,
    "changedByName" TEXT,
    "changedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ContentVersion_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "EmailLog" (
    "id" TEXT NOT NULL,
    "clientId" TEXT,
    "to" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'SENT',
    "error" TEXT,
    "sentById" TEXT,
    "sentByName" TEXT,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EmailLog_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "AccessLog" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "email" TEXT,
    "action" TEXT NOT NULL,
    "detail" TEXT,
    "ip" TEXT,
    "userAgent" TEXT,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AccessLog_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "EstadoSituacion_rut_key" ON "EstadoSituacion"("rut");

CREATE UNIQUE INDEX IF NOT EXISTS "EstadoSituacion_clientId_key" ON "EstadoSituacion"("clientId");

CREATE UNIQUE INDEX IF NOT EXISTS "EstadoSituacion_shareToken_key" ON "EstadoSituacion"("shareToken");

CREATE INDEX IF NOT EXISTS "EstadoSituacionChange_estadoId_changedAt_idx" ON "EstadoSituacionChange"("estadoId", "changedAt");

CREATE UNIQUE INDEX IF NOT EXISTS "Reserva_unidadId_key" ON "Reserva"("unidadId");

CREATE UNIQUE INDEX IF NOT EXISTS "Venta_unidadId_key" ON "Venta"("unidadId");

CREATE UNIQUE INDEX IF NOT EXISTS "ContentItem_code_key" ON "ContentItem"("code");

CREATE INDEX IF NOT EXISTS "EmailLog_clientId_sentAt_idx" ON "EmailLog"("clientId", "sentAt");

CREATE INDEX IF NOT EXISTS "AccessLog_at_idx" ON "AccessLog"("at");

CREATE INDEX IF NOT EXISTS "AccessLog_userId_at_idx" ON "AccessLog"("userId", "at");

CREATE UNIQUE INDEX IF NOT EXISTS "User_microsoftOid_key" ON "User"("microsoftOid");

CREATE UNIQUE INDEX IF NOT EXISTS "EmailTemplate_key_key" ON "EmailTemplate"("key");

DO $$ BEGIN
  ALTER TABLE "Document" ADD CONSTRAINT "Document_requirementId_fkey" FOREIGN KEY ("requirementId") REFERENCES "RequirementTemplate"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "EstadoSituacion" ADD CONSTRAINT "EstadoSituacion_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "EstadoSituacionChange" ADD CONSTRAINT "EstadoSituacionChange_estadoId_fkey" FOREIGN KEY ("estadoId") REFERENCES "EstadoSituacion"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "Reserva" ADD CONSTRAINT "Reserva_unidadId_fkey" FOREIGN KEY ("unidadId") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "Venta" ADD CONSTRAINT "Venta_unidadId_fkey" FOREIGN KEY ("unidadId") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "Venta" ADD CONSTRAINT "Venta_ejecutivoId_fkey" FOREIGN KEY ("ejecutivoId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "RequirementTemplate" ADD CONSTRAINT "RequirementTemplate_contentId_fkey" FOREIGN KEY ("contentId") REFERENCES "ContentItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "ContentVersion" ADD CONSTRAINT "ContentVersion_contentId_fkey" FOREIGN KEY ("contentId") REFERENCES "ContentItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "EmailLog" ADD CONSTRAINT "EmailLog_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "AccessLog" ADD CONSTRAINT "AccessLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
