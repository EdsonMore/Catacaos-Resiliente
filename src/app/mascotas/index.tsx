import { useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Image, Linking, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { AppButton } from '@/components/AppButton';
import { Card } from '@/components/Card';
import { Chip } from '@/components/Chip';
import { EmptyState } from '@/components/EmptyState';
import { ReportContentButton } from '@/components/ReportContentButton';
import { Screen } from '@/components/Screen';
import { usePets, useResolvePet } from '@/hooks/useData';
import { usePalette } from '@/hooks/usePalette';
import { selectNetQuality, useAppStore } from '@/store/app-store';
import { colors, fonts, radius, spacing } from '@/theme';
import { timeAgo } from '@/utils/time';

const ESPECIE = { perro: 'Perro', gato: 'Gato', otro: 'Otra mascota' } as const;

// Muro de mascotas perdidas y encontradas durante la emergencia, de la zona del vecino.
export default function Mascotas() {
  const p = usePalette();
  const mascotas = usePets();
  const cerrar = useResolvePet();
  const [filtro, setFiltro] = useState<'todas' | 'perdida' | 'encontrada'>('todas');
  const [verFoto, setVerFoto] = useState<Set<string>>(new Set());
  const calidadRed = useAppStore(selectNetQuality);
  const lista = (mascotas.data ?? []).filter((m) => filtro === 'todas' || m.kind === filtro);

  return (
    <Screen scroll={false} topInset={false}>
      <FlatList
        data={lista}
        keyExtractor={(m) => m.id}
        initialNumToRender={6}
        windowSize={5}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 80 }}
        ListHeaderComponent={
          <View>
            <AppButton label="Publicar una mascota" icon="paw" onPress={() => router.push('/mascotas/nueva')} />
            <View style={styles.filtros}>
              <Chip label="Todas" selected={filtro === 'todas'} onPress={() => setFiltro('todas')} />
              <Chip label="Perdidas" selected={filtro === 'perdida'} onPress={() => setFiltro('perdida')} />
              <Chip label="Encontradas" selected={filtro === 'encontrada'} onPress={() => setFiltro('encontrada')} />
            </View>
          </View>
        }
        ListEmptyComponent={
          mascotas.isLoading ? (
            <ActivityIndicator color={p.primary} />
          ) : (
            <EmptyState icon="paw-outline" title="Sin avisos" message="Nadie ha publicado mascotas perdidas o encontradas en tu zona." />
          )
        }
        renderItem={({ item: m }) => (
          <Card>
            <View style={[styles.etiqueta, { backgroundColor: m.kind === 'perdida' ? colors.rojo : colors.verdeExito }]}>
              <Text style={styles.etiquetaTexto}>{m.kind === 'perdida' ? 'SE BUSCA' : 'ENCONTRADA'}</Text>
            </View>
            {m.photo_url && (calidadRed === 'good' || verFoto.has(m.id)) ? (
              <Image source={{ uri: m.photo_url }} style={styles.foto} resizeMode="cover" accessibilityLabel={`Foto de ${ESPECIE[m.species]}`} />
            ) : m.photo_url ? (
              // Modo texto: con señal débil la foto se descarga solo si el vecino la pide.
              <AppButton label="Ver foto" variant="secondary" icon="image-outline" onPress={() => setVerFoto((v) => new Set(v).add(m.id))} />
            ) : null}
            <Text style={[styles.titulo, { color: p.text }]}>{ESPECIE[m.species]}</Text>
            <Text style={[styles.cuerpo, { color: p.body }]}>{m.description}</Text>
            <Text style={[styles.meta, { color: p.muted }]}>
              {[m.sector, timeAgo(m.created_at)].filter(Boolean).join(' · ')}
            </Text>
            {m.contact_phone && !m.is_mine ? (
              <AppButton label={`Llamar al ${m.contact_phone}`} variant="secondary" icon="call-outline" onPress={() => Linking.openURL(`tel:${m.contact_phone}`)} />
            ) : null}
            {m.is_mine ? (
              <AppButton
                label={m.kind === 'perdida' ? 'Ya apareció' : 'Ya está con su familia'}
                variant="success"
                icon="checkmark-circle-outline"
                disabled={cerrar.isPending}
                onPress={() => cerrar.mutate(m.id, { onError: (e) => Alert.alert('No se pudo cerrar', (e as Error).message) })}
              />
            ) : (
              <ReportContentButton targetType="pet_report" targetId={m.id} />
            )}
          </Card>
        )}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  filtros: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: spacing.sm },
  etiqueta: { alignSelf: 'flex-start', borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 4, marginBottom: spacing.sm },
  etiquetaTexto: { fontFamily: fonts.bold, fontSize: 16, color: colors.blanco, letterSpacing: 0.5 },
  foto: { width: '100%', aspectRatio: 4 / 3, borderRadius: radius.md, marginBottom: spacing.sm, backgroundColor: colors.grisBorde },
  titulo: { fontFamily: fonts.bold, fontSize: 20 },
  cuerpo: { fontFamily: fonts.regular, fontSize: 18, lineHeight: 26 },
  meta: { fontFamily: fonts.regular, fontSize: 16, marginTop: 4, marginBottom: spacing.sm },
});
