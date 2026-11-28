import { Ionicons } from '@expo/vector-icons';
import { Alert, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Screen } from '@/components/Screen';
import { SectionHeader } from '@/components/SectionHeader';
import { StatusBanner } from '@/components/StatusBanner';
import { Wordmark } from '@/components/Wordmark';
import { usePalette } from '@/hooks/usePalette';
import { useReports, useRivers, useShelters, useUnreadNotificationCount, useZones } from '@/hooks/useData';
import type { IconName } from '@/i18n/icons';
import { REPORT_CATEGORIES, reportCategoryIcon, reportCategoryLabel, riverLevelColor, riverLevelLabel } from '@/i18n/labels';
import { selectEmergencyActive, useAppStore } from '@/store/app-store';
import { colors, fonts, radius, shadow, spacing } from '@/theme';
import { timeAgo } from '@/utils/time';

type Tile = { title: string; desc: string; icon: IconName; onPress: () => void; tone?: 'normal' | 'alerta' };

const EMERGENCY_PHONES = [
  { label: 'Policía', phone: '105' },
  { label: 'Bomberos', phone: '116' },
  { label: 'SAMU', phone: '106' },
];

const TILES: Tile[] = [
  { title: 'Reportar emergencia', desc: 'Inundación, casa en riesgo, persona atrapada', icon: 'alert-circle-outline', onPress: () => router.push('/reportar'), tone: 'alerta' },
  { title: 'Albergues', desc: 'Puntos seguros más cercanos', icon: 'home-outline', onPress: () => router.push('/albergues') },
  { title: 'Ayudar a un vecino', desc: 'Reportes activos de tu zona', icon: 'hand-left-outline', onPress: () => router.push('/emergencia') },
  { title: 'Recursos críticos', desc: 'Pide u ofrece agua, medicinas, transporte', icon: 'water-outline', onPress: () => router.push('/recursos') },
];

function llamar(phone: string) {
  Linking.openURL(`tel:${phone}`).catch(() => Alert.alert('No se pudo llamar', `Marca manualmente: ${phone}`));
}

