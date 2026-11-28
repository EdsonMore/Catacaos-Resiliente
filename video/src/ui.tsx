import React from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, Interactive } from "remotion";
import { CATACAOS_OUTLINE } from "./catacaosOutline";

export const C = {
  navy: "#08142B",
  navy2: "#10234A",
  navy3: "#1B3366",
  red: "#E11D2E",
  redSoft: "#FF5A67",
  blue: "#2F6BFF",
  white: "#F8FAFC",
  muted: "#9FB0CC",
  green: "#22C55E",
  amber: "#F59E0B",
};
export const FONT = "'Segoe UI', 'Inter', Arial, sans-serif";
export const K = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
export const OUT = Easing.bezier(0.16, 1, 0.3, 1);

// ---------- Mapa: proyección equirectangular sobre una caja ----------
export type Box = { minLng: number; maxLng: number; minLat: number; maxLat: number; w: number; h: number };
export const project = (lng: number, lat: number, b: Box) => {
  const k = Math.cos((((b.minLat + b.maxLat) / 2) * Math.PI) / 180);
  const sx = b.w / ((b.maxLng - b.minLng) * k);
  const sy = b.h / (b.maxLat - b.minLat);
  const s = Math.min(sx, sy);
  const ox = (b.w - (b.maxLng - b.minLng) * k * s) / 2;
  const oy = (b.h - (b.maxLat - b.minLat) * s) / 2;
  return { x: ox + (lng - b.minLng) * k * s, y: oy + (b.maxLat - lat) * s };
};
export const outlinePath = (b: Box) =>
  CATACAOS_OUTLINE.map(([lng, lat], i) => {
    const p = project(lng, lat, b);
    return `${i ? "L" : "M"}${p.x.toFixed(1)},${p.y.toFixed(1)}`;
  }).join("") + "Z";

const lngs = CATACAOS_OUTLINE.map((p) => p[0]);
const lats = CATACAOS_OUTLINE.map((p) => p[1]);
export const DISTRICT = { minLng: Math.min(...lngs), maxLng: Math.max(...lngs), minLat: Math.min(...lats), maxLat: Math.max(...lats) };
// Zona urbana (Catacaos ciudad y centros poblados cercanos).
export const URBAN = { minLng: -80.765, maxLng: -80.6, minLat: -5.325, maxLat: -5.222 };
export const PLAZA = { lat: -5.26548, lng: -80.67608 };

export const haversine = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) => {
  const r = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(h));
};

// Establecimientos del distrito de Catacaos en el RENIPRESS (copia de backend/src/data/ipressPiura.ts).
export const IPRESS = [
  { name: "C.S. Materno Infantil Catacaos", kind: "centro", lat: -5.26556333, lng: -80.67195 },
  { name: "E.S. Pedregal Grande", kind: "posta", lat: -5.30830667, lng: -80.68416167 },
  { name: "P.S. La Legua", kind: "centro", lat: -5.23618965, lng: -80.66019072 },
  { name: "P.S. San Jacinto", kind: "posta", lat: -5.24647121, lng: -80.67188484 },
  { name: "E.S. Paredones", kind: "posta", lat: -5.26718833, lng: -80.70210667 },
  { name: "E.S. San Pablo", kind: "posta", lat: -5.28857667, lng: -80.61594167 },
  { name: "Hospital Privado del Perú", kind: "hospital", lat: -5.2454611, lng: -80.6529809 },
  { name: "E.S. Monte Sullón", kind: "posta", lat: -5.27814167, lng: -80.68187667 },
  { name: "P.S. Monte Castillo", kind: "posta", lat: -5.28110576, lng: -80.71465501 },
  { name: "E.S. Simbilá", kind: "posta", lat: -5.24758057, lng: -80.65121445 },
  { name: "E.S. Narihualá", kind: "posta", lat: -5.29094, lng: -80.68704167 },
  { name: "P.S. Cumbibira", kind: "posta", lat: -5.28896007, lng: -80.74651537 },
  { name: "Clínica San Isidro", kind: "hospital", lat: -5.2515966, lng: -80.6642506 },
  { name: "CAP III Catacaos", kind: "centro", lat: -5.2659475, lng: -80.6748638 },
];

// ---------- Piezas visuales ----------
export const Rain: React.FC<{ opacity?: number; count?: number }> = ({ opacity = 0.35, count = 140 }) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ opacity, pointerEvents: "none" }}>
      <svg width={1920} height={1080}>
        {Array.from({ length: count }).map((_, i) => {
          const speed = 38 + ((i * 37) % 25);
          const len = 30 + ((i * 53) % 50);
          const x = (i * 137.5 + f * 6) % 2100 - 90;
          const y = ((f * speed + i * 211) % 1300) - 120;
          return <line key={i} x1={x} y1={y} x2={x - len * 0.25} y2={y + len} stroke="#BFD3FF" strokeWidth={1.6} strokeOpacity={0.5 + ((i * 13) % 5) / 10} />;
        })}
      </svg>
    </AbsoluteFill>
  );
};

