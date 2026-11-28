import { useMemo, useState, type ReactNode } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { ApiError } from '@/api/client';
import type { DashboardReport } from '@/api/endpoints';
import { AppButton } from '@/components/AppButton';
import { Card } from '@/components/Card';
import { Chip } from '@/components/Chip';
import { EmptyState } from '@/components/EmptyState';
import { HeatMap } from '@/components/HeatMap';
import type { HeatData } from '@/components/heatMapHtml';
import { Screen } from '@/components/Screen';
import { useDashboard, usePublishAlert } from '@/hooks/useData';
import { usePalette } from '@/hooks/usePalette';
import {
  REPORT_CATEGORIES,
  alertLevelColor,
  alertLevelLabel,
  reportCategoryLabel,
  resourceLabel,
  waterLevelLabel,
} from '@/i18n/labels';
import { colors, fonts, radius, spacing } from '@/theme';
import type { AlertLevel, ResourceType } from '@/types';
import { CATACAOS_KNOWN_PLACES } from '@/utils/catacaosAddresses';
import { DEFAULT_CENTER, distanceMetersBetween, type Coords } from '@/utils/geo';

// Peso en el mapa de calor: lo que pone vidas en riesgo pesa más.
function peso(r: DashboardReport): number {
  if (r.category === 'persona_atrapada') return 1;
  if (r.category === 'vivienda_riesgo') return 0.85;
  if (r.category === 'calle_inundada') return r.water_level === 'cintura' || r.water_level === 'pecho' ? 0.7 : 0.45;
  return 0.4;
}

const PLACES_WITH_COORDS = CATACAOS_KNOWN_PLACES.filter((p) => p.coords);

// Nombre del centro poblado o vía conocida más cercana, para que la zona crítica se entienda sin mapa.
function lugarCercano(c: Coords): string {
  let mejor = { title: `${c.lat.toFixed(3)}, ${c.lng.toFixed(3)}`, m: 1500 };
  for (const p of PLACES_WITH_COORDS) {
    const m = distanceMetersBetween(c, p.coords!);
    if (m < mejor.m) mejor = { title: p.title, m };
  }
  return mejor.title;
}

const minutosDesde = (iso: string) => Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60_000));

