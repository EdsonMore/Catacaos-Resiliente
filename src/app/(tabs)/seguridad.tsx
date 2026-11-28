import { useState } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { AppButton } from '@/components/AppButton';
import { Card } from '@/components/Card';
import { Chip } from '@/components/Chip';
import { Screen } from '@/components/Screen';
import { ToggleRow } from '@/components/ToggleRow';
import { supabase } from '@/lib/supabase';
import { queryClient } from '@/lib/queryClient';
import { logger } from '@/utils/logger';
import { usePalette } from '@/hooks/usePalette';
import { useAppStore } from '@/store/app-store';
import { useMyAvatar, useMySavedLocation, useOutboxPending, useUpdateAvatar, useZones } from '@/hooks/useData';
import { flushOutbox } from '@/offline/sync';
import type { IconName } from '@/i18n/icons';
import { colors, fonts, radius, shadow, spacing } from '@/theme';
import { styles } from '@/features/perfil/styles';

// Accesos grandes a todo lo que protege al vecino y a su familia.
const ACCESOS: { title: string; icon: IconName; href: string; tono?: 'alerta' }[] = [
  { title: 'Mis reportes y SOS', icon: 'document-text', href: '/mis-reportes', tono: 'alerta' },
  { title: 'Albergues', icon: 'home', href: '/albergues' },
  { title: 'Ríos y quebradas', icon: 'water', href: '/rios', tono: 'alerta' },
  { title: 'Agua y víveres', icon: 'basket', href: '/acopio' },
  { title: 'Grupos de apoyo', icon: 'people', href: '/grupos' },
  { title: 'Mascotas', icon: 'paw', href: '/mascotas' },
  { title: 'Ayudar a un vecino', icon: 'hand-left', href: '/emergencia' },
  { title: 'Recursos', icon: 'cube', href: '/recursos' },
];

const MOTIVOS_EMERGENCIA = [
  'Lluvias intensas e inundaciones en Catacaos',
  'Colapso de desagüe',
  'Corte masivo de agua potable',
  'Alerta sísmica',
] as const;

