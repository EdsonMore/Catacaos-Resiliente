// Sintetiza las pistas de efectos (lluvia, truenos, tic-tac, pulsos SOS, vibración, avisos, acorde final).
// Uso: node scripts/sfx.mjs → public/sfx.wav (Promo), public/sfx-real.wav (DemoReal), public/sfx-vertical.wav.
// Los tiempos (en segundos) siguen las líneas de tiempo de src/Promo.tsx, src/DemoReal.tsx y src/Vertical.tsx.
import { writeFileSync } from "node:fs";

const SR = 22050;

function track(DUR, ev) {
  const N = SR * DUR;
  const buf = new Float32Array(N);
  let seed = 7;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1;
  const at = (t) => Math.floor(t * SR);
  const env = (t, a, b, c, d) => (t < a || t > d ? 0 : t < b ? (t - a) / (b - a) : t <= c ? 1 : 1 - (t - c) / (d - c));
  const tone = (t0, len, freq, amp, decay = 30, shape = Math.sin) => {
    for (let i = at(t0); i < at(t0 + len) && i < N; i++) {
      const dt = (i - at(t0)) / SR;
      buf[i] += shape(2 * Math.PI * freq * dt) * amp * Math.exp(-dt * decay);
    }
  };
  const square = (x) => Math.sign(Math.sin(x)) * 0.6;

  // Lluvia: [inicio fuerte, fin fuerte, fin de fondo].
  const [r0, r1, r2] = ev.rain;
  let lp = 0, lp2 = 0;
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    lp += 0.35 * (rnd() - lp);
    lp2 += 0.08 * (lp - lp2);
    const level = 0.32 * env(t, r0, r0 + 1.5, r1 - 6, r1) + 0.07 * env(t, r1 - 6, r1, r2 - 7, r2);
    buf[i] += (lp - lp2 * 0.6) * level;
  }
  for (const [t0, amp] of ev.thunder ?? []) {
    let b = 0;
    for (let i = at(t0); i < at(t0 + 4.5) && i < N; i++) {
      const dt = (i - at(t0)) / SR;
      b += 0.02 * (rnd() - b);
      const crack = dt < 0.25 ? rnd() * (1 - dt / 0.25) * 0.5 : 0;
      buf[i] += (b * 9 * Math.exp(-dt * 0.9) * (1 + 0.5 * Math.sin(dt * 7)) + crack) * amp;
    }
  }
  // Barrido de ruido para cortes rápidos (whoosh).
  for (const t0 of ev.whoosh ?? []) {
    let b = 0;
    for (let i = at(t0 - 0.35); i < at(t0 + 0.25) && i < N; i++) {
      const dt = (i - at(t0 - 0.35)) / SR;
      b += 0.25 * (rnd() - b);
      buf[i] += b * 1.4 * Math.sin((Math.PI * dt) / 0.6);
    }
  }
  if (ev.tick) for (let s = ev.tick[0]; s < ev.tick[1]; s++) tone(s, 0.05, s % 2 ? 1800 : 1300, 0.35, 120);
  for (const t of ev.press ?? []) tone(t, 0.6, 60, 0.9, 6);
  if (ev.sonar) for (let t = ev.sonar[0]; t < ev.sonar[1]; t += 1.6) tone(t, 1.2, 880, 0.22, 4);
  for (const t of ev.buzz ?? []) tone(t, 0.45, 165, 0.22, 2, square);
  for (const t of ev.ding ?? []) { tone(t, 0.8, 1318.5, 0.25, 6); tone(t + 0.12, 0.8, 1760, 0.2, 6); }
  if (ev.counter) for (let t = ev.counter[0]; t < ev.counter[1]; t += 0.12) tone(t, 0.03, 2400, 0.08, 200);
  if (ev.chord != null) for (const f of [261.6, 329.6, 392, 523.3]) tone(ev.chord, 6, f, 0.12, 0.6);
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    buf[i] += (Math.sin(2 * Math.PI * 55 * t) + 0.6 * Math.sin(2 * Math.PI * 82.4 * t)) * 0.035 * env(t, 0, 2, DUR - 10, DUR - 1);
  }

  let peak = 0;
  for (const v of buf) peak = Math.max(peak, Math.abs(v));
  const gain = 0.9 / peak;
  const out = Buffer.alloc(44 + N * 2);
  out.write("RIFF", 0); out.writeUInt32LE(36 + N * 2, 4); out.write("WAVEfmt ", 8);
  out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20); out.writeUInt16LE(1, 22);
  out.writeUInt32LE(SR, 24); out.writeUInt32LE(SR * 2, 28); out.writeUInt16LE(2, 32); out.writeUInt16LE(16, 34);
  out.write("data", 36); out.writeUInt32LE(N * 2, 40);
  for (let i = 0; i < N; i++) out.writeInt16LE(Math.round(Math.max(-1, Math.min(1, buf[i] * gain)) * 32767), 44 + i * 2);
  writeFileSync(new URL(`../public/${ev.file}`, import.meta.url), out);
  console.log(ev.file, DUR, "s, gain", gain.toFixed(2));
}

// Promo (2:30, HTML/CSS).
track(150, {
  file: "sfx.wav", rain: [0, 50, 140],
  thunder: [[0.6, 0.9], [6.2, 0.7], [11.5, 1], [22, 0.5], [36, 0.45]],
  tick: [15, 45], press: [48], sonar: [48.2, 63], buzz: [50, 50.9, 51.8, 55.5, 56.4],
  ding: [69.5, 75.2, 105.2], counter: [107, 112], chord: 135.3,
});
// DemoReal (2:30, capturas reales): intro 20 s, problema 21 s + revelación, solución desde 50 s.
track(150, {
  file: "sfx-real.wav", rain: [0, 47, 140],
  thunder: [[0.6, 0.9], [6.2, 0.7], [11.5, 1], [27, 0.5], [37, 0.45]],
  tick: [20, 41], whoosh: [41], press: [53], sonar: [53.2, 64], ding: [41.3, 65, 80.2, 110.2], chord: 140.3,
});
// Vertical (30 s, redes).
track(30, {
  file: "sfx-vertical.wav", rain: [0, 9, 26], thunder: [[0.3, 1]],
  whoosh: [3, 10, 18, 25], press: [5.5], sonar: [5.7, 9.5], ding: [7.6, 21], chord: 25.3,
});