export default function Panel() {
  const p = usePalette();
  const { width } = useWindowDimensions();
  const ancho = width >= 980;
  const panel = useDashboard();
  const d = panel.data;

  const heat: HeatData = useMemo(
    () => ({
      points: (d?.reports ?? [])
        .filter((r) => r.lat != null && r.lng != null)
        .map((r) => ({
          lat: r.lat!,
          lng: r.lng!,
          weight: peso(r),
          label: `${reportCategoryLabel[r.category]} · hace ${minutosDesde(r.reported_at)} min · ${r.responders_count} voluntarios`,
        })),
      shelters: (d?.shelters ?? []).map((s) => ({
        lat: s.lat,
        lng: s.lng,
        open: s.status === 'abierto',
        label: `${s.name} · ${s.occupancy}/${s.capacity ?? '?'}`,
      })),
    }),
    [d],
  );

  if (panel.isLoading) return <ActivityIndicator color={p.primary} style={{ marginTop: spacing.xl }} />;
  if (panel.error || !d) {
    const prohibido = panel.error instanceof ApiError && panel.error.status === 403;
    return (
      <Screen topInset={false}>
        <EmptyState
          icon={prohibido ? 'lock-closed-outline' : 'cloud-offline-outline'}
          title={prohibido ? 'Solo para el comité de emergencia' : 'No se pudo cargar el panel'}
          message={prohibido ? 'Pide a un administrador que active tu rol de emergencia.' : (panel.error as Error)?.message ?? ''}
        />
      </Screen>
    );
  }

  const t = d.totals;
  const criticos = d.reports
    .filter((r) => r.responders_count === 0)
    .sort((a, b) => REPORT_CATEGORIES.indexOf(a.category) - REPORT_CATEGORIES.indexOf(b.category) || a.reported_at.localeCompare(b.reported_at))
    .slice(0, 10);
  const maxCat = Math.max(1, ...Object.values(t.by_category).map((n) => n ?? 0));

  const kpis = [
    { label: 'Reportes activos', value: t.active, alert: false },
    { label: 'Sin atender', value: t.unattended, alert: t.unattended > 0 },
    { label: 'Escalados', value: t.escalated, alert: t.escalated > 0 },
    { label: 'Voluntarios en camino', value: t.responders_on_the_way, alert: false },
    { label: 'Ocupación de albergues', value: `${t.shelter_occupancy}/${t.shelter_capacity}`, alert: t.shelter_capacity > 0 && t.shelter_occupancy / t.shelter_capacity >= 0.9 },
  ];

  const lateral = (
    <>
      <Seccion titulo="Zonas con más alertas">
        {d.hotspots.length ? (
          d.hotspots.map((h) => (
            <View key={`${h.lat},${h.lng}`} style={styles.filaEntre}>
              <Text style={[styles.cuerpo, { color: p.text, flex: 1 }]}>{lugarCercano(h)}</Text>
              <Text style={[styles.cuerpo, { color: h.critical ? colors.rojo : p.muted, fontFamily: fonts.bold }]}>
                {h.count} {h.critical ? `(${h.critical} críticos)` : ''}
              </Text>
            </View>
          ))
        ) : (
          <Text style={[styles.cuerpo, { color: p.muted }]}>Sin reportes con ubicación.</Text>
        )}
      </Seccion>

      <Seccion titulo="Por tipo de emergencia">
        {REPORT_CATEGORIES.filter((c) => t.by_category[c]).map((c) => (
          <View key={c} style={{ marginBottom: 6 }}>
            <View style={styles.filaEntre}>
              <Text style={[styles.cuerpo, { color: p.text }]}>{reportCategoryLabel[c]}</Text>
              <Text style={[styles.cuerpo, { color: p.text, fontFamily: fonts.bold }]}>{t.by_category[c]}</Text>
            </View>
            <View style={[styles.barra, { backgroundColor: colors.grisBorde }]}>
              <View style={[styles.barra, { width: `${((t.by_category[c] ?? 0) / maxCat) * 100}%`, backgroundColor: colors.rojo }]} />
            </View>
          </View>
        ))}
      </Seccion>

      <Seccion titulo="Recursos críticos (pedidos / ofrecidos)">
        {Object.keys(d.resources).length ? (
          (Object.entries(d.resources) as [ResourceType, { pedido: number; oferta: number }][]).map(([r, v]) => (
            <View key={r} style={styles.filaEntre}>
              <Text style={[styles.cuerpo, { color: p.text }]}>{resourceLabel[r] ?? r}</Text>
              <Text style={[styles.cuerpo, { color: v.pedido > v.oferta ? colors.rojo : colors.verdeExito, fontFamily: fonts.bold }]}>
                {v.pedido} / {v.oferta}
              </Text>
            </View>
          ))
        ) : (
          <Text style={[styles.cuerpo, { color: p.muted }]}>Sin pedidos ni ofertas abiertas.</Text>
        )}
      </Seccion>

      <Seccion titulo="Albergues">
        {d.shelters.map((s) => (
          <View key={s.id} style={styles.filaEntre}>
            <Text style={[styles.cuerpo, { color: p.text, flex: 1 }]} numberOfLines={1}>
              {s.name}
            </Text>
            <Text style={[styles.cuerpo, { color: s.status === 'abierto' ? p.muted : colors.rojo }]}>
              {s.status === 'abierto' ? `${s.occupancy}/${s.capacity ?? '?'}` : s.status}
            </Text>
          </View>
        ))}
      </Seccion>

      <PublicarAlerta />
    </>
  );

  return (
    <Screen topInset={false} contentStyle={ancho ? { maxWidth: 1400, width: '100%', alignSelf: 'center' } : undefined}>
      <Text style={[styles.titulo, { color: p.text }]}>Panel municipal de emergencias</Text>
      <Text style={[styles.cuerpo, { color: p.muted, marginBottom: spacing.sm }]}>
        {d.scope === 'region' ? `Toda la región · ${d.zones.map((z) => z.name).join(', ')}` : 'Tu zona'} · actualizado{' '}
        {new Date(d.generated_at).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' })} · se refresca cada 15 s
      </Text>

      {d.alerts.map((a) => (
        <View key={a.id} style={[styles.alerta, { backgroundColor: alertLevelColor[a.level].bg }]}>
          <Text style={[styles.alertaTexto, { color: alertLevelColor[a.level].fg }]}>
            {alertLevelLabel[a.level].toUpperCase()} · {a.source}: {a.title}
          </Text>
        </View>
      ))}

      <View style={styles.kpis}>
        {kpis.map((k) => (
          <View key={k.label} style={[styles.kpi, { borderColor: k.alert ? colors.rojo : p.border }]}>
            <Text style={[styles.kpiValor, { color: k.alert ? colors.rojo : p.text }]}>{k.value}</Text>
            <Text style={[styles.kpiLabel, { color: p.muted }]}>{k.label}</Text>
          </View>
        ))}
      </View>

      <View style={ancho ? styles.columnas : undefined}>
        <View style={ancho ? { flex: 2 } : undefined}>
          <HeatMap center={DEFAULT_CENTER} data={heat} height={ancho ? 560 : 380} />
          <Seccion titulo={`Sin voluntarios, lo más grave primero (${t.unattended})`}>
            {criticos.length ? (
              criticos.map((r) => (
                <View key={r.id} style={[styles.reporte, { borderColor: p.border }]}>
                  <Text style={[styles.cuerpo, { color: colors.rojo, fontFamily: fonts.bold }]}>
                    {reportCategoryLabel[r.category]}
                    {r.water_level ? ` · ${waterLevelLabel[r.water_level].toLowerCase()}` : ''} · hace {minutosDesde(r.reported_at)} min
                    {r.escalated_at ? ' · ESCALADO' : ''}
                  </Text>
                  <Text style={[styles.cuerpo, { color: p.body }]} numberOfLines={2}>
                    {r.description}
                    {r.lat != null && r.lng != null ? ` — cerca de ${lugarCercano({ lat: r.lat, lng: r.lng })}` : ''}
                  </Text>
                </View>
              ))
            ) : (
              <Text style={[styles.cuerpo, { color: colors.verdeExito }]}>Todos los reportes tienen voluntarios.</Text>
            )}
          </Seccion>
        </View>
        <View style={ancho ? { flex: 1 } : undefined}>{lateral}</View>
      </View>
    </Screen>
  );
}

function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  const p = usePalette();
  return (
    <Card>
      <Text style={[styles.seccion, { color: p.text }]}>{titulo}</Text>
      {children}
    </Card>
  );
}

