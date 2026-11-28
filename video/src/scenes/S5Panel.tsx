import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { Bg, C, Caption, FONT, K, OUT, URBAN, outlinePath, project } from "../ui";

const MAP = { ...URBAN, w: 1100, h: 700 };
const PATH = outlinePath(MAP);
const HEAT = [
  { n: "Monte Sullón", lat: -5.278, lng: -80.682, k: 1 },
  { n: "Narihualá", lat: -5.291, lng: -80.687, k: 0.9 },
  { n: "Pedregal", lat: -5.308, lng: -80.684, k: 0.6 },
  { n: "Simbilá", lat: -5.248, lng: -80.651, k: 0.5 },
  { n: "Cumbibira", lat: -5.289, lng: -80.746, k: 0.45 },
  { n: "Catacaos", lat: -5.2655, lng: -80.676, k: 0.7 },
  { n: "La Legua", lat: -5.236, lng: -80.66, k: 0.35 },
];
// Cifras de demostración.
const KPIS = [
  { label: "Casos activos", v: 47, color: C.white },
  { label: "Sin atender", v: 6, color: C.redSoft },
  { label: "Escalados", v: 3, color: C.amber },
  { label: "Voluntarios en camino", v: 128, color: "#7FA6FF" },
];
const RES = [
  { n: "Agua", pide: 0.95, ofrece: 0.55 },
  { n: "Medicinas", pide: 0.7, ofrece: 0.35 },
  { n: "Transporte", pide: 0.6, ofrece: 0.65 },
  { n: "Alimentos", pide: 0.8, ofrece: 0.7 },
];

export const S5Panel: React.FC = () => {
  const f = useCurrentFrame();
  const grow = (start: number, end: number) => interpolate(f, [start, end], [0, 1], { ...K, easing: OUT });
  return (
    <Bg>
      {/* Encabezado */}
      <div style={{ position: "absolute", left: 60, right: 60, top: 40, height: 90, display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 34px", borderRadius: 24, background: "#0D1D3D", border: "1px solid #22386A", opacity: grow(0, 20) }}>
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <span style={{ background: C.red, padding: "6px 14px", borderRadius: 10, fontWeight: 900, fontSize: 24 }}>EN VIVO</span>
          <span style={{ fontSize: 36, fontWeight: 800 }}>Panel Municipal · Catacaos</span>
        </div>
        <div style={{ fontSize: 24, color: C.muted, display: "flex", alignItems: "center", gap: 12 }}>
          <span style={{ width: 14, height: 14, borderRadius: 99, background: C.green, opacity: Math.floor(f / 15) % 2 ? 1 : 0.35 }} />
          Se actualiza cada 15 s · hace {Math.floor(f / 30) % 15} s
        </div>
      </div>

      {/* Mapa de calor */}
      <div style={{ position: "absolute", left: 60, top: 160, width: MAP.w, height: MAP.h, borderRadius: 28, overflow: "hidden", background: "#0B1B3A", border: "1px solid #22386A" }}>
        <svg width={MAP.w} height={MAP.h} style={{ position: "absolute" }}>
          <path d={PATH} fill={C.navy3} fillOpacity={0.4} stroke="#6B8BD0" strokeWidth={3} />
        </svg>
        {HEAT.map((h, i) => {
          const p = project(h.lng, h.lat, MAP);
          const g = grow(20 + i * 18, 200 + i * 18);
          const size = (160 + 260 * h.k) * g * (1 + 0.05 * Math.sin(f / 10 + i));
          return (
            <div
              key={h.n}
              style={{
                position: "absolute", left: p.x - size / 2, top: p.y - size / 2, width: size, height: size, borderRadius: 999, mixBlendMode: "screen",
                background: `radial-gradient(circle, rgba(255,230,120,${0.85 * h.k}) 0%, rgba(239,68,68,${0.7 * h.k}) 35%, rgba(225,29,46,0) 70%)`,
              }}
            />
          );
        })}
        {HEAT.slice(0, 3).map((h, i) => {
          const p = project(h.lng, h.lat, MAP);
          return (
            <div key={h.n} style={{ position: "absolute", left: p.x + 30, top: p.y - 18 + i * 6, fontSize: 22, fontWeight: 800, background: "rgba(8,20,43,0.85)", padding: "4px 12px", borderRadius: 8, opacity: grow(220 + i * 20, 240 + i * 20) }}>
              {h.n}
            </div>
          );
        })}
        <div style={{ position: "absolute", left: 24, bottom: 20, fontSize: 18, color: C.muted }}>Datos de demostración</div>
      </div>

      {/* Indicadores */}
      <div style={{ position: "absolute", left: 1200, top: 160, width: 660, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 18 }}>
        {KPIS.map((k, i) => (
          <div key={k.label} style={{ padding: "22px 26px", borderRadius: 24, background: "#0D1D3D", border: "1px solid #22386A", opacity: grow(30 + i * 8, 50 + i * 8) }}>
            <div style={{ fontSize: 76, fontWeight: 900, color: k.color, fontVariantNumeric: "tabular-nums", lineHeight: 1 }}>{Math.round(k.v * grow(60, 210))}</div>
            <div style={{ fontSize: 24, color: C.muted, marginTop: 8, fontWeight: 600 }}>{k.label}</div>
          </div>
        ))}
      </div>
      <div style={{ position: "absolute", left: 1200, top: 520, width: 660, padding: "22px 26px", borderRadius: 24, background: "#0D1D3D", border: "1px solid #22386A", opacity: grow(120, 140) }}>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 26, fontWeight: 700 }}>
          <span>Ocupación de albergues</span>
          <span style={{ color: C.amber }}>{Math.round(62 * grow(140, 260))}%</span>
        </div>
        <div style={{ height: 22, borderRadius: 99, background: "#1C2F5C", marginTop: 14, overflow: "hidden" }}>
          <div style={{ height: "100%", width: `${62 * grow(140, 260)}%`, background: `linear-gradient(90deg, ${C.blue}, ${C.amber})`, borderRadius: 99 }} />
        </div>
      </div>
      <div style={{ position: "absolute", left: 1200, top: 668, width: 660, height: 192, padding: "18px 26px", borderRadius: 24, background: "#0D1D3D", border: "1px solid #22386A", opacity: grow(200, 220), boxSizing: "border-box" }}>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 22, fontWeight: 700 }}>
          <span>Recursos críticos</span>
          <span style={{ color: C.muted, fontWeight: 600 }}>
            <span style={{ color: C.redSoft }}>■</span> pedido <span style={{ color: "#7FA6FF", marginLeft: 10 }}>■</span> ofrecido
          </span>
        </div>
        <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-around", height: 100, marginTop: 10 }}>
          {RES.map((r, i) => (
            <div key={r.n} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
              <div style={{ display: "flex", alignItems: "flex-end", gap: 6, height: 80 }}>
                <div style={{ width: 26, height: 80 * r.pide * grow(230 + i * 12, 330 + i * 12), background: C.red, borderRadius: 6 }} />
                <div style={{ width: 26, height: 80 * r.ofrece * grow(240 + i * 12, 340 + i * 12), background: C.blue, borderRadius: 6 }} />
              </div>
              <span style={{ fontSize: 17, color: C.muted, fontFamily: FONT }}>{r.n}</span>
            </div>
          ))}
        </div>
      </div>

      <AbsoluteFill style={{ top: 890, left: 60, height: 160 }}>
        <Caption name="UnSoloMapa" from={330} size={72}>
          Un solo mapa. <span style={{ color: C.redSoft }}>Una sola fuente de verdad.</span>
        </Caption>
      </AbsoluteFill>
    </Bg>
  );
};
