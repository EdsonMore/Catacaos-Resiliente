import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, usePathname } from 'expo-router';
import { isSevereAlert, useWeatherAlerts } from '@/hooks/useData';
import { alertLevelColor, alertLevelLabel } from '@/i18n/labels';
import { fonts } from '@/theme';

// Banner global: aparece en todas las pantallas mientras haya una alerta naranja o roja vigente.
export function AlertaTempranaBanner() {
  const { data } = useWeatherAlerts();
  const pathname = usePathname();
  const alerta = data?.find(isSevereAlert);
  if (!alerta) return null;

  const { bg, fg } = alertLevelColor[alerta.level];
  const enAlbergues = pathname.endsWith('/albergues');
  return (
    <Pressable
      accessibilityRole="alert"
      accessibilityLabel={`${alertLevelLabel[alerta.level]}: ${alerta.title}`}
      disabled={enAlbergues}
      onPress={() => router.push('/albergues')}
      style={[styles.banner, { backgroundColor: bg }]}
    >
      <Ionicons name="rainy" size={22} color={fg} />
      <View style={{ flex: 1 }}>
        <Text style={[styles.nivel, { color: fg }]}>
          {alertLevelLabel[alerta.level].toUpperCase()} · {alerta.source}
        </Text>
        <Text style={[styles.titulo, { color: fg }]} numberOfLines={2}>
          {alerta.title}
        </Text>
        {alerta.forecast_mm != null || alerta.observed_mm != null ? (
          <Text style={[styles.titulo, { color: fg }]} numberOfLines={1}>
            {[
              alerta.observed_mm != null ? `Llovió ${alerta.observed_mm} mm` : null,
              alerta.forecast_mm != null ? `pronóstico: más de ${alerta.forecast_mm} mm` : null,
            ]
              .filter(Boolean)
              .join(' · ')}
          </Text>
        ) : null}
      </View>
      {enAlbergues ? null : (
        <View style={styles.accion}>
          <Text style={[styles.accionTexto, { color: fg }]}>Albergues</Text>
          <Ionicons name="chevron-forward" size={16} color={fg} />
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  banner: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 10 },
  nivel: { fontFamily: fonts.bold, fontSize: 16, letterSpacing: 0.6 },
  titulo: { fontFamily: fonts.semiBold, fontSize: 18, lineHeight: 25 },
  accion: { flexDirection: 'row', alignItems: 'center' },
  accionTexto: { fontFamily: fonts.bold, fontSize: 16 },
});