export const Typewriter: React.FC<{ text: string; start: number; cps?: number; until?: number; style?: React.CSSProperties }> = ({ text, start, cps = 18, until = 99999, style }) => {
  const f = useCurrentFrame();
  const n = Math.max(0, Math.min(text.length, Math.floor(((f - start) * cps) / 30)));
  // El cursor solo acompaña a la línea activa: desaparece cuando empieza la siguiente (until).
  const caret = f >= start && f < until && (n < text.length || Math.floor(f / 15) % 2 === 0);
  return (
    <div style={{ ...style, opacity: f >= start ? 1 : 0 }}>
      {text.slice(0, n)}
      <span style={{ opacity: caret ? 1 : 0, color: C.red }}>▍</span>
    </div>
  );
};

/** Texto grande que entra desde abajo y sale con desvanecido. */
export const Caption: React.FC<{ name: string; from: number; to?: number; size?: number; color?: string; style?: React.CSSProperties; children: React.ReactNode }> = ({
  name, from, to = 99999, size = 76, color = C.white, style, children,
}) => {
  const f = useCurrentFrame();
  return (
    <Interactive.Div
      name={name}
      style={{
        fontFamily: FONT,
        fontWeight: 800,
        fontSize: size,
        color,
        letterSpacing: -1,
        lineHeight: 1.08,
        opacity: interpolate(f, [from, from + 14, to - 12, to], [0, 1, 1, 0], { ...K, easing: OUT }),
        translate: interpolate(f, [from, from + 20], ["0px 40px", "0px 0px"], { ...K, easing: OUT }),
        ...style,
      }}
    >
      {children}
    </Interactive.Div>
  );
};

export const SignalBars: React.FC<{ level: number; color?: string }> = ({ level, color = C.white }) => (
  <div style={{ display: "flex", alignItems: "flex-end", gap: 3, height: 18 }}>
    {[0, 1, 2, 3].map((i) => (
      <div key={i} style={{ width: 5, height: 6 + i * 4, borderRadius: 1, background: i < level ? color : "rgba(255,255,255,0.22)" }} />
    ))}
  </div>
);

export const Phone: React.FC<{ signal: number; noService?: boolean; scale?: number; style?: React.CSSProperties; children: React.ReactNode }> = ({
  signal, noService, scale = 1, style, children,
}) => (
  <div
    style={{
      width: 400 * scale,
      height: 820 * scale,
      borderRadius: 58 * scale,
      background: "#05070D",
      padding: 14 * scale,
      boxShadow: "0 40px 120px rgba(0,0,0,0.55), inset 0 0 0 2px #2A3350",
      ...style,
    }}
  >
    <div style={{ width: "100%", height: "100%", borderRadius: 46 * scale, overflow: "hidden", background: C.navy, position: "relative", fontFamily: FONT }}>
      <div style={{ height: 50 * scale, display: "flex", alignItems: "center", justifyContent: "space-between", padding: `0 ${26 * scale}px`, color: C.white, fontSize: 18 * scale, fontWeight: 600 }}>
        <span>21:47</span>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          {noService ? <span style={{ fontSize: 14 * scale, color: C.redSoft }}>Sin servicio</span> : null}
          <SignalBars level={signal} />
          <div style={{ width: 26 * scale, height: 12 * scale, border: "2px solid #fff", borderRadius: 3, padding: 1 }}>
            <div style={{ width: "38%", height: "100%", background: C.amber }} />
          </div>
        </div>
      </div>
      {children}
    </div>
  </div>
);

export const Bg: React.FC<{ children?: React.ReactNode; color?: string }> = ({ children, color = C.navy }) => (
  <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 40%, ${C.navy2} 0%, ${color} 70%)`, fontFamily: FONT, color: C.white }}>{children}</AbsoluteFill>
);

/** Cruz médica azul para la capa de salud. */
export const MedCross: React.FC<{ size: number; color?: string }> = ({ size, color = C.blue }) => (
  <div style={{ width: size, height: size, borderRadius: size / 4, background: C.white, display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 6px 18px rgba(0,0,0,0.35)" }}>
    <svg width={size * 0.66} height={size * 0.66} viewBox="0 0 10 10">
      <path d="M3.6 0h2.8v3.6H10v2.8H6.4V10H3.6V6.4H0V3.6h3.6z" fill={color} />
    </svg>
  </div>
);
