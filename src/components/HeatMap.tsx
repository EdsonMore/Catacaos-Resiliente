import { useEffect, useRef, useState, type ElementRef } from 'react';
import { WebView } from 'react-native-webview';
import type { Coords } from '@/utils/geo';
import { buildHeatMapHtml, type HeatData } from './heatMapHtml';

// Mapa de calor en el celular (WebView). La versión web está en HeatMap.web.tsx.
export function HeatMap({ center, data, height = 420 }: { center: Coords; data: HeatData; height?: number }) {
  const ref = useRef<ElementRef<typeof WebView>>(null);
  const [html] = useState(() => buildHeatMapHtml(center));
  const [ready, setReady] = useState(false);
  const payload = JSON.stringify(data);

  useEffect(() => {
    if (ready) ref.current?.injectJavaScript(`window.setData && window.setData(${payload}); true;`);
  }, [payload, ready]);

  return (
    <WebView
      ref={ref}
      originWhitelist={['*']}
      source={{ html }}
      style={{ height, borderRadius: 16 }}
      onMessage={(e) => {
        if (e.nativeEvent.data.includes('"ready"')) setReady(true);
      }}
    />
  );
}
