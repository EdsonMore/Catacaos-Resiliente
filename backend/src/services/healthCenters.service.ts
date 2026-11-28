import { IPRESS_PIURA } from '../data/ipressPiura';

export interface HealthCenter {
  code: string;
  name: string;
  kind: 'hospital' | 'centro' | 'posta';
  category: string | null;
  institution: string;
  district: string;
  address: string | null;
  phone: string | null;
  schedule: string | null;
  lat: number;
  lng: number;
}

// Haversine en metros.
export function distanceMeters(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * 6_371_000 * Math.asin(Math.sqrt(h)));
}

// ponytail: escaneo lineal de ~150 IPRESS; pasar a PostGIS si se importa todo el país.
export function nearestHealthCenters(
  from: { lat: number; lng: number },
  radiusKm = 5,
  list: HealthCenter[] = IPRESS_PIURA,
): (HealthCenter & { distance_m: number })[] {
  return list
    .map((c) => ({ ...c, distance_m: distanceMeters(from, c) }))
    .filter((c) => c.distance_m <= radiusKm * 1000)
    .sort((a, b) => a.distance_m - b.distance_m);
}
