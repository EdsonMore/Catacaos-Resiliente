import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { Bg, C, Caption, K, OUT, Phone } from "../ui";

// Marcas de tiempo (frames locales) alineadas con scripts/sfx.mjs: escena empieza en 45 s.
const PRESS = 90; // 48.0 s
const NEAR = [150, 177, 204]; // 50.0 / 50.9 / 51.8 s
const ZONE = 300; // escalamiento a los 3 min; vibraciones 55.5 / 56.4 s
const OFFLINE = 540;
const BACK = 720; // vuelve la señal; aviso 69.5 s

const MW = 1040;
const MH = 700;
const CX = 520;
const CY = 350;
const R = 260; // 200 m
const NEIGHBORS = [
  { x: 330, y: 220, near: true, d: "120 m" },
  { x: 720, y: 250, near: true, d: "150 m" },
  { x: 610, y: 560, near: true, d: "180 m" },
  { x: 110, y: 450, near: false, d: "450 m" },
  { x: 950, y: 590, near: false, d: "520 m" },
  { x: 930, y: 110, near: false, d: "610 m" },
  { x: 130, y: 110, near: false, d: "560 m" },
];

const Shake: React.FC<{ at: number[]; children: React.ReactNode }> = ({ at, children }) => {
  const f = useCurrentFrame();
  const on = at.some((t) => f >= t && f < t + 14);
  return <div style={{ translate: on ? `${Math.sin(f * 2.7) * 5}px 0px` : "0px 0px", rotate: on ? `${Math.sin(f * 3.1) * 3}deg` : "0deg" }}>{children}</div>;
};

const Chip: React.FC<{ ok: boolean }> = ({ ok }) => (
  <span style={{ fontSize: 15, fontWeight: 700, padding: "5px 12px", borderRadius: 99, background: ok ? "rgba(34,197,94,0.18)" : "rgba(225,29,46,0.22)", color: ok ? C.green : C.redSoft }}>
    ● {ok ? "Con señal" : "Sin señal"}
  </span>
);

const Toast: React.FC<{ from: number; to?: number; color: string; children: React.ReactNode }> = ({ from, to = 99999, color, children }) => {
  const f = useCurrentFrame();
  return (
    <div
      style={{
        position: "absolute", left: 18, right: 18, bottom: 26, padding: "16px 18px", borderRadius: 18, background: color, color: "#fff",
        fontSize: 19, fontWeight: 700, lineHeight: 1.3,
        opacity: interpolate(f, [from, from + 10, to - 8, to], [0, 1, 1, 0], K),
        translate: interpolate(f, [from, from + 16], ["0px 40px", "0px 0px"], { ...K, easing: OUT }),
      }}
    >
      {children}
    </div>
  );
};

