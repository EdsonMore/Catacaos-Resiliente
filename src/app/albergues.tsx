import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Linking, Platform, StyleSheet, Text, View } from 'react-native';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';
import { AppButton } from '@/components/AppButton';
import { Card } from '@/components/Card';
import { EmptyState } from '@/components/EmptyState';
import { Screen } from '@/components/Screen';
import { useMySavedLocation, useShelters } from '@/hooks/useData';
import { usePalette } from '@/hooks/usePalette';
import { shelterServiceLabel, shelterStatusLabel } from '@/i18n/labels';
import { useAppStore } from '@/store/app-store';
import { colors, fonts, radius, spacing } from '@/theme';
import { distanceMetersBetween, type Coords } from '@/utils/geo';

const RUMBOS = ['norte', 'noreste', 'este', 'sureste', 'sur', 'suroeste', 'oeste', 'noroeste'];

// Rumbo aproximado de a hacia b: sirve para orientarse aunque el mapa no cargue sin señal.
function rumbo(a: Coords, b: Coords): string {
  const rad = (d: number) => (d * Math.PI) / 180;
  const y = Math.sin(rad(b.lng - a.lng)) * Math.cos(rad(b.lat));
  const x = Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) - Math.sin(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(rad(b.lng - a.lng));
  const grados = ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
  return RUMBOS[Math.round(grados / 45) % 8];
}

function comoLlegar(destino: Coords) {
  const url =
    Platform.OS === 'ios'
      ? `http://maps.apple.com/?daddr=${destino.lat},${destino.lng}&dirflg=w`
      : `https://www.google.com/maps/dir/?api=1&destination=${destino.lat},${destino.lng}&travelmode=walking`;
  Linking.openURL(url).catch(() =>
    Alert.alert('No se pudo abrir el mapa', 'Sigue la dirección y el rumbo que aparecen en la tarjeta.'),
  );
}

