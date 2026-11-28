import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSenamhi } from '@/hooks/useData';
import { alertLevelColor, alertLevelLabel, riverLevelColor } from '@/i18n/labels';
import { fonts, radius, spacing } from '@/theme';
import { timeAgo } from '@/utils/time';

const abrir = (url: string) => Linking.openURL(url).catch(() => {});
const fecha = (iso: string) => iso.split('-').reverse().slice(0, 2).join('/'); // 2026-11-29 -> 29/11

// Aviso más grave de SENAMHI que alcanza a Piura, con enlace al aviso y al pronóstico oficial.
export function SenamhiCard() {
  const { data } = useSenamhi();
  if (!data) return null;
  const piura = data.avisos.filter((a) => a.affects_piura);
  const aviso = piura[0];
  const { bg, fg } = aviso ? alertLevelColor[aviso.level] : riverLevelColor.normal;

  return (
    <View style={[styles.card, { backgroundColor: bg }]} accessibilityRole={aviso ? 'alert' : undefined}>
      <View style={styles.fila}>
        <Ionicons name={aviso ? 'rainy' : 'partly-sunny'} size={24} color={fg} />
        <Text style={[styles.nivel, { color: fg }]}>
          {aviso ? `${alertLevelLabel[aviso.level].toUpperCase()} · SENAMHI` : 'SENAMHI · PIURA'}
        </Text>
      </View>
      <Text style={[styles.titulo, { color: fg }]} numberOfLines={3}>
        {aviso
          ? `${aviso.title.charAt(0)}${aviso.title.slice(1).toLowerCase()} (del ${fecha(aviso.valid_from)} al ${fecha(aviso.valid_until)})`
          : 'Sin avisos meteorológicos vigentes para Piura.'}
      </Text>
      {piura.length > 1 ? (
        <Text style={[styles.meta, { color: fg }]}>
          +{piura.length - 1} {piura.length === 2 ? 'aviso más' : 'avisos más'} para la costa norte
        </Text>
      ) : null}
      <Text style={[styles.meta, { color: fg }]}>
        {data.live ? `Actualizado ${timeAgo(data.fetched_at)}` : 'Datos de ejemplo: SENAMHI no respondió'}
      </Text>
      <View style={styles.links}>
        <Pressable accessibilityRole="link" onPress={() => abrir(aviso?.url ?? data.source_url)} style={styles.link} hitSlop={8}>
          <Text style={[styles.linkTexto, { color: fg }]}>Ver aviso oficial</Text>
          <Ionicons name="open-outline" size={16} color={fg} />
        </Pressable>
        <Pressable accessibilityRole="link" onPress={() => abrir(data.forecast_url)} style={styles.link} hitSlop={8}>
          <Text style={[styles.linkTexto, { color: fg }]}>Pronóstico Piura</Text>
          <Ionicons name="open-outline" size={16} color={fg} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, padding: spacing.md, gap: 4, marginTop: spacing.md },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  nivel: { fontFamily: fonts.bold, fontSize: 16, letterSpacing: 0.6 },
  titulo: { fontFamily: fonts.bold, fontSize: 20, lineHeight: 27 },
  meta: { fontFamily: fonts.medium, fontSize: 16 },
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: 16, marginTop: 6 },
  link: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44 },
  linkTexto: { fontFamily: fonts.bold, fontSize: 17, textDecorationLine: 'underline' },
});