function ActionTile({ title, desc, icon, onPress, tone = 'normal' }: Tile) {
  const p = usePalette();
  const alerta = tone === 'alerta';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${desc}`}
      onPress={onPress}
      style={({ pressed }) => [styles.tile, pressed && { opacity: 0.9, transform: [{ scale: 0.98 }] }]}
    >
      <View style={[styles.tileIcon, { backgroundColor: alerta ? colors.rojoSuave : p.highlight }]}>
        <Ionicons name={icon} size={26} color={alerta ? colors.rojo : p.text} />
      </View>
      <Text style={[styles.tileTitle, { color: alerta ? colors.rojo : p.text }]}>{title}</Text>
      <Text style={[styles.tileDesc, { color: p.muted }]}>{desc}</Text>
    </Pressable>
  );
}

export default function Inicio() {
  const p = usePalette();
  const emergency = useAppStore(selectEmergencyActive);
  const emergencyReason = useAppStore((s) => s.emergencyReason);
  const offline = !useAppStore((s) => s.isOnline);
  const zoneId = useAppStore((s) => s.zoneId);
  const firstName = useAppStore((s) => s.userFullName)?.trim().split(' ')[0];
  const { data: zonas = [] } = useZones();
  const { data: reportes = [] } = useReports();
  const { data: albergues = [] } = useShelters();
  const { data: unread } = useUnreadNotificationCount();
  const { data: rios = [] } = useRivers();
  const zona = zonas.find((z) => z.id === zoneId)?.name;

  const sinAtender = reportes.filter((r) => r.responders.length === 0).length;
  const alberguesAbiertos = albergues.filter((a) => a.status === 'abierto').length;
  const urgentes = [...reportes]
    .sort(
      (a, b) =>
        REPORT_CATEGORIES.indexOf(a.category) - REPORT_CATEGORIES.indexOf(b.category) ||
        b.reportedAt.localeCompare(a.reportedAt),
    )
    .slice(0, 3);

  return (
    <Screen>
      <View style={[styles.header, { marginRight: 60 }]}>
        <View style={{ flex: 1 }}>
          <Wordmark size={22} />
          <Text style={[styles.hola, { color: p.text }]}>Hola, {firstName || 'vecino'}</Text>
          {zona ? (
            <View style={styles.zonaRow}>
              <Ionicons name="location-outline" size={15} color={p.muted} />
              <Text style={[styles.zona, { color: p.muted }]}>{zona}, Piura</Text>
            </View>
          ) : null}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={unread ? `Avisos, ${unread} sin leer` : 'Avisos'}
          onPress={() => router.push('/avisos')}
          style={({ pressed }) => [styles.bell, pressed && { opacity: 0.85 }]}
        >
          <Ionicons name="notifications-outline" size={24} color={p.text} />
          {unread && unread > 0 ? (
            <View style={styles.bellBadge}>
              <Text style={styles.bellBadgeText}>{unread > 9 ? '9+' : unread}</Text>
            </View>
          ) : null}
        </Pressable>
      </View>

      <StatusBanner variant="offline" visible={offline} />

      <View style={[styles.hero, { backgroundColor: emergency ? colors.rojo : colors.azul }]}>
        <View style={styles.heroBlob} />
        <Text style={styles.heroKicker}>{emergency ? 'Modo Catacaos · emergencia activa' : 'Temporada de lluvias'}</Text>
        <Text style={styles.heroTitle}>
          {emergency ? emergencyReason || 'Tu zona necesita apoyo' : 'Prepárate: ubica tu albergue y ten tu mochila lista'}
        </Text>
        <Text style={styles.heroText}>Si es urgente, llama directo a las líneas de emergencia:</Text>
        <View style={styles.callRow}>
          {EMERGENCY_PHONES.map((e) => (
            <Pressable
              key={e.phone}
              accessibilityRole="button"
              accessibilityLabel={`Llamar a ${e.label}, ${e.phone}`}
              onPress={() => llamar(e.phone)}
              style={({ pressed }) => [styles.callPill, pressed && { opacity: 0.85 }]}
            >
              <Ionicons name="call" size={16} color={colors.rojo} />
              <Text style={styles.callText}>{e.phone}</Text>
              <Text style={styles.callLabel}>{e.label}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      <View style={[styles.pulseStrip, { borderColor: p.border }]}>
        <Pressable accessibilityRole="button" style={styles.pulseMetric} onPress={() => router.push('/emergencia')}>
          <Text style={[styles.pulseValue, { color: colors.rojo }]}>{reportes.length}</Text>
          <Text style={[styles.pulseLabel, { color: p.muted }]}>Reportes activos</Text>
        </Pressable>
        <View style={styles.pulseDivider} />
        <Pressable accessibilityRole="button" style={styles.pulseMetric} onPress={() => router.push('/emergencia')}>
          <Text style={[styles.pulseValue, { color: sinAtender ? colors.rojo : colors.verdeExito }]}>{sinAtender}</Text>
          <Text style={[styles.pulseLabel, { color: p.muted }]}>Sin atender</Text>
        </Pressable>
        <View style={styles.pulseDivider} />
        <Pressable accessibilityRole="button" style={styles.pulseMetric} onPress={() => router.push('/albergues')}>
          <Text style={[styles.pulseValue, { color: colors.verdeExito }]}>{alberguesAbiertos}</Text>
          <Text style={[styles.pulseLabel, { color: p.muted }]}>Albergues abiertos</Text>
        </Pressable>
      </View>

      {rios.length ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Ver estado de ríos y quebradas"
          onPress={() => router.push('/rios')}
          style={[styles.rios, { borderColor: p.border }]}
        >
          <View style={styles.riosHeader}>
            <Ionicons name="water" size={24} color={colors.azul} />
            <Text style={[styles.riosTitulo, { color: p.text }]}>Ríos y quebradas</Text>
            <Ionicons name="chevron-forward" size={22} color={p.muted} />
          </View>
          {rios.slice(0, 3).map((r) => (
            <View key={r.id} style={styles.rioFila}>
              <Text style={[styles.rioNombre, { color: p.text }]} numberOfLines={1}>
                {r.name}
              </Text>
              <View style={[styles.rioNivel, { backgroundColor: riverLevelColor[r.level].bg }]}>
                <Text style={[styles.rioNivelTexto, { color: riverLevelColor[r.level].fg }]}>{riverLevelLabel[r.level]}</Text>
              </View>
            </View>
          ))}
        </Pressable>
      ) : null}

      <View style={[styles.grid, { marginTop: spacing.lg }]}>
        {TILES.map((t) => (
          <ActionTile key={t.title} {...t} />
        ))}
      </View>

      {urgentes.length ? (
        <>
          <SectionHeader title="Lo más urgente en tu zona" actionLabel="Ver todos" onAction={() => router.push('/emergencia')} />
          {urgentes.map((r) => (
            <Pressable
              key={r.id}
              accessibilityRole="button"
              onPress={() => router.push('/emergencia')}
              style={[styles.reporte, { borderColor: p.border }]}
            >
              <Ionicons name={reportCategoryIcon[r.category]} size={22} color={colors.rojo} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.reporteTitulo, { color: p.text }]}>{reportCategoryLabel[r.category]}</Text>
                <Text style={[styles.tileDesc, { color: p.muted }]} numberOfLines={1}>
                  {timeAgo(r.reportedAt)} · {r.responders.length ? `${r.responders.length} acuden` : 'nadie acude aún'}
                </Text>
              </View>
            </Pressable>
          ))}
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: spacing.md, minHeight: 56 },
  bell: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.blanco,
    ...shadow,
  },
  bellBadge: {
    position: 'absolute',
    top: 2,
    right: 2,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.rojo,
  },
  bellBadgeText: { fontFamily: fonts.bold, fontSize: 15, color: colors.blanco },
  hola: { fontFamily: fonts.section, fontSize: 26, marginTop: spacing.sm },
  zonaRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  zona: { fontFamily: fonts.medium, fontSize: 18 },

  hero: { borderRadius: radius.xl, padding: spacing.lg, overflow: 'hidden', ...shadow },
  heroBlob: {
    position: 'absolute',
    width: 150,
    height: 150,
    borderRadius: 75,
    right: -55,
    top: -65,
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  heroKicker: { fontFamily: fonts.semiBold, fontSize: 18, textTransform: 'uppercase', letterSpacing: 0.8, color: '#FFE3DC' },
  heroTitle: { fontFamily: fonts.bold, fontSize: 28, color: colors.blanco, marginTop: 6, lineHeight: 32 },
  heroText: { fontFamily: fonts.regular, fontSize: 18, color: '#E7ECF7', marginTop: 8, lineHeight: 28 },

  pulseStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: colors.blanco,
    borderRadius: radius.lg,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 8,
    marginTop: spacing.md,
    ...shadow,
  },
  pulseMetric: { flex: 1, alignItems: 'center' },
  pulseValue: { fontFamily: fonts.bold, fontSize: 22 },
  pulseLabel: { fontFamily: fonts.medium, fontSize: 16, marginTop: 2 },
  pulseDivider: { width: 1, height: 26, backgroundColor: colors.grisBorde },

  callRow: { flexDirection: 'row', gap: 8, marginTop: spacing.md },
  callPill: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: colors.blanco,
    borderRadius: radius.md,
    paddingVertical: 10,
    minHeight: 64,
    justifyContent: 'center',
  },
  callText: { fontFamily: fonts.bold, fontSize: 20, color: colors.rojo, marginTop: 2 },
  callLabel: { fontFamily: fonts.medium, fontSize: 18, color: colors.texto },

  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 },
  tile: {
    width: '48.5%',
    backgroundColor: colors.blanco,
    borderRadius: radius.lg,
    padding: 16,
    minHeight: 150,
    ...shadow,
  },
  tileIcon: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  tileTitle: { fontFamily: fonts.bold, fontSize: 20, lineHeight: 28 },
  tileDesc: { fontFamily: fonts.regular, fontSize: 18, lineHeight: 25, marginTop: 4 },
  reporte: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.blanco,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: 12,
    marginBottom: spacing.sm,
  },
  reporteTitulo: { fontFamily: fonts.bold, fontSize: 18 },
  rios: { backgroundColor: colors.blanco, borderWidth: 1, borderRadius: radius.lg, padding: 14, marginTop: spacing.md, gap: 8, ...shadow },
  riosHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  riosTitulo: { flex: 1, fontFamily: fonts.bold, fontSize: 20 },
  rioFila: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rioNombre: { flex: 1, fontFamily: fonts.semiBold, fontSize: 18 },
  rioNivel: { borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 4 },
  rioNivelTexto: { fontFamily: fonts.bold, fontSize: 16 },
});
