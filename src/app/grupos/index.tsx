import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { AppButton } from '@/components/AppButton';
import { Card } from '@/components/Card';
import { Screen } from '@/components/Screen';
import { useCreateGroup, useJoinGroup, useMyGroups } from '@/hooks/useData';
import { usePalette } from '@/hooks/usePalette';
import { colors, fonts, radius, spacing } from '@/theme';

// Grupos de apoyo de calle o sector: privados y solo por invitación (código de 8 letras).
export default function Grupos() {
  const p = usePalette();
  const grupos = useMyGroups();
  const crear = useCreateGroup();
  const unirse = useJoinGroup();
  const [codigo, setCodigo] = useState('');
  const [nombre, setNombre] = useState('');
  const [sector, setSector] = useState('');

  const onUnirse = () =>
    unirse.mutate(codigo, {
      onSuccess: (g) => {
        setCodigo('');
        router.push(`/grupos/${g.id}`);
      },
      onError: (e) => Alert.alert('No se pudo entrar', (e as Error).message),
    });

  const onCrear = () =>
    crear.mutate(
      { name: nombre.trim(), sector: sector.trim() || null },
      {
        onSuccess: (g) => {
          setNombre('');
          setSector('');
          router.push(`/grupos/${g.id}`);
        },
        onError: (e) => Alert.alert('No se pudo crear', (e as Error).message),
      },
    );

  return (
    <Screen topInset={false}>
      <View style={[styles.aviso, { borderColor: colors.azul }]}>
        <Ionicons name="lock-closed" size={22} color={colors.azul} />
        <Text style={[styles.avisoTexto, { color: p.text }]}>
          Los grupos son privados: solo entra quien tiene el código. No compartas direcciones exactas ni dónde están los
          niños; la app quita las coordenadas y los enlaces de mapas de los mensajes.
        </Text>
      </View>

      <Text style={[styles.seccion, { color: p.text }]}>Mis grupos</Text>
      {grupos.isLoading ? <ActivityIndicator color={p.primary} /> : null}
      {grupos.data?.length === 0 ? (
        <Text style={[styles.cuerpo, { color: p.muted }]}>Aún no estás en ningún grupo.</Text>
      ) : null}
      {(grupos.data ?? []).map((g) => (
        <Pressable key={g.id} accessibilityRole="button" onPress={() => router.push(`/grupos/${g.id}`)}>
          <Card>
            <Text style={[styles.nombre, { color: p.text }]}>{g.name}</Text>
            <Text style={[styles.cuerpo, { color: p.muted }]}>
              {[g.sector, `${g.members_count} ${g.members_count === 1 ? 'integrante' : 'integrantes'}`].filter(Boolean).join(' · ')}
            </Text>
          </Card>
        </Pressable>
      ))}

      <Text style={[styles.seccion, { color: p.text }]}>Tengo un código de invitación</Text>
      <TextInput
        value={codigo}
        onChangeText={(t) => setCodigo(t.toUpperCase())}
        autoCapitalize="characters"
        autoCorrect={false}
        maxLength={12}
        placeholder="Ej: K7MP2QXA"
        placeholderTextColor={colors.gris}
        accessibilityLabel="Código de invitación"
        style={[styles.input, styles.codigo, { borderColor: p.border, color: p.text }]}
      />
      <AppButton label={unirse.isPending ? 'Entrando…' : 'Entrar al grupo'} icon="enter-outline" disabled={codigo.trim().length < 8 || unirse.isPending} onPress={onUnirse} />

      <Text style={[styles.seccion, { color: p.text }]}>Crear un grupo para mi calle</Text>
      <TextInput
        value={nombre}
        onChangeText={setNombre}
        maxLength={60}
        placeholder="Nombre: Vecinos del Jr. Ica"
        placeholderTextColor={colors.gris}
        style={[styles.input, { borderColor: p.border, color: p.text }]}
      />
      <TextInput
        value={sector}
        onChangeText={setSector}
        maxLength={60}
        placeholder="Sector (opcional): cuadras 2 a 4"
        placeholderTextColor={colors.gris}
        style={[styles.input, { borderColor: p.border, color: p.text }]}
      />
      <AppButton
        label={crear.isPending ? 'Creando…' : 'Crear grupo'}
        variant="secondary"
        icon="people-outline"
        disabled={nombre.trim().length < 3 || crear.isPending}
        onPress={onCrear}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  aviso: { flexDirection: 'row', gap: 10, borderWidth: 2, borderRadius: radius.md, padding: 12, backgroundColor: colors.azulSuave },
  avisoTexto: { flex: 1, fontFamily: fonts.regular, fontSize: 17, lineHeight: 24 },
  seccion: { fontFamily: fonts.section, fontSize: 22, marginTop: spacing.lg, marginBottom: spacing.sm },
  nombre: { fontFamily: fonts.bold, fontSize: 20 },
  cuerpo: { fontFamily: fonts.regular, fontSize: 18, lineHeight: 26 },
  input: {
    borderWidth: 2,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: fonts.regular,
    fontSize: 18,
    backgroundColor: colors.blanco,
    marginBottom: spacing.sm,
  },
  codigo: { fontFamily: fonts.bold, fontSize: 24, letterSpacing: 4, textAlign: 'center' },
});
