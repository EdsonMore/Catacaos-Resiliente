// Carga todas las migraciones en una base de Supabase VACÍA, en 3 bloques (cada uno es una transacción).
// Uso (desde backend/): npm run reset-db
// Necesita DATABASE_URL en backend/.env (Supabase > Connect > Session pooler). La service role key
// no sirve aquí: la API REST no ejecuta SQL arbitrario.
import 'dotenv/config';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { Client } from 'pg';

const CASTILLA_ID = '03952125-81cf-4e1a-9244-d3fbe5f9bbf2';
const DIR = join(__dirname, '..', '..', 'supabase', 'migrations');

const files = readdirSync(DIR).filter((f) => /^\d{4}_.*\.sql$/.test(f)).sort();
const num = (f: string) => Number(f.slice(0, 4));
const sql = (f: string) => `-- ${f}\n${readFileSync(join(DIR, f), 'utf8')}\n`;
const range = (from: number, to: number, skip: number[] = []) =>
  files.filter((f) => num(f) >= from && num(f) <= to && !skip.includes(num(f))).map(sql).join('\n');

// 0024, 0025 y 0029 usan este UUID fijo; 0003 respeta la fila por su ON CONFLICT (name).
const castilla = `INSERT INTO public.zones (id, name, city) VALUES ('${CASTILLA_ID}', 'Castilla', 'Piura');\n`;

// 0018 corregida: la zona de la metadata puede apuntar a zonas que ya no existen.
const reparar0018 = `
INSERT INTO public.users (id, full_name, zone_id)
SELECT a.id,
       COALESCE(NULLIF(btrim(a.raw_user_meta_data->>'full_name'), ''), split_part(a.email, '@', 1), 'Vecino'),
       '${CASTILLA_ID}'
FROM auth.users a
ON CONFLICT (id) DO NOTHING;`;

const blocks: [string, string][] = [
  // Un solo envío = una transacción: los ADD VALUE de enums quedan confirmados antes de 0029.
  ['Bloque 1 (0001 + Castilla + 0002-0028, sin 0018)', range(1, 1) + castilla + range(2, 28, [18])],
  ['Bloque 2 (0018 corregida)', reparar0018],
  ['Bloque 3 (0029-0032)', range(29, 32)],
];

async function main() {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) throw new Error('Falta DATABASE_URL en backend/.env (Supabase > Connect > Session pooler).');

  // ponytail: sin verificar el certificado (la CA de Supabase no viene en Node); script local de una vez.
  // Para verificarlo: descargar la CA en Database Settings y pasarla en ssl.ca.
  const db = new Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
  await db.connect();
  try {
    const { rows } = await db.query(
      "SELECT count(*)::int AS n FROM information_schema.tables WHERE table_schema = 'public'",
    );
    if (rows[0].n > 0) {
      throw new Error(`La base no está vacía (${rows[0].n} tablas en public). No se ejecutó nada.`);
    }

    for (const [name, text] of blocks) {
      try {
        await db.query(text);
      } catch (e) {
        // Si falla, Postgres revierte el bloque completo; los anteriores ya quedaron aplicados.
        throw new Error(`${name} FALLÓ y se revirtió: ${(e as Error).message}`);
      }
      console.log(`${name} OK`);
    }
    console.log('Listo. Siguiente paso opcional: npm run seed (cuentas Wilmer, Edson, Admin).');
  } finally {
    await db.end();
  }
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
