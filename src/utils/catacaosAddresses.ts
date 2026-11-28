import { isWithinServiceArea } from './geo';

export interface AddressItem {
  id: string;
  title: string;
  subtitle: string;
  coords?: { lat: number; lng: number };
}

// Centros poblados, sectores y vías de Catacaos (Piura), con coordenadas de OpenStreetMap (ODbL).
export const CATACAOS_KNOWN_PLACES: AddressItem[] = [
  // Centros poblados, caseríos y sectores (OpenStreetMap)
  { id: 'plaza-de-armas-de-catacaos', title: 'Plaza de Armas de Catacaos', subtitle: 'Catacaos Centro, Piura', coords: { lat: -5.26549, lng: -80.67607 } },
  { id: 'pueblo-nuevo-de-catacaos', title: 'Pueblo Nuevo de Catacaos', subtitle: 'Catacaos, Piura', coords: { lat: -5.26231, lng: -80.67307 } },
  { id: 'monte-sullon', title: 'Monte Sullón', subtitle: 'Centro poblado, Catacaos, Piura', coords: { lat: -5.27225, lng: -80.67843 } },
  { id: 'narihuala', title: 'Narihualá', subtitle: 'Centro poblado, Catacaos (complejo arqueológico), Piura', coords: { lat: -5.29355, lng: -80.68706 } },
  { id: 'simbila', title: 'Simbilá', subtitle: 'Centro poblado, Catacaos, Piura', coords: { lat: -5.24627, lng: -80.65017 } },
  { id: 'simbila-verde', title: 'Simbilá Verde', subtitle: 'Catacaos, Piura', coords: { lat: -5.24897, lng: -80.64524 } },
  { id: 'la-legua', title: 'La Legua', subtitle: 'Centro poblado, Catacaos, Piura', coords: { lat: -5.23504, lng: -80.65779 } },
  { id: 'pedregal-grande', title: 'Pedregal Grande', subtitle: 'Centro poblado, Catacaos, Piura', coords: { lat: -5.30642, lng: -80.68518 } },
  { id: 'pedregal-chico', title: 'Pedregal Chico', subtitle: 'Centro poblado, Catacaos, Piura', coords: { lat: -5.30059, lng: -80.69331 } },
  { id: 'nuevo-pedregal', title: 'Nuevo Pedregal', subtitle: 'Centro poblado, Catacaos, Piura', coords: { lat: -5.31372, lng: -80.67985 } },
  { id: 'molino-azul', title: 'Molino Azul', subtitle: 'Pedregal Grande, Catacaos, Piura', coords: { lat: -5.30528, lng: -80.68942 } },
  { id: 'la-campina', title: 'La Campiña', subtitle: 'Centro poblado, Catacaos, Piura', coords: { lat: -5.298, lng: -80.68339 } },
  { id: 'viduque', title: 'Viduque', subtitle: 'Centro poblado, Catacaos, Piura', coords: { lat: -5.25276, lng: -80.6645 } },
  { id: 'palo-parado', title: 'Palo Parado', subtitle: 'Caserío, Catacaos, Piura', coords: { lat: -5.2524, lng: -80.68242 } },
  { id: 'san-jacinto', title: 'San Jacinto', subtitle: 'Caserío, Catacaos, Piura', coords: { lat: -5.24761, lng: -80.67056 } },
  { id: 'mocara', title: 'Mocará', subtitle: 'Centro poblado, Catacaos, Piura', coords: { lat: -5.30132, lng: -80.7059 } },
  { id: 'paredones', title: 'Paredones', subtitle: 'Centro poblado, Catacaos, Piura', coords: { lat: -5.26882, lng: -80.70406 } },
  { id: 'la-piedra', title: 'La Piedra', subtitle: 'Caserío, Catacaos, Piura', coords: { lat: -5.25915, lng: -80.70394 } },
  { id: 'monte-castillo', title: 'Monte Castillo', subtitle: 'Centro poblado, Catacaos, Piura', coords: { lat: -5.27917, lng: -80.71307 } },
  { id: 'buenos-aires-de-cumbibira', title: 'Buenos Aires de Cumbibira', subtitle: 'Centro poblado, Catacaos, Piura', coords: { lat: -5.26751, lng: -80.73699 } },
  { id: 'cumbibira-norte', title: 'Cumbibira Norte', subtitle: 'Caserío, Catacaos, Piura', coords: { lat: -5.28123, lng: -80.74217 } },
  { id: 'cumbibira-centro', title: 'Cumbibira Centro', subtitle: 'Caserío, Catacaos, Piura', coords: { lat: -5.28877, lng: -80.74706 } },
  { id: 'rinconada', title: 'Rinconada', subtitle: 'Catacaos, Piura', coords: { lat: -5.28211, lng: -80.68973 } },
  { id: 'jacobo-cruz-villegas', title: 'Jacobo Cruz Villegas', subtitle: 'Catacaos, Piura', coords: { lat: -5.26308, lng: -80.67754 } },
  { id: 'jose-carlos-mariategui', title: 'José Carlos Mariátegui', subtitle: 'Catacaos, Piura', coords: { lat: -5.26449, lng: -80.67931 } },
  { id: 'juan-de-mori', title: 'Juan de Mori', subtitle: 'Catacaos, Piura', coords: { lat: -5.26641, lng: -80.68079 } },
  { id: 'juan-velasco-alvarado', title: 'Juan Velasco Alvarado', subtitle: 'Catacaos, Piura', coords: { lat: -5.26678, lng: -80.6656 } },
  { id: 'los-tallanes', title: 'Los Tallanes', subtitle: 'Catacaos, Piura', coords: { lat: -5.27352, lng: -80.67371 } },
  { id: 'tupac-amaru', title: 'Túpac Amaru', subtitle: 'Catacaos, Piura', coords: { lat: -5.2732, lng: -80.67582 } },
  { id: '17-de-setiembre', title: '17 de Setiembre', subtitle: 'Catacaos, Piura', coords: { lat: -5.27614, lng: -80.67847 } },
  { id: 'lucas-cutivalu', title: 'Lucas Cutivalú', subtitle: 'Catacaos, Piura', coords: { lat: -5.27036, lng: -80.67145 } },
  { id: 'fundo-san-jorge', title: 'Fundo San Jorge', subtitle: 'Catacaos, Piura', coords: { lat: -5.27192, lng: -80.67053 } },
  { id: 'sarita-colonia', title: 'Sarita Colonia', subtitle: 'Caserío, Catacaos, Piura', coords: { lat: -5.25029, lng: -80.6222 } },
  { id: '2-de-febrero', title: '2 de Febrero', subtitle: 'Caserío, Catacaos, Piura', coords: { lat: -5.24744, lng: -80.62482 } },
  { id: 'la-cria', title: 'La Cría', subtitle: 'Catacaos, Piura', coords: { lat: -5.24817, lng: -80.62599 } },
  { id: 'el-gredal', title: 'El Gredal', subtitle: 'Caserío, Catacaos, Piura', coords: { lat: -5.2754, lng: -80.61319 } },
  { id: 'san-pablo', title: 'San Pablo', subtitle: 'Centro poblado, Catacaos, Piura', coords: { lat: -5.29128, lng: -80.61767 } },
  { id: 'casa-grande', title: 'Casa Grande', subtitle: 'Catacaos, Piura', coords: { lat: -5.30058, lng: -80.61828 } },
  { id: 'vega-jabonillo', title: 'Vega Jabonillo', subtitle: 'Catacaos, Piura', coords: { lat: -5.2933, lng: -80.61276 } },
  { id: 'sector-san-sebastian', title: 'Sector San Sebastián', subtitle: 'Catacaos, Piura', coords: { lat: -5.27526, lng: -80.61502 } },
  { id: 'nuevo-cucungara', title: 'Nuevo Cucungará', subtitle: 'Caserío, Catacaos, Piura', coords: { lat: -5.31395, lng: -80.61796 } },
  { id: 'coscomba-sur', title: 'Coscomba Sur', subtitle: 'Caserío, Catacaos, Piura', coords: { lat: -5.22542, lng: -80.65285 } },
  { id: 'hacienda-mundaca', title: 'Hacienda Mundaca', subtitle: 'Catacaos, Piura', coords: { lat: -5.25078, lng: -80.65388 } },
  { id: 'hacienda-san-miguel', title: 'Hacienda San Miguel', subtitle: 'Catacaos, Piura', coords: { lat: -5.24579, lng: -80.69094 } },
  { id: 'fundo-olivares', title: 'Fundo Olivares', subtitle: 'Catacaos, Piura', coords: { lat: -5.27757, lng: -80.65157 } },
  { id: 'hacienda-chochoya', title: 'Hacienda Chochoya', subtitle: 'Catacaos, Piura', coords: { lat: -5.3082, lng: -80.72605 } },
  { id: 'el-morante', title: 'El Morante', subtitle: 'Caserío, Catacaos (Bajo Piura), Piura', coords: { lat: -5.42911, lng: -80.24499 } },
  { id: 'nuevo-porvenir', title: 'Nuevo Porvenir', subtitle: 'Centro poblado, Catacaos (Bajo Piura), Piura', coords: { lat: -5.49283, lng: -80.17645 } },
  { id: 'vega-moro', title: 'Vega Moro', subtitle: 'Caserío, Catacaos (Bajo Piura), Piura', coords: { lat: -5.55358, lng: -80.24517 } },
  { id: 'monteverde', title: 'Monteverde', subtitle: 'Caserío, Catacaos (Bajo Piura), Piura', coords: { lat: -5.68074, lng: -80.18196 } },
  { id: 'calabazo', title: 'Calabazo', subtitle: 'Caserío, Catacaos (Bajo Piura), Piura', coords: { lat: -5.75424, lng: -80.11083 } },
  // Sin punto en OpenStreetMap: se ubica con el GPS o el mapa.
  { id: 'dos-animas', title: 'Dos Ánimas', subtitle: 'Caserío, Catacaos, Piura' },
  // Avenidas, calles y jirones del casco urbano (OpenStreetMap)
  { id: 'av-cayetano-heredia', title: 'Av. Cayetano Heredia', subtitle: 'Catacaos Centro, Piura', coords: { lat: -5.26561, lng: -80.67357 } },
  { id: 'av-independencia', title: 'Av. Independencia', subtitle: 'Catacaos Centro, Piura', coords: { lat: -5.27029, lng: -80.67759 } },
  { id: 'av-juan-velasco-alvarado', title: 'Av. Juan Velasco Alvarado', subtitle: 'Catacaos, Piura', coords: { lat: -5.2614, lng: -80.66497 } },
  { id: 'av-peru', title: 'Av. Perú', subtitle: 'Catacaos, Piura', coords: { lat: -5.26558, lng: -80.68055 } },
  { id: 'av-ramon-castilla', title: 'Av. Ramón Castilla', subtitle: 'Catacaos, Piura', coords: { lat: -5.26435, lng: -80.66702 } },
  { id: 'av-san-juan', title: 'Av. San Juan', subtitle: 'Catacaos, Piura', coords: { lat: -5.26406, lng: -80.6664 } },
  { id: 'calle-16-de-noviembre', title: 'Calle 16 de Noviembre', subtitle: 'Catacaos, Piura', coords: { lat: -5.26682, lng: -80.6793 } },
  { id: 'calle-alfonso-ancajima-rivera', title: 'Calle Alfonso Ancajima Rivera', subtitle: 'Catacaos, Piura', coords: { lat: -5.26282, lng: -80.67723 } },
  { id: 'calle-chorrillos', title: 'Calle Chorrillos', subtitle: 'Catacaos Centro, Piura', coords: { lat: -5.26554, lng: -80.6775 } },
  { id: 'calle-chota', title: 'Calle Chota', subtitle: 'Catacaos, Piura', coords: { lat: -5.26298, lng: -80.67519 } },
  { id: 'calle-ciro-alegria', title: 'Calle Ciro Alegría', subtitle: 'Catacaos, Piura', coords: { lat: -5.26548, lng: -80.68132 } },
  { id: 'calle-comercio', title: 'Calle Comercio', subtitle: 'Catacaos (salida a Sechura), Piura', coords: { lat: -5.27799, lng: -80.68363 } },
  { id: 'calle-emilio-ramirez', title: 'Calle Emilio Ramírez', subtitle: 'Catacaos Centro, Piura', coords: { lat: -5.2645, lng: -80.67545 } },
  { id: 'calle-lima', title: 'Calle Lima', subtitle: 'Catacaos, Piura', coords: { lat: -5.26405, lng: -80.66583 } },
  { id: 'calle-macedonio-guerrero', title: 'Calle Macedonio Guerrero', subtitle: 'Catacaos Centro, Piura', coords: { lat: -5.26654, lng: -80.67744 } },
  { id: 'calle-san-dimas', title: 'Calle San Dimas', subtitle: 'Catacaos, Piura', coords: { lat: -5.26308, lng: -80.67774 } },
  { id: 'calle-san-jose', title: 'Calle San José', subtitle: 'Catacaos, Piura', coords: { lat: -5.26299, lng: -80.66596 } },
  { id: 'calle-san-sebastian', title: 'Calle San Sebastián', subtitle: 'Catacaos, Piura', coords: { lat: -5.26902, lng: -80.6769 } },
  { id: 'calle-tomas-lazo', title: 'Calle Tomás Lazo', subtitle: 'Catacaos Centro, Piura', coords: { lat: -5.26448, lng: -80.67775 } },
  { id: 'calle-zepita', title: 'Calle Zepita', subtitle: 'Catacaos, Piura', coords: { lat: -5.26089, lng: -80.6746 } },
  { id: 'calle-los-angeles', title: 'Calle Los Ángeles', subtitle: 'Catacaos, Piura', coords: { lat: -5.26364, lng: -80.66593 } },
  { id: 'callejon-de-sechura', title: 'Callejón de Sechura', subtitle: 'Catacaos, Piura', coords: { lat: -5.26831, lng: -80.67894 } },
  { id: 'carretera-piura-sechura', title: 'Carretera Piura - Sechura', subtitle: 'Catacaos (vía principal), Piura', coords: { lat: -5.29012, lng: -80.68886 } },
  { id: 'jr-arequipa', title: 'Jr. Arequipa', subtitle: 'Catacaos, Piura', coords: { lat: -5.27102, lng: -80.681 } },
  { id: 'jr-cuzco', title: 'Jr. Cuzco', subtitle: 'Catacaos Centro, Piura', coords: { lat: -5.26618, lng: -80.67408 } },
  { id: 'jr-francisco-bolognesi', title: 'Jr. Francisco Bolognesi', subtitle: 'Catacaos, Piura', coords: { lat: -5.26585, lng: -80.67995 } },
  { id: 'jr-grau', title: 'Jr. Grau', subtitle: 'Catacaos Centro, Piura', coords: { lat: -5.26961, lng: -80.67518 } },
  { id: 'jr-ica', title: 'Jr. Ica', subtitle: 'Catacaos Centro (Plaza de Armas), Piura', coords: { lat: -5.2658, lng: -80.67611 } },
  { id: 'jr-junin', title: 'Jr. Junín', subtitle: 'Catacaos, Piura', coords: { lat: -5.27018, lng: -80.67151 } },
  { id: 'jr-loreto', title: 'Jr. Loreto', subtitle: 'Catacaos Centro, Piura', coords: { lat: -5.26686, lng: -80.67441 } },
  { id: 'jr-mariano-diaz', title: 'Jr. Mariano Díaz', subtitle: 'Catacaos, Piura', coords: { lat: -5.2643, lng: -80.67379 } },
  { id: 'jr-maynas', title: 'Jr. Maynas', subtitle: 'Catacaos, Piura', coords: { lat: -5.27422, lng: -80.67971 } },
  { id: 'jr-moquegua', title: 'Jr. Moquegua', subtitle: 'Catacaos, Piura', coords: { lat: -5.26749, lng: -80.68037 } },
  { id: 'jr-narihuala', title: 'Jr. Narihualá', subtitle: 'Catacaos, Piura', coords: { lat: -5.27857, lng: -80.68211 } },
  { id: 'jr-paita', title: 'Jr. Paita', subtitle: 'Catacaos, Piura', coords: { lat: -5.2636, lng: -80.67501 } },
  { id: 'jr-piura', title: 'Jr. Piura', subtitle: 'Catacaos Centro, Piura', coords: { lat: -5.2662, lng: -80.67493 } },
  { id: 'jr-san-francisco', title: 'Jr. San Francisco', subtitle: 'Catacaos Centro, Piura', coords: { lat: -5.26602, lng: -80.67546 } },
  { id: 'jr-san-pedro', title: 'Jr. San Pedro', subtitle: 'Catacaos, Piura', coords: { lat: -5.27561, lng: -80.68216 } },
  { id: 'jr-trujillo', title: 'Jr. Trujillo', subtitle: 'Catacaos, Piura', coords: { lat: -5.27451, lng: -80.67822 } },
  { id: 'jr-tumbes', title: 'Jr. Tumbes', subtitle: 'Catacaos, Piura', coords: { lat: -5.26832, lng: -80.67429 } },
];

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

