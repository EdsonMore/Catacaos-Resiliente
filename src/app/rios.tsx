import { ActivityIndicator, Linking, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Card } from '@/components/Card';
import { EmptyState } from '@/components/EmptyState';
import { Screen } from '@/components/Screen';
import { useRivers } from '@/hooks/useData';
import { usePalette } from '@/hooks/usePalette';
import { riverLevelColor, riverLevelLabel, sourceLine } from '@/i18n/labels';
import { useAppStore } from '@/store/app-store';
import { colors, fonts, radius, spacing } from '@/theme';

const QUE_HACER = {
  rojo: 'Aléjate de la ribera y de los cauces de quebradas. Si vives en zona baja, ve a un albergue.',
  naranja: 'Prepara tu mochila de emergencia y ten claro a qué albergue irías.',
  amarillo: 'Mantente atento a los avisos oficiales.',
  normal: 'Sin riesgo inmediato según el último reporte.',
} as const;

// Estado de ríos y quebradas según la última lectura oficial (ANA / SENAMHI) que registró el comité.
export default function Rios() {
  const p = usePalette();
  const rios = useRivers();
  const isOnline = useAppStore((s) => s.isOnline);

  return (
    <Screen topInset={false}>
      <Text style={[styles.intro, { color: p.text }]}>
        Caudal de los ríos y riesgo de quebradas según los reportes oficiales de ANA y SENAMHI.
        {isOnline ? '' : ' Sin señal: ves el último dato guardado.'}
      </Text>

      {rios.isLoading ? <ActivityIndicator color={p.primary} style={{ marginTop: spacing.lg }} /> : null}
      {!rios.isLoading && !rios.data?.length ? (
        <EmptyState
          icon="water-outline"
          title="Sin reportes oficiales todavía"
          message={rios.error ? 'No hay conexión ni datos guardados.' : 'El comité aún no registró lecturas de ANA o SENAMHI.'}
        />
      ) : null}

      {(rios.data ?? []).map((r) => {
        const c = riverLevelColor[r.level];
        const sobreUmbral = r.flow_m3s != null && r.threshold_red_m3s != null ? r.flow_m3s - r.threshold_red_m3s : null;
        return (
          <Card key={r.id}>
            <View style={styles.fila}>
              <Ionicons name={r.kind === 'quebrada' ? 'trail-sign' : 'water'} size={28} color={colors.azul} />
              <Text style={[styles.nombre, { color: p.text }]}>{r.name}</Text>
            </View>
            <View style={[styles.nivel, { backgroundColor: c.bg }]}>
              <Text style={[styles.nivelTexto, { color: c.fg }]}>{riverLevelLabel[r.level].toUpperCase()}</Text>
            </View>
            {r.flow_m3s != null ? (
              <Text style={[styles.cuerpo, { color: p.text }]}>
                Caudal: <Text style={styles.cifra}>{r.flow_m3s.toLocaleString('es-PE')} m³/s</Text>
                {r.station ? ` en ${r.station}` : ''}
              </Text>
            ) : null}
            {r.threshold_red_m3s != null ? (
              <Text style={[styles.cuerpo, { color: p.text }]}>
                Umbral rojo: {r.threshold_red_m3s.toLocaleString('es-PE')} m³/s
                {sobreUmbral != null && sobreUmbral > 0 ? ` · lo supera en ${Math.round(sobreUmbral).toLocaleString('es-PE')} m³/s` : ''}
              </Text>
            ) : null}
            {r.notes ? <Text style={[styles.cuerpo, { color: p.body }]}>{r.notes}</Text> : null}
            <Text style={[styles.consejo, { color: p.text }]}>{QUE_HACER[r.level]}</Text>
            <Text style={[styles.fuente, { color: p.muted }]}>{sourceLine(r.source, r.measured_at)}</Text>
            {r.source_url ? (
              <Text accessibilityRole="link" onPress={() => Linking.openURL(r.source_url!)} style={[styles.fuente, styles.enlace]}>
                Ver boletín oficial
              </Text>
            ) : null}
          </Card>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  intro: { fontFamily: fonts.regular, fontSize: 18, lineHeight: 26, marginBottom: spacing.md },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  nombre: { fontFamily: fonts.bold, fontSize: 22, flex: 1 },
  nivel: { alignSelf: 'flex-start', borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 6, marginVertical: spacing.sm },
  nivelTexto: { fontFamily: fonts.bold, fontSize: 18, letterSpacing: 0.5 },
  cuerpo: { fontFamily: fonts.regular, fontSize: 18, lineHeight: 26 },
  cifra: { fontFamily: fonts.bold },
  consejo: { fontFamily: fonts.semiBold, fontSize: 18, lineHeight: 26, marginTop: spacing.sm },
  fuente: { fontFamily: fonts.regular, fontSize: 16, marginTop: spacing.xs },
  enlace: { color: colors.azul, textDecorationLine: 'underline' },
});
