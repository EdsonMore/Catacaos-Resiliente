import { interpolate, useCurrentFrame } from "remotion";
import { Bg, C, Caption, IPRESS, K, MedCross, OUT, PLAZA, URBAN, haversine, outlinePath, project } from "../ui";

const MAP = { ...URBAN, w: 1100, h: 700 };
const PATH = outlinePath(MAP);
const NEAREST = IPRESS.map((h) => ({ ...h, d: haversine(PLAZA, h) })).sort((a, b) => a.d - b.d).slice(0, 3);
const VOL = 330; // entra el perfil del voluntario
const REPORT = { lat: -5.2785, lng: -80.6815 }; // Monte Sullón
const VOL_FROM = { lat: -5.2565, lng: -80.712 };

const fmt = (m: number) => (m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1).replace(".", ",")} km`);

const Avatar: React.FC<{ size: number }> = ({ size }) => (
  // Foto de perfil ilustrada (persona ficticia).
  <svg width={size} height={size} viewBox="0 0 100 100" style={{ borderRadius: 999, border: `${size / 22}px solid #fff`, background: "linear-gradient(160deg,#F7B267,#E85D4A)" }}>
    <circle cx={50} cy={40} r={20} fill="#8B5A3C" />
    <path d="M30 32c0-14 40-14 40 0v8c-4-8-36-8-40 0z" fill="#1F1410" />
    <path d="M14 100c4-24 20-34 36-34s32 10 36 34z" fill="#1D4ED8" />
    <circle cx={43} cy={41} r={2} fill="#1F1410" />
    <circle cx={57} cy={41} r={2} fill="#1F1410" />
    <path d="M43 49q7 5 14 0" stroke="#1F1410" strokeWidth={2} fill="none" strokeLinecap="round" />
  </svg>
);

