/**
 * Genera src/data/ipressPiura.ts desde el RENIPRESS de SUSALUD/MINSA (Datos Abiertos del Perú).
 * Solo hospitales, centros de salud y postas ACTIVOS de la provincia de Piura con coordenadas.
 *
 * Uso: descarga el CSV más reciente de
 *   https://www.datosabiertos.gob.pe/dataset/registro-nacional-de-entidades-prestadoras-de-servicios-de-salud-renipress
 * y corre:  npx tsx scripts/import-ipress.ts RENIPRESS_30-10-2026.csv
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';

const file = process.argv[2];
if (!file) throw new Error('Pasa la ruta del CSV de RENIPRESS');

// Separado por ';' con comillas dobles ("" = comilla literal). Una fila por línea.
function parseLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') (cur += '"'), i++;
      else if (ch === '"') quoted = false;
      else cur += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ';') out.push(cur), (cur = '');
    else cur += ch;
  }
  out.push(cur);
  return out;
}

const KIND: Record<string, 'hospital' | 'centro' | 'posta'> = {
  'HOSPITALES O CLINICAS DE ATENCION GENERAL': 'hospital',
  'HOSPITALES O CLINICAS DE ATENCION ESPECIALIZADA': 'hospital',
  'CENTROS DE SALUD CON CAMAS DE INTERNAMIENTO': 'centro',
  'CENTROS DE SALUD O CENTROS MEDICOS': 'centro',
  POLICLINICOS: 'centro',
  'PUESTOS DE SALUD O POSTAS DE SALUD': 'posta',
};

const [header, ...rows] = readFileSync(file, 'utf8').replace(/^﻿/, '').split(/\r?\n/);
const cols = parseLine(header!);
const at = (r: string[], name: string) => (r[cols.indexOf(name)] ?? '').trim().replace(/\s+/g, ' ');

const centers = rows
  .filter(Boolean)
  .map(parseLine)
  .filter((r) => at(r, 'DEPARTAMENTO') === 'PIURA' && at(r, 'PROVINCIA') === 'PIURA' && at(r, 'ESTADO') === 'ACTIVO')
  .map((r) => ({
    code: at(r, 'COD_IPRESS'),
    name: at(r, 'NOMBRE'),
    kind: KIND[at(r, 'CLASIFICACION')],
    category: at(r, 'CATEGORIA') || null,
    institution: at(r, 'INSTITUCION'),
    district: at(r, 'DISTRITO'),
    address: at(r, 'DIRECCION') || null,
    phone: at(r, 'TELEFONO') || null,
    schedule: at(r, 'HORARIO') || null,
    lat: Number(at(r, 'NORTE')),
    lng: Number(at(r, 'ESTE')),
  }))
  .filter((c) => c.kind && c.lat && c.lng && Math.abs(c.lat) < 20 && Math.abs(c.lng) < 90);

const out = join(__dirname, '..', 'src', 'data', 'ipressPiura.ts');
writeFileSync(
  out,
  `// Generado por scripts/import-ipress.ts desde ${basename(file)} (RENIPRESS, Datos Abiertos del Perú). No editar a mano.\n` +
    `import type { HealthCenter } from '../services/healthCenters.service';\n\n` +
    `export const IPRESS_SOURCE = ${JSON.stringify(basename(file))};\n` +
    `export const IPRESS_PIURA: HealthCenter[] = ${JSON.stringify(centers, null, 1)};\n`,
);
console.log(`${centers.length} establecimientos -> ${out}`);
