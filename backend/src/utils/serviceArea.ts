import { CASTILLA_OUTLINE } from './castillaOutline';
import { CATACAOS_OUTLINE } from './catacaosOutline';

// Distritos atendidos (mismos contornos que public.zones.boundary y src/utils/geo.ts del front).
// Para sumar un distrito, agrega su contorno aquí y su fila en public.zones (migración 0040).
const SERVICE_AREAS: [number, number][][] = [CATACAOS_OUTLINE, CASTILLA_OUTLINE];

// Ray casting: cuenta cuántas aristas cruza un rayo horizontal desde el punto.
function pointInPolygon(coords: { lat: number; lng: number }, polygon: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i]!;
    const [xj, yj] = polygon[j]!;
    const cruza =
      yi > coords.lat !== yj > coords.lat &&
      coords.lng < ((xj - xi) * (coords.lat - yi)) / (yj - yi) + xi;
    if (cruza) inside = !inside;
  }
  return inside;
}

export function isWithinServiceArea(coords: { lat: number; lng: number }): boolean {
  return SERVICE_AREAS.some((outline) => pointInPolygon(coords, outline));
}

export const OUTSIDE_SERVICE_AREA_MESSAGE =
  'La ubicación debe estar dentro de Catacaos o de otro distrito atendido.';
