import { useMemo, useState, type ReactNode } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { ApiError } from '@/api/client';
import type { DashboardReport, RiverLevel, SupplyKind } from '@/api/endpoints';
import { AppButton } from '@/components/AppButton';
import { Card } from '@/components/Card';
import { Chip } from '@/components/Chip';
import { EmptyState } from '@/components/EmptyState';
import { HeatMap } from '@/components/HeatMap';
import type { HeatData } from '@/components/heatMapHtml';
import { Screen } from '@/components/Screen';
import {
  useDashboard,
  useModerationQueue,
  usePublishAlert,
  usePublishRiverReading,
  usePublishSupplyPoint,
  useReviewContent,
} from '@/hooks/useData';
import { usePalette } from '@/hooks/usePalette';
import {
  REPORT_CATEGORIES,
  alertLevelColor,
  alertLevelLabel,
  contentReasonLabel,
  reportCategoryLabel,
  resourceLabel,
  riverLevelLabel,
  shelterCapacityText,
  waterLevelLabel,
} from '@/i18n/labels';
import { colors, fonts, radius, spacing } from '@/theme';
import type { AlertLevel, ResourceType } from '@/types';
import { CATACAOS_KNOWN_PLACES } from '@/utils/catacaosAddresses';
import { DEFAULT_CENTER, distanceMetersBetween, type Coords } from '@/utils/geo';

// Peso en el mapa de calor: lo que pone vidas en riesgo pesa más.
function peso(r: DashboardReport): number {
  if (r.category === 'sos' || r.category === 'persona_atrapada') return 1;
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
        label: `${s.name} · ${shelterCapacityText(s) ?? 'capacidad sin dato'}`,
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
    { label: 'Albergues abiertos', value: `${t.shelters_open}/${t.shelters_total}`, alert: t.shelters_total > 0 && t.shelters_open === 0 },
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
              {s.status === 'abierto' ? (s.occupancy != null ? `${s.occupancy}/${s.capacity ?? '?'}` : `${s.capacity ?? '?'} ${s.capacity_unit}`) : s.status}
            </Text>
          </View>
        ))}
      </Seccion>

      <PublicarAlerta />
      <RegistrarLecturaRio />
      <PublicarPuntoAcopio />
      <Moderacion />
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

// Campo numérico opcional: '' → null.
const num = (t: string) => (t.trim() && Number.isFinite(Number(t.replace(',', '.'))) ? Number(t.replace(',', '.')) : null);

function Campo(props: { value: string; onChangeText: (t: string) => void; placeholder: string; numeric?: boolean; max?: number }) {
  const p = usePalette();
  return (
    <TextInput
      value={props.value}
      onChangeText={props.onChangeText}
      keyboardType={props.numeric ? 'decimal-pad' : 'default'}
      maxLength={props.max ?? 140}
      placeholder={props.placeholder}
      placeholderTextColor={colors.gris}
      accessibilityLabel={props.placeholder}
      style={[styles.input, { borderColor: p.border, color: p.text }]}
    />
  );
}

