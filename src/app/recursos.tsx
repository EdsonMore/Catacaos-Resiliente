import { useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Text, TextInput, View } from 'react-native';
import { AppButton } from '@/components/AppButton';
import { Card } from '@/components/Card';
import { Chip } from '@/components/Chip';
import { Screen } from '@/components/Screen';
import { useCreateResource, useResources } from '@/hooks/useData';
import { usePalette } from '@/hooks/usePalette';
import { resourceLabel } from '@/i18n/labels';
import { colors, fonts, radius, spacing } from '@/theme';
import type { ResourceKind, ResourceType } from '@/types';

const TIPOS = Object.keys(resourceLabel) as ResourceType[];

// Recursos críticos de la zona: lo que falta (pedido) y lo que los vecinos pueden dar (oferta).
// El panel municipal los suma para ver dónde el pedido supera a la oferta.
export default function Recursos() {
  const p = usePalette();
  const recursos = useResources();
  const crear = useCreateResource();
  const [kind, setKind] = useState<ResourceKind>('oferta');
  const [tipo, setTipo] = useState<ResourceType>('agua');
  const [cantidad, setCantidad] = useState('');
  const [notas, setNotas] = useState('');

  const enviar = () =>
    crear.mutate(
      { kind, resource: tipo, quantity: Number(cantidad) > 0 ? Number(cantidad) : null, notes: notas.trim() || null },
      {
        onSuccess: () => {
          setCantidad('');
          setNotas('');
          Alert.alert('Registrado', kind === 'oferta' ? 'Gracias: el comité ya ve tu oferta.' : 'El comité ya ve tu pedido.');
        },
        onError: (e) => Alert.alert('No se pudo registrar', (e as Error).message),
      },
    );

  const abiertos = (recursos.data ?? []).filter((r) => r.status === 'abierto');

  return (
    <Screen topInset={false}>
      <Text style={[styles.label, { color: p.text, marginTop: 0 }]}>¿Ofreces o necesitas?</Text>
      <View style={styles.chips}>
        <Chip label="Puedo ofrecer" selected={kind === 'oferta'} onPress={() => setKind('oferta')} />
        <Chip label="Necesito" selected={kind === 'pedido'} onPress={() => setKind('pedido')} />
      </View>

      <Text style={[styles.label, { color: p.text }]}>¿Qué?</Text>
      <View style={styles.chips}>
        {TIPOS.map((t) => (
          <Chip key={t} label={resourceLabel[t]} selected={tipo === t} onPress={() => setTipo(t)} />
        ))}
      </View>

      <TextInput
        value={cantidad}
        onChangeText={setCantidad}
        keyboardType="number-pad"
        maxLength={5}
        placeholder="Cantidad (opcional): bidones, cajas, asientos…"
        placeholderTextColor={colors.gris}
        style={[styles.input, { borderColor: p.border, color: p.text }]}
      />
      <TextInput
        value={notas}
        onChangeText={setNotas}
        maxLength={500}
        placeholder="Detalle (opcional): Ej. mototaxi disponible hasta las 8 pm"
        placeholderTextColor={colors.gris}
        style={[styles.input, { borderColor: p.border, color: p.text }]}
      />
      <AppButton
        label={crear.isPending ? 'Registrando…' : kind === 'oferta' ? 'Registrar oferta' : 'Registrar pedido'}
        variant={kind === 'oferta' ? 'primary' : 'danger'}
        disabled={crear.isPending}
        onPress={enviar}
      />

      <Text style={[styles.label, { color: p.text, marginTop: spacing.lg }]}>En tu zona ahora</Text>
      {recursos.isLoading ? (
        <ActivityIndicator color={p.primary} />
      ) : abiertos.length ? (
        abiertos.map((r) => (
          <Card key={r.id}>
            <Text style={[styles.titulo, { color: r.kind === 'pedido' ? colors.rojo : colors.verdeExito }]}>
              {r.kind === 'pedido' ? 'Se necesita' : 'Se ofrece'}: {resourceLabel[r.resource]}
              {r.quantity ? ` · ${r.quantity}` : ''}
            </Text>
            {r.notes ? <Text style={[styles.cuerpo, { color: p.body }]}>{r.notes}</Text> : null}
          </Card>
        ))
      ) : (
        <Text style={[styles.cuerpo, { color: p.muted }]}>Aún no hay pedidos ni ofertas abiertas.</Text>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  label: { fontFamily: fonts.semiBold, fontSize: 18, marginTop: spacing.md, marginBottom: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap' },
  titulo: { fontFamily: fonts.bold, fontSize: 18 },
  cuerpo: { fontFamily: fonts.regular, fontSize: 18, lineHeight: 27 },
  input: {
    borderWidth: 1.5,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: fonts.regular,
    fontSize: 18,
    backgroundColor: colors.blanco,
    marginTop: spacing.sm,
  },
});
