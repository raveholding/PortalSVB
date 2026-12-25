// Vigilancia de los sistemas de Vincular Business (proyecto Supabase «raveholding»).
//  POST → revisa todos los sistemas de monitor/sistemas.json. Lo llama pg_cron cada 15 minutos.
//         Es pública a propósito: no recibe datos y no hace nada si ya se revisó hace menos de 10 minutos.
//  GET  → último estado. Sólo dice si cada dirección pública responde y qué versión tiene.
// deno-lint-ignore-file no-explicit-any
const LISTA = "https://raw.githubusercontent.com/raveholding/PortalSVB/main/monitor/sistemas.json";
const URL_BASE = Deno.env.get("SUPABASE_URL")!, CLAVE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const CORS = { "access-control-allow-origin": "*", "access-control-allow-methods": "GET, POST, OPTIONS", "access-control-allow-headers": "content-type" };
const J = (x: unknown, status = 200, h = {}) => new Response(typeof x === "string" ? x : JSON.stringify(x), { status, headers: { ...CORS, "content-type": "application/json", ...h } });
const dormir = (ms: number) => new Promise((r) => setTimeout(r, ms));
const clave = (u: string) => { const x = new URL(u); return (x.host + x.pathname).toLowerCase().replace(/\/+$/, ""); };
const permitido = (u: string) => /^https:\/\/((raveholding\.github\.io|vincularbusiness\.com\.ar)\/|[a-z0-9]{20}\.supabase\.co\/?$)/.test(u);
const tabla = (q: string, init: RequestInit = {}) => fetch(`${URL_BASE}/rest/v1/monitor_estado${q}`, { ...init, headers: { apikey: CLAVE, authorization: `Bearer ${CLAVE}`, "content-type": "application/json", prefer: "return=representation", ...(init.headers || {}) } });

async function pedir(s: any) {
  const t0 = performance.now(), ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 15000);
  try {
    const r = await fetch(s.url, { redirect: "follow", signal: ctl.signal, headers: { "user-agent": "VincularBusiness-Monitor/2" } });
    const lat = Math.round(performance.now() - t0);
    if (s.tipo === "nube") { await r.body?.cancel(); return { ok: r.status < 500, http: r.status, lat, error: r.status < 500 ? null : `Error ${r.status}` }; }
    // alcanza con el comienzo de la página: hay sistemas de 6 MB
    const lector = r.body?.getReader(); let ini = ""; const d = new TextDecoder();
    while (lector && ini.length < 4000) { const { value, done } = await lector.read(); if (done) break; ini += d.decode(value, { stream: true }); }
    await lector?.cancel().catch(() => {});
    if (!r.ok) return { ok: false, http: r.status, lat, error: `Error ${r.status}` };
    if (!/<!doctype html|<html|<title/i.test(ini)) return { ok: false, http: r.status, lat, error: "La página está vacía" };
    return { ok: true, http: r.status, lat, error: null };
  } catch (e) { return { ok: false, http: null, lat: null, error: (e as Error).name === "AbortError" ? "No respondió a tiempo" : "No responde" }; } finally { clearTimeout(to); }
}
async function version(s: any) {
  const m = /^https:\/\/raveholding\.github\.io\/([^/]+)\//.exec(s.url); if (!m) return null;
  try {
    const r = await fetch(`https://api.github.com/repos/raveholding/${m[1]}/commits?per_page=20`, { headers: { accept: "application/vnd.github+json", "user-agent": "VincularBusiness-Monitor/2" }, signal: AbortSignal.timeout(10000) });
    if (!r.ok) { await r.body?.cancel(); return null; }
    const c = await r.json(); if (!c.length) return null;
    return { version: c.map((x: any) => /\bV(\d+\.\d+(?:\.\d+)?)\b/.exec(x.commit.message.split("\n")[0])?.[1]).find(Boolean) ?? null, actualizado: c[0].commit.committer.date };
  } catch { return null; }
}
function acumular(p: any, r: any, ahora = new Date()) {
  const ts = ahora.toISOString(), dia = new Date(ahora.getTime() - 3 * 3600e3).toISOString().slice(0, 10);
  const dias = { ...(p?.dias ?? {}) }, d = dias[dia] ?? [0, 0]; dias[dia] = [d[0] + 1, d[1] + (r.ok ? 1 : 0)];
  for (const k of Object.keys(dias).sort().slice(0, -30)) delete dias[k];
  return { ...r, ts, desde: p && p.ok === r.ok ? p.desde : ts, version: p?.version ?? null, actualizado: p?.actualizado ?? null, vts: p?.vts ?? null, dias, m: [...(p?.m ?? []), [ts, r.lat]].slice(-96) };
}
async function revisar() {
  // toma el turno: si otro pedido ya lo tomó hace menos de 10 minutos, no hay filas para actualizar
  const lim = new Date(Date.now() - 10 * 60e3).toISOString();
  const t = await tabla(`?id=eq.1&turno=lt.${lim}`, { method: "PATCH", body: JSON.stringify({ turno: new Date().toISOString() }) });
  const filas = await t.json(); if (!t.ok || !filas.length) return { ok: true, omitido: true };
  const prev = filas[0].datos?.sistemas ?? {};
  const l = await fetch(LISTA, { signal: AbortSignal.timeout(10000) }); if (!l.ok) return { ok: false, error: "No se pudo leer la lista de sistemas" };
  const cola = (await l.json()).filter((s: any) => permitido(s.url)), sistemas: Record<string, any> = {}, total = cola.length;
  await Promise.all(Array.from({ length: 6 }, async () => {
    for (let s; (s = cola.shift());) {
      const k = clave(s.url); let r: any; for (let i = 0; i < 3; i++) { r = await pedir(s); if (r.ok) break; if (i < 2) await dormir(5000); }
      const e: any = acumular(prev[k], r);
      // sin credencial, GitHub permite 60 consultas por hora: la versión se relee cada 6 horas
      if (!e.vts || Date.now() - Date.parse(e.vts) > 6 * 3600e3) { const v = await version(s); if (v) Object.assign(e, v, { version: v.version ?? e.version, vts: e.ts }); }
      sistemas[k] = { nombre: s.nombre, url: s.url, grupo: s.grupo, tipo: s.tipo ?? "web", ...e };
    }
  }));
  const g = await tabla("?id=eq.1", { method: "PATCH", body: JSON.stringify({ datos: { v: 1, generado: new Date().toISOString(), sistemas } }) }); await g.body?.cancel();
  return { ok: g.ok, revisados: total, caidos: Object.values(sistemas).filter((x: any) => !x.ok).map((x: any) => x.nombre) };
}
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  try {
    if (req.method === "POST") return J(await revisar());
    if (req.method !== "GET") return J({ error: "no permitido" }, 405);
    const r = await tabla("?id=eq.1&select=datos"); const f = await r.json();
    return f[0]?.datos ? J(f[0].datos, 200, { "cache-control": "public, max-age=60" }) : J({ error: "sin datos" }, 503);
  } catch (e) { console.error(e); return J({ error: "no disponible" }, 500); }
});
