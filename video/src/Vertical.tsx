import { Audio } from "@remotion/media";
import { AbsoluteFill, Sequence, Series, interpolate, staticFile, useCurrentFrame } from "remotion";
import { Logo } from "./scenes/S6Cta";
import { Fade, Highlight, Ripples, ShotPhone, Tap } from "./shots";
import { Bg, C, Caption, FONT, K, OUT, Rain } from "./ui";

// Video vertical 1080x1920 (30 s) para redes, con capturas reales de la app.
const PW = 640; // ancho de la pantalla del celular
const phoneIn = (f: number) => ({
  opacity: interpolate(f, [0, 12], [0, 1], K),
  translate: interpolate(f, [0, 22], ["0px 140px", "0px 0px"], { ...K, easing: OUT }),
});
const Top: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div style={{ position: "absolute", left: 80, right: 80, top: 110, textAlign: "center" }}>{children}</div>
);

const Hook: React.FC = () => {
  const f = useCurrentFrame();
  const words = "¿Qué pasa cuando se cae la señal en una inundación?".split(" ");
  return (
    <AbsoluteFill style={{ background: "#000", justifyContent: "center", padding: "0 80px", fontFamily: FONT }}>
      <Rain opacity={0.35} />
      <div style={{ fontSize: 112, fontWeight: 900, lineHeight: 1.08, letterSpacing: -2, color: C.white }}>
        {words.map((w, i) => (
          <span key={i} style={{ display: "inline-block", marginRight: 26, color: /señal|inundación/.test(w) ? C.red : C.white, opacity: interpolate(f, [i * 6, i * 6 + 5], [0, 1], K), scale: String(interpolate(f, [i * 6, i * 6 + 8], [1.4, 1], { ...K, easing: OUT })) }}>
            {w}
          </span>
        ))}
      </div>
      <AbsoluteFill style={{ background: "#DDE6FF", opacity: interpolate(f, [8, 9, 12, 20], [0, 0.8, 0.3, 0], K) }} />
    </AbsoluteFill>
  );
};

const PRESS = 75; // 5.5 s
const VSos: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <Bg>
      <Top>
        <Caption name="VToque" from={0} to={PRESS + 30} size={104}>Un toque.</Caption>
        <Caption name="VSos" from={PRESS + 30} size={88} style={{ position: "absolute", top: 0, left: 0, right: 0 }}>
          <span style={{ color: C.redSoft }}>SOS</span> a tus vecinos.
        </Caption>
      </Top>
      <div style={{ position: "absolute", left: (1080 - PW * 1.07) / 2, top: 360, ...phoneIn(f) }}>
        <ShotPhone width={PW} swaps={[[0, "inicio"], [PRESS + 6, "sos-modal"]]}>
          <Tap x={0.5} y={0.373} at={PRESS} size={150} />
          <Ripples x={0.5} y={0.373} from={PRESS + 4} count={3} radius={300} />
        </ShotPhone>
      </div>
    </Bg>
  );
};

const VSalud: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <Bg>
      <Top>
        <Caption name="VSalud" from={0} size={96}>Salud cerca.</Caption>
        <Caption name="VRenipress" from={20} size={46} color={C.muted} style={{ fontWeight: 700, marginTop: 10 }}>
          Hospitales y postas a menos de 5 km · RENIPRESS
        </Caption>
      </Top>
      <div style={{ position: "absolute", left: (1080 - PW * 1.07) / 2, top: 400, ...phoneIn(f) }}>
        <ShotPhone width={PW} swaps={[[0, "mapa-salud"]]} zoom={{ from: 90, to: 200, scale: 1.18, origin: "50% 75%" }}>
          <Highlight x={0.04} y={0.545} w={0.92} h={0.345} from={60} />
        </ShotPhone>
      </div>
    </Bg>
  );
};

const VPerfil: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <Bg>
      <Top>
        <Caption name="VNombre" from={0} size={96}>Nombre y foto.</Caption>
        <Caption name="VAnon" from={18} size={96} color={C.redSoft}>Sin anónimos.</Caption>
      </Top>
      <div style={{ position: "absolute", left: (1080 - PW * 1.07) / 2, top: 390, ...phoneIn(f) }}>
        <ShotPhone width={PW} swaps={[[0, "seguridad-perfil"]]} zoom={{ from: 70, to: 180, scale: 1.25, origin: "25% 66%" }}>
          <Highlight x={0.075} y={0.595} w={0.155} h={0.072} from={80} round />
        </ShotPhone>
      </div>
    </Bg>
  );
};

const VCta: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 42%, #13285A 0%, ${C.navy} 75%)`, fontFamily: FONT, alignItems: "center", justifyContent: "center", textAlign: "center", padding: "0 80px" }}>
      <div style={{ scale: String(interpolate(f, [0, 25], [0.5, 1], { ...K, easing: OUT })), filter: "drop-shadow(0 0 40px rgba(225,29,46,0.6))" }}>
        <Logo size={260} />
      </div>
      <Caption name="VMarca" from={10} size={110} style={{ marginTop: 40, letterSpacing: -2 }}>
        Catacaos-<br />
        <span style={{ color: C.red }}>Resiliente</span>
      </Caption>
      <Caption name="VPiloto" from={40} size={60} color="#DCE5F5" style={{ marginTop: 40, fontWeight: 800 }}>
        Piloto en Catacaos
      </Caption>
      <Caption name="VTag" from={70} size={46} color={C.muted} style={{ marginTop: 20, fontWeight: 600 }}>
        Que ningún pedido de ayuda se pierda.
      </Caption>
    </AbsoluteFill>
  );
};

const FPS = 30;
export const V_SCENES = [
  { name: "V-Gancho", d: 3 * FPS, C: Hook },
  { name: "V-SOS", d: 7 * FPS, C: VSos },
  { name: "V-Salud", d: 8 * FPS, C: VSalud },
  { name: "V-Perfil", d: 7 * FPS, C: VPerfil },
  { name: "V-CTA", d: 5 * FPS, C: VCta },
];
export const V_TOTAL = V_SCENES.reduce((s, x) => s + x.d, 0);
const VO: [string, number][] = [["v1", 3], ["v2", 96], ["v3", 306], ["v4", 546], ["v5", 756]];

export const Vertical: React.FC = () => (
  <AbsoluteFill style={{ background: "#000" }}>
    <Series>
      {V_SCENES.map(({ name, d, C: Scene }, i) => (
        <Series.Sequence key={name} name={name} durationInFrames={d}>
          {i === 0 ? <Scene /> : <Fade><Scene /></Fade>}
        </Series.Sequence>
      ))}
    </Series>
    <Audio src={staticFile("sfx-vertical.wav")} volume={0.55} />
    {VO.map(([file, from]) => (
      <Sequence key={file} name={`VO ${file}`} from={from} layout="none">
        <Audio src={staticFile(`vo/${file}.wav`)} />
      </Sequence>
    ))}
  </AbsoluteFill>
);