// El comité copia aquí el aviso oficial de SENAMHI (con su enlace); naranja y roja avisan y mandan push.
function PublicarAlerta() {
  const publicar = usePublishAlert();
  const [nivel, setNivel] = useState<AlertLevel>('naranja');
  const [titulo, setTitulo] = useState('');
  const [horas, setHoras] = useState('24');
  const [pronostico, setPronostico] = useState('');
  const [observado, setObservado] = useState('');
  const [estacion, setEstacion] = useState('');
  const [url, setUrl] = useState('');

  const enviar = () =>
    publicar.mutate(
      {
        level: nivel,
        title: titulo.trim(),
        source: 'SENAMHI',
        source_url: url.trim() || null,
        valid_until: new Date(Date.now() + Math.max(1, Number(horas) || 24) * 3_600_000).toISOString(),
        forecast_mm: num(pronostico),
        observed_mm: num(observado),
        observed_station: estacion.trim() || null,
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
    <Seccion titulo="Publicar aviso SENAMHI">
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {(['amarillo', 'naranja', 'rojo'] as AlertLevel[]).map((l) => (
          <Chip key={l} label={alertLevelLabel[l]} selected={nivel === l} onPress={() => setNivel(l)} />
        ))}
      </View>
      <Campo value={titulo} onChangeText={setTitulo} placeholder="Título del aviso oficial" />
      <Campo value={url} onChangeText={setUrl} placeholder="Enlace al aviso en senamhi.gob.pe" max={300} />
      <Campo value={pronostico} onChangeText={setPronostico} placeholder="Pronóstico (mm, opcional)" numeric max={6} />
      <Campo value={observado} onChangeText={setObservado} placeholder="Lluvia observada (mm, opcional)" numeric max={6} />
      <Campo value={estacion} onChangeText={setEstacion} placeholder="Estación de la lluvia observada" max={80} />
      <Campo value={horas} onChangeText={setHoras} placeholder="Horas de vigencia" numeric max={3} />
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

// Lectura de un boletín de ANA / SENAMHI. Si el río pasa a naranja o rojo, avisa y manda push a toda la región.
function RegistrarLecturaRio() {
  const registrar = usePublishRiverReading();
  const [nombre, setNombre] = useState('Río Piura');
  const [kind, setKind] = useState<'rio' | 'quebrada'>('rio');
  const [estacion, setEstacion] = useState('');
  const [caudal, setCaudal] = useState('');
  const [umbralNaranja, setUmbralNaranja] = useState('');
  const [umbralRojo, setUmbralRojo] = useState('');
  const [nivel, setNivel] = useState<RiverLevel>('normal');
  const [fuente, setFuente] = useState('SENAMHI');
  const [url, setUrl] = useState('');

  const enviar = () =>
    registrar.mutate(
      {
        name: nombre.trim(),
        kind,
        station: estacion.trim() || null,
        flow_m3s: num(caudal),
        threshold_orange_m3s: num(umbralNaranja),
        threshold_red_m3s: num(umbralRojo),
        level: nivel,
        measured_at: new Date().toISOString(),
        source: fuente.trim(),
        source_url: url.trim() || null,
      },
      {
        onSuccess: (r) => Alert.alert('Lectura registrada', `${r.name}: ${riverLevelLabel[r.level]}. Push enviados: ${r.pushed}.`),
        onError: (e) => Alert.alert('No se pudo registrar', (e as Error).message),
      },
    );

  return (
    <Seccion titulo="Registrar río o quebrada (ANA / SENAMHI)">
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        <Chip label="Río" selected={kind === 'rio'} onPress={() => setKind('rio')} />
        <Chip label="Quebrada" selected={kind === 'quebrada'} onPress={() => setKind('quebrada')} />
      </View>
      <Campo value={nombre} onChangeText={setNombre} placeholder="Nombre (Río Chira, Quebrada ...)" max={80} />
      <Campo value={estacion} onChangeText={setEstacion} placeholder="Estación (opcional)" max={80} />
      <Campo value={caudal} onChangeText={setCaudal} placeholder="Caudal en m³/s (si el boletín lo da)" numeric max={9} />
      <Campo value={umbralNaranja} onChangeText={setUmbralNaranja} placeholder="Umbral naranja m³/s (opcional)" numeric max={9} />
      <Campo value={umbralRojo} onChangeText={setUmbralRojo} placeholder="Umbral rojo m³/s (opcional)" numeric max={9} />
      <Text style={styles.cuerpo}>Nivel declarado (si no hay caudal):</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {(['normal', 'amarillo', 'naranja', 'rojo'] as RiverLevel[]).map((l) => (
          <Chip key={l} label={riverLevelLabel[l]} selected={nivel === l} onPress={() => setNivel(l)} />
        ))}
      </View>
      <Campo value={fuente} onChangeText={setFuente} placeholder="Fuente oficial (ANA, SENAMHI...)" max={120} />
      <Campo value={url} onChangeText={setUrl} placeholder="Enlace al boletín" max={300} />
      <AppButton
        label={registrar.isPending ? 'Registrando…' : 'Registrar lectura'}
        icon="water-outline"
        disabled={nombre.trim().length < 3 || fuente.trim().length < 3 || registrar.isPending}
        onPress={enviar}
      />
    </Seccion>
  );
}

// Punto de entrega de agua o víveres (o de acopio). Se guarda en los celulares para verse sin señal.
function PublicarPuntoAcopio() {
  const publicar = usePublishSupplyPoint();
  const [kind, setKind] = useState<SupplyKind>('cisterna');
  const [nombre, setNombre] = useState('');
  const [direccion, setDireccion] = useState('');
  const [horario, setHorario] = useState('');
  const [lat, setLat] = useState('');
  const [lng, setLng] = useState('');
  const [fuente, setFuente] = useState('Municipalidad Distrital de Catacaos');
  const [url, setUrl] = useState('');

  const enviar = () =>
    publicar.mutate(
      {
        kind,
        name: nombre.trim(),
        address: direccion.trim(),
        schedule: horario.trim() || null,
        notes: null,
        lat: num(lat),
        lng: num(lng),
        source: fuente.trim(),
        source_url: url.trim() || null,
      },
      {
        onSuccess: () => {
          setNombre('');
          setDireccion('');
          Alert.alert('Punto publicado', 'Los vecinos lo verán y quedará guardado en sus celulares.');
        },
        onError: (e) => Alert.alert('No se pudo publicar', (e as Error).message),
      },
    );

  return (
    <Seccion titulo="Publicar agua, víveres o acopio">
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        <Chip label="Cisterna" selected={kind === 'cisterna'} onPress={() => setKind('cisterna')} />
        <Chip label="Víveres" selected={kind === 'viveres'} onPress={() => setKind('viveres')} />
        <Chip label="Acopio" selected={kind === 'acopio'} onPress={() => setKind('acopio')} />
      </View>
      <Campo value={nombre} onChangeText={setNombre} placeholder="Nombre (Cisterna Plaza de Armas)" max={120} />
      <Campo value={direccion} onChangeText={setDireccion} placeholder="Dirección exacta" max={200} />
      <Campo value={horario} onChangeText={setHorario} placeholder="Horario (Lun a sáb, 7:00 a 12:00)" max={120} />
      <Campo value={lat} onChangeText={setLat} placeholder="Latitud (opcional, ej. -5.26548)" numeric max={12} />
      <Campo value={lng} onChangeText={setLng} placeholder="Longitud (opcional, ej. -80.67608)" numeric max={12} />
      <Campo value={fuente} onChangeText={setFuente} placeholder="Fuente oficial" max={120} />
      <Campo value={url} onChangeText={setUrl} placeholder="Enlace al comunicado (opcional)" max={300} />
      <AppButton
        label={publicar.isPending ? 'Publicando…' : 'Publicar punto'}
        icon="basket-outline"
        disabled={nombre.trim().length < 3 || direccion.trim().length < 3 || fuente.trim().length < 3 || publicar.isPending}
        onPress={enviar}
      />
    </Seccion>
  );
}

// Contenido denunciado (grupos y mascotas). Con 3 denuncias ya está oculto; el comité decide.
function Moderacion() {
  const cola = useModerationQueue(true);
  const revisar = useReviewContent();
  if (!cola.data?.length) {
    return (
      <Seccion titulo="Moderación">
        <Text style={styles.cuerpo}>No hay contenido denunciado pendiente.</Text>
      </Seccion>
    );
  }
  return (
    <Seccion titulo={`Moderación (${cola.data.length})`}>
      {cola.data.map((it) => (
        <View key={it.target_id} style={styles.reporte}>
          <Text style={[styles.cuerpo, { fontFamily: fonts.bold }]}>
            {it.target_type === 'group_post' ? 'Mensaje de grupo' : 'Aviso de mascota'} · {it.reports} denuncias
            {it.hidden ? ' · OCULTO' : ''}
          </Text>
          <Text style={styles.cuerpo}>{it.reasons.map((r) => contentReasonLabel[r]).join(', ')}</Text>
          <Text style={[styles.cuerpo, { fontStyle: 'italic' }]} numberOfLines={4}>
            «{it.text}»
          </Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={{ flex: 1 }}>
              <AppButton label="Mantener" variant="secondary" disabled={revisar.isPending} onPress={() => revisar.mutate({ type: it.target_type, id: it.target_id, decision: 'mantener' })} />
            </View>
            <View style={{ flex: 1 }}>
              <AppButton label="Retirar" variant="danger" disabled={revisar.isPending} onPress={() => revisar.mutate({ type: it.target_type, id: it.target_id, decision: 'retirar' })} />
            </View>
          </View>
        </View>
      ))}
    </Seccion>
  );
}

const styles = StyleSheet.create({
  titulo: { fontSize: 26, fontFamily: fonts.display, marginBottom: 2 },
  seccion: { fontSize: 20, fontFamily: fonts.section, marginBottom: spacing.sm },
  cuerpo: { fontSize: 18, fontFamily: fonts.regular, lineHeight: 26 },
  filaEntre: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, paddingVertical: 3 },
  barra: { height: 6, borderRadius: 3 },
  kpis: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md },
  kpi: { flexGrow: 1, minWidth: 140, borderWidth: 1.5, borderRadius: radius.md, padding: 12, backgroundColor: colors.blanco },
  kpiValor: { fontSize: 28, fontFamily: fonts.bold, fontVariant: ['tabular-nums'] },
  kpiLabel: { fontSize: 16, fontFamily: fonts.medium },
  columnas: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  alerta: { borderRadius: radius.md, padding: 10, marginBottom: spacing.sm },
  alertaTexto: { fontFamily: fonts.bold, fontSize: 18 },
  reporte: { borderTopWidth: 1, paddingVertical: 8 },
  input: {
    borderWidth: 1.5,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: fonts.regular,
    fontSize: 18,
    backgroundColor: colors.blanco,
    marginTop: spacing.sm,
  },
});
