import { useState } from 'react';
import { Alert, Image, StyleSheet, Text, TextInput, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { AppButton } from '@/components/AppButton';
import { Chip } from '@/components/Chip';
import { Screen } from '@/components/Screen';
import { ToggleRow } from '@/components/ToggleRow';
import { useCreatePet } from '@/hooks/useData';
import { usePalette } from '@/hooks/usePalette';
import { supabase } from '@/lib/supabase';
import { useAppStore } from '@/store/app-store';
import { colors, fonts, radius, spacing } from '@/theme';
import { generateUUID } from '@/utils/uuid';

// Sube la foto a Supabase Storage (carpeta del propio vecino) y devuelve su URL pública.
async function subirFoto(uri: string, userId: string): Promise<string> {
  const blob = await (await fetch(uri)).arrayBuffer();
  const path = `${userId}/${generateUUID()}.jpg`;
  const { error } = await supabase.storage.from('pet-photos').upload(path, blob, { contentType: 'image/jpeg' });
  if (error) throw new Error('No se pudo subir la foto. Inténtalo de nuevo o publica sin foto.');
  return supabase.storage.from('pet-photos').getPublicUrl(path).data.publicUrl;
}

export default function NuevaMascota() {
  const p = usePalette();
  const crear = useCreatePet();
  const userId = useAppStore((s) => s.userId);
  const [kind, setKind] = useState<'perdida' | 'encontrada'>('perdida');
  const [species, setSpecies] = useState<'perro' | 'gato' | 'otro'>('perro');
  const [descripcion, setDescripcion] = useState('');
  const [sector, setSector] = useState('');
  const [telefono, setTelefono] = useState('');
  const [conUbicacion, setConUbicacion] = useState(false);
  const [foto, setFoto] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const elegirFoto = async () => {
    const permiso = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permiso.granted) {
      Alert.alert('Sin permiso', 'Activa el acceso a tus fotos para adjuntar una.');
      return;
    }
    // Foto chica (calidad 0.5, recortada): sube rápido con poca señal y gasta pocos datos.
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [4, 3], quality: 0.5 });
    if (!res.canceled && res.assets[0]) setFoto(res.assets[0].uri);
  };

  const publicar = async () => {
    if (!userId || enviando) return;
    setEnviando(true);
    try {
      let coords: { lat: number; lng: number } | null = null;
      if (conUbicacion) {
        const { status } = await Location.requestForegroundPermissionsAsync();
        const pos = status === 'granted' ? await Location.getLastKnownPositionAsync() : null;
        if (pos) coords = { lat: pos.coords.latitude, lng: pos.coords.longitude }; // el backend la redondea a ~110 m
      }
      const photo_url = foto ? await subirFoto(foto, userId) : null;
      await crear.mutateAsync({
        kind,
        species,
        description: descripcion.trim(),
        sector: sector.trim() || null,
        contact_phone: telefono.trim() || null,
        photo_url,
        lat: coords?.lat ?? null,
        lng: coords?.lng ?? null,
      });
      router.back();
    } catch (e) {
      Alert.alert('No se pudo publicar', (e as Error).message);
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Screen topInset={false}>
      <Text style={[styles.label, { color: p.text }]}>¿Qué pasó?</Text>
      <View style={styles.chips}>
        <Chip label="Se me perdió" selected={kind === 'perdida'} onPress={() => setKind('perdida')} />
        <Chip label="Encontré una" selected={kind === 'encontrada'} onPress={() => setKind('encontrada')} />
      </View>

      <Text style={[styles.label, { color: p.text }]}>¿Qué animal es?</Text>
      <View style={styles.chips}>
        <Chip label="Perro" selected={species === 'perro'} onPress={() => setSpecies('perro')} />
        <Chip label="Gato" selected={species === 'gato'} onPress={() => setSpecies('gato')} />
        <Chip label="Otro" selected={species === 'otro'} onPress={() => setSpecies('otro')} />
      </View>

      <Text style={[styles.label, { color: p.text }]}>Foto (opcional)</Text>
      {foto ? <Image source={{ uri: foto }} style={styles.foto} accessibilityLabel="Foto elegida" /> : null}
      <AppButton label={foto ? 'Cambiar foto' : 'Elegir foto'} variant="secondary" icon="image-outline" onPress={elegirFoto} />

      <Text style={[styles.label, { color: p.text }]}>Descripción</Text>
      <TextInput
        value={descripcion}
        onChangeText={setDescripcion}
        multiline
        maxLength={500}
        placeholder="Ej: Perro mediano, marrón, collar rojo, responde a «Toby»"
        placeholderTextColor={colors.gris}
        style={[styles.input, styles.multilinea, { borderColor: p.border, color: p.text }]}
      />

      <Text style={[styles.label, { color: p.text }]}>Zona aproximada</Text>
      <TextInput
        value={sector}
        onChangeText={setSector}
        maxLength={80}
        placeholder="Ej: cerca de la plaza de Monte Sullón"
        placeholderTextColor={colors.gris}
        style={[styles.input, { borderColor: p.border, color: p.text }]}
      />
      <ToggleRow label="Agregar mi ubicación aproximada (~100 m)" value={conUbicacion} onChange={setConUbicacion} />

      <Text style={[styles.label, { color: p.text }]}>Teléfono de contacto (opcional)</Text>
      <TextInput
        value={telefono}
        onChangeText={setTelefono}
        keyboardType="phone-pad"
        maxLength={15}
        placeholder="Lo verán los vecinos de tu zona"
        placeholderTextColor={colors.gris}
        style={[styles.input, { borderColor: p.border, color: p.text }]}
      />

      <AppButton
        label={enviando ? 'Publicando…' : 'Publicar'}
        icon="paw"
        loading={enviando}
        disabled={descripcion.trim().length < 5 || enviando}
        onPress={publicar}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  label: { fontFamily: fonts.semiBold, fontSize: 18, marginTop: spacing.md, marginBottom: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap' },
  foto: { width: '100%', aspectRatio: 4 / 3, borderRadius: radius.md, marginBottom: spacing.sm },
  input: {
    borderWidth: 2,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: fonts.regular,
    fontSize: 18,
    backgroundColor: colors.blanco,
  },
  multilinea: { minHeight: 110, textAlignVertical: 'top' },
});
