import { useState } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppModal } from '@/components/AppModal';
import { useSendSos } from '@/hooks/useData';
import { useAppStore } from '@/store/app-store';
import { colors, fonts, radius, spacing } from '@/theme';
import { getRealPosition } from '@/utils/location';
import { sendSosSms } from '@/utils/sos';

type Fase = 'cerrado' | 'confirmar' | 'enviando' | 'enviado' | 'error';

// Un SOS no espera a un GPS lento: a los 6 s se envía igual y el backend usa la ubicación guardada.
async function posicionRapida(): Promise<{ lat: number; lng: number } | null> {
  const limite = new Promise<null>((r) => setTimeout(() => r(null), 6000));
  try {
    const pos = await Promise.race([getRealPosition(), limite]);
    return pos && pos.status === 'granted' ? { lat: pos.lat, lng: pos.lng } : null;
  } catch {
    return null;
  }
}

// Botón SOS de un toque (con confirmación para evitar falsas alarmas).
export function SosButton() {
  const [fase, setFase] = useState<Fase>('cerrado');
  const [vecinos, setVecinos] = useState(0);
  const isOnline = useAppStore((s) => s.isOnline);
  const sos = useSendSos();

  const enviar = async () => {
    setFase('enviando');
    const coords = await posicionRapida();
    sos.mutate(
      { lat: coords?.lat ?? null, lng: coords?.lng ?? null },
      {
        onSuccess: (r) => {
          setVecinos(r.nearby_neighbors);
          setFase('enviado');
        },
        onError: () => setFase('error'),
      },
    );
  };

  const cerrar = () => (fase === 'enviando' ? undefined : setFase('cerrado'));

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="SOS. Necesito ayuda ya. Avisa a los vecinos cercanos y a la municipalidad"
        onPress={() => setFase('confirmar')}
        style={({ pressed }) => [styles.boton, pressed && { transform: [{ scale: 0.98 }], opacity: 0.92 }]}
      >
        <Ionicons name="warning" size={40} color={colors.blanco} />
        <View style={{ flex: 1 }}>
          <Text style={styles.sos}>SOS</Text>
          <Text style={styles.botonTexto}>NECESITO AYUDA YA</Text>
        </View>
      </Pressable>

      <AppModal visible={fase !== 'cerrado'} onClose={cerrar} overlayStyle={styles.overlay} cardStyle={styles.card}>
        {fase === 'confirmar' ? (
          <>
            <Ionicons name="warning" size={44} color={colors.rojo} style={{ alignSelf: 'center' }} />
            <Text style={styles.titulo}>¿Estás en peligro real?</Text>
            <Text style={styles.cuerpo}>Se enviará tu ubicación a los vecinos más cercanos y a la municipalidad.</Text>
            {isOnline ? (
              <Pressable accessibilityRole="button" onPress={enviar} style={[styles.accion, { backgroundColor: colors.rojo }]}>
                <Text style={styles.accionTexto}>SÍ, ENVIAR SOS</Text>
              </Pressable>
            ) : (
              <>
                <Text style={[styles.cuerpo, { color: colors.rojo }]}>Sin internet: envía el SOS por SMS o llama.</Text>
                <Pressable accessibilityRole="button" onPress={() => void sendSosSms()} style={[styles.accion, { backgroundColor: colors.rojo }]}>
                  <Text style={styles.accionTexto}>ENVIAR SOS POR SMS</Text>
                </Pressable>
              </>
            )}
            <Pressable accessibilityRole="button" onPress={cerrar} style={[styles.accion, styles.cancelar]}>
              <Text style={[styles.accionTexto, { color: colors.texto }]}>Cancelar</Text>
            </Pressable>
          </>
        ) : fase === 'enviando' ? (
          <>
            <ActivityIndicator size="large" color={colors.rojo} />
            <Text style={styles.titulo}>Enviando SOS…</Text>
            <Text style={styles.cuerpo}>Ubicando tu posición y avisando a tus vecinos.</Text>
          </>
        ) : fase === 'enviado' ? (
          <>
            <Ionicons name="checkmark-circle" size={48} color={colors.verdeExito} style={{ alignSelf: 'center' }} />
            <Text style={styles.titulo}>SOS enviado</Text>
            <Text style={styles.cuerpo}>Los vecinos y la municipalidad han sido alertados. Mantén la calma.</Text>
            {vecinos > 0 ? (
              <Text style={styles.detalle}>
                {vecinos === 1 ? '1 vecino a menos de 200 m recibió el aviso.' : `${vecinos} vecinos a menos de 200 m recibieron el aviso.`}
              </Text>
            ) : null}
            <Pressable accessibilityRole="button" onPress={() => Linking.openURL('tel:105')} style={[styles.accion, styles.cancelar]}>
              <Text style={[styles.accionTexto, { color: colors.rojo }]}>Llamar también al 105</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={cerrar} style={[styles.accion, { backgroundColor: colors.azul }]}>
              <Text style={styles.accionTexto}>Entendido</Text>
            </Pressable>
          </>
        ) : (
          <>
            <Ionicons name="close-circle" size={48} color={colors.rojo} style={{ alignSelf: 'center' }} />
            <Text style={styles.titulo}>No se pudo enviar</Text>
            <Text style={styles.cuerpo}>Envía el SOS por SMS o llama ahora mismo.</Text>
            <Pressable accessibilityRole="button" onPress={() => void sendSosSms()} style={[styles.accion, { backgroundColor: colors.rojo }]}>
              <Text style={styles.accionTexto}>ENVIAR SOS POR SMS</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => Linking.openURL('tel:105')} style={[styles.accion, styles.cancelar]}>
              <Text style={[styles.accionTexto, { color: colors.rojo }]}>Llamar al 105</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={cerrar} style={[styles.accion, styles.cancelar]}>
              <Text style={[styles.accionTexto, { color: colors.texto }]}>Cerrar</Text>
            </Pressable>
          </>
        )}
      </AppModal>
    </>
  );
}

const styles = StyleSheet.create({
  boton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    minHeight: 96,
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderRadius: radius.xl,
    backgroundColor: colors.rojo,
    borderWidth: 3,
    borderColor: '#5E0F0A',
    marginBottom: spacing.md,
    shadowColor: '#8F1F17',
    shadowOpacity: 0.35,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 10,
  },
  sos: { fontFamily: fonts.bold, fontSize: 34, lineHeight: 38, letterSpacing: 2, color: colors.blanco },
  botonTexto: { fontFamily: fonts.bold, fontSize: 20, color: colors.blanco },
  overlay: { backgroundColor: 'rgba(10,15,30,0.6)', justifyContent: 'center', padding: spacing.lg },
  card: { backgroundColor: colors.blanco, borderRadius: radius.xl, padding: spacing.lg, gap: 12 },
  titulo: { fontFamily: fonts.bold, fontSize: 26, color: colors.texto, textAlign: 'center' },
  cuerpo: { fontFamily: fonts.regular, fontSize: 19, lineHeight: 28, color: colors.texto, textAlign: 'center' },
  detalle: { fontFamily: fonts.semiBold, fontSize: 17, color: colors.verdeExito, textAlign: 'center' },
  accion: { minHeight: 60, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  accionTexto: { fontFamily: fonts.bold, fontSize: 20, color: colors.blanco },
  cancelar: { backgroundColor: colors.blanco, borderWidth: 2, borderColor: colors.grisBorde },
});
