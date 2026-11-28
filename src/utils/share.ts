import { Alert, Linking } from 'react-native';
import { resourceLabel } from '@/i18n/labels';
import type { VulnerabilityReport } from '@/types';

export function shareViaWhatsApp(message: string) {
  const encoded = encodeURIComponent(message.trim());
  const url = `https://wa.me/?text=${encoded}`;
  Linking.openURL(url).catch(() => {
    Alert.alert('WhatsApp', 'No se pudo abrir WhatsApp en este dispositivo.');
  });
}

// Sin nombre de zona se omite del encabezado, en lugar de inventar una.
const zoneSuffix = (zoneName?: string) => (zoneName ? ` · Zona ${zoneName}` : '');

// El texto del reporte puede identificar a un vecino en riesgo: solo se comparte el tipo de
// ayuda que se necesita y se remite a la app, donde la ubicación sigue siendo aproximada.
export function shareReportWhatsApp(report: VulnerabilityReport, zoneName?: string) {
  const needs =
    report.needs.length > 0
      ? `Necesita: ${report.needs.map((n) => resourceLabel[n]).join(', ')}`
      : 'Requiere apoyo vecinal';
  const lines = [
    `*Alerta de emergencia · Catacaos Resiliente${zoneSuffix(zoneName)}*`,
    needs,
    `Los detalles y la ubicación aproximada están en la app Catacaos Resiliente.`,
  ];
  shareViaWhatsApp(lines.join('\n'));
}
