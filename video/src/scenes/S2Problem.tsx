import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { Bg, C, Caption, K, OUT, Phone, Rain, project, outlinePath } from "../ui";

// Núcleo poblado del distrito (el contorno completo se sale por la derecha, a propósito).
const MAP = { minLng: -80.785, maxLng: -80.585, minLat: -5.33, maxLat: -5.215, w: 1000, h: 760 };
const PATH = outlinePath(MAP);
// Centros poblados con reportes que se acumulan sin coordinación.
const SPOTS = [
  { n: "Monte Sullón", lat: -5.278, lng: -80.682 },
  { n: "Narihualá", lat: -5.291, lng: -80.687 },
  { n: "Simbilá", lat: -5.248, lng: -80.651 },
  { n: "Pedregal", lat: -5.308, lng: -80.684 },
  { n: "La Legua", lat: -5.236, lng: -80.66 },
  { n: "Cumbibira", lat: -5.289, lng: -80.746 },
  { n: "Catacaos", lat: -5.2655, lng: -80.676 },
];
const CHAT = [
  "¿Alguien sabe si hay albergue abierto?",
  "Se inundó toda la calle Comercio 😟",
  "No hay agua desde ayer",
  "AYUDA, estamos en el techo · Narihualá",
  "¿Ya pasó la cisterna?",
  "Reenvío: aviso de lluvias…",
  "Mi mamá no contesta el celular",
  "¿Cortaron la luz en Simbilá?",
  "Hay agua de desagüe en la puerta",
  "¿Quién tiene motobomba?",
  "Audio 0:42",
  "Reenviado muchas veces",
];

export const S2Problem: React.FC = () => {
  const f = useCurrentFrame();
  const sec = Math.floor(f / 30);
  const signal = Math.round(interpolate(f, [90, 300], [4, 0], K));
  const scroll = interpolate(f, [120, 760], [0, 900], K);
  return (
    <Bg>
      <Rain opacity={0.12} count={90} />
      {/* Reloj */}
      <div style={{ position: "absolute", left: 110, top: 90, display: "flex", alignItems: "center", gap: 24 }}>
        <svg width={86} height={86} viewBox="0 0 100 100">
          <circle cx={50} cy={50} r={44} fill="none" stroke={C.white} strokeWidth={6} />
          <line x1={50} y1={50} x2={50} y2={24} stroke={C.white} strokeWidth={6} strokeLinecap="round" />
          <line x1={50} y1={50} x2={50} y2={12} stroke={C.red} strokeWidth={4} strokeLinecap="round" style={{ transformOrigin: "50px 50px", rotate: `${sec * 6}deg` }} />
        </svg>
        <div style={{ fontSize: 64, fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>
          21:47:<span style={{ color: C.red }}>{String(12 + sec).padStart(2, "0")}</span>
        </div>
      </div>

      {/* Mapa del distrito */}
      <div style={{ position: "absolute", left: 90, top: 200, opacity: interpolate(f, [0, 30], [0, 1], K) }}>
        <svg width={MAP.w} height={MAP.h}>
          <path d={PATH} fill={C.navy3} fillOpacity={0.55} stroke="#5B7BC0" strokeWidth={3} pathLength={1} strokeDasharray={1} strokeDashoffset={interpolate(f, [0, 90], [1, 0], K)} />
        </svg>
        {SPOTS.map((s, i) => {
          const p = project(s.lng, s.lat, MAP);
          const t = 60 + i * 45;
          const pulse = ((f - t) % 40) / 40;
          return (
            <div key={s.n} style={{ position: "absolute", left: p.x, top: p.y, opacity: interpolate(f, [t, t + 10], [0, 1], K) }}>
              <div style={{ position: "absolute", width: 90, height: 90, left: -45, top: -45, borderRadius: 99, border: `3px solid ${C.red}`, opacity: 1 - pulse, scale: String(0.3 + pulse) }} />
              <div style={{ position: "absolute", width: 22, height: 22, left: -11, top: -11, borderRadius: 99, background: C.red }} />
              <div style={{ position: "absolute", left: 22, top: -20, whiteSpace: "nowrap", fontSize: 28, fontWeight: 700, color: "#D5DEEE", textShadow: "0 2px 8px #000" }}>{s.n}</div>
            </div>
          );
        })}
        <div style={{ position: "absolute", left: 150, top: 210, fontSize: 44, fontWeight: 800, color: "#5B7BC0", letterSpacing: 6 }}>CATACAOS</div>
      </div>

      {/* Celular sin señal con un chat saturado */}
      <div style={{ position: "absolute", right: 150, top: 130, translate: interpolate(f, [10, 45], ["0px 80px", "0px 0px"], { ...K, easing: OUT }), opacity: interpolate(f, [10, 30], [0, 1], K) }}>
        <Phone signal={signal} noService={signal === 0}>
          <div style={{ padding: "10px 18px", fontSize: 20, fontWeight: 700, borderBottom: "1px solid #22345E", display: "flex", justifyContent: "space-between" }}>
            <span>Vecinos Catacaos 🌧️</span>
            <span style={{ color: C.redSoft }}>+{Math.min(99, Math.floor(interpolate(f, [120, 700], [3, 99], K)))}</span>
          </div>
          <div style={{ position: "relative", height: 700, overflow: "hidden" }}>
            <div style={{ position: "absolute", left: 0, right: 0, top: 0, padding: 16, display: "flex", flexDirection: "column", gap: 12, translate: `0px ${-scroll}px` }}>
              {[...CHAT, ...CHAT, ...CHAT].map((m, i) => {
                const sos = m.startsWith("AYUDA");
                const pending = signal === 0 && i > 4;
                return (
                  <div
                    key={i}
                    style={{
                      alignSelf: i % 3 === 1 ? "flex-end" : "flex-start",
                      maxWidth: "82%",
                      background: sos ? C.red : i % 3 === 1 ? "#1E4D3A" : "#1A2B52",
                      borderRadius: 16,
                      padding: "12px 16px",
                      fontSize: 20,
                      fontWeight: sos ? 800 : 500,
                      opacity: pending ? 0.45 : 1,
                    }}
                  >
                    {m} <span style={{ fontSize: 14, color: "#AFC0E0" }}>{pending ? "🕓" : "✓"}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </Phone>
      </div>

      {/* Mensaje de la escena */}
      <AbsoluteFill style={{ background: "linear-gradient(to top, rgba(4,9,22,0.92) 0%, rgba(4,9,22,0) 38%)", opacity: interpolate(f, [290, 310], [0, 1], K) }} />
      <AbsoluteFill style={{ justifyContent: "flex-end", padding: "0 0 110px 120px" }}>
        <Caption name="SignalCae" from={300} to={870} size={96}>
          La señal cae.
        </Caption>
        <Caption name="CaosEmpieza" from={390} to={870} size={96} color={C.red}>
          El caos empieza.
        </Caption>
      </AbsoluteFill>
      <AbsoluteFill style={{ background: "#000", opacity: interpolate(f, [520, 700], [0, 0.25], K), pointerEvents: "none" }} />
    </Bg>
  );
};
