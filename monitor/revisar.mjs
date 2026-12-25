// Vigilancia de los sistemas de Vincular Business. La corre GitHub Actions cada 15 minutos
// (.github/workflows/monitor.yml), aunque nadie tenga el portal abierto.
// Uso: node monitor/revisar.mjs <estado-anterior.json> <estado-nuevo.json>
// Sin dependencias. No guarda datos de clientes: sólo si cada dirección responde y qué versión tiene.
import { readFile, writeFile } from "node:fs/promises";

const LISTA = new URL("./sistemas.json", import.meta.url);
const DIAS = 30, MUESTRAS = 96, INTENTOS = 3;
const ESPERA_REINTENTO = Number(process.env.ESPERA_MS ?? 8000), LIMITE = Number(process.env.LIMITE_MS ?? 20000);
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
export const clave = (u) => { const x = new URL(u); return (x.host + x.pathname).toLowerCase().replace(/\/+$/, ""); };
export const diaAR = (d = new Date()) => new Date(d.getTime() - 3 * 3600e3).toISOString().slice(0, 10);

async function pedir(s) {
  const t0 = performance.now();
  try {
    const r = await fetch(s.url, { redirect: "follow", cache: "no-store", signal: AbortSignal.timeout(LIMITE), headers: { "user-agent": "VincularBusiness-Monitor/1" } });
    const lat = Math.round(performance.now() - t0);
    // Una nube Supabase responde 401/404 en la raíz cuando está sana; pausada o caída responde 5xx.
    if (s.tipo === "nube") return { ok: r.status < 500, http: r.status, lat, error: r.status < 500 ? null : `Error ${r.status}` };
    const cuerpo = await r.text();
    if (!r.ok) return { ok: false, http: r.status, lat, error: `Error ${r.status}` };
    if (!/<title|<!doctype html/i.test(cuerpo)) return { ok: false, http: r.status, lat, error: "La página está vacía" };
    return { ok: true, http: r.status, lat, error: null };
  } catch (e) { return { ok: false, http: null, lat: null, error: e.name === "TimeoutError" ? "No respondió a tiempo" : "No responde" }; }
}
// Las bases gratuitas se pausan tras una semana sin uso: una consulta mínima (con la clave pública, sin leer datos) las mantiene activas.
export async function latido(s) {
  if (!s.latido) return null;
  try { const r = await fetch(s.url + s.latido.ruta, { headers: { apikey: s.latido.clave }, signal: AbortSignal.timeout(LIMITE) }); return r.status; } catch { return 0; }
}
async function revisar(s) {
  let r;
  for (let i = 0; i < INTENTOS; i++) { r = await pedir(s); if (r.ok) break; if (i < INTENTOS - 1) await dormir(ESPERA_REINTENTO); }
  return r;
}

// Versión y fecha de la última actualización, según el historial del repositorio publicado.
async function version(s) {
  const m = /^https:\/\/([a-z0-9-]+)\.github\.io\/([^/]+)\//i.exec(s.url); if (!m) return null;
  try {
    const h = { accept: "application/vnd.github+json", "user-agent": "VincularBusiness-Monitor/1" };
    if (process.env.GITHUB_TOKEN) h.authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
    const r = await fetch(`https://api.github.com/repos/${m[1]}/${m[2]}/commits?per_page=20`, { headers: h, signal: AbortSignal.timeout(LIMITE) });
    if (!r.ok) return null;
    const c = await r.json(); if (!Array.isArray(c) || !c.length) return null;
    const v = c.map((x) => /\bV(\d+\.\d+(?:\.\d+)?)\b/.exec(x.commit.message.split("\n")[0])?.[1]).find(Boolean) ?? null;
    return { version: v, actualizado: c[0].commit.committer.date };
  } catch { return null; }
}

export function acumular(prev, r, ahora = new Date()) {
  const ts = ahora.toISOString(), dia = diaAR(ahora);
  const dias = { ...(prev?.dias ?? {}) }; const d = dias[dia] ?? [0, 0];
  dias[dia] = [d[0] + 1, d[1] + (r.ok ? 1 : 0)];
  for (const k of Object.keys(dias).sort().slice(0, -DIAS)) delete dias[k];
  return {
    ok: r.ok, http: r.http, lat: r.lat, error: r.error, ts,
    desde: prev && prev.ok === r.ok ? prev.desde : ts,
    version: prev?.version ?? null, actualizado: prev?.actualizado ?? null, vts: prev?.vts ?? null,
    dias, m: [...(prev?.m ?? []), [ts, r.lat]].slice(-MUESTRAS),
  };
}

async function avisar(texto) {
  const t = process.env.TELEGRAM_BOT_TOKEN, chat = process.env.TELEGRAM_CHAT_ID; if (!t || !chat) return;
  const r = await fetch(`https://api.telegram.org/bot${t}/sendMessage`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ chat_id: chat, text: texto, disable_web_page_preview: true }) }).catch(() => null);
  if (!r?.ok) console.warn("No se pudo avisar por Telegram", r?.status ?? "");
}

async function main([antes, despues]) {
  const lista = JSON.parse(await readFile(LISTA, "utf8"));
  let prev = { sistemas: {} };
  try { prev = JSON.parse(await readFile(antes, "utf8")); } catch { console.log("Primera revisión: sin historial anterior"); }
  const sistemas = {}; const cola = [...lista];
  await Promise.all(Array.from({ length: 8 }, async () => {
    for (let s; (s = cola.shift());) {
      const k = clave(s.url), p = prev.sistemas?.[k], e = acumular(p, await revisar(s));
      if (!e.vts || Date.now() - Date.parse(e.vts) > 55 * 60e3) { const v = await version(s); if (v) Object.assign(e, v, { version: v.version ?? e.version, vts: e.ts }); }
      sistemas[k] = { nombre: s.nombre, url: s.url, grupo: s.grupo, tipo: s.tipo ?? "web", ...e };
      console.log(`${e.ok ? "ok   " : "CAÍDO"} ${s.nombre} · ${e.http ?? "-"} · ${e.lat ?? "-"} ms${e.version ? " · V" + e.version : ""}`);
      if (s.latido) { const h = await latido(s); console.log(`      ${h === 200 ? "uso registrado" : "SIN USO REGISTRADO"} · ${s.nombre} · ${h}`); }
      if (p && p.ok && !e.ok) await avisar(`🔴 ${s.nombre} no funciona\n${e.error} · ${s.url}`);
      if (p && !p.ok && e.ok) await avisar(`✅ ${s.nombre} volvió a funcionar`);
    }
  }));
  await writeFile(despues, JSON.stringify({ v: 1, generado: new Date().toISOString(), sistemas }));
}
if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split("/").pop())) await main(process.argv.slice(2));
