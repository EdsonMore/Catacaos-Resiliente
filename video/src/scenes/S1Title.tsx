import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { C, FONT, K, OUT, Rain, Typewriter } from "../ui";

// Relámpagos alineados con los truenos de scripts/sfx.mjs (0.6 s, 6.2 s, 11.5 s).
const FLASHES = [18, 186, 345];

export const S1Title: React.FC = () => {
  const f = useCurrentFrame();
  const flash = Math.max(...FLASHES.map((t) => interpolate(f, [t - 1, t, t + 3, t + 5, t + 14], [0, 0.85, 0.2, 0.6, 0], K)));
  const big = { fontFamily: FONT, fontWeight: 800, letterSpacing: -2, lineHeight: 1.05 } as const;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <Rain opacity={0.28} />
      <AbsoluteFill style={{ padding: "0 180px", justifyContent: "center", gap: 18 }}>
        <Typewriter text="Piura." start={20} until={60} style={{ ...big, fontSize: 120, color: C.white }} />
        <Typewriter text="Temporada de lluvias." start={60} cps={22} until={150} style={{ ...big, fontSize: 120, color: C.white }} />
        <Typewriter text="100 mm." start={150} cps={10} style={{ ...big, fontSize: 230, color: C.red }} />
        <div
          style={{
            fontFamily: FONT,
            display: "flex",
            alignItems: "center",
            gap: 18,
            marginTop: 20,
            fontSize: 40,
            fontWeight: 600,
            color: C.white,
            opacity: interpolate(f, [250, 270], [0, 1], K),
            translate: interpolate(f, [250, 280], ["0px 30px", "0px 0px"], { ...K, easing: OUT }),
          }}
        >
          <span style={{ background: C.red, padding: "8px 18px", borderRadius: 8, fontWeight: 800 }}>AVISO ROJO</span>
          <span style={{ color: "#D5DEEE" }}>Senamhi · Lluvias de extrema intensidad sobre Catacaos</span>
        </div>
      </AbsoluteFill>
      <AbsoluteFill style={{ background: "#DDE6FF", opacity: flash, mixBlendMode: "screen" }} />
    </AbsoluteFill>
  );
};
