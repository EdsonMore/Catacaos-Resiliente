import { useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { AppButton } from '@/components/AppButton';
import { Card } from '@/components/Card';
import { EmptyState } from '@/components/EmptyState';
import { ReportContentButton } from '@/components/ReportContentButton';
import { Screen } from '@/components/Screen';
import { Avatar } from '@/components/Avatar';
import { useGroupBoard, useLeaveGroup, useMyGroups, usePostToGroup } from '@/hooks/useData';
import { usePalette } from '@/hooks/usePalette';
import { colors, fonts, radius, spacing } from '@/theme';
import { shareViaWhatsApp } from '@/utils/share';
import { timeAgo } from '@/utils/time';

export default function Grupo() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const p = usePalette();
  const tablero = useGroupBoard(id);
  const grupo = useMyGroups().data?.find((g) => g.id === id);
  const publicar = usePostToGroup(id);
  const salir = useLeaveGroup();
  const [texto, setTexto] = useState('');

  const enviar = () =>
    publicar.mutate(texto.trim(), {
      onSuccess: (r) => {
        setTexto('');
        if (r.location_removed) Alert.alert('Ubicación quitada', 'Por seguridad, quitamos las coordenadas o enlaces de mapas de tu mensaje.');
      },
      onError: (e) => Alert.alert('No se pudo enviar', (e as Error).message),
    });

  const invitar = () =>
    grupo &&
    shareViaWhatsApp(
      `Te invito al grupo de apoyo «${grupo.name}» en la app Catacaos Resiliente.\nCódigo de invitación: *${grupo.invite_code}*\n(Mi Seguridad → Grupos de apoyo → Tengo un código)`,
    );

  const confirmarSalida = () =>
    Alert.alert('¿Salir del grupo?', 'Para volver necesitarás el código de invitación.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Salir', style: 'destructive', onPress: () => salir.mutate(id, { onSuccess: () => router.back() }) },
    ]);

  if (tablero.isLoading) return <ActivityIndicator color={p.primary} style={{ marginTop: spacing.xl }} />;
  if (tablero.error) {
    return (
      <Screen topInset={false}>
        <EmptyState icon="lock-closed-outline" title="No puedes ver este grupo" message={(tablero.error as Error).message} />
      </Screen>
    );
  }

  return (
    <Screen topInset={false}>
      {grupo ? (
        <>
          <Text style={[styles.titulo, { color: p.text }]}>{grupo.name}</Text>
          {grupo.sector ? <Text style={[styles.cuerpo, { color: p.muted }]}>{grupo.sector}</Text> : null}
          <View style={[styles.codigoBox, { borderColor: p.border }]}>
            <Text style={[styles.cuerpo, { color: p.muted }]}>Código de invitación</Text>
            <Text selectable style={styles.codigo}>{grupo.invite_code}</Text>
          </View>
          <AppButton label="Invitar por WhatsApp" variant="secondary" icon="logo-whatsapp" onPress={invitar} />
        </>
      ) : null}

      <Text style={[styles.seccion, { color: p.text }]}>Escribir al grupo</Text>
      <TextInput
        value={texto}
        onChangeText={setTexto}
        multiline
        maxLength={500}
        placeholder="Ej: Tengo bidones de agua para 3 familias. ¿Alguien necesita?"
        placeholderTextColor={colors.gris}
        style={[styles.input, { borderColor: p.border, color: p.text }]}
      />
      <AppButton label={publicar.isPending ? 'Enviando…' : 'Enviar'} icon="send" disabled={!texto.trim() || publicar.isPending} onPress={enviar} />

      <Text style={[styles.seccion, { color: p.text }]}>Mensajes</Text>
      {tablero.data?.posts.length ? (
        tablero.data.posts.map((m) => (
          <Card key={m.id}>
            <View style={styles.autorFila}>
              <Avatar name={m.author_name} url={m.author_avatar_url} size={34} />
              <Text style={[styles.autor, { color: p.text, flex: 1 }]}>
                {m.is_mine ? 'Tú' : m.author_name} · <Text style={{ color: p.muted }}>{timeAgo(m.created_at)}</Text>
              </Text>
            </View>
            <Text style={[styles.cuerpo, { color: p.body }]}>{m.body}</Text>
            {m.is_mine ? null : <ReportContentButton targetType="group_post" targetId={m.id} />}
          </Card>
        ))
      ) : (
        <Text style={[styles.cuerpo, { color: p.muted }]}>Todavía no hay mensajes.</Text>
      )}

      <Text style={[styles.seccion, { color: p.text }]}>Integrantes ({tablero.data?.members.length ?? 0})</Text>
      {(tablero.data?.members ?? []).map((m, i) => (
        <View key={`${m.name}-${i}`} style={styles.integrante}>
          <Avatar name={m.name} url={m.avatar_url} size={40} />
          <Text style={[styles.cuerpo, { color: p.body, flex: 1 }]}>
            {m.name}
            {m.role === 'coordinador' ? <Text style={{ color: p.muted }}> · coordina</Text> : null}
          </Text>
        </View>
      ))}
      <View style={{ height: spacing.md }} />
      <AppButton label="Salir del grupo" variant="link" onPress={confirmarSalida} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  titulo: { fontFamily: fonts.section, fontSize: 28 },
  seccion: { fontFamily: fonts.section, fontSize: 22, marginTop: spacing.lg, marginBottom: spacing.sm },
  autor: { fontFamily: fonts.bold, fontSize: 18 },
  autorFila: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6 },
  integrante: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52 },
  cuerpo: { fontFamily: fonts.regular, fontSize: 18, lineHeight: 26 },
  codigoBox: { borderWidth: 2, borderRadius: radius.md, padding: 12, alignItems: 'center', marginVertical: spacing.sm, backgroundColor: colors.blanco },
  codigo: { fontFamily: fonts.bold, fontSize: 32, letterSpacing: 6, color: colors.azul },
  input: {
    minHeight: 110,
    borderWidth: 2,
    borderRadius: radius.md,
    padding: 12,
    fontFamily: fonts.regular,
    fontSize: 18,
    textAlignVertical: 'top',
    backgroundColor: colors.blanco,
    marginBottom: spacing.sm,
  },
});
