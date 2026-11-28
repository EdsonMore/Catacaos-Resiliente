import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { AppButton } from '@/components/AppButton';
import { Chip } from '@/components/Chip';
import { CrisisMap } from '@/components/CrisisMap';
import type { CrisisPoint } from '@/components/mapHtml';
import { Screen } from '@/components/Screen';
import { useMySavedLocation, useReports, useShelters } from '@/hooks/useData';
import { usePalette } from '@/hooks/usePalette';
import { reportCategoryLabel, shelterCapacityText, shelterStatusLabel, waterLevelLabel } from '@/i18n/labels';
import { colors, fonts, radius, spacing } from '@/theme';
import { DEFAULT_CENTER, distanceMetersBetween, serviceAreaAt, type Coords } from '@/utils/geo';
import { selectNetQuality, useAppStore } from '@/store/app-store';
import { timeAgo } from '@/utils/time';

// Mapa de crisis del vecino: reportes activos de su zona y albergues. El panel municipal tiene el mapa de calor.
export default function Mapa() {
  const p = usePalette();
  const reportes = useReports();
  const albergues = useShelters();
  const { data: guardada } = useMySavedLocation();
  const [verReportes, setVerReportes] = useState(true);
  const [verAlbergues, setVerAlbergues] = useState(true);
  const [seleccion, setSeleccion] = useState<string | null>(null);
  // Modo Lite: con señal débil, sin red o con poca batería no se descargan Leaflet ni los mosaicos
  // del mapa; se listan los puntos con distancia. El vecino puede forzar el mapa completo.
  const calidadRed = useAppStore(selectNetQuality);
  const ahorro = useAppStore((s) => s.batterySaver);
  const [forzarMapa, setForzarMapa] = useState(false);
  const lite = (calidadRed !== 'good' || ahorro) && !forzarMapa;

  const yo: Coords | null = guardada ? { lat: guardada.lat, lng: guardada.lng } : null;
  const center = (yo && serviceAreaAt(yo)?.center) || DEFAULT_CENTER;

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
    return lista;
  }, [reportes.data, albergues.data, verReportes, verAlbergues]);

  const reporte = seleccion?.startsWith('r:') ? reportes.data?.find((r) => `r:${r.id}` === seleccion) : undefined;
  const albergue = seleccion?.startsWith('a:') ? albergues.data?.find((a) => `a:${a.id}` === seleccion) : undefined;

  return (
    <Screen scroll={false} topInset={false}>
      <Text style={[styles.titulo, { color: p.text }]}>Mapa de la emergencia</Text>
      <View style={styles.filtros}>
        <Chip label={`Reportes (${reportes.data?.length ?? 0})`} selected={verReportes} onPress={() => setVerReportes((v) => !v)} />
        <Chip label={`Albergues (${albergues.data?.length ?? 0})`} selected={verAlbergues} onPress={() => setVerAlbergues((v) => !v)} />
      </View>

      {lite ? (
        <View style={styles.mapa}>
          <Text style={[styles.cuerpo, { color: p.muted, marginBottom: spacing.xs }]}>
            Modo Lite: lista de puntos{yo ? ' ordenada por distancia' : ''}, sin descargar el mapa.
          </Text>
          <FlatList
            data={[...puntos].sort(
              (a, b) =>
                (a.kind === 'emergencia' ? 0 : 1) - (b.kind === 'emergencia' ? 0 : 1) ||
                (yo ? distanceMetersBetween(yo, a) - distanceMetersBetween(yo, b) : 0),
            )}
            keyExtractor={(pt) => pt.id}
            initialNumToRender={12}
            renderItem={({ item: pt }) => {
              const metros = yo ? distanceMetersBetween(yo, pt) : null;
              return (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setSeleccion(pt.id)}
                  style={[styles.fila, { borderColor: seleccion === pt.id ? colors.azul : p.border }]}
                >
                  <View
                    style={[
                      styles.punto,
                      { backgroundColor: pt.kind === 'emergencia' ? colors.rojo : pt.open === false ? colors.gris : colors.verdeExito },
                    ]}
                  />
                  <Text style={[styles.filaTexto, { color: p.text }]} numberOfLines={1}>
                    {pt.label}
                  </Text>
                  {metros != null ? (
                    <Text style={[styles.cuerpo, { color: p.muted }]}>
                      {metros < 1000 ? `${metros} m` : `${(metros / 1000).toFixed(1)} km`}
                    </Text>
                  ) : null}
                </Pressable>
              );
            }}
          />
          {calidadRed !== 'offline' ? (
            <AppButton label="Cargar mapa completo (usa más datos)" variant="link" onPress={() => setForzarMapa(true)} />
          ) : null}
        </View>
      ) : (
        <View style={styles.mapa}>
          <CrisisMap
            center={center}
            points={puntos}
            selectedId={seleccion}
            userLocation={yo}
            onPointPress={(id) => setSeleccion(id)}
            onMapClear={() => setSeleccion(null)}
          />
        </View>
      )}

      {reporte ? (
        <View style={[styles.ficha, { borderColor: colors.rojo }]}>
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
      ) : (
        <View style={styles.leyenda}>
          <Ionicons name="information-circle-outline" size={16} color={p.muted} />
          <Text style={[styles.cuerpo, { color: p.muted, flex: 1 }]}>
            Rojo: reporte de emergencia (ubicación aproximada). Verde: albergue abierto. Toca un punto para ver más.
          </Text>
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  titulo: { fontSize: 24, fontFamily: fonts.section, marginBottom: spacing.xs },
  filtros: { flexDirection: 'row', flexWrap: 'wrap' },
  mapa: { flex: 1, borderRadius: radius.lg, overflow: 'hidden', marginBottom: spacing.sm },
  ficha: { borderWidth: 2, borderRadius: radius.md, padding: 12, gap: 4, backgroundColor: colors.blanco, marginBottom: spacing.sm },
  fichaTitulo: { fontSize: 20, fontFamily: fonts.bold },
  cuerpo: { fontSize: 18, fontFamily: fonts.regular, lineHeight: 26 },
  leyenda: { flexDirection: 'row', gap: 6, alignItems: 'center', marginBottom: spacing.sm },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 2, borderRadius: radius.md, padding: 12, marginBottom: 8, backgroundColor: colors.blanco },
  punto: { width: 16, height: 16, borderRadius: 8 },
  filaTexto: { flex: 1, fontFamily: fonts.semiBold, fontSize: 18 },
});