// El comité copia aquí el aviso oficial de SENAMHI; naranja y roja avisan y mandan push a la zona.
function PublicarAlerta() {
  const p = usePalette();
  const publicar = usePublishAlert();
  const [nivel, setNivel] = useState<AlertLevel>('naranja');
  const [titulo, setTitulo] = useState('');
  const [horas, setHoras] = useState('24');

  const enviar = () =>
    publicar.mutate(
      {
        level: nivel,
        title: titulo.trim(),
        source: 'SENAMHI',
        valid_until: new Date(Date.now() + Math.max(1, Number(horas) || 24) * 3_600_000).toISOString(),
      },
      {
        onSuccess: (a) => {
          setTitulo('');
          Alert.alert('Alerta publicada', `Se avisó a la zona. Push enviados: ${a.pushed}.`);
        },
        onError: (e) => Alert.alert('No se pudo publicar', (e as Error).message),
      },
    );

  return (
    <Seccion titulo="Publicar alerta SENAMHI">
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {(['amarillo', 'naranja', 'rojo'] as AlertLevel[]).map((l) => (
          <Chip key={l} label={alertLevelLabel[l]} selected={nivel === l} onPress={() => setNivel(l)} />
        ))}
      </View>
      <TextInput
        value={titulo}
        onChangeText={setTitulo}
        maxLength={140}
        placeholder="Ej: Lluvias de fuerte intensidad en Catacaos"
        placeholderTextColor={colors.gris}
        style={[styles.input, { borderColor: p.border, color: p.text }]}
      />
      <TextInput
        value={horas}
        onChangeText={setHoras}
        keyboardType="number-pad"
        maxLength={3}
        placeholder="Horas de vigencia"
        placeholderTextColor={colors.gris}
        style={[styles.input, { borderColor: p.border, color: p.text }]}
      />
      <AppButton
        label={publicar.isPending ? 'Publicando…' : 'Publicar y avisar a la zona'}
        variant="danger"
        icon="megaphone-outline"
        disabled={titulo.trim().length < 5 || publicar.isPending}
        onPress={enviar}
      />
    </Seccion>
  );
}

const styles = StyleSheet.create({
  titulo: { fontSize: 24, fontFamily: fonts.display, marginBottom: 2 },
  seccion: { fontSize: 17, fontFamily: fonts.section, marginBottom: spacing.sm },
  cuerpo: { fontSize: 14, fontFamily: fonts.regular, lineHeight: 20 },
  filaEntre: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, paddingVertical: 3 },
  barra: { height: 6, borderRadius: 3 },
  kpis: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md },
  kpi: { flexGrow: 1, minWidth: 140, borderWidth: 1.5, borderRadius: radius.md, padding: 12, backgroundColor: colors.blanco },
  kpiValor: { fontSize: 28, fontFamily: fonts.bold, fontVariant: ['tabular-nums'] },
  kpiLabel: { fontSize: 13, fontFamily: fonts.medium },
  columnas: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  alerta: { borderRadius: radius.md, padding: 10, marginBottom: spacing.sm },
  alertaTexto: { fontFamily: fonts.bold, fontSize: 14 },
  reporte: { borderTopWidth: 1, paddingVertical: 8 },
  input: {
    borderWidth: 1.5,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: fonts.regular,
    fontSize: 15,
    backgroundColor: colors.blanco,
    marginTop: spacing.sm,
  },
});
