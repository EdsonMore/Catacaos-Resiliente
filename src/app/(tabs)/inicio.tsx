import { Ionicons } from '@expo/vector-icons';
import { Alert, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { AppButton } from '@/components/AppButton';
import { Screen } from '@/components/Screen';
import { SectionHeader } from '@/components/SectionHeader';
import { SenamhiCard } from '@/components/SenamhiCard';
import { SignalDot } from '@/components/SignalIndicator';
import { Wordmark } from '@/components/Wordmark';
import { usePalette } from '@/hooks/usePalette';
import { useReports, useRivers, useShelters, useUnreadNotificationCount, useZones } from '@/hooks/useData';
import { reportCategoryIcon, reportCategoryLabel, riverLevelColor, riverLevelLabel } from '@/i18n/labels';
import { selectEmergencyActive, useAppStore } from '@/store/app-store';
import { colors, fonts, radius, shadow, spacing } from '@/theme';
import { timeAgo } from '@/utils/time';

const EMERGENCY_PHONES = [
  { label: 'Policía', phone: '105' },
  { label: 'Bomberos', phone: '116' },
  { label: 'SAMU', phone: '106' },
];

function llamar(phone: string) {
  Linking.openURL(`tel:${phone}`).catch(() => Alert.alert('No se pudo llamar', `Marca manualmente: ${phone}`));
}

export default function Inicio() {
  const p = usePalette();
  const emergency = useAppStore(selectEmergencyActive);
  const emergencyReason = useAppStore((s) => s.emergencyReason);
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
  const recientes = [...reportes].sort((a, b) => b.reportedAt.localeCompare(a.reportedAt)).slice(0, 3);

  return (
    <Screen>
      <View style={[styles.header, { marginRight: 60 }]}>
        <View style={{ flex: 1 }}>
          <Wordmark size={22} />
          <View style={{ marginTop: 6 }}>
            <SignalDot />
          </View>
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

      {emergency ? (
        <View style={styles.emergencia} accessibilityRole="alert">
          <Ionicons name="warning" size={22} color={colors.blanco} />
          <Text style={styles.emergenciaTexto} numberOfLines={2}>
            {emergencyReason || 'Emergencia activa en tu zona'}
          </Text>
        </View>
      ) : null}
      <View style={styles.callRow}>
        {EMERGENCY_PHONES.map((e) => (
          <Pressable
            key={e.phone}
            accessibilityRole="button"
            accessibilityLabel={`Llamar a ${e.label}, ${e.phone}`}
            onPress={() => llamar(e.phone)}
            style={({ pressed }) => [styles.callPill, { borderColor: p.border }, pressed && { opacity: 0.85 }]}
          >
            <Ionicons name="call" size={16} color={colors.rojo} />
            <Text style={styles.callText}>{e.phone}</Text>
            <Text style={[styles.callLabel, { color: p.muted }]}>{e.label}</Text>
          </Pressable>
        ))}
      </View>

      <SenamhiCard />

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

      <View style={{ marginTop: spacing.md }}>
        <AppButton label="Reportar emergencia" variant="danger" icon="alert-circle-outline" onPress={() => router.push('/reportar')} />
      </View>

      {recientes.length ? (
        <>
          <SectionHeader title="Reportes recientes" actionLabel="Ver en el mapa" onAction={() => router.push('/mapa')} />
          {recientes.map((r) => (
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

  emergencia: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.rojo,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: spacing.sm,
  },
  emergenciaTexto: { flex: 1, fontFamily: fonts.bold, fontSize: 18, lineHeight: 25, color: colors.blanco },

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

  callRow: { flexDirection: 'row', gap: 8 },
  callPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    backgroundColor: colors.blanco,
    borderWidth: 1,
    borderRadius: radius.pill,
    minHeight: 48,
    paddingHorizontal: 6,
  },
  callText: { fontFamily: fonts.bold, fontSize: 18, color: colors.rojo },
  callLabel: { fontFamily: fonts.medium, fontSize: 15 },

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
