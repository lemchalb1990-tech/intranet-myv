-- RUT en una sola forma: solo dígitos + dígito verificador, sin puntos, guion ni ceros a la izquierda.
-- No toca los que chocarían con otro registro ni los marcadores "sin-rut-...".
UPDATE "User" u SET "rut" = x.n
FROM (SELECT "id", ltrim(regexp_replace(upper("rut"), '[^0-9K]', '', 'g'), '0') AS n FROM "User" WHERE "rut" IS NOT NULL) x
WHERE u."id" = x."id" AND u."rut" <> x.n AND x.n <> ''
  AND NOT EXISTS (SELECT 1 FROM "User" o WHERE o."rut" = x.n);

UPDATE "EstadoSituacion" e SET "rut" = x.n
FROM (SELECT "id", ltrim(regexp_replace(upper("rut"), '[^0-9K]', '', 'g'), '0') AS n FROM "EstadoSituacion" WHERE "rut" NOT LIKE 'sin-rut-%') x
WHERE e."id" = x."id" AND e."rut" <> x.n AND x.n <> ''
  AND NOT EXISTS (SELECT 1 FROM "EstadoSituacion" o WHERE o."rut" = x.n);
