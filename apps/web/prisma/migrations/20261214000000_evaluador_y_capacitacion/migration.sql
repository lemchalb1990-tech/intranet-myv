-- Evaluador de crédito: parámetros editables por el administrador
ALTER TABLE "Settings" ADD COLUMN IF NOT EXISTS "calculatorParams" JSONB;

-- Capacitación por perfil: perfiles del equipo que ven cada contenido
ALTER TABLE "ContentItem" ADD COLUMN IF NOT EXISTS "trainingRoles" "Role"[] NOT NULL DEFAULT ARRAY[]::"Role"[];