export const S4Innovation: React.FC = () => {
  const f = useCurrentFrame();
  const me = project(PLAZA.lng, PLAZA.lat, MAP);
  const rep = project(REPORT.lng, REPORT.lat, MAP);
  const from = project(VOL_FROM.lng, VOL_FROM.lat, MAP);
  const walk = interpolate(f, [VOL + 60, 840], [0, 0.85], K);
  const vx = from.x + (rep.x - from.x) * walk;
  const vy = from.y + (rep.y - from.y) * walk;
  return (
    <Bg>
      <div style={{ position: "absolute", left: 90, top: 70 }}>
        <Caption name="Hospitales" from={10} size={60}>
          <span style={{ color: "#7FA6FF" }}>154</span> hospitales y postas de Piura
        </Caption>
        <Caption name="Renipress" from={40} size={34} color={C.muted} style={{ fontWeight: 600, marginTop: 8 }}>
          Registro oficial RENIPRESS · SUSALUD / MINSA · Datos Abiertos del Perú
        </Caption>
      </div>

      {/* Mapa urbano de Catacaos con la capa de salud */}
      <div style={{ position: "absolute", left: 80, top: 230, width: MAP.w, height: MAP.h, borderRadius: 32, overflow: "hidden", background: "#0E2147", scale: String(interpolate(f, [0, 40], [1.06, 1], { ...K, easing: OUT })), opacity: interpolate(f, [0, 20], [0, 1], K) }}>
        <svg width={MAP.w} height={MAP.h} style={{ position: "absolute" }}>
          {Array.from({ length: 16 }).map((_, i) => (
            <line key={i} x1={i * 75} y1={0} x2={i * 75 + 120} y2={MAP.h} stroke="#173264" strokeWidth={3} />
          ))}
          <path d={PATH} fill={C.navy3} fillOpacity={0.35} stroke="#6B8BD0" strokeWidth={4} />
          {/* Ruta del voluntario */}
          <line x1={from.x} y1={from.y} x2={rep.x} y2={rep.y} stroke="#FFD166" strokeWidth={6} strokeDasharray="4 14" strokeLinecap="round" opacity={interpolate(f, [VOL + 40, VOL + 60], [0, 1], K)} />
        </svg>
        {IPRESS.map((h, i) => {
          const p = project(h.lng, h.lat, MAP);
          const t = 40 + i * 9;
          return (
            <div key={h.name} style={{ position: "absolute", left: p.x - 20, top: p.y - 20, opacity: interpolate(f, [t, t + 8], [0, 1], K), scale: String(interpolate(f, [t, t + 14], [0.2, 1], { ...K, easing: OUT })) }}>
              <MedCross size={h.kind === "hospital" ? 48 : 38} />
            </div>
          );
        })}
        {/* Ubicación del vecino */}
        <div style={{ position: "absolute", left: me.x - 16, top: me.y - 16, width: 32, height: 32, borderRadius: 99, background: "#38BDF8", border: "4px solid #fff", boxShadow: `0 0 0 ${10 + Math.sin(f / 5) * 5}px rgba(56,189,248,0.3)` }} />
        {/* Caso y voluntario en camino */}
        <div style={{ position: "absolute", left: rep.x - 22, top: rep.y - 22, width: 44, height: 44, borderRadius: 99, background: C.red, border: "4px solid #fff", opacity: interpolate(f, [VOL + 20, VOL + 30], [0, 1], K), boxShadow: `0 0 0 ${8 + Math.sin(f / 4) * 4}px rgba(225,29,46,0.35)` }} />
        <div style={{ position: "absolute", left: vx - 34, top: vy - 34, opacity: interpolate(f, [VOL + 40, VOL + 55], [0, 1], K) }}>
          <Avatar size={68} />
        </div>
        <div style={{ position: "absolute", right: 24, bottom: 20, fontSize: 18, color: C.muted }}>Ubicaciones públicas redondeadas a ~100 m</div>
      </div>

      {/* Panel derecho: centros cercanos → perfil del voluntario */}
      <div style={{ position: "absolute", left: 1240, top: 230, width: 600 }}>
        <div style={{ opacity: interpolate(f, [150, 170, VOL - 15, VOL], [0, 1, 1, 0], K) }}>
          <div style={{ fontSize: 36, fontWeight: 800, marginBottom: 20 }}>Ver centros de salud cercanos</div>
          {NEAREST.map((h, i) => (
            <div
              key={h.name}
              style={{
                background: "#fff", color: "#0F172A", borderRadius: 22, padding: "20px 22px", marginBottom: 16,
                opacity: interpolate(f, [175 + i * 15, 190 + i * 15], [0, 1], K),
                translate: interpolate(f, [175 + i * 15, 200 + i * 15], ["40px 0px", "0px 0px"], { ...K, easing: OUT }),
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                <MedCross size={40} />
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 26, fontWeight: 800 }}>{h.name}</div>
                  <div style={{ fontSize: 21, color: "#475569" }}>a {fmt(h.d)} de ti</div>
                </div>
              </div>
              <div style={{ display: "flex", gap: 12, marginTop: 14 }}>
                <span style={{ flex: 1, textAlign: "center", padding: "10px 0", borderRadius: 99, background: C.blue, color: "#fff", fontWeight: 800, fontSize: 21 }}>📞 Llamar</span>
                <span style={{ flex: 1, textAlign: "center", padding: "10px 0", borderRadius: 99, border: "2px solid #CBD5E1", fontWeight: 800, fontSize: 21 }}>🧭 Ruta</span>
              </div>
            </div>
          ))}
        </div>
        <div
          style={{
            position: "absolute", top: 0, left: 0, right: 0, background: "#fff", color: "#0F172A", borderRadius: 30, padding: 34, textAlign: "center",
            opacity: interpolate(f, [VOL, VOL + 15], [0, 1], K),
            scale: String(interpolate(f, [VOL, VOL + 25], [0.92, 1], { ...K, easing: OUT })),
          }}
        >
          <div style={{ display: "flex", justifyContent: "center" }}>
            <Avatar size={170} />
          </div>
          <div style={{ fontSize: 42, fontWeight: 900, marginTop: 16 }}>Rosa Mendoza</div>
          <div style={{ display: "inline-block", marginTop: 8, fontSize: 22, fontWeight: 800, color: "#15803D", background: "#DCFCE7", padding: "6px 16px", borderRadius: 99 }}>✓ Vecina con perfil público</div>
          <div style={{ marginTop: 22, padding: "18px 0", borderRadius: 99, background: C.red, color: "#fff", fontSize: 30, fontWeight: 900 }}>🙋 Voy a ayudar</div>
          <div style={{ marginTop: 14, fontSize: 24, color: "#475569" }}>Va en camino a Monte Sullón</div>
        </div>
      </div>

      <div style={{ position: "absolute", left: 1240, top: 830, width: 620 }}>
        <Caption name="SinAnonimos" from={VOL + 90} size={64}>Sin anónimos.</Caption>
        <Caption name="Comunidad" from={VOL + 130} size={44} color={C.muted} style={{ fontWeight: 700 }}>Una comunidad que se reconoce.</Caption>
      </div>
    </Bg>
  );
};
