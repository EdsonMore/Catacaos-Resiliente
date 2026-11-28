import { StyleSheet, Text, View } from 'react-native';
import { selectNetQuality, useAppStore, type NetQuality } from '@/store/app-store';
import { fonts } from '@/theme';

// Semáforo de señal (contraste 7:1 en los tres estados). Verde no se muestra para no ocupar espacio:
// solo avisa cuando el vecino tiene que saber algo.
const ESTADOS: Record<Exclude<NetQuality, 'good'>, { bg: string; fg: string; luz: string; texto: string }> = {
  weak: { bg: '#FFF4CC', fg: '#5C4300', luz: '#B07D00', texto: 'Señal débil · modo texto (sin fotos ni mapa pesado)' },
  offline: { bg: '#8F1F17', fg: '#FFFFFF', luz: '#FF8A80', texto: 'Sin conexión · tus reportes se guardan en el celular' },
};

export function SignalIndicator() {
  const calidad = useAppStore(selectNetQuality);
  if (calidad === 'good') return null;
  const e = ESTADOS[calidad];
  return (
    <View accessibilityRole="alert" accessibilityLabel={e.texto} style={[styles.barra, { backgroundColor: e.bg }]}>
      <View style={[styles.luz, { backgroundColor: e.luz }]} />
      <Text style={[styles.texto, { color: e.fg }]}>{e.texto}</Text>
    </View>
  );
}

/** Punto verde/amarillo/rojo para encabezados (Inicio). */
export function SignalDot() {
  const calidad = useAppStore(selectNetQuality);
  const color = calidad === 'good' ? '#1D5E40' : calidad === 'weak' ? '#B07D00' : '#8F1F17';
  const etiqueta = calidad === 'good' ? 'Buena señal' : calidad === 'weak' ? 'Señal débil' : 'Sin conexión';
  return (
    <View accessibilityLabel={etiqueta} style={styles.dotFila}>
      <View style={[styles.luz, { backgroundColor: color }]} />
      <Text style={[styles.dotTexto, { color }]}>{etiqueta}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  barra: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 8 },
  luz: { width: 14, height: 14, borderRadius: 7 },
  texto: { flex: 1, fontFamily: fonts.bold, fontSize: 16 },
  dotFila: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dotTexto: { fontFamily: fonts.bold, fontSize: 16 },
});
