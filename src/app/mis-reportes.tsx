import { ActivityIndicator, Alert, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppButton } from '@/components/AppButton';
import { Avatar } from '@/components/Avatar';
import { Card } from '@/components/Card';
import { EmptyState } from '@/components/EmptyState';
import { Screen } from '@/components/Screen';
import { isReportExpired, useMyReports, useResolveReport } from '@/hooks/useData';
import { usePalette } from '@/hooks/usePalette';
import { reportCategoryIcon, reportCategoryLabel } from '@/i18n/labels';
import { colors, fonts, radius, spacing } from '@/theme';
import type { VulnerabilityReport } from '@/types';
import { timeAgo } from '@/utils/time';

type Estado = { texto: string; bg: string; fg: string };
function estado(r: VulnerabilityReport): Estado {
  if (r.status === 'resuelto') return { texto: 'Resuelto', bg: '#E5F3EC', fg: '#1D5E40' };
  if (isReportExpired(r)) return { texto: 'Vencido', bg: colors.grisBorde, fg: colors.texto };
  return { texto: 'Activo', bg: colors.rojo, fg: colors.blanco };
}

// Los reportes y SOS propios: en el mapa y en Emergencia solo se ven los de los demás vecinos.
export default function MisReportes() {
  const p = usePalette();
  const { data = [], isLoading, isError, refetch } = useMyReports();
  const resolver = useResolveReport();

  const cerrar = (r: VulnerabilityReport) => {
    const sos = r.category === 'sos';
    Alert.alert(
      sos ? '¿Ya estás a salvo?' : '¿Marcar como resuelto?',
      sos ? 'Se cancela el SOS y los vecinos dejan de buscarte.' : 'El reporte deja de aparecer a tus vecinos.',
      [
        { text: 'No', style: 'cancel' },
        {
          text: sos ? 'Sí, cancelar SOS' : 'Sí, resuelto',
          onPress: () =>
            resolver.mutate(r.id, {
              onError: (e) => Alert.alert('No se pudo cerrar', e instanceof Error ? e.message : 'Inténtalo de nuevo.'),
            }),
        },
      ],
    );
  };

  return (
    <Screen topInset={false}>
      <Text style={[styles.titulo, { color: p.text }]}>Mis reportes y SOS</Text>
      <Text style={[styles.cuerpo, { color: p.muted, marginBottom: spacing.md }]}>
        Lo que tú enviaste en los últimos 30 días. Tus vecinos los ven en el mapa; tú los sigues desde aquí.
      </Text>

      {isLoading ? (
        <ActivityIndicator color={colors.azul} />
      ) : isError ? (
        <AppButton label="No se pudo cargar. Reintentar" variant="secondary" icon="refresh" onPress={() => void refetch()} />
      ) : !data.length ? (
        <EmptyState icon="checkmark-circle-outline" title="No tienes reportes" message="Cuando envíes un reporte o un SOS, aparecerá aquí con su estado." />
      ) : (
        data.map((r) => {
          const e = estado(r);
          const abierto = r.status === 'activo' && !isReportExpired(r);
          return (
            <View key={r.id} style={{ marginBottom: spacing.sm }}>
              <Card>
                <View style={styles.fila}>
                  <Ionicons name={reportCategoryIcon[r.category]} size={22} color={colors.rojo} />
                  <Text style={[styles.categoria, { color: p.text }]} numberOfLines={1}>
                    {reportCategoryLabel[r.category]}
                  </Text>
                  <View style={[styles.estado, { backgroundColor: e.bg }]}>
                    <Text style={[styles.estadoTexto, { color: e.fg }]}>{e.texto}</Text>
                  </View>
                </View>
                <Text style={[styles.cuerpo, { color: p.body }]} numberOfLines={3}>
                  {r.description}
                </Text>
                <Text style={[styles.meta, { color: p.muted }]}>{timeAgo(r.reportedAt)}</Text>
                {r.responders.length ? (
                  <View style={styles.fila}>
                    <View style={{ flexDirection: 'row' }}>
                      {r.responders.slice(0, 4).map((x, i) => (
                        <View key={x.id} style={i ? { marginLeft: -10 } : undefined}>
                          <Avatar name={x.name} url={x.avatarUrl} size={30} />
                        </View>
                      ))}
                    </View>
                    <Text style={[styles.meta, { color: colors.verdeExito, flex: 1 }]}>
                      {r.responders.length === 1 ? `${r.responders[0]!.name} va en camino` : `${r.responders.length} vecinos van en camino`}
                    </Text>
                  </View>
                ) : abierto ? (
                  <Text style={[styles.meta, { color: p.muted }]}>Todavía nadie acude. Si es grave, llama al 105 o al 116.</Text>
                ) : null}
                {abierto ? (
                  <View style={{ marginTop: spacing.sm }}>
                    <AppButton
                      label={r.category === 'sos' ? 'Ya estoy a salvo (cancelar SOS)' : 'Marcar como resuelto'}
                      variant={r.category === 'sos' ? 'danger' : 'success'}
                      icon="checkmark-circle-outline"
                      disabled={resolver.isPending}
                      onPress={() => cerrar(r)}
                    />
                  </View>
                ) : null}
              </Card>
            </View>
          );
        })
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  titulo: { fontSize: 26, fontFamily: fonts.section, marginBottom: 4 },
  cuerpo: { fontSize: 18, fontFamily: fonts.regular, lineHeight: 26 },
  meta: { fontSize: 16, fontFamily: fonts.medium, marginTop: 4 },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6 },
  categoria: { flex: 1, fontSize: 19, fontFamily: fonts.bold },
  estado: { borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 4 },
  estadoTexto: { fontSize: 15, fontFamily: fonts.bold },
});
