import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { C, Caption, FONT, K, OUT, Rain } from "../ui";

export const Logo: React.FC<{ size: number }> = ({ size }) => (
  <svg width={size} height={size * 1.15} viewBox="0 0 100 115">
    <path d="M50 3 92 18v36c0 28-19 48-42 58C27 102 8 82 8 54V18z" fill={C.red} stroke="#fff" strokeWidth={5} />
    <path d="M50 20c9 12 15 20 15 29a15 15 0 0 1-30 0c0-9 6-17 15-29z" fill="#fff" />
    <path d="M24 82h14l5-8 7 14 6-10h20" stroke="#fff" strokeWidth={5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const S6Cta: React.FC = () => {
  const f = useCurrentFrame();
  const { durationInFrames: d } = useVideoConfig();
  return (
    <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 45%, #13285A 0%, ${C.navy} 75%)`, fontFamily: FONT, alignItems: "center", justifyContent: "center" }}>
      <Rain opacity={interpolate(f, [0, 120], [0.15, 0], K)} count={80} />
      <div style={{ scale: String(interpolate(f, [5, 40], [0.6, 1], { ...K, easing: OUT })), opacity: interpolate(f, [5, 25], [0, 1], K), filter: `drop-shadow(0 0 ${30 + Math.sin(f / 8) * 10}px rgba(225,29,46,0.6))` }}>
        <Logo size={190} />
      </div>
      <Caption name="Marca" from={25} size={112} style={{ marginTop: 30, textAlign: "center", letterSpacing: -2 }}>
        Catacaos-<span style={{ color: C.red }}>Resiliente</span>
      </Caption>
      <Caption name="Tagline" from={70} size={60} color="#DCE5F5" style={{ marginTop: 26, textAlign: "center", fontWeight: 700 }}>
        Que ningún pedido de ayuda se pierda.
      </Caption>
      <Caption name="Piloto" from={150} size={34} color={C.muted} style={{ marginTop: 60, textAlign: "center", fontWeight: 600, letterSpacing: 1 }}>
        Propuesta de piloto para la Municipalidad de Catacaos · 2026
      </Caption>
      <AbsoluteFill style={{ background: "#000", opacity: interpolate(f, [d - 35, d], [0, 1], K) }} />
    </AbsoluteFill>
  );
};
