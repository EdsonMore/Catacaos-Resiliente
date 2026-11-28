import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { AppButton } from '@/components/AppButton';
import { AppModal } from '@/components/AppModal';
import { Chip } from '@/components/Chip';
import { OtroInput } from '@/components/OtroInput';
import { Screen } from '@/components/Screen';
import { ToggleRow } from '@/components/ToggleRow';
import { usePalette } from '@/hooks/usePalette';
import { useCreateReport } from '@/hooks/useData';
import {
  REPORT_CATEGORIES,
  WATER_LEVELS,
  escalationMinutes,
  reportCategoryIcon,
  reportCategoryLabel,
  resourceLabel,
  waterLevelLabel,
} from '@/i18n/labels';
import type { ReportCategory, ResourceType, WaterLevel } from '@/types';
import { colors, fonts, radius, spacing } from '@/theme';
import { searchAddresses, type AddressItem } from '@/utils/catacaosAddresses';
import { sendSosSms } from '@/utils/sos';
import { selectNetQuality, useAppStore } from '@/store/app-store';

const necesidades = Object.keys(resourceLabel) as ResourceType[];

// Sin señal el GPS puede tardar mucho en fijar: se espera 10 s y luego se usa la última posición conocida.
async function posicionConTope(): Promise<{ lat: number; lng: number } | null> {
  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== 'granted') return null;
  // Batería baja: no se enciende el GPS, se usa la última posición conocida.
  if (useAppStore.getState().batterySaver) {
    const last = await Location.getLastKnownPositionAsync();
    return last ? { lat: last.coords.latitude, lng: last.coords.longitude } : null;
  }
  const tope = new Promise<null>((resolve) => setTimeout(() => resolve(null), 10_000));
  const pos =
    (await Promise.race([Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }), tope])) ??
    (await Location.getLastKnownPositionAsync());
  return pos ? { lat: pos.coords.latitude, lng: pos.coords.longitude } : null;
}

