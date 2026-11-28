import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { ContentReason, ContentTarget } from '@/api/endpoints';
import { AppButton } from '@/components/AppButton';
import { AppModal } from '@/components/AppModal';
import { useReportContent } from '@/hooks/useData';
import { contentReasonLabel } from '@/i18n/labels';
import { colors, fonts, radius, spacing } from '@/theme';

const MOTIVOS = Object.keys(contentReasonLabel) as ContentReason[];

// «Denunciar»: con 3 vecinos que denuncian, el contenido se oculta hasta que el comité lo revise.
export function ReportContentButton({ targetType, targetId }: { targetType: ContentTarget; targetId: string }) {
  const [abierto, setAbierto] = useState(false);
  const denunciar = useReportContent();

  const enviar = (reason: ContentReason) =>
    denunciar.mutate(
      { target_type: targetType, target_id: targetId, reason },
      {
        onSuccess: () => {
          setAbierto(false);
          Alert.alert('Gracias', 'El comité revisará este contenido. Si 3 vecinos lo denuncian, se oculta de inmediato.');
        },
        onError: (e) => Alert.alert('No se pudo denunciar', (e as Error).message),
      },
    );

  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel="Denunciar contenido" onPress={() => setAbierto(true)} style={styles.link}>
        <Ionicons name="flag-outline" size={20} color={colors.gris} />
        <Text style={styles.linkText}>Denunciar</Text>
      </Pressable>
      <AppModal visible={abierto} onClose={() => setAbierto(false)} animationType="fade" overlayStyle={styles.overlay} cardStyle={styles.card}>
        <Text style={styles.titulo}>¿Por qué lo denuncias?</Text>
        {MOTIVOS.map((m) => (
          <AppButton key={m} label={contentReasonLabel[m]} variant="secondary" disabled={denunciar.isPending} onPress={() => enviar(m)} />
        ))}
        <AppButton label="Cancelar" variant="link" onPress={() => setAbierto(false)} />
      </AppModal>
    </>
  );
}

const styles = StyleSheet.create({
  link: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', minHeight: 44, paddingVertical: 6 },
  linkText: { fontFamily: fonts.semiBold, fontSize: 16, color: colors.gris },
  overlay: { flex: 1, backgroundColor: 'rgba(19, 46, 102, 0.5)', justifyContent: 'center', padding: spacing.lg },
  card: { backgroundColor: colors.blanco, borderRadius: radius.xl, padding: spacing.lg, width: '100%', maxWidth: 420, alignSelf: 'center' },
  titulo: { fontFamily: fonts.bold, fontSize: 22, color: colors.azul, marginBottom: spacing.md },
});
