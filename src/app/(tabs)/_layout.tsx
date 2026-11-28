import { useEffect } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Tabs, usePathname } from 'expo-router';
import { EmergencyFab } from '@/components/EmergencyFab';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useEmergencyState } from '@/hooks/useData';
import { usePalette } from '@/hooks/usePalette';
import type { IconName } from '@/i18n/icons';
import { useAppStore } from '@/store/app-store';
import { colors, fonts, radius } from '@/theme';

function TabIcon({ focused, on, off }: { focused: boolean; on: IconName; off: IconName }) {
  const p = usePalette();
  return (
    <View style={[styles.iconPill, focused && { backgroundColor: p.highlight }]}>
      <Ionicons name={focused ? on : off} size={30} color={focused ? p.text : colors.gris} />
    </View>
  );
}

export default function TabsLayout() {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const { data: emergency } = useEmergencyState();
  const pathname = usePathname();
  // El botón flotante de emergencia sobra donde ya se está reportando o en el centro de seguridad.
  const sinFab = pathname.endsWith('/reportar') || pathname.endsWith('/seguridad');
  const enInicio = pathname.endsWith('/inicio') || pathname.endsWith('/mapa');

  const bottomPadding = Math.max(insets.bottom, 12);
  const totalBarHeight = 76 + bottomPadding;

  useEffect(() => {
    if (emergency) useAppStore.getState().setServerEmergency(emergency.status === 'activa');
  }, [emergency]);

  return (
    <View style={{ flex: 1 }}>
      <Tabs
        id="tabs"
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: p.text,
          tabBarInactiveTintColor: colors.gris,
          tabBarStyle: [
            styles.bar,
            {
              height: totalBarHeight,
              paddingBottom: bottomPadding,
            },
          ],
          tabBarLabelStyle: styles.label,
        }}
      >
        <Tabs.Screen
          name="inicio"
          options={{
            title: 'Inicio',
            tabBarIcon: ({ focused }) => <TabIcon focused={focused} on="home" off="home-outline" />,
          }}
        />
        <Tabs.Screen
          name="mapa"
          options={{
            title: 'Mapa',
            tabBarIcon: ({ focused }) => <TabIcon focused={focused} on="map" off="map-outline" />,
          }}
        />
        {/* Reportar sale de la barra: se abre con el botón flotante del mapa o el acceso de Inicio. */}
        <Tabs.Screen name="reportar" options={{ title: 'Reportar', href: null }} />
        <Tabs.Screen
          name="seguridad"
          options={{
            title: 'Mi Seguridad',
            tabBarIcon: ({ focused }) => <TabIcon focused={focused} on="shield-checkmark" off="shield-checkmark-outline" />,
          }}
        />
      </Tabs>
      {sinFab ? null : (
        <EmergencyFab top={enInicio ? insets.top + 16 : insets.top + 8} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    backgroundColor: colors.blanco,
    borderTopWidth: 0,
    paddingTop: 6,
    shadowColor: '#132E66',
    shadowOpacity: 0.08,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: -4 },
    elevation: 12,
  },
  label: { fontFamily: fonts.bold, fontSize: 16, marginTop: 2 },
  iconPill: {
    width: 64,
    height: 38,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
