-- Identidad de M&V Gestión Inteligente (maqueta de la propuesta).
-- Solo cambia los valores que siguen con los de fábrica; si el administrador ya los editó, se respetan.
UPDATE "Settings" SET "platformName" = 'M&V Gestión Inteligente' WHERE "platformName" = 'Intranet MYV';
UPDATE "Settings" SET "primaryColor" = '#0B55A0' WHERE "primaryColor" = '#475569';
UPDATE "Settings" SET "accentColor" = '#192D50' WHERE "accentColor" = '#0f172a';
ALTER TABLE "Settings" ALTER COLUMN "platformName" SET DEFAULT 'M&V Gestión Inteligente';
ALTER TABLE "Settings" ALTER COLUMN "primaryColor" SET DEFAULT '#0B55A0';
ALTER TABLE "Settings" ALTER COLUMN "accentColor" SET DEFAULT '#192D50';