export const S3Solution: React.FC = () => {
  const f = useCurrentFrame();
  const offline = f >= OFFLINE && f < BACK;
  const mapOpacity = interpolate(f, [30, 55, OFFLINE - 20, OFFLINE], [0, 1, 1, 0], K);
  const zone = f >= ZONE;
  return (
    <Bg>
      {/* Celular con la app */}
      <div style={{ position: "absolute", left: 190, top: 130, translate: interpolate(f, [0, 30], ["-60px 0px", "0px 0px"], { ...K, easing: OUT }), opacity: interpolate(f, [0, 20], [0, 1], K) }}>
        <Phone signal={offline ? 0 : 4} noService={offline}>
          <div style={{ padding: "8px 20px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: 19, fontWeight: 800 }}>Catacaos-Resiliente</span>
            <Chip ok={!offline} />
          </div>
          {f < OFFLINE ? (
            <div style={{ padding: "40px 20px 0" }}>
              <div style={{ fontSize: 30, fontWeight: 800, marginBottom: 10 }}>¿Necesitas ayuda?</div>
              <div style={{ fontSize: 19, color: C.muted, marginBottom: 34 }}>Un toque avisa a tus vecinos y a la municipalidad.</div>
              <div
                style={{
                  display: "flex", alignItems: "center", gap: 16, padding: "22px 20px", borderRadius: 24, background: C.red, border: "3px solid #5E0F0A",
                  boxShadow: "0 10px 30px rgba(225,29,46,0.45)",
                  scale: String(interpolate(f, [PRESS - 4, PRESS, PRESS + 8], [1, 0.92, 1], K)),
                }}
              >
                <span style={{ fontSize: 46 }}>⚠️</span>
                <div>
                  <div style={{ fontSize: 40, fontWeight: 900, letterSpacing: 3 }}>SOS</div>
                  <div style={{ fontSize: 20, fontWeight: 800 }}>NECESITO AYUDA YA</div>
                </div>
              </div>
              {/* Toque */}
              <div style={{ position: "relative", height: 0 }}>
                <div style={{ position: "absolute", left: 230, top: -70, width: 60, height: 60, borderRadius: 99, background: "rgba(255,255,255,0.55)", opacity: interpolate(f, [PRESS - 12, PRESS, PRESS + 10], [0, 1, 0], K), scale: String(interpolate(f, [PRESS - 12, PRESS + 10], [1.4, 0.7], K)) }} />
              </div>
              <div style={{ marginTop: 30, display: "flex", flexDirection: "column", gap: 12 }}>
                {["📞 105 · Policía", "🚒 116 · Bomberos", "🏫 Albergues cercanos"].map((t) => (
                  <div key={t} style={{ fontSize: 20, padding: "14px 16px", borderRadius: 14, background: "#13284F" }}>{t}</div>
                ))}
              </div>
              {/* Confirmación (texto real de la app) */}
              <div
                style={{
                  position: "absolute", left: 18, right: 18, top: 210, padding: 24, borderRadius: 24, background: "#fff", color: "#0F172A", textAlign: "center",
                  opacity: interpolate(f, [PRESS + 20, PRESS + 32], [0, 1], K),
                  scale: String(interpolate(f, [PRESS + 20, PRESS + 36], [0.9, 1], { ...K, easing: OUT })),
                  boxShadow: "0 20px 60px rgba(0,0,0,0.5)",
                }}
              >
                <div style={{ fontSize: 48, color: C.green }}>✔</div>
                <div style={{ fontSize: 28, fontWeight: 800 }}>SOS enviado</div>
                <div style={{ fontSize: 19, lineHeight: 1.45, marginTop: 8 }}>Los vecinos y la municipalidad han sido alertados. Mantén la calma.</div>
                <div style={{ fontSize: 18, fontWeight: 700, color: "#15803D", marginTop: 10 }}>3 vecinos a menos de 200 m recibieron el aviso.</div>
              </div>
            </div>
          ) : (
            <div style={{ padding: "40px 20px 0" }}>
              <div style={{ fontSize: 30, fontWeight: 800, marginBottom: 18 }}>Reportar</div>
              {[
                ["🆘", "Persona atrapada", true],
                ["🏚️", "Vivienda en riesgo", false],
                ["🌊", "Calle inundada", false],
                ["🚱", "Falta de agua", false],
              ].map(([i, t, sel]) => (
                <div key={String(t)} style={{ display: "flex", gap: 12, fontSize: 22, fontWeight: 700, padding: "18px 16px", marginBottom: 12, borderRadius: 16, background: sel ? C.red : "#13284F" }}>
                  <span>{i}</span>
                  <span>{t}</span>
                </div>
              ))}
            </div>
          )}
          <Toast from={OFFLINE + 60} to={BACK} color="#B45309">
            📥 Guardado en el celular.
            <br />
            Se enviará solo al volver la señal.
          </Toast>
          <Toast from={BACK + 15} color="#15803D">
            ✓ Reporte enviado
            <br />
            Hora del incidente: 21:47 (conservada)
          </Toast>
        </Phone>
      </div>

      {/* Mapa con radio de 200 m */}
      <div style={{ position: "absolute", left: 770, top: 90, width: MW, height: MH, borderRadius: 32, overflow: "hidden", background: "#0E2147", opacity: mapOpacity, boxShadow: zone ? `inset 0 0 0 ${interpolate(f, [ZONE, ZONE + 10], [0, 8], K)}px ${C.red}` : "none" }}>
        <svg width={MW} height={MH} style={{ position: "absolute" }}>
          {Array.from({ length: 14 }).map((_, i) => (
            <line key={`v${i}`} x1={i * 80 + 20} y1={0} x2={i * 80 - 40} y2={MH} stroke="#1E3A70" strokeWidth={i % 4 === 0 ? 10 : 4} />
          ))}
          {Array.from({ length: 10 }).map((_, i) => (
            <line key={`h${i}`} x1={0} y1={i * 80 + 30} x2={MW} y2={i * 80 + 10} stroke="#1E3A70" strokeWidth={i % 3 === 0 ? 10 : 4} />
          ))}
          {/* Ondas del SOS */}
          {Array.from({ length: 9 }).map((_, i) => {
            const t0 = PRESS + 6 + i * 48;
            const p = interpolate(f, [t0, t0 + 70], [0, 1], K);
            return f >= t0 ? <circle key={i} cx={CX} cy={CY} r={p * R} fill={C.red} fillOpacity={0.18 * (1 - p)} stroke={C.red} strokeWidth={4} strokeOpacity={1 - p} /> : null;
          })}
          <circle cx={CX} cy={CY} r={R} fill="none" stroke={C.white} strokeWidth={3} strokeDasharray="14 10" opacity={interpolate(f, [PRESS + 20, PRESS + 40], [0, 0.9], K)} />
        </svg>
        <div style={{ position: "absolute", left: CX + R * 0.72, top: CY - R * 0.82, fontSize: 30, fontWeight: 800, background: C.navy, padding: "6px 14px", borderRadius: 10, opacity: interpolate(f, [PRESS + 30, PRESS + 45], [0, 1], K) }}>
          200 m
        </div>
        {/* Persona que pide ayuda */}
        <div style={{ position: "absolute", left: CX - 22, top: CY - 22, width: 44, height: 44, borderRadius: 99, background: C.red, border: "5px solid #fff", boxShadow: `0 0 0 ${8 + Math.sin(f / 4) * 4}px rgba(225,29,46,0.35)` }} />
        {NEIGHBORS.map((n, i) => {
          const alertAt = n.near ? NEAR[i] : ZONE + 15 + (i % 2) * 27;
          const alerted = f >= alertAt;
          return (
            <div key={i} style={{ position: "absolute", left: n.x - 36, top: n.y - 64 }}>
              <Shake at={[alertAt]}>
                <div style={{ width: 72, height: 128, borderRadius: 14, background: "#05070D", padding: 5, boxShadow: alerted ? `0 0 30px ${C.red}` : "none" }}>
                  <div style={{ width: "100%", height: "100%", borderRadius: 10, background: alerted ? C.red : "#23324F", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", fontSize: 15, fontWeight: 800, gap: 2 }}>
                    <span style={{ fontSize: 26 }}>{alerted ? "🆘" : "📱"}</span>
                    {alerted ? <span>{n.d}</span> : null}
                  </div>
                </div>
              </Shake>
            </div>
          );
        })}
        {/* Escalamiento */}
        <div
          style={{
            position: "absolute", left: 30, bottom: 28, display: "flex", alignItems: "center", gap: 14, padding: "14px 22px", borderRadius: 16, background: C.red, fontSize: 28, fontWeight: 800,
            opacity: interpolate(f, [ZONE - 30, ZONE - 18], [0, 1], K),
          }}
        >
          ⏱ {f < ZONE ? `2:${String(Math.max(0, 59 - Math.floor((f - (ZONE - 30)) * 2))).padStart(2, "0")}` : "3:00"} sin respuesta
          {zone ? <span style={{ fontWeight: 600 }}>→ alerta a toda la zona</span> : null}
        </div>
      </div>

      {/* SMS de respaldo */}
      <div
        style={{
          position: "absolute", left: 830, top: 170, width: 900,
          opacity: interpolate(f, [OFFLINE + 100, OFFLINE + 115], [0, 1], K),
          translate: interpolate(f, [OFFLINE + 100, OFFLINE + 125], ["0px 40px", "0px 0px"], { ...K, easing: OUT }),
        }}
      >
        <div style={{ fontSize: 30, color: C.muted, fontWeight: 600, marginBottom: 18 }}>Sin datos móviles, el SOS sale por SMS:</div>
        <div style={{ display: "inline-block", fontSize: 38, fontWeight: 700, lineHeight: 1.35, padding: "26px 32px", borderRadius: "30px 30px 8px 30px", background: C.blue, maxWidth: 820 }}>
          SOS Catacaos. Estoy en Jr. Comercio, Narihualá. Necesito rescate. 📍 -5.2909, -80.6870
        </div>
      </div>

      <AbsoluteFill style={{ left: 770, top: 830, width: 1080, height: 200 }}>
        <Caption name="UnToque" from={20} to={150} size={64}>Un solo toque.</Caption>
        <Caption name="Radio200" from={150} to={ZONE} size={64} style={{ position: "absolute", top: 0 }}>
          Alerta a quienes están a <span style={{ color: C.redSoft }}>menos de 200 m</span>.
        </Caption>
        <Caption name="Escala" from={ZONE} to={OFFLINE - 10} size={64} style={{ position: "absolute", top: 0 }}>
          3 minutos sin respuesta: <span style={{ color: C.redSoft }}>toda la zona</span>.
        </Caption>
      </AbsoluteFill>
      <AbsoluteFill style={{ left: 830, top: 560, width: 1000, height: 300 }}>
        <Caption name="SinSenal" from={OFFLINE + 20} size={84}>Sin señal,</Caption>
        <Caption name="FuncionaIgual" from={OFFLINE + 45} size={84} color={C.redSoft}>funciona igual.</Caption>
      </AbsoluteFill>
    </Bg>
  );
};
