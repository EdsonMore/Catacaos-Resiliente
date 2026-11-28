import { createElement, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import type { Coords } from '@/utils/geo';
import { buildHeatMapHtml, type HeatData } from './heatMapHtml';

type FrameWindow = Window & { setData?: (d: HeatData) => void };

// Mapa de calor en navegador (iframe con srcdoc, mismo origen: se llama a setData directo).
export function HeatMap({ center, data, height = 520 }: { center: Coords; data: HeatData; height?: number }) {
  const frameRef = useRef<HTMLIFrameElement | null>(null);
  const [srcDoc] = useState(() => buildHeatMapHtml(center));
  const [ready, setReady] = useState(false);
  const payload = JSON.stringify(data);

  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (typeof e.data === 'string' && e.data.includes('"heat-map"')) setReady(true);
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, []);

  useEffect(() => {
    if (ready) (frameRef.current?.contentWindow as FrameWindow | null)?.setData?.(JSON.parse(payload) as HeatData);
  }, [payload, ready]);

  return (
    <View style={{ height, borderRadius: 16, overflow: 'hidden' }}>
      {createElement('iframe', {
        ref: frameRef,
        srcDoc,
        title: 'Mapa de calor de reportes',
        style: { width: '100%', height: '100%', border: 0 },
      })}
    </View>
  );
}
