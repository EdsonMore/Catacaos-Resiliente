// Cuenta temporal para las capturas: `node scripts/demo-account.mjs create <avatar.png> <creds.json>` y
// `node scripts/demo-account.mjs delete <creds.json>`. Usa la service role de backend/.env.
// No crea reportes ni SOS: así ningún vecino real recibe avisos por las capturas.
import { createRequire } from "node:module";
import { randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const backend = resolve(import.meta.dirname, "../../backend");
const require = createRequire(resolve(backend, "package.json"));
const { createClient } = require("@supabase/supabase-js");
const env = Object.fromEntries(
  readFileSync(resolve(backend, ".env"), "utf8")
    .split(/\r?\n/)
    .filter((l) => /^[A-Z_]+=/.test(l))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim()]),
);
const sb = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const EMAIL = "demo-video@catacaos-resiliente.test";
const [cmd, a, b] = process.argv.slice(2);

if (cmd === "create") {
  const { data: zone, error: ze } = await sb.from("zones").select("id").eq("name", "Catacaos").single();
  if (ze) throw ze;
  const password = randomBytes(18).toString("base64url");
  const meta = { full_name: "Rosa Mendoza", zone_id: zone.id, location_lat: -5.26548, location_lng: -80.67608, location_address: "Plaza de Armas de Catacaos" };
  const { data: list } = await sb.auth.admin.listUsers({ perPage: 1000 });
  let user = list.users.find((u) => u.email === EMAIL);
  if (user) {
    const { error } = await sb.auth.admin.updateUserById(user.id, { password, email_confirm: true, user_metadata: meta });
    if (error) throw error;
  } else {
    const { data, error } = await sb.auth.admin.createUser({ email: EMAIL, password, email_confirm: true, user_metadata: meta });
    if (error) throw error;
    user = data.user;
  }
  const path = `${user.id}/avatar.png`;
  const up = await sb.storage.from("avatars").upload(path, readFileSync(a), { contentType: "image/png", upsert: true });
  if (up.error) throw up.error;
  const avatar_url = sb.storage.from("avatars").getPublicUrl(path).data.publicUrl;
  const { error: pe } = await sb.from("users").upsert({ id: user.id, full_name: "Rosa Mendoza", zone_id: zone.id, emergency_role: true, avatar_url });
  if (pe) throw pe;
  writeFileSync(b, JSON.stringify({ id: user.id, email: EMAIL, password, zone_id: zone.id, avatar_path: path }));
  console.log("cuenta demo lista:", user.id);
} else if (cmd === "delete") {
  const c = JSON.parse(readFileSync(a, "utf8"));
  await sb.storage.from("avatars").remove([c.avatar_path]);
  await sb.from("notifications").delete().eq("user_id", c.id);
  await sb.from("push_tokens").delete().eq("user_id", c.id);
  await sb.from("users").delete().eq("id", c.id);
  const { error } = await sb.auth.admin.deleteUser(c.id);
  if (error) throw error;
  console.log("cuenta demo borrada:", c.id);
} else {
  console.log("uso: create <avatar.png> <creds.json> | delete <creds.json>");
}
