-- Al cambiar la clave, las sesiones abiertas antes de ese momento dejan de valer.
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "passwordChangedAt" TIMESTAMP(3);

-- Corrige el botón de las plantillas de notificación: decía {link} en vez de {{link}}.
UPDATE "EmailTemplate" SET "body" = replace("body", 'href="{link}"', 'href="{{link}}"')
  WHERE "body" LIKE '%href="{link}"%';