export default function Reportar() {
  const p = usePalette();
  const crear = useCreateReport();
  const [categoria, setCategoria] = useState<ReportCategory | null>(null);
  const [nivelAgua, setNivelAgua] = useState<WaterLevel | null>(null);
  const [descripcion, setDescripcion] = useState('');
  const [quien, setQuien] = useState('');
  const [donde, setDonde] = useState('');
  const [needs, setNeeds] = useState<ResourceType[]>([]);
  const [otraNecesidad, setOtraNecesidad] = useState('');
  const [anonimo, setAnonimo] = useState(true);
  // En una inundación la ubicación aproximada es lo que permite ver el mapa de calor y llegar.
  const [conUbicacion, setConUbicacion] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [sugerencias, setSugerencias] = useState<AddressItem[]>([]);
  const [mostrarSugerencias, setMostrarSugerencias] = useState(false);
  const [buscandoUbicacion, setBuscandoUbicacion] = useState(false);
  const [suggestedCoords, setSuggestedCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [foto, setFoto] = useState<string | null>(null);
  const calidadRed = useAppStore(selectNetQuality);

  // Autocompletado de vías y centros poblados de Catacaos (el catálogo local funciona sin señal)
  useEffect(() => {
    let activo = true;
    const timer = setTimeout(async () => {
      const q = donde.trim();
      if (q.length < 2) {
        if (activo) {
          setSugerencias([]);
          setMostrarSugerencias(false);
        }
        return;
      }

      if (activo) setBuscandoUbicacion(true);
      try {
        const res = await searchAddresses(q);
        if (activo) {
          setSugerencias(res);
          setMostrarSugerencias(res.length > 0);
        }
      } catch {
        if (activo) setSugerencias([]);
      } finally {
        if (activo) setBuscandoUbicacion(false);
      }
    }, 220);

    return () => {
      activo = false;
      clearTimeout(timer);
    };
  }, [donde]);

  // Modal de confirmación al enviar reporte exitosamente
  const [confirmacion, setConfirmacion] = useState<'sent' | 'queued' | null>(null);
  const cerrarConfirmacion = () => {
    setConfirmacion(null);
    // Los propios ya no salen en Emergencia ni en el mapa: el vecino sigue su reporte aquí.
    router.replace('/mis-reportes');
  };

  const toggleNeed = (n: ResourceType) =>
    setNeeds((prev) => (prev.includes(n) ? prev.filter((x) => x !== n) : [...prev, n]));

  const enviar = async () => {
    if (submitting || crear.isPending) return;
    setSubmitting(true);
    try {
      const location = conUbicacion
        ? suggestedCoords || (await posicionConTope().catch(() => null))
        : null;
      if (!categoria) return;
      // Para reportar rápido, la descripción es opcional: sin ella se usa la categoría.
      const base = descripcion.trim() || reportCategoryLabel[categoria];
      const { queued, photoSkipped } = await crear.mutateAsync({
        photoUri: foto,
        category: categoria,
        waterLevel: nivelAgua,
        description:
          needs.includes('otro') && otraNecesidad.trim() ? `${base} (Otra necesidad: ${otraNecesidad.trim()})` : base,
        needs,
        affectedName: quien,
        locationDetail: donde,
        isAnonymous: anonimo,
        location,
      });
      setConfirmacion(queued ? 'queued' : 'sent');
      if (photoSkipped) Alert.alert('Reporte enviado sin foto', 'La señal está débil: priorizamos que tu reporte llegue. La foto no se envió.');
    } catch (err) {
      Alert.alert('No se pudo enviar el reporte', (err as Error)?.message ?? 'Inténtalo de nuevo.');
    } finally {
      setSubmitting(false);
    }
  };

  const elegirFoto = async () => {
    const permiso = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permiso.granted) {
      Alert.alert('Sin permiso', 'Activa el acceso a tus fotos para adjuntar una.');
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
    if (!res.canceled && res.assets[0]) setFoto(res.assets[0].uri);
  };

  // SOS por SMS: sirve sin datos móviles. Lleva la categoría, la dirección escrita y la posición.
  const enviarSms = () =>
    sendSosSms({
      need: categoria ? reportCategoryLabel[categoria] : null,
      address: donde.trim() || null,
      coords: suggestedCoords,
    });

  const seleccionarSugerencia = (item: AddressItem) => {
    setDonde(item.title);
    if (item.coords) {
      setSuggestedCoords(item.coords);
    }
    setMostrarSugerencias(false);
  };

  return (
    <Screen topInset={false}>
      <Text style={[styles.titulo, { color: p.text }]}>Reportar una emergencia</Text>
      <Text style={[styles.label, { color: p.text }]}>¿Qué está pasando?</Text>
      <View style={styles.categorias}>
        {REPORT_CATEGORIES.map((c) => {
          const activa = categoria === c;
          const critica = c === 'persona_atrapada' || c === 'vivienda_riesgo';
          return (
            <Pressable
              key={c}
              accessibilityRole="radio"
              accessibilityState={{ selected: activa }}
              onPress={() => setCategoria(c)}
              style={[
                styles.categoria,
                { borderColor: activa ? colors.rojo : p.border, backgroundColor: activa ? colors.rojoSuave : colors.blanco },
              ]}
            >
              <Ionicons name={reportCategoryIcon[c]} size={24} color={critica || activa ? colors.rojo : colors.azul} />
              <Text style={[styles.categoriaTexto, { color: p.text }]}>{reportCategoryLabel[c]}</Text>
            </Pressable>
          );
        })}
      </View>
      {categoria ? (
        <Text style={[styles.nota, { color: p.muted }]}>
          Si nadie se suma a ayudar en {escalationMinutes(categoria, nivelAgua)} min, se vuelve a avisar a toda tu zona.
        </Text>
      ) : null}

      {categoria === 'calle_inundada' ? (
        <>
          <Text style={[styles.label, { color: p.text }]}>¿Hasta dónde llega el agua?</Text>
          <View style={styles.chips}>
            {WATER_LEVELS.map((w) => (
              <Chip key={w} label={waterLevelLabel[w]} selected={nivelAgua === w} onPress={() => setNivelAgua(w)} />
            ))}
          </View>
        </>
      ) : null}

      <Text style={[styles.label, { color: p.text }]}>Cuéntanos más (opcional)</Text>
      <TextInput
        value={descripcion}
        onChangeText={setDescripcion}
        placeholder="Ej: Familia con niños en el techo, el agua sigue subiendo"
        placeholderTextColor={colors.gris}
        multiline
        maxLength={500}
        style={[styles.input, { borderColor: p.border, color: p.text }]}
      />
      <Text style={[styles.nota, { color: p.muted }]}>
        Esta descripción la ve toda tu zona: no escribas aquí nombres ni direcciones, van en los campos de abajo.
      </Text>

      <Text style={[styles.label, { color: p.text }]}>¿Quién necesita ayuda? (opcional)</Text>
      <TextInput
        value={quien}
        onChangeText={setQuien}
        placeholder="Ej: Doña Rosa, adulta mayor"
        placeholderTextColor={colors.gris}
        maxLength={100}
        style={[styles.inputLinea, { borderColor: p.border, color: p.text }]}
      />

      <View style={styles.dondeHeaderRow}>
        <Text style={[styles.label, { color: p.text, marginTop: 0, marginBottom: 0 }]}>¿Dónde está?</Text>
        {buscandoUbicacion ? <ActivityIndicator size="small" color={colors.azul} /> : null}
      </View>
      <TextInput
        value={donde}
        onChangeText={(text) => {
          setDonde(text);
          setSuggestedCoords(null);
        }}
        onFocus={() => {
          if (sugerencias.length > 0) setMostrarSugerencias(true);
        }}
        placeholder="Ej: Jr. Ica, Monte Sullón o Simbilá"
        placeholderTextColor={colors.gris}
        maxLength={200}
        style={[styles.inputLinea, { borderColor: p.border, color: p.text }]}
      />

      {mostrarSugerencias && sugerencias.length > 0 ? (
        <View style={[styles.sugerenciasBox, { borderColor: p.border, backgroundColor: colors.blanco }]}>
          <Text style={[styles.sugerenciasTitulo, { color: p.muted }]}>
            Calles y centros poblados de Catacaos
          </Text>
          {sugerencias.map((item, idx) => (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              accessibilityLabel={`Elegir ${item.title}`}
              style={({ pressed }) => [
                styles.sugerenciaFila,
                idx > 0 && { borderTopWidth: 1, borderTopColor: p.border },
                pressed && { backgroundColor: p.highlight },
              ]}
              onPress={() => seleccionarSugerencia(item)}
            >
              <Ionicons name="location-outline" size={18} color={colors.azul} style={{ marginTop: 2 }} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.sugerenciaTitulo, { color: p.text }]}>{item.title}</Text>
                <Text style={[styles.sugerenciaSub, { color: p.muted }]}>{item.subtitle}</Text>
              </View>
            </Pressable>
          ))}
        </View>
      ) : null}

      <Text style={[styles.nota, { color: p.muted }]}>
        El nombre y la dirección solo los ven los vecinos que se sumen a ayudar y el comité.
      </Text>

      <Text style={[styles.label, { color: p.text }]}>¿Qué necesita?</Text>
      <View style={styles.chips}>
        {necesidades.map((n) => (
          <Chip key={n} label={resourceLabel[n]} selected={needs.includes(n)} onPress={() => toggleNeed(n)} />
        ))}
      </View>

      {needs.includes('otro') ? (
        <OtroInput
          label="Escribe qué otra cosa necesita"
          value={otraNecesidad}
          onChangeText={setOtraNecesidad}
          placeholder="Ej: Silla de ruedas"
        />
      ) : null}
      <ToggleRow label="Reportar de forma anónima" value={anonimo} onChange={setAnonimo} />
      <ToggleRow label="Agregar mi ubicación aproximada" value={conUbicacion} onChange={setConUbicacion} />

      <Text style={[styles.label, { color: p.text }]}>Foto (opcional)</Text>
      <Text style={[styles.nota, { color: p.muted, marginBottom: 6 }]}>
        {calidadRed === 'good'
          ? 'Se reduce a unos 200 KB para que suba con poca señal. Solo la ven los voluntarios y el comité.'
          : 'Con señal débil el reporte se envía sin foto, para que llegue rápido.'}
      </Text>
      <AppButton label={foto ? 'Foto lista · cambiar' : 'Adjuntar foto'} variant="secondary" icon="camera-outline" onPress={elegirFoto} />
      {foto ? <AppButton label="Quitar foto" variant="link" onPress={() => setFoto(null)} /> : null}
      <Text style={[styles.nota, { color: p.muted }]}>
        La ubicación se redondea a unos 100 metros. Nunca se guarda la dirección exacta.
      </Text>

      <Text style={[styles.nota, { color: colors.rojo, fontWeight: '600' }]}>
        Si es urgente, llama al 105 (Policía), 116 (Bomberos) o 106 (SAMU). Este reporte no reemplaza una llamada de emergencia.
      </Text>
      <AppButton
        label={submitting || crear.isPending ? 'Enviando reporte...' : 'Enviar reporte'}
        loading={submitting || crear.isPending}
        variant="primary"
        onPress={enviar}
        disabled={
          !categoria ||
          (categoria === 'calle_inundada' && !nivelAgua) ||
          (descripcion.trim().length > 0 && descripcion.trim().length < 5) ||
          (donde.trim().length < 5 && !conUbicacion) ||
          (needs.includes('otro') && otraNecesidad.trim().length < 3) ||
          submitting ||
          crear.isPending
        }
      />
      <AppButton label="Enviar SOS por SMS (sin internet)" variant="secondary" icon="chatbubble-ellipses-outline" onPress={enviarSms} />
      <Text style={[styles.nota, { color: p.muted }]}>
        El SMS funciona con solo señal de llamadas. Se abre tu app de mensajes con el texto listo: elige a quién enviarlo.
      </Text>

      <AppModal visible={confirmacion !== null} onClose={cerrarConfirmacion} overlayStyle={styles.overlay} cardStyle={styles.modalCard}>
        <Ionicons
          name={confirmacion === 'queued' ? 'cloud-offline-outline' : 'checkmark-circle'}
          size={52}
          color={confirmacion === 'queued' ? colors.azul : colors.verdeExito}
          style={{ alignSelf: 'center' }}
        />
        <Text style={[styles.modalTitulo, { color: p.text }]}>
          {confirmacion === 'queued' ? 'Guardado sin conexión' : 'Reporte enviado correctamente'}
        </Text>
        <Text style={[styles.modalTexto, { color: p.body }]}>
          {confirmacion === 'queued'
            ? 'El reporte se enviará automáticamente en cuanto vuelva la conexión.'
            : 'Tu reporte ha sido publicado. Los vecinos de tu zona y el comité de emergencia ya pueden verlo para coordinar apoyo.'}
        </Text>
        <AppButton label="Ver reportes" variant="primary" onPress={cerrarConfirmacion} />
      </AppModal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  titulo: { fontFamily: fonts.section, fontSize: 28, marginBottom: spacing.xs },
  label: { fontFamily: fonts.semiBold, fontSize: 18, marginTop: spacing.md, marginBottom: 6 },
  dondeHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.md,
    marginBottom: 6,
  },
  input: {
    minHeight: 110,
    borderWidth: 1.5,
    borderRadius: radius.md,
    padding: 12,
    fontFamily: fonts.regular,
    fontSize: 18,
    textAlignVertical: 'top',
    backgroundColor: colors.blanco,
  },
  inputLinea: {
    borderWidth: 1.5,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: fonts.regular,
    fontSize: 18,
    backgroundColor: colors.blanco,
  },
  sugerenciasBox: {
    borderWidth: 1.5,
    borderRadius: radius.md,
    marginTop: 6,
    marginBottom: spacing.xs,
    overflow: 'hidden',
  },
  sugerenciasTitulo: {
    fontFamily: fonts.semiBold,
    fontSize: 15,
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 4,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  sugerenciaFila: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  sugerenciaTitulo: {
    fontFamily: fonts.bold,
    fontSize: 18,
  },
  sugerenciaSub: {
    fontFamily: fonts.regular,
    fontSize: 16,
    marginTop: 2,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap' },
  categorias: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.xs },
  categoria: {
    width: '48%',
    flexGrow: 1,
    minHeight: 72,
    borderWidth: 2,
    borderRadius: radius.md,
    padding: 10,
    gap: 4,
    justifyContent: 'center',
  },
  categoriaTexto: { fontFamily: fonts.semiBold, fontSize: 18, lineHeight: 25 },
  nota: { fontFamily: fonts.regular, fontSize: 18, marginTop: 4, marginBottom: spacing.md },
  overlay: { flex: 1, backgroundColor: 'rgba(19, 46, 102, 0.5)', justifyContent: 'center', padding: spacing.lg },
  modalCard: { backgroundColor: colors.blanco, borderRadius: radius.xl, padding: spacing.lg, width: '100%', maxWidth: 400, alignSelf: 'center', gap: spacing.sm },
  modalTitulo: { fontFamily: fonts.bold, fontSize: 22, textAlign: 'center' },
  modalTexto: { fontFamily: fonts.regular, fontSize: 18, lineHeight: 28, textAlign: 'center', marginBottom: spacing.sm },
});
