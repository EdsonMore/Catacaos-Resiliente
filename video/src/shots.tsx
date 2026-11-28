import React from "react";
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { C, K, OUT } from "./ui";

// Capturas reales de la app (scripts/capture.mjs), 1290x2796 (celular) y 4320x2700 (panel).
export const SHOT_RATIO = 2796 / 1290;
export const shot = (name: string) => staticFile(`screenshots/${name}.png`);

/** Celular con una o varias capturas que se funden según `swaps` ([frame, nombre]). */
export const ShotPhone: React.FC<{
  width: number;
  swaps: [number, string][];
  zoom?: { from: number; to: number; scale: number; origin: string };
  style?: React.CSSProperties;
  children?: React.ReactNode;
}> = ({ width, swaps, zoom, style, children }) => {
  const f = useCurrentFrame();
  const h = width * SHOT_RATIO;
  const pad = width * 0.035;
  return (
    <div style={{ width: width + pad * 2, height: h + pad * 2, padding: pad, borderRadius: width * 0.13, background: "#05070D", boxShadow: "0 40px 120px rgba(0,0,0,0.55), inset 0 0 0 2px #2A3350", boxSizing: "border-box", ...style }}>
      <div style={{ position: "relative", width, height: h, borderRadius: width * 0.1, overflow: "hidden", background: "#fff" }}>
        <div
          style={{
            position: "absolute", inset: 0,
            scale: zoom ? String(interpolate(f, [zoom.from, zoom.to], [1, zoom.scale], { ...K, easing: OUT })) : "1",
            transformOrigin: zoom?.origin ?? "50% 50%",
          }}
        >
          {swaps.map(([at, name], i) => (
            <Img key={name + at} src={shot(name)} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", opacity: i === 0 ? 1 : interpolate(f, [at, at + 10], [0, 1], K) }} />
          ))}
          {children}
        </div>
      </div>
    </div>
  );
};

/** Dedo que toca en (x, y) normalizados dentro del contenedor. */
export const Tap: React.FC<{ x: number; y: number; at: number; size?: number }> = ({ x, y, at, size = 90 }) => {
  const f = useCurrentFrame();
  return (
    <div
      style={{
        position: "absolute", left: `${x * 100}%`, top: `${y * 100}%`, width: size, height: size, marginLeft: -size / 2, marginTop: -size / 2,
        borderRadius: 999, background: "rgba(255,255,255,0.6)", border: "4px solid #fff", boxShadow: "0 0 30px rgba(0,0,0,0.4)",
        opacity: interpolate(f, [at - 14, at - 4, at + 4, at + 14], [0, 1, 1, 0], K),
        scale: String(interpolate(f, [at - 14, at, at + 14], [1.5, 0.75, 1.1], K)),
      }}
    />
  );
};

/** Ondas rojas desde (x, y) normalizados: el radio de 200 m del SOS. */
export const Ripples: React.FC<{ x: number; y: number; from: number; every?: number; count?: number; radius: number; label?: string }> = ({
  x, y, from, every = 48, count = 7, radius, label,
}) => {
  const f = useCurrentFrame();
  return (
    <>
      {Array.from({ length: count }).map((_, i) => {
        const t0 = from + i * every;
        const p = interpolate(f, [t0, t0 + 70], [0, 1], K);
        return f >= t0 ? (
          <div key={i} style={{ position: "absolute", left: `${x * 100}%`, top: `${y * 100}%`, width: radius * 2, height: radius * 2, marginLeft: -radius, marginTop: -radius, borderRadius: 999, border: `5px solid ${C.red}`, background: `rgba(225,29,46,${0.2 * (1 - p)})`, opacity: 1 - p, scale: String(p) }} />
        ) : null;
      })}
      <div
        style={{
          position: "absolute", left: `${x * 100}%`, top: `${y * 100}%`, width: radius * 2, height: radius * 2, marginLeft: -radius, marginTop: -radius,
          borderRadius: 999, border: "4px dashed #fff", boxShadow: "0 0 0 3px rgba(0,0,0,0.25)", opacity: interpolate(f, [from + 20, from + 40], [0, 1], K),
        }}
      />
      {label ? (
        <div style={{ position: "absolute", left: `${x * 100}%`, top: `${y * 100}%`, marginLeft: radius * 0.55, marginTop: -radius * 1.05, fontSize: 30, fontWeight: 800, color: "#fff", background: C.navy, padding: "6px 14px", borderRadius: 10, opacity: interpolate(f, [from + 30, from + 45], [0, 1], K) }}>
          {label}
        </div>
      ) : null}
    </>
  );
};

/** Recuadro que resalta una zona (normalizada) de la captura. */
export const Highlight: React.FC<{ x: number; y: number; w: number; h: number; from: number; to?: number; round?: boolean }> = ({ x, y, w, h, from, to = 99999, round }) => {
  const f = useCurrentFrame();
  return (
    <div
      style={{
        position: "absolute", left: `${x * 100}%`, top: `${y * 100}%`, width: `${w * 100}%`, height: `${h * 100}%`,
        border: `6px solid ${C.red}`, borderRadius: round ? 999 : 24, boxShadow: `0 0 0 9999px rgba(8,20,43,${0.45 * interpolate(f, [from, from + 12, to - 10, to], [0, 1, 1, 0], K)})`,
        opacity: interpolate(f, [from, from + 12, to - 10, to], [0, 1, 1, 0], K),
        scale: String(interpolate(f, [from, from + 16], [1.15, 1], { ...K, easing: OUT })),
      }}
    />
  );
};

export const Fade: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const f = useCurrentFrame();
  const { durationInFrames: d } = useVideoConfig();
  return <AbsoluteFill style={{ opacity: interpolate(f, [0, 12, d - 12, d], [0, 1, 1, 0], K) }}>{children}</AbsoluteFill>;
};
