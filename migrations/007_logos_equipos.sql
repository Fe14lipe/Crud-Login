-- Etapa 7: escudo de cada equipo (ruta web). Copias de 256 px de logos_equipos/; los originales no se tocan. Idempotente.
ALTER TABLE equipos ADD COLUMN IF NOT EXISTS logo VARCHAR(120);

UPDATE equipos SET logo = '/img/logos/olmedo.png' WHERE nombre = '11 05 Olmedo' AND logo IS NULL;
UPDATE equipos SET logo = '/img/logos/aston.png' WHERE nombre = 'Aston F.C.' AND logo IS NULL;
UPDATE equipos SET logo = '/img/logos/atletico-boca-junior.png' WHERE nombre = 'Atlético Boca Junior' AND logo IS NULL;
UPDATE equipos SET logo = '/img/logos/family.png' WHERE nombre = 'C.D. Family' AND logo IS NULL;
UPDATE equipos SET logo = '/img/logos/vasco.png' WHERE nombre = 'C.D. Vasco' AND logo IS NULL;
UPDATE equipos SET logo = '/img/logos/old-soccer.png' WHERE nombre = 'F.C. Old Soccer' AND logo IS NULL;
UPDATE equipos SET logo = '/img/logos/independiente-junior.png' WHERE nombre = 'Independiente Junior SL' AND logo IS NULL;
UPDATE equipos SET logo = '/img/logos/inter-lunas.png' WHERE nombre = 'Inter Lunas' AND logo IS NULL;
UPDATE equipos SET logo = '/img/logos/la-florida.png' WHERE nombre = 'La Florida' AND logo IS NULL;
UPDATE equipos SET logo = '/img/logos/manabi.png' WHERE nombre = 'Manabí F.C.' AND logo IS NULL;
UPDATE equipos SET logo = '/img/logos/santos.png' WHERE nombre = 'Santos S.P' AND logo IS NULL;
UPDATE equipos SET logo = '/img/logos/tecnico-santa-rosa.png' WHERE nombre = 'Técnico Santa Rosa' AND logo IS NULL;
