import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useShelters, useSupplyPoints } from '@/hooks/useData';
import { useAppStore } from '@/store/app-store';
import { sendSosSms } from '@/utils/sos';

// Modo Súper Ahorro (batería bajo 15%): una sola pantalla negra (#000) con texto blanco (21:1), sin
// animaciones, sin mapas ni fotos, sin GPS continuo y sin consultas periódicas (queryClient.ts).
// Solo lo vital: SOS, teléfonos de emergencia, albergues y agua, todo leído de la copia del celular.

const TELEFONOS = [
  { n: '116', t: 'Bomberos' },
  { n: '106', t: 'SAMU' },
  { n: '105', t: 'Policía' },
];

function Boton({ label, onPress, rojo }: { label: string; onPress: () => void; rojo?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={[styles.boton, rojo && { backgroundColor: '#8F1F17', borderColor: '#8F1F17' }]}
    >
      <Text style={styles.botonTexto}>{label}</Text>
    </Pressable>
  );
}

export function SaverOverlay({ level }: { level: number }) {
  const insets = useSafeAreaInsets();
  const activo = useAppStore((s) => s.batterySaver && !s.saverDismissed && Boolean(s.userId));
  const albergues = useShelters();
  const acopio = useSupplyPoints();
  if (!activo) return null;

  const abiertos = (albergues.data ?? []).filter((a) => a.status === 'abierto').slice(0, 3);
  const agua = (acopio.data ?? []).filter((p) => p.kind !== 'acopio').slice(0, 3);

  return (
    <View style={[StyleSheet.absoluteFill, styles.fondo]}>
      <ScrollView contentContainerStyle={[styles.contenido, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 24 }]}>
        <Text accessibilityRole="alert" style={styles.aviso}>
          Modo ahorro activo. Batería baja{level >= 0 ? ` (${Math.round(level * 100)}%)` : ''}.
        </Text>
        <Text style={styles.texto}>Mostramos solo lo esencial para que tu batería dure más.</Text>

        <Boton label="Enviar SOS por SMS" rojo onPress={() => void sendSosSms()} />
        {TELEFONOS.map((t) => (
          <Boton key={t.n} label={`Llamar al ${t.n} · ${t.t}`} onPress={() => void Linking.openURL(`tel:${t.n}`)} />
        ))}

        <Text style={styles.titulo}>Albergues abiertos</Text>
        {abiertos.length ? (
          abiertos.map((a) => (
            <Text key={a.id} style={styles.texto}>
              • {a.name}
              {a.address ? ` — ${a.address}` : ''}
            </Text>
          ))
        ) : (
          <Text style={styles.texto}>Sin datos guardados.</Text>
        )}

        <Text style={styles.titulo}>Agua y víveres</Text>
        {agua.length ? (
          agua.map((p) => (
            <Text key={p.id} style={styles.texto}>
              • {p.name} — {p.address}
              {p.schedule ? ` (${p.schedule})` : ''}
            </Text>
          ))
        ) : (
          <Text style={styles.texto}>Sin datos guardados.</Text>
        )}

        <Boton label="Reportar emergencia" onPress={() => { useAppStore.getState().dismissSaver(); router.push('/reportar'); }} />
        <Boton label="Ver la app completa (gasta más batería)" onPress={() => useAppStore.getState().dismissSaver()} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  fondo: { backgroundColor: '#000000', zIndex: 1000, elevation: 1000 },
  contenido: { paddingHorizontal: 20, gap: 12 },
  aviso: { color: '#FFFFFF', fontSize: 26, fontWeight: '800' },
  titulo: { color: '#FFFFFF', fontSize: 22, fontWeight: '800', marginTop: 12 },
  texto: { color: '#FFFFFF', fontSize: 20, lineHeight: 28 },
  boton: { minHeight: 60, borderWidth: 2, borderColor: '#FFFFFF', borderRadius: 14, justifyContent: 'center', paddingHorizontal: 16 },
  botonTexto: { color: '#FFFFFF', fontSize: 21, fontWeight: '800', textAlign: 'center' },
});
