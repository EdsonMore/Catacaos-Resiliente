import { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { colors, fonts } from '@/theme';

const iniciales = (name?: string | null) =>
  (name ?? '')
    .split(' ')
    .filter(Boolean)
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase() || 'V';

// Foto circular del vecino con anillo blanco y borde azul; sin foto (o si no carga), sus iniciales.
export function Avatar({ name, url, size = 40 }: { name?: string | null; url?: string | null; size?: number }) {
  const [fallo, setFallo] = useState(false);
  const caja = { width: size, height: size, borderRadius: size / 2 };
  return (
    <View style={[styles.anillo, { width: size + 6, height: size + 6, borderRadius: (size + 6) / 2 }]} accessible={false}>
      {url && !fallo ? (
        <Image source={{ uri: url }} style={caja} onError={() => setFallo(true)} accessibilityIgnoresInvertColors />
      ) : (
        <View style={[caja, styles.iniciales]}>
          <Text style={[styles.texto, { fontSize: Math.round(size * 0.4) }]}>{iniciales(name)}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  anillo: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.blanco,
    borderWidth: 1.5,
    borderColor: colors.azul,
  },
  iniciales: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.azul },
  texto: { color: colors.blanco, fontFamily: fonts.bold },
});
