// Capturas reales de la app web (Expo en :8081, backend en :3000) con Playwright.
// Uso: node scripts/capture.mjs avatar <out.png>   → foto de perfil ilustrada para la cuenta demo
//      node scripts/capture.mjs shots <creds.json>  → capturas en public/screenshots/
import { chromium } from "playwright";
import { readFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";

const APP = "http://localhost:8081";
const OUT = resolve(import.meta.dirname, "../public/screenshots");
const PLAZA = { latitude: -5.26548, longitude: -80.67608 };
const [cmd, arg] = process.argv.slice(2);
const browser = await chromium.launch();

if (cmd === "avatar") {
  const page = await browser.newPage({ viewport: { width: 512, height: 512 } });
  await page.setContent(`<body style="margin:0"><svg width="512" height="512" viewBox="0 0 100 100" style="background:linear-gradient(160deg,#F7B267,#E85D4A)">
    <circle cx="50" cy="40" r="20" fill="#8B5A3C"/><path d="M30 32c0-14 40-14 40 0v8c-4-8-36-8-40 0z" fill="#1F1410"/>
    <path d="M14 100c4-24 20-34 36-34s32 10 36 34z" fill="#1D4ED8"/><circle cx="43" cy="41" r="2" fill="#1F1410"/>
    <circle cx="57" cy="41" r="2" fill="#1F1410"/><path d="M43 49q7 5 14 0" stroke="#1F1410" stroke-width="2" fill="none" stroke-linecap="round"/></svg></body>`);
  await page.screenshot({ path: arg });
  await browser.close();
  process.exit(0);
}

const creds = JSON.parse(readFileSync(arg, "utf8"));
mkdirSync(OUT, { recursive: true });
const now = new Date();
const minsAgo = (m) => new Date(now.getTime() - m * 60000).toISOString();

// "Mis reportes" con un caso activo, inyectado solo en este navegador (no se escribe en la base de datos).
const myReport = {
  id: "00000000-0000-4000-8000-000000000001",
  zone_id: creds.zone_id,
  approx_lat: -5.278,
  approx_lng: -80.682,
  description: "Calle Comercio inundada, el agua llega a la cintura. Hay una adulta mayor en la casa.",
  needs: ["rescate", "agua"],
  status: "activo",
  is_anonymous: false,
  created_at: minsAgo(4),
  reported_at: minsAgo(6),
  resolved_at: null,
  escalated_at: null,
  help_requested_at: null,
  reporter: { id: creds.id, full_name: "Rosa Mendoza", avatar_url: null },
  affected_name: "Rosa Mendoza",
  location_detail: "Calle Comercio, Monte Sullón",
  is_mine: true,
  responders: [{ user_id: "v1", user: { id: "v1", full_name: "Luis Chunga", avatar_url: null } }, { user_id: "v2", user: { id: "v2", full_name: "Carmen Sosa", avatar_url: null } }],
  category: "calle_inundada",
  water_level: "cintura",
  has_photo: false,
};

const ctx = await browser.newContext({
  viewport: { width: 430, height: 932 },
  deviceScaleFactor: 3,
  geolocation: PLAZA,
  permissions: ["geolocation"],
  locale: "es-PE",
  timezoneId: "America/Lima",
});
await ctx.route("**/api/v1/emergency/reports/mine", (r) => r.fulfill({ json: { success: true, data: [myReport] } }));
const page = await ctx.newPage();
page.on("pageerror", (e) => console.log("pageerror:", e.message));

const shot = async (name, opts = {}) => {
  await page.waitForTimeout(opts.wait ?? 2500);
  await page.screenshot({ path: `${OUT}/${name}.png`, ...opts.shot });
  console.log("ok", name);
};

// Sesión
await page.goto(`${APP}/register`);
await page.getByText("Iniciar sesión", { exact: true }).first().click();
await page.getByPlaceholder("vecino@ejemplo.com").fill(creds.email);
await page.getByPlaceholder("Mínimo 6 caracteres").fill(creds.password);
await page.getByRole("button", { name: /ingresar|iniciar sesión|entrar/i }).last().click();
await page.waitForURL(/inicio/, { timeout: 30000 });

const step = process.env.STEP ?? "all";
const want = (s) => step === "all" || step.split(",").includes(s);

if (want("inicio")) {
  await page.goto(`${APP}/inicio`);
  await shot("inicio", { wait: 5000 });
}
if (want("sos")) {
  await page.goto(`${APP}/inicio`);
  await page.waitForTimeout(3000);
  await page.getByRole("button", { name: /^SOS/ }).first().click();
  await shot("sos-modal", { wait: 1200 });
}
if (want("mapa")) {
  await page.goto(`${APP}/mapa`);
  await page.waitForTimeout(5000);
  const salud = page.getByText(/centros de salud cercanos/i).first();
  if (await salud.count()) await salud.click();
  await shot("mapa", { wait: 5000 });
}
if (want("seguridad")) {
  await page.goto(`${APP}/seguridad`);
  await shot("seguridad", { wait: 5000 });
}
if (want("misreportes")) {
  await page.goto(`${APP}/mis-reportes`);
  await shot("mis-reportes", { wait: 4000 });
}
if (want("perfil")) {
  await page.goto(`${APP}/seguridad`);
  await page.waitForTimeout(4000);
  await page.getByText("Mi cuenta", { exact: true }).first().scrollIntoViewIfNeeded();
  await page.mouse.wheel(0, 300);
  await shot("seguridad-perfil", { wait: 2500 });
}
if (want("salud")) {
  await page.goto(`${APP}/mapa`);
  await page.waitForTimeout(5000);
  await page.getByText("Salud cerca", { exact: true }).first().click();
  await shot("mapa-salud", { wait: 5000 });
}
if (want("panel")) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${APP}/panel`);
  await shot("panel", { wait: 7000 });
}
if (want("paneldemo")) {
  // Panel con datos de demostración: se toma la respuesta real de /dashboard y se le suman casos
  // de ejemplo en los centros poblados (solo en este navegador).
  const SPOTS = [
    [-5.278, -80.682, 9, 3], [-5.291, -80.687, 7, 2], [-5.3083, -80.6842, 4, 1], [-5.2476, -80.6512, 3, 0],
    [-5.2655, -80.676, 6, 1], [-5.289, -80.7465, 2, 0], [-5.2362, -80.6602, 2, 0],
  ];
  const CATS = ["persona_atrapada", "calle_inundada", "vivienda_riesgo", "desague_colapsado", "sin_agua"];
  await page.route("**/api/v1/dashboard", async (route) => {
    const res = await route.fetch();
    const body = await res.json();
    const d = body.data;
    const reports = SPOTS.flatMap(([lat, lng, n], s) =>
      Array.from({ length: n }, (_, i) => ({
        id: `demo-${s}-${i}`, zone_id: creds.zone_id, lat: lat + ((i % 3) - 1) * 0.0012, lng: lng + ((i % 2) ? 0.001 : -0.001),
        description: "Caso de demostración", needs: [], category: CATS[(s + i) % CATS.length], water_level: (s + i) % 2 ? "cintura" : "rodilla",
        reported_at: minsAgo(5 + s * 7 + i * 3), escalated_at: i === 0 && s < 2 ? minsAgo(2) : null, help_requested_at: null, responders_count: (i + s) % 3,
      })),
    );
    const byCat = {};
    for (const r of reports) byCat[r.category] = (byCat[r.category] ?? 0) + 1;
    d.reports = [...(d.reports ?? []), ...reports];
    d.hotspots = SPOTS.map(([lat, lng, count, critical]) => ({ lat, lng, count, critical }));
    d.totals = { ...d.totals, active: d.reports.length, escalated: 3, unattended: 6, responders_on_the_way: 128, by_category: byCat };
    d.resources = { agua: { pedido: 18, oferta: 9 }, medicinas: { pedido: 11, oferta: 4 }, transporte: { pedido: 7, oferta: 8 }, alimentos: { pedido: 14, oferta: 10 } };
    await route.fulfill({ response: res, json: body });
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${APP}/panel`);
  await shot("panel-demo", { wait: 8000 });
}
await browser.close();
