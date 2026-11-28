import { useMemo, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { AppButton } from '@/components/AppButton';
import { Avatar } from '@/components/Avatar';
import { Chip } from '@/components/Chip';
import { CrisisMap } from '@/components/CrisisMap';
import type { CrisisPoint } from '@/components/mapHtml';
import { Screen } from '@/components/Screen';
import { useHealthCenters, useMySavedLocation, useReports, useShelters } from '@/hooks/useData';
import { usePalette } from '@/hooks/usePalette';
import type { HealthCenter } from '@/api/endpoints';
import { reportCategoryLabel, shelterCapacityText, shelterStatusLabel, waterLevelLabel } from '@/i18n/labels';
import { colors, fonts, radius, shadow, spacing } from '@/theme';
import { DEFAULT_CENTER, distanceMetersBetween, serviceAreaAt, type Coords } from '@/utils/geo';
import { comoLlegar, getRealPosition } from '@/utils/location';
import { selectNetQuality, useAppStore } from '@/store/app-store';
import { timeAgo } from '@/utils/time';

const AZUL_SALUD = '#1565C0';
const SALUD_LABEL: Record<HealthCenter['kind'], string> = { hospital: 'Hospital', centro: 'Centro de salud', posta: 'Posta de salud' };
const metrosTexto = (m: number) => (m < 1000 ? `${m} m` : `${(m / 1000).toFixed(1)} km`);

// Pestaña central: reportes de la zona, albergues y hospitales/postas (RENIPRESS). El panel municipal tiene el mapa de calor.
export default function Mapa() {
  const p = usePalette();
  const reportes = useReports();
  const albergues = useShelters();
  const { data: guardada } = useMySavedLocation();
  const [verReportes, setVerReportes] = useState(true);
  const [verAlbergues, setVerAlbergues] = useState(true);
  const [verSalud, setVerSalud] = useState(true);
  const [seleccion, setSeleccion] = useState<string | null>(null);
  const [gps, setGps] = useState<Coords | null>(null);
  const [buscandoGps, setBuscandoGps] = useState(false);
  const [verCercanos, setVerCercanos] = useState(false);
  // Modo Lite: con señal débil, sin red o con poca batería no se descargan Leaflet ni los mosaicos
  // del mapa; se listan los puntos con distancia. El vecino puede forzar el mapa completo.
  const calidadRed = useAppStore(selectNetQuality);
  const ahorro = useAppStore((s) => s.batterySaver);
  const [forzarMapa, setForzarMapa] = useState(false);
  const lite = (calidadRed !== 'good' || ahorro) && !forzarMapa;

  // Memorizado por coordenadas: un objeto nuevo en cada render haría que el mapa volviera a
  // centrarse en el vecino cada vez que toca un pin (CrisisMap reenvía la ubicación al cambiar).
  const gLat = gps?.lat ?? guardada?.lat;
  const gLng = gps?.lng ?? guardada?.lng;
  const yo: Coords | null = useMemo(() => (gLat != null && gLng != null ? { lat: gLat, lng: gLng } : null), [gLat, gLng]);
  const [focoUsuario, setFocoUsuario] = useState(0);
  const center = (yo && serviceAreaAt(yo)?.center) || DEFAULT_CENTER;
  const salud = useHealthCenters(yo ?? DEFAULT_CENTER);

  const puntos: CrisisPoint[] = useMemo(() => {
    const lista: CrisisPoint[] = [];
    if (verReportes) {
      for (const r of reportes.data ?? []) {
        if (!r.approxLat || !r.approxLng) continue;
        lista.push({ id: `r:${r.id}`, lat: r.approxLat, lng: r.approxLng, kind: 'emergencia', label: reportCategoryLabel[r.category] });
      }
    }
    if (verAlbergues) {
      for (const a of albergues.data ?? []) {
        lista.push({ id: `a:${a.id}`, lat: a.lat, lng: a.lng, kind: 'albergue', label: a.name, open: a.status === 'abierto' });
      }
    }
    if (verSalud) {
      for (const h of salud.data ?? []) {
        lista.push({ id: `h:${h.code}`, lat: h.lat, lng: h.lng, kind: 'salud', label: h.name });
      }
    }
    return lista;
  }, [reportes.data, albergues.data, salud.data, verReportes, verAlbergues, verSalud]);

  const reporte = seleccion?.startsWith('r:') ? reportes.data?.find((r) => `r:${r.id}` === seleccion) : undefined;
  const albergue = seleccion?.startsWith('a:') ? albergues.data?.find((a) => `a:${a.id}` === seleccion) : undefined;
  const centro = seleccion?.startsWith('h:') ? salud.data?.find((h) => `h:${h.code}` === seleccion) : undefined;

  // GPS real; si se niega o tarda, la ubicación guardada del perfil (o la Plaza de Armas).
  const buscarCercanos = async () => {
    setVerSalud(true);
    setVerCercanos(true);
    setSeleccion(null);
    setBuscandoGps(true);
    try {
      const pos = await getRealPosition();
      if (pos.status === 'granted') setGps({ lat: pos.lat, lng: pos.lng });
    } catch {
      // Sin GPS: se queda con la ubicación guardada.
    } finally {
      setBuscandoGps(false);
    }
  };

  // Botón "Mi ubicación": GPS real y centra el mapa. Sin permiso, centra en la ubicación guardada.
  const centrarEnMi = async () => {
    setBuscandoGps(true);
    try {
      const pos = await getRealPosition();
      if (pos.status === 'granted') {
        setGps({ lat: pos.lat, lng: pos.lng });
      } else {
        Alert.alert(
          'Sin permiso de ubicación',
          yo ? 'Te mostramos tu ubicación guardada. Activa el GPS para ver dónde estás ahora.' : 'Activa el GPS en los ajustes del celular.',
        );
        if (!yo) return;
      }
      setFocoUsuario((n) => n + 1);
    } catch {
      Alert.alert('No pudimos leer tu GPS', 'Sal a un lugar abierto e inténtalo otra vez.');
    } finally {
      setBuscandoGps(false);
    }
  };

  return (
    <Screen scroll={false}>
      <Text style={[styles.titulo, { color: p.text }]}>Mapa</Text>
      <View style={styles.filtros}>
        <Chip label={`Reportes (${reportes.data?.length ?? 0})`} selected={verReportes} onPress={() => setVerReportes((v) => !v)} />
        <Chip label={`Albergues (${albergues.data?.length ?? 0})`} selected={verAlbergues} onPress={() => setVerAlbergues((v) => !v)} />
        <Chip label={`Salud (${salud.data?.length ?? 0})`} selected={verSalud} onPress={() => setVerSalud((v) => !v)} />
      </View>

      <View style={styles.mapa}>
        {lite ? (
          <>
            <Text style={[styles.cuerpo, { color: p.muted, marginBottom: spacing.xs }]}>
              Modo Lite: lista de puntos{yo ? ' ordenada por distancia' : ''}, sin descargar el mapa.
            </Text>
            <FlatList
              // Sin señal lo primero es a dónde ir: salud y albergues por cercanía, luego los reportes.
              data={[...puntos].sort(
                (a, b) =>
                  (a.kind === 'emergencia' ? 1 : 0) - (b.kind === 'emergencia' ? 1 : 0) ||
                  (yo ? distanceMetersBetween(yo, a) - distanceMetersBetween(yo, b) : 0),
              )}
              // Espacio para que los botones flotantes no tapen las últimas filas.
              contentContainerStyle={{ paddingBottom: 140 }}
              keyExtractor={(pt) => pt.id}
              initialNumToRender={12}
              renderItem={({ item: pt }) => (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setSeleccion(pt.id)}
                  style={[styles.fila, { borderColor: seleccion === pt.id ? colors.azul : p.border }]}
                >
                  <View
                    style={[
                      styles.punto,
                      {
                        backgroundColor:
                          pt.kind === 'emergencia' ? colors.rojo : pt.kind === 'salud' ? AZUL_SALUD : pt.open === false ? colors.gris : colors.verdeExito,
                      },
                    ]}
                  />
                  <Text style={[styles.filaTexto, { color: p.text }]} numberOfLines={1}>
                    {pt.label}
                  </Text>
                  {yo ? <Text style={[styles.cuerpo, { color: p.muted }]}>{metrosTexto(distanceMetersBetween(yo, pt))}</Text> : null}
                </Pressable>
              )}
            />
            {calidadRed !== 'offline' ? (
              <AppButton label="Cargar mapa completo (usa más datos)" variant="link" onPress={() => setForzarMapa(true)} />
            ) : null}
          </>
        ) : (
          <CrisisMap
            center={center}
            points={puntos}
            selectedId={seleccion}
            userLocation={yo}
            userFocusTrigger={focoUsuario}
            onPointPress={(id) => {
              setVerCercanos(false);
              setSeleccion(id);
            }}
            onMapClear={() => setSeleccion(null)}
          />
        )}
        <View style={[styles.fabs, lite && { bottom: 72 }]} pointerEvents="box-none">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Ver centros de salud cercanos"
            onPress={buscarCercanos}
            style={({ pressed }) => [styles.fab, styles.fabSalud, pressed && { opacity: 0.85 }]}
          >
            <Ionicons name="medkit" size={24} color={AZUL_SALUD} />
            <Text style={[styles.fabTexto, { color: AZUL_SALUD }]}>Salud cerca</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Reportar una emergencia"
            onPress={() => router.push('/reportar')}
            style={({ pressed }) => [styles.fab, pressed && { opacity: 0.85 }]}
          >
            <Ionicons name="add" size={26} color={colors.blanco} />
            <Text style={styles.fabTexto}>Reportar</Text>
          </Pressable>
        </View>
        {lite ? null : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Centrar el mapa en mi ubicación"
            onPress={centrarEnMi}
            disabled={buscandoGps}
            style={({ pressed }) => [styles.ubicarme, pressed && { opacity: 0.85 }]}
          >
            {buscandoGps ? <ActivityIndicator color={colors.azul} /> : <Ionicons name="locate" size={28} color={colors.azul} />}
          </Pressable>
        )}
      </View>

      {reporte ? (
        <View style={[styles.ficha, { borderColor: colors.rojo }]}>
          <View style={styles.autor}>
            <Avatar name={reporte.reporterName} url={reporte.reporterAvatarUrl} size={36} />
            <Text style={[styles.filaTexto, { color: p.text }]} numberOfLines={1}>
              {reporte.reporterName ?? 'Vecino anónimo'}
            </Text>
          </View>
          <Text style={[styles.fichaTitulo, { color: colors.rojo }]}>
            {reportCategoryLabel[reporte.category]}
            {reporte.waterLevel ? ` · agua ${waterLevelLabel[reporte.waterLevel].toLowerCase()}` : ''}
          </Text>
          <Text style={[styles.cuerpo, { color: p.body }]} numberOfLines={3}>
            {reporte.description}
          </Text>
          <Text style={[styles.cuerpo, { color: p.muted }]}>
            {timeAgo(reporte.reportedAt)} ·{' '}
            {reporte.responders.length ? `${reporte.responders.length} voluntarios en camino` : 'Nadie acude todavía'}
          </Text>
          <AppButton label="Ver y ayudar" variant="danger" icon="hand-left-outline" onPress={() => router.push('/emergencia')} />
        </View>
      ) : albergue ? (
        <View style={[styles.ficha, { borderColor: colors.verdeExito }]}>
          <Text style={[styles.fichaTitulo, { color: p.text }]}>{albergue.name}</Text>
          <Text style={[styles.cuerpo, { color: p.muted }]}>
            {shelterStatusLabel[albergue.status]}
            {shelterCapacityText(albergue) ? ` · ${shelterCapacityText(albergue)}` : ''}
          </Text>
          <AppButton label="Cómo llegar" variant="primary" icon="walk-outline" onPress={() => router.push('/albergues')} />
        </View>
      ) : centro ? (
        <View style={[styles.ficha, { borderColor: AZUL_SALUD }]}>
          <Text style={[styles.fichaTitulo, { color: p.text }]} numberOfLines={2}>
            {centro.name}
          </Text>
          <Text style={[styles.cuerpo, { color: p.muted }]}>
            {SALUD_LABEL[centro.kind]}
            {centro.category ? ` ${centro.category}` : ''} · a {metrosTexto(centro.distance_m)}
            {centro.schedule ? ` · ${centro.schedule}` : ''}
          </Text>
          <View style={styles.botones}>
            {centro.phone ? (
              <View style={{ flex: 1 }}>
                <AppButton label="Llamar" variant="secondary" icon="call-outline" onPress={() => Linking.openURL(`tel:${centro.phone}`)} />
              </View>
            ) : null}
            <View style={{ flex: 1 }}>
              <AppButton label="Cómo llegar" variant="primary" icon="walk-outline" onPress={() => comoLlegar(centro)} />
            </View>
          </View>
        </View>
      ) : verCercanos ? (
        <View style={[styles.ficha, { borderColor: AZUL_SALUD }]}>
          <View style={styles.cercanosHeader}>
            <Text style={[styles.fichaTitulo, { color: p.text, flex: 1 }]}>Salud a menos de 5 km</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Cerrar lista" onPress={() => setVerCercanos(false)} hitSlop={12}>
              <Ionicons name="close" size={26} color={p.muted} />
            </Pressable>
          </View>
          {buscandoGps || salud.isLoading ? (
            <ActivityIndicator color={AZUL_SALUD} />
          ) : salud.data?.length ? (
            salud.data.slice(0, 4).map((h) => (
              <Pressable key={h.code} accessibilityRole="button" onPress={() => setSeleccion(`h:${h.code}`)} style={styles.cercano}>
                <Ionicons name="medkit" size={20} color={AZUL_SALUD} />
                <Text style={[styles.filaTexto, { color: p.text }]} numberOfLines={1}>
                  {h.name}
                </Text>
                <Text style={[styles.cuerpo, { color: p.muted }]}>{metrosTexto(h.distance_m)}</Text>
              </Pressable>
            ))
          ) : (
            <Text style={[styles.cuerpo, { color: p.muted }]}>
              {salud.isError ? 'No se pudo cargar la lista. Revisa tu señal.' : 'No hay establecimientos registrados a menos de 5 km.'}
            </Text>
          )}
          <Text style={[styles.fuente, { color: p.muted }]}>
            {gps ? 'Desde tu GPS' : yo ? 'Desde tu ubicación guardada' : 'Desde la Plaza de Armas'} · Fuente: RENIPRESS (SUSALUD/MINSA)
          </Text>
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  titulo: { fontSize: 26, fontFamily: fonts.section, marginBottom: spacing.xs, marginRight: 60 },
  filtros: { flexDirection: 'row', flexWrap: 'wrap' },
  mapa: { flex: 1, borderRadius: radius.lg, overflow: 'hidden', marginBottom: spacing.sm },
  ficha: { borderWidth: 2, borderRadius: radius.md, padding: 12, gap: 6, backgroundColor: colors.blanco, marginBottom: spacing.sm },
  fichaTitulo: { fontSize: 20, fontFamily: fonts.bold },
  cuerpo: { fontSize: 18, fontFamily: fonts.regular, lineHeight: 26 },
  fuente: { fontSize: 15, fontFamily: fonts.regular },
  botones: { flexDirection: 'row', gap: 8 },
  autor: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  cercanosHeader: { flexDirection: 'row', alignItems: 'center' },
  cercano: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 2, borderRadius: radius.md, padding: 12, marginBottom: 8, backgroundColor: colors.blanco },
  punto: { width: 16, height: 16, borderRadius: 8 },
  filaTexto: { flex: 1, fontFamily: fonts.semiBold, fontSize: 18 },
  // Acciones abajo a la izquierda; la derecha queda para el zoom de Leaflet y "Mi ubicación".
  fabs: { position: 'absolute', left: 12, bottom: 12, alignItems: 'flex-start', gap: 12 },
  // Justo encima del zoom (2 botones de 44 px + margen + atribución ≈ 125 px desde abajo).
  ubicarme: {
    position: 'absolute',
    right: 10,
    bottom: 136,
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.blanco,
    borderWidth: 2,
    borderColor: colors.azul,
    ...shadow,
    elevation: 8,
  },
  fab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 56,
    paddingHorizontal: 18,
    borderRadius: radius.pill,
    backgroundColor: colors.rojo,
    ...shadow,
    elevation: 8,
  },
  fabSalud: { backgroundColor: colors.blanco, borderWidth: 2, borderColor: AZUL_SALUD },
  fabTexto: { fontFamily: fonts.bold, fontSize: 18, color: colors.blanco },
});
