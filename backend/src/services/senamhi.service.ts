import { logger } from '../utils/logger';

// SENAMHI no publica una API JSON: se lee la tabla HTML de avisos meteorológicos.
export const SENAMHI_AVISOS_URL = 'https://www.senamhi.gob.pe/?p=aviso-meteorologico';
export const SENAMHI_PRONOSTICO_URL = 'https://www.senamhi.gob.pe/?&p=pronostico-meteorologico';
const BASE = 'https://www.senamhi.gob.pe/';
const CACHE_MS = 10 * 60_000;
const TIMEOUT_MS = 15_000;

export type SenamhiLevel = 'amarillo' | 'naranja' | 'rojo';
export interface SenamhiAviso {
  number: string;
  title: string;
  level: SenamhiLevel;
  issued_on: string;
  valid_from: string;
  valid_until: string;
  duration: string;
  url: string;
  // Heurística por título: menciona Piura, Tumbes, el norte o la costa sin acotar a centro/sur.
  affects_piura: boolean;
}
export interface SenamhiFeed {
  live: boolean; // false = SENAMHI no respondió y se muestran datos de ejemplo
  fetched_at: string;
  source_url: string;
  forecast_url: string;
  avisos: SenamhiAviso[];
}

const LEVELS: Record<string, SenamhiLevel> = { AMARILLO: 'amarillo', NARANJA: 'naranja', ROJO: 'rojo' };
const strip = (s: string) => s.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

// ponytail: regex sobre la tabla; si SENAMHI cambia el HTML se cae al caché/ejemplo y se ve en logs.
export function affectsPiura(title: string): boolean {
  const t = title.toUpperCase();
  return /PIURA|TUMBES|NORTE/.test(t) || (/COSTA/.test(t) && !/CENTRO|SUR/.test(t));
}

export function parseSenamhiAvisos(html: string): SenamhiAviso[] {
  const avisos: SenamhiAviso[] = [];
  for (const row of html.split(/<tr>/i)) {
    if (!/class="vigente"/.test(row)) continue; // la tabla trae miles de avisos históricos
    const cells = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((m) => m[1] ?? '');
    if (cells.length < 7) continue;
    const level = LEVELS[strip(cells[6]!).toUpperCase()];
    if (!level) continue;
    const href = /href="([^"]+)"/.exec(cells[0]!)?.[1]?.replace(/&amp;/g, '&') ?? '';
    const title = strip(cells[0]!);
    avisos.push({
      number: strip(cells[1]!).replace(/\D/g, ''),
      title,
      level,
      issued_on: strip(cells[2]!),
      valid_from: strip(cells[3]!),
      valid_until: strip(cells[4]!),
      duration: strip(cells[5]!),
      url: href ? new URL(href, BASE).toString() : SENAMHI_AVISOS_URL,
      affects_piura: affectsPiura(title),
    });
  }
  const rank = { rojo: 0, naranja: 1, amarillo: 2 };
  return avisos.sort((a, b) => rank[a.level] - rank[b.level]);
}

// Solo si SENAMHI nunca respondió desde que arrancó el servidor. El front lo marca como ejemplo.
function sampleFeed(): SenamhiFeed {
  const hoy = new Date().toISOString().slice(0, 10);
  const manana = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
  return {
    live: false,
    fetched_at: new Date().toISOString(),
    source_url: SENAMHI_AVISOS_URL,
    forecast_url: SENAMHI_PRONOSTICO_URL,
    avisos: [
      {
        number: '0',
        title: 'EJEMPLO: PRECIPITACIONES EN LA COSTA NORTE (sin conexión con SENAMHI)',
        level: 'naranja',
        issued_on: hoy,
        valid_from: hoy,
        valid_until: manana,
        duration: '24 Hrs.',
        url: SENAMHI_AVISOS_URL,
        affects_piura: true,
      },
    ],
  };
}

let cache: { at: number; feed: SenamhiFeed } | null = null;

export async function getSenamhiFeed(): Promise<SenamhiFeed> {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.feed;
  try {
    const res = await fetch(SENAMHI_AVISOS_URL, {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; CatacaosResiliente/1.0)' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`SENAMHI respondió ${res.status}`);
    const feed: SenamhiFeed = {
      live: true,
      fetched_at: new Date().toISOString(),
      source_url: SENAMHI_AVISOS_URL,
      forecast_url: SENAMHI_PRONOSTICO_URL,
      avisos: parseSenamhiAvisos(await res.text()),
    };
    cache = { at: Date.now(), feed };
    return feed;
  } catch (err) {
    logger.warn(`SENAMHI no disponible: ${(err as Error).message}`);
    // Se reintenta en 1 min; mientras, la última copia buena (aunque tenga más de 10 min).
    const feed = cache?.feed.live ? cache.feed : sampleFeed();
    cache = { at: Date.now() - CACHE_MS + 60_000, feed };
    return feed;
  }
}
