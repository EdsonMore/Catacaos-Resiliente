import { randomInt } from 'node:crypto';

// Sin 0/O ni 1/I: el código se dicta por teléfono o se copia de un WhatsApp.
const INVITE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function makeInviteCode(): string {
  return Array.from({ length: 8 }, () => INVITE_ALPHABET[randomInt(INVITE_ALPHABET.length)]).join('');
}

/** Normaliza lo que escribe el vecino: mayúsculas, sin espacios ni guiones. */
export function normalizeInviteCode(raw: string): string {
  return raw.toUpperCase().replace(/[\s-]/g, '');
}

// Coordenadas sueltas (-5.2722, -80.6784) y enlaces de mapas. En un grupo de calle nadie necesita la
// ubicación exacta de una casa, y menos la de los niños que viven en ella.
const COORDS = /-?\d{1,2}\.\d{3,}\s*[,;\s]\s*-?\d{1,3}\.\d{3,}/g;
const MAP_LINKS = /https?:\/\/(?:www\.)?(?:google\.[a-z.]+\/maps|maps\.google\.[a-z.]+|maps\.app\.goo\.gl|goo\.gl\/maps|waze\.com|openstreetmap\.org)\S*/gi;

export function stripLocations(text: string): { text: string; removed: boolean } {
  const clean = text.replace(MAP_LINKS, '[enlace de ubicación quitado]').replace(COORDS, '[ubicación quitada]');
  return { text: clean, removed: clean !== text };
}

/** ~110 m: la misma privacidad que los reportes de personas vulnerables. */
export const roundCoord = (n: number | null | undefined): number | null =>
  typeof n === 'number' && Number.isFinite(n) ? Math.round(n * 1000) / 1000 : null;

export type RiverLevel = 'normal' | 'amarillo' | 'naranja' | 'rojo';

/** Mismo cálculo que el trigger fn_nivel_por_caudal (supabase/migrations/0002). */
export function riverLevel(
  flow: number | null | undefined,
  orange: number | null | undefined,
  red: number | null | undefined,
  declared: RiverLevel = 'normal'
): RiverLevel {
  if (flow != null && red != null && flow >= red) return 'rojo';
  if (flow != null && orange != null && flow >= orange && declared !== 'rojo') return 'naranja';
  return declared;
}
