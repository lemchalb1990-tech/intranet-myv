-- Fase 2: pipeline de operaciones y gestor de tareas (maqueta, pantallas 14 y 16).
DO $$ BEGIN
  CREATE TYPE "PipelineStage" AS ENUM ('LLENADO','VERIFICACION','PRECALIFICACION','GESTION_CREDITO','PROMESA','ESCRITURA','ENTREGA','CERRADA');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE TYPE "TaskStatus" AS ENUM ('PENDIENTE','EN_CURSO','HECHA');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

ALTER TABLE "projects" ADD COLUMN IF NOT EXISTS "etapa" "PipelineStage" NOT NULL DEFAULT 'LLENADO';
ALTER TABLE "projects" ADD COLUMN IF NOT EXISTS "etapaDesde" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

CREATE TABLE IF NOT EXISTS "Task" (
  "id" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "note" TEXT,
  "clientId" TEXT,
  "unidadId" TEXT,
  "assignedToId" TEXT NOT NULL,
  "createdById" TEXT,
  "dueAt" TIMESTAMP(3) NOT NULL,
  "remindMinutes" INTEGER,
  "notifyEmail" BOOLEAN NOT NULL DEFAULT true,
  "notifyPlatform" BOOLEAN NOT NULL DEFAULT true,
  "status" "TaskStatus" NOT NULL DEFAULT 'PENDIENTE',
  "completedAt" TIMESTAMP(3),
  "reminderSentAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Task_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "Task_assignedToId_status_dueAt_idx" ON "Task"("assignedToId", "status", "dueAt");
CREATE INDEX IF NOT EXISTS "Task_status_dueAt_idx" ON "Task"("status", "dueAt");
DO $$ BEGIN
  ALTER TABLE "Task" ADD CONSTRAINT "Task_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "Task" ADD CONSTRAINT "Task_unidadId_fkey" FOREIGN KEY ("unidadId") REFERENCES "projects"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "Task" ADD CONSTRAINT "Task_assignedToId_fkey" FOREIGN KEY ("assignedToId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "Task" ADD CONSTRAINT "Task_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Permisos nuevos para los perfiles cuya matriz ya fue guardada.
UPDATE "RoleConfig" SET "permissions" = array_append("permissions", 'tasks.view_all')
  WHERE "role" IN ('ADMIN','OPERATOR','SALES_MANAGER','CREDIT_MANAGER') AND NOT ('tasks.view_all' = ANY("permissions"));
UPDATE "RoleConfig" SET "permissions" = array_append("permissions", 'pipeline.move')
  WHERE "role" IN ('ADMIN','OPERATOR','CREDIT_MANAGER','DELIVERY','EXECUTIVE') AND NOT ('pipeline.move' = ANY("permissions"));
