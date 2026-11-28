// Carga el esquema en una base de Supabase VACÍA: ejecuta en orden cada archivo de supabase/migrations
// (hoy solo 0001_initial_schema_catacaos.sql), cada uno en su propia transacción.
// Uso (desde backend/): npm run reset-db
// Necesita DATABASE_URL en backend/.env (Supabase > Connect > Session pooler). La service role key
// no sirve aquí: la API REST no ejecuta SQL arbitrario.
import 'dotenv/config';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { Client } from 'pg';

const DIR = join(__dirname, '..', '..', 'supabase', 'migrations');
const files = readdirSync(DIR).filter((f) => /^\d{4}_.*\.sql$/.test(f)).sort();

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

    for (const f of files) {
      try {
        await db.query(`BEGIN;\n${readFileSync(join(DIR, f), 'utf8')}\nCOMMIT;`);
      } catch (e) {
        await db.query('ROLLBACK').catch(() => undefined);
        throw new Error(`${f} FALLÓ y se revirtió: ${(e as Error).message}`);
      }
      console.log(`${f} OK`);
    }
    console.log('Listo. Siguiente paso opcional: npm run seed (cuentas de demo).');
  } finally {
    await db.end();
  }
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