export default function Albergues() {
  const p = usePalette();
  const albergues = useShelters();
  const { data: guardada } = useMySavedLocation();
  const isOnline = useAppStore((s) => s.isOnline);
  const [gps, setGps] = useState<Coords | null>(null);

  // GPS funciona sin señal de datos; si tarda, se usa la ubicación guardada del perfil.
  useEffect(() => {
    let activo = true;
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return;
      const pos =
        (await Location.getLastKnownPositionAsync()) ??
        (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
      if (activo && pos) setGps({ lat: pos.coords.latitude, lng: pos.coords.longitude });
    })().catch(() => undefined);
    return () => {
      activo = false;
    };
  }, []);

  const yo: Coords | null = useMemo(
    () => gps ?? (guardada ? { lat: guardada.lat, lng: guardada.lng } : null),
    [gps, guardada],
  );

  // Abiertos primero y, entre ellos, el más cercano.
  const lista = useMemo(() => {
    const peso = { abierto: 0, lleno: 1, cerrado: 2 } as const;
    return (albergues.data ?? [])
      .map((a) => ({ ...a, metros: yo ? distanceMetersBetween(yo, { lat: a.lat, lng: a.lng }) : null }))
      .sort((a, b) => peso[a.status] - peso[b.status] || (a.metros ?? 0) - (b.metros ?? 0));
  }, [albergues.data, yo]);

  const hayPrueba = lista.some((a) => a.is_simulated);

  return (
    <Screen scroll={false} topInset={false}>
      <FlatList
        data={lista}
        keyExtractor={(a) => a.id}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 80 }}
        ListHeaderComponent={
          <View style={{ marginBottom: spacing.sm }}>
            <Text style={[styles.titulo, { color: p.text }]}>Puntos seguros habilitados</Text>
            <Text style={[styles.detalle, { color: p.muted }]}>
              {yo ? 'Ordenados del más cercano al más lejano.' : 'Activa tu ubicación para verlos por cercanía.'}
              {isOnline ? '' : ' Sin señal: se muestra la última lista guardada.'}
            </Text>
            {hayPrueba ? (
              <Text style={[styles.detalle, { color: colors.rojo, marginTop: 4 }]}>
                Datos de ejemplo: confirma con la Municipalidad de Catacaos antes de desplazarte.
              </Text>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          albergues.isLoading ? (
            <ActivityIndicator color={p.primary} style={{ marginVertical: spacing.md }} />
          ) : (
            <EmptyState
              icon="home-outline"
              title={albergues.error ? 'No se pudo cargar' : 'Sin albergues registrados'}
              message={
                albergues.error
                  ? 'Sin señal y sin una lista guardada. Llama al 116 (Bomberos) para saber a dónde ir.'
                  : 'La municipalidad aún no registró puntos seguros en tu zona.'
              }
            />
          )
        }
        renderItem={({ item: a }) => {
          const libre = a.capacity != null ? Math.max(a.capacity - a.occupancy, 0) : null;
          const pct = a.capacity ? Math.min(a.occupancy / a.capacity, 1) : 0;
          const color = a.status === 'abierto' ? colors.verdeExito : colors.rojo;
          return (
            <Card>
              <View style={styles.fila}>
                <Text style={[styles.nombre, { color: p.text, flex: 1 }]}>{a.name}</Text>
                <View style={[styles.estado, { backgroundColor: color }]}>
                  <Text style={styles.estadoTexto}>{shelterStatusLabel[a.status]}</Text>
                </View>
              </View>
              {a.address ? <Text style={[styles.detalle, { color: p.muted }]}>{a.address}</Text> : null}
              {a.metros != null && yo ? (
                <View style={styles.fila}>
                  <Ionicons name="navigate-outline" size={16} color={colors.azul} />
                  <Text style={[styles.detalle, { color: p.text, flex: 1 }]}>
                    {a.metros < 1000 ? `${a.metros} m` : `${(a.metros / 1000).toFixed(1)} km`} hacia el{' '}
                    {rumbo(yo, { lat: a.lat, lng: a.lng })} · {Math.max(1, Math.round(a.metros / 75))} min a pie
                  </Text>
                </View>
              ) : null}
              {a.capacity != null ? (
                <>
                  <View style={[styles.barra, { backgroundColor: colors.grisBorde }]}>
                    <View style={[styles.barraLlena, { width: `${pct * 100}%`, backgroundColor: pct >= 0.9 ? colors.rojo : colors.verdeExito }]} />
                  </View>
                  <Text style={[styles.detalle, { color: p.muted }]}>
                    {libre} cupos libres de {a.capacity}
                  </Text>
                </>
              ) : null}
              {a.services.length ? (
                <Text style={[styles.detalle, { color: p.muted, marginTop: 4 }]}>
                  Tiene: {a.services.map((s) => shelterServiceLabel[s] ?? s).join(', ')}
                </Text>
              ) : null}
              <AppButton
                label="Cómo llegar"
                variant={a.status === 'abierto' ? 'primary' : 'secondary'}
                icon="walk-outline"
                onPress={() => comoLlegar({ lat: a.lat, lng: a.lng })}
              />
              {a.phone ? (
                <AppButton label={`Llamar al ${a.phone}`} variant="link" onPress={() => Linking.openURL(`tel:${a.phone}`)} />
              ) : null}
            </Card>
          );
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  titulo: { fontSize: 22, fontFamily: fonts.section, marginBottom: 4 },
  nombre: { fontSize: 18, fontFamily: fonts.bold },
  detalle: { fontSize: 15, fontFamily: fonts.regular, lineHeight: 21 },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  estado: { borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 3 },
  estadoTexto: { color: colors.blanco, fontFamily: fonts.bold, fontSize: 12 },
  barra: { height: 8, borderRadius: 4, overflow: 'hidden', marginTop: spacing.sm, marginBottom: 4 },
  barraLlena: { height: 8, borderRadius: 4 },
});