/**
 * Busca direcciones dentro de Catacaos (Piura): primero el catálogo local (funciona sin señal),
 * luego OpenStreetMap Nominatim limitado al recuadro del distrito y a los distritos atendidos.
 */
export async function searchAddresses(query: string): Promise<AddressItem[]> {
  const q = normalize(query);
  if (q.length < 2) return [];

  // 1. Búsqueda local en el catálogo curado de Catacaos
  const localMatches = CATACAOS_KNOWN_PLACES.filter((item) => {
    const t = normalize(item.title);
    const s = normalize(item.subtitle);
    return t.includes(q) || s.includes(q);
  });

  // Si no hay red o la consulta es muy corta, devuelve inmediatamente los locales
  if (q.length < 3) {
    return localMatches.slice(0, 5);
  }

  // 2. Consulta a OpenStreetMap Nominatim con el recuadro del distrito de Catacaos
  try {
    const viewbox = '-80.806,-5.151,-80.052,-5.796';
    const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(
      query
    )}&viewbox=${viewbox}&bounded=1&format=jsonv2&limit=6&countrycodes=pe&accept-language=es`;

    const res = await fetch(url, {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'CatacaosResiliente/1.0',
      },
    });

    if (res.ok) {
      const data = (await res.json()) as {
        place_id: number;
        display_name: string;
        lat: string;
        lon: string;
      }[];

      const remoteItems: AddressItem[] = [];

      for (const item of data) {
        const lat = parseFloat(item.lat);
        const lng = parseFloat(item.lon);

        // REGLA ESTRICTA: debe estar dentro del contorno oficial de un distrito atendido
        if (!isWithinServiceArea({ lat, lng })) continue;

        // Limpiar el nombre para presentación
        const parts = item.display_name.split(',').map((p) => p.trim());
        const primary = parts[0] || 'Ubicación en Catacaos';
        const secondary = parts.slice(1, 3).join(', ') || 'Catacaos, Piura';

        remoteItems.push({
          id: `osm-${item.place_id}`,
          title: primary,
          subtitle: secondary,
          coords: { lat, lng },
        });
      }

      // Fusionar evitando duplicados por título
      const seenTitles = new Set<string>();
      const combined: AddressItem[] = [];

      for (const item of [...localMatches, ...remoteItems]) {
        const normTitle = normalize(item.title);
        if (!seenTitles.has(normTitle)) {
          seenTitles.add(normTitle);
          combined.push(item);
        }
      }

      return combined.slice(0, 6);
    }
  } catch {
    // Si falla la red, usar los resultados locales
  }

  return localMatches.slice(0, 6);
}
