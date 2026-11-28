import { ActivityIndicator, Linking, Platform, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { BackendSupplyPoint, SupplyKind } from '@/api/endpoints';
import { AppButton } from '@/components/AppButton';
import { Card } from '@/components/Card';
import { EmptyState } from '@/components/EmptyState';
import { Screen } from '@/components/Screen';
import { useSupplyPoints } from '@/hooks/useData';
import { usePalette } from '@/hooks/usePalette';
import type { IconName } from '@/i18n/icons';
import { sourceLine } from '@/i18n/labels';
import { useAppStore } from '@/store/app-store';
import { colors, fonts, spacing } from '@/theme';

const SUPPLY_KIND: Record<SupplyKind, { label: string; icon: IconName }> = {
  cisterna: { label: 'Cisterna de agua', icon: 'water' },
  viveres: { label: 'Entrega de víveres', icon: 'basket' },
  acopio: { label: 'Centro de acopio (recibe donaciones)', icon: 'cube' },
};

function abrirRuta(p: BackendSupplyPoint) {
  if (p.lat == null || p.lng == null) return;
  const url =
    Platform.OS === 'ios'
      ? `http://maps.apple.com/?daddr=${p.lat},${p.lng}&dirflg=w`
      : `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}&travelmode=walking`;
  void Linking.openURL(url);
}

// Dónde la municipalidad entrega agua y víveres. Queda guardado en el celular: se ve en modo avión.
export default function Acopio() {
  const p = usePalette();
  const puntos = useSupplyPoints();
  const isOnline = useAppStore((s) => s.isOnline);

  return (
    <Screen topInset={false}>
      <Text style={[styles.intro, { color: p.text }]}>
        Puntos oficiales de entrega de agua y víveres, y centros que reciben donaciones.
        {isOnline ? ' Se guardan en tu celular para verlos sin señal.' : ' Sin señal: ves la última lista guardada.'}
      </Text>

      {puntos.isLoading ? <ActivityIndicator color={p.primary} /> : null}
      {!puntos.isLoading && !puntos.data?.length ? (
        <EmptyState
          icon="water-outline"
          title="Sin puntos oficiales todavía"
          message={puntos.error ? 'No hay conexión ni una lista guardada.' : 'La municipalidad aún no registró puntos de entrega en tu zona.'}
        />
      ) : null}

      {(puntos.data ?? []).map((pt) => (
        <Card key={pt.id}>
          <View style={styles.fila}>
            <Ionicons name={SUPPLY_KIND[pt.kind].icon} size={28} color={pt.kind === 'acopio' ? colors.azul : colors.verdeExito} />
            <Text style={[styles.tipo, { color: p.text }]}>{SUPPLY_KIND[pt.kind].label}</Text>
          </View>
          <Text style={[styles.nombre, { color: p.text }]}>{pt.name}</Text>
          <Text selectable style={[styles.cuerpo, { color: p.text }]}>
            {pt.address}
          </Text>
          {pt.schedule ? <Text style={[styles.cuerpo, { color: p.text }]}>Horario: {pt.schedule}</Text> : null}
          {pt.notes ? <Text style={[styles.cuerpo, { color: p.body }]}>{pt.notes}</Text> : null}
          <Text style={[styles.fuente, { color: p.muted }]}>{sourceLine(pt.source, pt.verified_at)}</Text>
          {pt.lat != null && pt.lng != null && isOnline ? (
            <AppButton label="Cómo llegar" icon="walk-outline" variant="secondary" onPress={() => abrirRuta(pt)} />
          ) : null}
        </Card>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  intro: { fontFamily: fonts.regular, fontSize: 18, lineHeight: 26, marginBottom: spacing.md },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 4 },
  tipo: { fontFamily: fonts.semiBold, fontSize: 16, flex: 1 },
  nombre: { fontFamily: fonts.bold, fontSize: 21 },
  cuerpo: { fontFamily: fonts.regular, fontSize: 18, lineHeight: 26 },
  fuente: { fontFamily: fonts.regular, fontSize: 16, marginTop: spacing.xs },
});
