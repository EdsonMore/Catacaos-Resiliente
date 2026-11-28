import { Img, Sequence, interpolate, useCurrentFrame } from "remotion";
import { S2Problem } from "../scenes/S2Problem";
import { Highlight, Ripples, ShotPhone, Tap, shot } from "../shots";
import { Bg, C, Caption, K, OUT } from "../ui";

const W = 400; // ancho de la pantalla del celular en el video horizontal

const slideIn = (f: number, from: number, dx = 0, dy = 60) => ({
  opacity: interpolate(f, [from, from + 15], [0, 1], K),
  translate: interpolate(f, [from, from + 25], [`${dx}px ${dy}px`, "0px 0px"], { ...K, easing: OUT }),
});

// 0:20 - 0:50 · Problema (escena del video anterior) y revelación con la captura real de Inicio.
export const REVEAL = 630;
export const RProblem: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <>
      <Sequence durationInFrames={REVEAL} layout="absolute-fill">
        <S2Problem />
      </Sequence>
      <Sequence from={REVEAL} layout="absolute-fill">
        <Bg>
          <div style={{ position: "absolute", left: 140, top: 330, width: 820 }}>
            <Caption name="HastaHoy" from={10} size={96} color={C.redSoft}>Hasta hoy.</Caption>
            <Caption name="EstaEs" from={40} size={72} style={{ marginTop: 24 }}>Esta es Catacaos-Resiliente,</Caption>
            <Caption name="DeVerdad" from={70} size={72}>funcionando de verdad.</Caption>
            <Caption name="Captura" from={110} size={34} color={C.muted} style={{ marginTop: 30, fontWeight: 600 }}>Captura real de la app · pantalla de Inicio</Caption>
          </div>
          <div style={{ position: "absolute", left: 1180, top: 60, ...slideIn(f - REVEAL, 0, 0, 120) }}>
            <ShotPhone width={W} swaps={[[0, "inicio"]]} />
          </div>
        </Bg>
      </Sequence>
    </>
  );
};

// 0:50 - 1:20 · Solución: SOS real, radio de 200 m sobre el mapa real y "Mis reportes".
const PRESS = 90; // 53.0 s en sfx-real.wav
const MINE = 440;
// Recorte del área del mapa en mapa.png (fracciones de la captura).
const CROP = { x: 0.047, y: 0.305, w: 0.906, h: 0.582 };
const MAP_W = 620;
const IMG_W = MAP_W / CROP.w;
const IMG_H = IMG_W * (2796 / 1290);
const ME = { x: (0.547 - CROP.x) / CROP.w, y: (0.575 - CROP.y) / CROP.h };

export const RSolution: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <Bg>
      <div style={{ position: "absolute", left: 130, top: 60, ...slideIn(f, 0, -60, 0) }}>
        <ShotPhone width={W} swaps={[[0, "inicio"], [PRESS + 6, "sos-modal"]]}>
          <Tap x={0.5} y={0.373} at={PRESS} size={110} />
        </ShotPhone>
      </div>

      {/* Mapa real con el radio del SOS */}
      <div
        style={{
          position: "absolute", left: 690, top: 90, width: MAP_W, height: MAP_W * (CROP.h * 2796) / (CROP.w * 1290), borderRadius: 32, overflow: "hidden",
          boxShadow: "0 30px 90px rgba(0,0,0,0.5)", opacity: interpolate(f, [30, 50, MINE - 20, MINE], [0, 1, 1, 0], K),
        }}
      >
        <Img src={shot("mapa")} style={{ position: "absolute", width: IMG_W, height: IMG_H, left: -CROP.x * IMG_W, top: -CROP.y * IMG_H }} />
        <Ripples x={ME.x} y={ME.y} from={PRESS + 6} count={7} radius={130} label="200 m" />
      </div>

      {/* Mis reportes (captura real) */}
      <div style={{ position: "absolute", left: 790, top: 60, ...slideIn(f, MINE, 80, 0), opacity: interpolate(f, [MINE, MINE + 15], [0, 1], K) }}>
        <ShotPhone width={W} swaps={[[0, "mis-reportes"]]}>
          <Highlight x={0.07} y={0.485} w={0.62} h={0.055} from={MINE + 60} />
        </ShotPhone>
      </div>

      <div style={{ position: "absolute", left: 1390, top: 250, width: 480 }}>
        <Caption name="UnToque" from={20} to={MINE - 10} size={72}>Un toque.</Caption>
        <Caption name="Radio" from={130} to={MINE - 10} size={48} style={{ marginTop: 30 }}>
          Alerta a vecinos a <span style={{ color: C.redSoft }}>menos de 200 m</span> y a la municipalidad.
        </Caption>
        <Caption name="Escala" from={300} to={MINE - 10} size={48} style={{ marginTop: 30 }}>
          3 min sin respuesta: <span style={{ color: C.redSoft }}>toda la zona</span>.
        </Caption>
      </div>
      <div style={{ position: "absolute", left: 1330, top: 330, width: 540 }}>
        <Caption name="Sigue" from={MINE + 20} size={64}>Cada vecino sigue su reporte.</Caption>
        <Caption name="EnCamino" from={MINE + 70} size={44} color={C.muted} style={{ marginTop: 26, fontWeight: 700 }}>
          Estado, hora y quién va en camino.
        </Caption>
      </div>
    </Bg>
  );
};