export default function Perfil() {
  const p = usePalette();
  const simulatedEmergency = useAppStore((s) => s.simulatedEmergency);
  const serverEmergency = useAppStore((s) => s.serverEmergency);
  const setSimulatedEmergency = useAppStore((s) => s.setSimulatedEmergency);
  const emergencyReason = useAppStore((s) => s.emergencyReason);
  const setEmergencyReason = useAppStore((s) => s.setEmergencyReason);
  const simulatedOffline = useAppStore((s) => s.simulatedOffline);
  const setSimulatedOffline = useAppStore((s) => s.setSimulatedOffline);
  const isOnline = useAppStore((s) => s.isOnline);
  const clearSession = useAppStore((s) => s.clearSession);
  const zoneId = useAppStore((s) => s.zoneId);
  const userFullName = useAppStore((s) => s.userFullName) || 'Vecino';
  const userEmail = useAppStore((s) => s.userEmail);
  const { data: pendingOutbox = [], refetch: refetchOutbox } = useOutboxPending();
  const { data: zonas = [] } = useZones();
  const { data: savedLocation } = useMySavedLocation();
  const [sincronizando, setSincronizando] = useState(false);
  const [syncMensaje, setSyncMensaje] = useState<string | null>(null);

  const zonaActual = zonas.find((z) => z.id === zoneId);
  const nombreZona = zonaActual ? `${zonaActual.name}, ${zonaActual.city}` : 'Catacaos, Piura';
  const initials = userFullName
    .split(' ')
    .filter(Boolean)
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
  const emergenciaActiva = simulatedEmergency || serverEmergency;

  const { data: avatarUrl } = useMyAvatar();
  const actualizarFoto = useUpdateAvatar();
  const cambiarFoto = async () => {
    const permiso = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permiso.granted) {
      Alert.alert('Sin permiso', 'Activa el acceso a tus fotos para poner una foto de perfil.');
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.8 });
    if (res.canceled || !res.assets[0]) return;
    actualizarFoto.mutate(res.assets[0].uri, {
      onError: (e) => Alert.alert('No se pudo cambiar la foto', e instanceof Error ? e.message : 'Inténtalo con mejor señal.'),
    });
  };

  const handleLogout = async () => {
    // Evita que consultas en curso salgan sin token mientras se cierra la sesión.
    await queryClient.cancelQueries();
    queryClient.clear();
    try {
      await supabase.auth.signOut();
    } catch (err) {
      logger.warn('AUTH_LOGOUT', 'No se pudo cerrar la sesión en Supabase', err);
    }
    clearSession();
    router.replace('/welcome');
  };

  const reconectar = async () => {
    setSincronizando(true);
    setSyncMensaje(null);
    try {
      setSimulatedOffline(false);
      const enviados = await flushOutbox();
      await refetchOutbox();
      setSyncMensaje(
        enviados > 0
          ? `Se enviaron ${enviados} ${enviados === 1 ? 'reporte' : 'reportes'} guardados sin señal.`
          : 'Conexión restablecida: no había nada pendiente.',
      );
    } finally {
      setSincronizando(false);
    }
  };

  return (
    <Screen>
      <View style={styles.header}>
        <Text style={[styles.titulo, { color: p.text }]}>Mi Seguridad</Text>
      </View>

      <View style={{ marginBottom: spacing.md }}>
        <AppButton label="Reportar emergencia" variant="danger" icon="alert-circle-outline" onPress={() => router.push('/reportar')} />
      </View>

      <View style={hub.grid}>
        {ACCESOS.map((a) => (
          <Pressable
            key={a.href}
            accessibilityRole="button"
            accessibilityLabel={a.title}
            onPress={() => router.push(a.href as never)}
            style={({ pressed }) => [hub.tile, pressed && { opacity: 0.85 }]}
          >
            <Ionicons name={a.icon} size={38} color={a.tono === 'alerta' ? colors.rojo : colors.azul} />
            <Text style={[hub.tileText, { color: p.text }]}>{a.title}</Text>
          </Pressable>
        ))}
      </View>

      <Text style={[styles.seccionLabel, { color: p.text, marginTop: spacing.md, marginBottom: 8 }]}>Mi cuenta</Text>

      <Card>
        <View style={styles.usuarioRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={avatarUrl ? 'Cambiar mi foto de perfil' : 'Poner una foto de perfil'}
            onPress={cambiarFoto}
            disabled={actualizarFoto.isPending}
            hitSlop={8}
          >
            <View style={[styles.avatar, { backgroundColor: colors.azul, overflow: 'hidden' }]}>
              {actualizarFoto.isPending ? (
                <ActivityIndicator color={colors.blanco} />
              ) : avatarUrl ? (
                <Image source={{ uri: avatarUrl }} style={{ width: '100%', height: '100%' }} accessibilityIgnoresInvertColors />
              ) : (
                <Text style={styles.avatarText}>{initials || 'V'}</Text>
              )}
            </View>
            <View style={hub.camara}>
              <Ionicons name="camera" size={14} color={colors.blanco} />
            </View>
          </Pressable>
          <View style={styles.usuarioInfo}>
            <Text style={[styles.nombre, { color: p.text }]} numberOfLines={1}>
              {userFullName}
            </Text>
            {userEmail ? (
              <Text style={[styles.correo, { color: p.muted }]} numberOfLines={1}>
                {userEmail}
              </Text>
            ) : null}
          </View>
        </View>

        <View style={styles.cardDivider} />

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Configurar mi ubicación en el mapa"
          onPress={() => router.push('/ubicacion')}
          style={styles.ubicacionRow}
        >
          <View style={[styles.ubicacionIconBox, { backgroundColor: colors.azulSuave }]}>
            <Ionicons name="location-outline" size={18} color={colors.azul} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.ubicacionTitle, { color: p.text }]} numberOfLines={1}>
              {savedLocation?.address || 'Sin ubicación marcada'}
            </Text>
            <Text style={[styles.ubicacionSub, { color: p.muted }]} numberOfLines={1}>
              {savedLocation
                ? `${nombreZona} · sirve para guiarte al albergue más cercano`
                : `${nombreZona} · toca para marcar tu punto en el mapa`}
            </Text>
          </View>
          <View style={styles.ubicacionActionPill}>
            <Text style={styles.ubicacionActionText}>{savedLocation ? 'Cambiar' : 'Ubicar'}</Text>
            <Ionicons name="chevron-forward" size={14} color={colors.azul} />
          </View>
        </Pressable>
      </Card>

      <Text style={[styles.seccionLabel, { color: p.text, marginTop: spacing.md, marginBottom: 8 }]}>
        Emergencia y modo sin señal
      </Text>
      <Card>
        <ToggleRow label="Modo Catacaos (emergencia por lluvias)" value={emergenciaActiva} onChange={setSimulatedEmergency} />
        {emergenciaActiva ? (
          <View style={styles.demoSubBox}>
            <Text style={[styles.demoSubLabel, { color: p.muted }]}>Motivo de la emergencia:</Text>
            <View style={styles.catChips}>
              {MOTIVOS_EMERGENCIA.map((motivo) => (
                <Chip key={motivo} label={motivo} selected={emergencyReason === motivo} onPress={() => setEmergencyReason(motivo)} />
              ))}
            </View>
            <Pressable accessibilityRole="button" onPress={() => router.push('/emergencia')} style={styles.demoLinkRow}>
              <Text style={[styles.demoLinkText, { color: colors.rojo }]}>Abrir reportes y voluntarios</Text>
              <Ionicons name="arrow-forward" size={15} color={colors.rojo} />
            </Pressable>
          </View>
        ) : null}

        <View style={styles.separador} />

        <ToggleRow
          label="Simular modo sin señal"
          value={simulatedOffline || !isOnline}
          onChange={(offlineActivo) => {
            setSyncMensaje(null);
            setSimulatedOffline(offlineActivo);
            void refetchOutbox();
          }}
        />

        <View style={styles.outboxStatusBox}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.outboxStatusTitle, { color: p.text }]}>
              {pendingOutbox.length > 0
                ? `${pendingOutbox.length} ${pendingOutbox.length === 1 ? 'reporte guardado' : 'reportes guardados'} en el celular`
                : 'Nada pendiente de envío'}
            </Text>
            <Text style={[styles.outboxStatusSub, { color: p.muted }]}>
              {!isOnline
                ? 'Sin señal: los reportes que hagas se guardan y se envían solos al volver la conexión.'
                : pendingOutbox.length > 0
                  ? 'Se están reintentando automáticamente.'
                  : 'Tus reportes se envían al instante.'}
            </Text>
            {syncMensaje ? <Text style={[styles.syncFeedbackText, { color: colors.verdeExito }]}>{syncMensaje}</Text> : null}
          </View>
          {!isOnline || pendingOutbox.length > 0 ? (
            <Pressable
              accessibilityRole="button"
              disabled={sincronizando}
              onPress={reconectar}
              style={[styles.syncNowBtn, { backgroundColor: colors.azul }]}
            >
              <Ionicons name="cloud-upload-outline" size={15} color={colors.blanco} />
              <Text style={styles.syncNowBtnText}>{sincronizando ? 'Enviando...' : 'Reconectar y enviar'}</Text>
            </Pressable>
          ) : null}
        </View>
      </Card>

      <Text style={[styles.seccionLabel, { color: p.text, marginTop: spacing.md, marginBottom: 8 }]}>Ajustes y cuenta</Text>
      <Card>
        <Pressable accessibilityRole="button" onPress={() => router.push('/welcome')} style={styles.menuItemRow}>
          <Ionicons name="help-circle-outline" size={20} color={colors.azul} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.menuItemTitle, { color: p.text }]}>Ver guía de uso</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={p.muted} />
        </Pressable>

        <View style={styles.separador} />

        <Pressable accessibilityRole="button" onPress={handleLogout} style={styles.menuItemRow}>
          <Ionicons name="log-out-outline" size={20} color={colors.rojo} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.menuItemTitle, { color: colors.rojo }]}>Cerrar sesión</Text>
          </View>
        </Pressable>
      </Card>
    </Screen>
  );
}

const hub = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12, marginBottom: spacing.sm },
  tile: {
    width: '48.5%',
    minHeight: 120,
    backgroundColor: colors.blanco,
    borderRadius: radius.lg,
    padding: 14,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    ...shadow,
  },
  tileText: { fontFamily: fonts.bold, fontSize: 18, textAlign: 'center' },
  // Insignia de cámara: indica que el avatar se puede tocar.
  camara: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.rojo,
    borderWidth: 2,
    borderColor: colors.blanco,
  },
});
