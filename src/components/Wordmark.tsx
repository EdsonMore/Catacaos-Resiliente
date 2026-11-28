import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '@/theme';

// Logotipo de texto de Catacaos-Resiliente (no depende de imágenes ni de fuentes cargadas).
export function Wordmark({ size = 28, light = false }: { size?: number; light?: boolean }) {
  const fg = light ? colors.blanco : colors.azul;
  return (
    <View accessibilityRole="header" accessibilityLabel="Catacaos Resiliente" style={styles.row}>
      <Ionicons name="rainy" size={size * 1.2} color={light ? colors.blanco : colors.rojo} />
      <View>
        <Text style={[styles.top, { fontSize: size, color: fg }]}>Catacaos</Text>
        <Text style={[styles.bottom, { fontSize: size * 0.55, color: light ? colors.blanco : colors.rojo }]}>RESILIENTE</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  top: { fontWeight: '800', letterSpacing: -0.5 },
  bottom: { fontWeight: '800', letterSpacing: 3, marginTop: -2 },
});