// 1:20 - 1:50 · Innovación: capa de salud (RENIPRESS) y perfil con foto.
const PERFIL = 330;
export const RInnovation: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <Bg>
      <div style={{ position: "absolute", left: 130, top: 60, ...slideIn(f, 0, -60, 0) }}>
        <ShotPhone width={W} swaps={[[0, "mapa-salud"]]}>
          <Highlight x={0.04} y={0.545} w={0.92} h={0.345} from={90} />
        </ShotPhone>
      </div>
      <div style={{ position: "absolute", left: 690, top: 170, width: 620 }}>
        <Caption name="Hospitales" from={20} size={64}>
          <span style={{ color: "#7FA6FF" }}>154</span> hospitales y postas de Piura
        </Caption>
        <Caption name="Renipress" from={50} size={36} color={C.muted} style={{ fontWeight: 600, marginTop: 14 }}>
          Registro oficial RENIPRESS · SUSALUD / MINSA
        </Caption>
        <Caption name="Distancias" from={110} size={36} color={C.muted} style={{ fontWeight: 600, marginTop: 10 }}>
          Los más cercanos a tu GPS, con su distancia real.
        </Caption>
      </div>
      <div style={{ position: "absolute", left: 690, top: 640, width: 620 }}>
        <Caption name="NombreFoto" from={PERFIL + 30} size={64}>Nombre y foto.</Caption>
        <Caption name="SinAnonimos" from={PERFIL + 60} size={64} color={C.redSoft}>Sin anónimos.</Caption>
      </div>
      <div style={{ position: "absolute", left: 1360, top: 60, ...slideIn(f, PERFIL, 80, 0) }}>
        <ShotPhone width={W} swaps={[[0, "seguridad-perfil"]]}>
          <Highlight x={0.075} y={0.595} w={0.155} h={0.072} from={PERFIL + 50} round />
        </ShotPhone>
      </div>
    </Bg>
  );
};

// 1:50 - 2:20 · Panel Municipal real (con casos de demostración inyectados en el navegador).
const PANEL_W = 1560;
export const RPanel: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <Bg>
      <div style={{ position: "absolute", left: (1920 - PANEL_W) / 2, top: 40, width: PANEL_W, borderRadius: 18, overflow: "hidden", boxShadow: "0 40px 120px rgba(0,0,0,0.55)", ...slideIn(f, 0, 0, 60) }}>
        <div style={{ height: 40, background: "#1C2333", display: "flex", alignItems: "center", gap: 10, padding: "0 18px" }}>
          {["#FF5F57", "#FEBC2E", "#28C840"].map((c) => (
            <span key={c} style={{ width: 14, height: 14, borderRadius: 99, background: c }} />
          ))}
          <span style={{ marginLeft: 20, fontSize: 18, color: "#AEB8CC", background: "#0E1422", padding: "4px 16px", borderRadius: 8 }}>Panel municipal · Catacaos-Resiliente</span>
        </div>
        <div style={{ position: "relative", width: PANEL_W, height: PANEL_W / 1.6, overflow: "hidden" }}>
          <Img
            src={shot("panel-demo")}
            style={{
              width: "100%", height: "100%",
              scale: String(interpolate(f, [300, 520, 760, 880], [1, 1.55, 1.55, 1], { ...K, easing: OUT })),
              transformOrigin: "33% 78%",
            }}
          />
          <Highlight x={0.025} y={0.3} w={0.95} h={0.1} from={60} to={280} />
          <div style={{ position: "absolute", right: 20, top: 20, fontSize: 22, fontWeight: 700, color: "#fff", background: "rgba(8,20,43,0.85)", padding: "6px 14px", borderRadius: 10 }}>
            Casos de demostración
          </div>
        </div>
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 230, background: "linear-gradient(to top, rgba(4,9,22,0.95), rgba(4,9,22,0))" }} />
      <div style={{ position: "absolute", left: 180, bottom: 60 }}>
        <Caption name="MapaUnico" from={90} size={68}>
          Un solo mapa. <span style={{ color: C.redSoft }}>Una sola fuente de verdad.</span>
        </Caption>
      </div>
    </Bg>
  );
};
