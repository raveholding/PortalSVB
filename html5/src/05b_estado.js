<script>
/* ════════════════════ VIGILANCIA 24/7 ════════════════════
   Los sistemas se revisan cada 15 minutos desde Supabase (supabase/functions/monitor), aunque nadie
   tenga el portal abierto. GitHub Actions (monitor/revisar.mjs) queda como respaldo. Acá se lee ese resultado; lo que no esté en la lista se revisa desde
   el portal mientras alguien del equipo lo tenga abierto. */
const ESTADO_URLS = ["https://rdvwrrroerxikfqvpgnh.supabase.co/functions/v1/monitor", "https://raw.githubusercontent.com/raveholding/PortalSVB/monitor-estado/estado.json"];
const ESTADO = { data: null, t: 0 };
const claveUrl = (u) => { try { const x = new URL(u); return (x.host + x.pathname).toLowerCase().replace(/\/+$/, ""); } catch { return ""; } };
async function cargarEstado(force = false) {
  if (!force && Date.now() - ESTADO.t < 4 * 60e3) return; ESTADO.t = Date.now();
  for (const u of ESTADO_URLS) {
    try {
      const r = await fetch(u + "?t=" + Math.floor(Date.now() / 24e4), { cache: "no-store" }); if (!r.ok) continue;
      const d = await r.json(); if (d && d.sistemas && (!ESTADO.data || d.generado > ESTADO.data.generado)) ESTADO.data = d;
      if (vigilanciaAlDia()) return;
    } catch { /* sin señal: prueba la otra dirección o queda la última lectura */ }
  }
}
const vigilanciaAlDia = () => !!ESTADO.data && Date.now() - Date.parse(ESTADO.data.generado) < 90 * 60e3;
const vigilado = (r) => ESTADO.data?.sistemas[claveUrl(r.endpoint)] || null;

/* Lo que se muestra de cada sistema, venga de donde venga */
function info(r) {
  const e = vigilado(r), viva = e && vigilanciaAlDia(); const ult = (S.samples[r.id] ?? []).slice(-1)[0];
  let up = uptime30(r);
  if (e) { const t = Object.values(e.dias).reduce((a, d) => [a[0] + d[0], a[1] + d[1]], [0, 0]); up = t[0] ? r2(t[1] / t[0] * 100) : null; }
  const status = r.status === "maintenance" ? "maintenance" : viva ? (e.ok ? (e.lat > 6000 ? "degraded" : "operational") : "down") : r.status;
  return { status, lat: viva ? e.lat : ult?.lat ?? null, last: viva ? e.ts : r.lastBeat, up, version: e?.version || null, actualizado: e?.actualizado || null, error: viva ? e.error : null, siempre: !!viva, dias: e?.dias || null };
}
/* Devuelve true si la vigilancia 24/7 ya cubre este sistema. El equipo líder abre y cierra las alertas. */
function aplicarVigilancia(r) {
  const e = vigilado(r); if (!e || !vigilanciaAlDia()) return false;
  S.samples[r.id] = e.m.filter((x) => x[1] != null).map(([ts, lat]) => ({ ts, cpu: null, mem: null, lat }));
  const st = info(r).status;
  if (r.status !== st) db.update("resources", r.id, { status: st, statusSince: e.desde }, { silent: true });
  if (st === "down") openAlert(r, "hb:" + r.id, "critical", `${sisNombre(r)}${r.clientId ? " · " + sisTipo(r) : ""}: no funciona`, `${e.error} · ${r.endpoint}`); else resolveAlerts("hb:" + r.id);
  return true;
}

const cmpVer = (a, b) => { const x = a.split(".").map(Number), y = b.split(".").map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0); return 0; };
/* La referencia es Almacén RAVE, donde sale primero cada versión del Sistema VB. Los sistemas con
   numeración propia (otro número principal) no se comparan. */
const ultimaVB = () => ESTADO.data?.sistemas["raveholding.github.io/almacenrave"]?.version || null;
const atrasada = (v) => { const u = ultimaVB(); return !!(v && u && v.split(".")[0] === u.split(".")[0] && cmpVer(v, u) < 0); };
const GRUPOS = { cliente: "Clientes", propio: "Propios", sinasignar: "Sin asignar", demo: "Demos" };
const grupoDe = (r) => r.clientId ? "cliente" : r.grupo && r.grupo !== "cliente" ? r.grupo : "propio";
const SISTEMAS_VB = /*SISTEMAS*/[];
/* El portero dejó de publicarse suelto: pasa a formar parte del sistema de seguridad integral */
const RETIRADOS = new Set(["pos-vb.vercel.app", "diparma.vercel.app", "raveholding.github.io/seguridadrave", "raveholding.github.io/porterocannabismatica"]);
function quitarRetirados() { for (const r of S.resources.filter((r) => r.active && RETIRADOS.has(claveUrl(r.endpoint)))) { resolveAlerts("hb:" + r.id); db.update("resources", r.id, { active: false }); } quitarRepetidos(); }
/* Una misma dirección se vigila una sola vez. Queda la ficha cargada por el equipo antes que la de la carga inicial, y la que tiene cliente. */
function quitarRepetidos() {
  const g = {}; for (const r of S.resources) if (r.active && claveUrl(r.endpoint)) (g[claveUrl(r.endpoint)] ??= []).push(r);
  for (const [k, L] of Object.entries(g)) { if (L.length < 2) continue;
    const peso = (r) => (r.clientId ? 0 : 2) + (r.id === "r-" + strHash(k) ? 1 : 0); L.sort((a, b) => peso(a) - peso(b) || String(a.id).localeCompare(String(b.id)));
    for (const r of L.slice(1)) { resolveAlerts("hb:" + r.id); db.update("resources", r.id, { active: false }); } }
}
/* Un renglón por cliente, con todos sus sistemas adentro; los que no son de un cliente van uno por renglón. */
const ORDEN_SIS = { down: 0, degraded: 1, unknown: 2, maintenance: 3, operational: 4 };
function sisPorCliente(L) {
  const g = new Map(); for (const r of L) { const k = r.clientId || r.id; g.has(k) ? g.get(k).push(r) : g.set(k, [r]); }
  return [...g.values()].map((R) => { R.sort((a, b) => (a.kind === "supabase_project") - (b.kind === "supabase_project") || sisTipo(a).localeCompare(sisTipo(b)));
    const peor = [...R].sort((a, b) => ORDEN_SIS[info(a).status] - ORDEN_SIS[info(b).status])[0]; return { R, peor, nombre: sisNombre(R[0]) }; })
    .sort((a, b) => ORDEN_SIS[info(a.peor).status] - ORDEN_SIS[info(b.peor).status] || a.nombre.localeCompare(b.nombre));
}
const sistemasFaltantes = () => { const hay = new Set(S.resources.filter((r) => r.active).map((r) => claveUrl(r.endpoint))); return SISTEMAS_VB.filter((s) => !hay.has(claveUrl(s.url))); };
/* En las listas del equipo: arriba de quién es, abajo qué es. Los que no son de un cliente llevan su propio nombre. */
const TIPOS_SIS = { website: "Sistema o sitio web", supabase_project: "Base de datos en la nube", api: "API", server: "Servidor", database: "Base de datos", worker: "Proceso" };
const sisNombre = (r) => r.clientId ? clientName(r.clientId) : r.publicName || r.name;
const sisTipo = (r) => r.clientId ? r.publicName || TIPOS_SIS[r.kind] || r.name : `${TIPOS_SIS[r.kind] || "Sistema"} · ${GRUPOS[grupoDe(r)]}`;
const slugSis = (n) => n.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-");
const sisRepetido = (u, menos) => S.resources.find((r) => r.active && r.id !== menos && claveUrl(r.endpoint) && claveUrl(r.endpoint) === claveUrl(u));
function altaSistema(d) {
  const ya = sisRepetido(d.endpoint); if (ya) throw new Error(`Esa dirección ya está cargada: ${sisNombre(ya)}`);
  return db.insert("resources", { name: d.name, publicName: d.publicName, kind: d.kind, clientId: d.clientId || null, grupo: d.clientId ? "cliente" : d.grupo || "propio", endpoint: d.endpoint, region: d.region || "", base: { cpu: 10, mem: 20, lat: 150 }, status: "unknown", statusSince: nowISO(), lastBeat: null, active: true, paused: false, stress: false, missedBeats: 3, uptimeDownMs: 0 });
}
/* Tira de 30 días, como una página de estado */
function tira30(i) {
  if (!i.dias) return ""; let h = "";
  for (let n = 29; n >= 0; n--) { const k = addDays(todayISO(), -n), d = i.dias[k]; const p = d ? d[1] / d[0] * 100 : null; h += `<i class="${p == null ? "" : p >= 99.9 ? "ok" : p >= 95 ? "warn" : "crit"}" title="${fmt.date(k)} · ${p == null ? "sin datos" : p.toFixed(1).replace(".", ",") + " %"}"></i>`; }
  return `<div class="tira" role="img" aria-label="Funcionamiento de los últimos 30 días">${h}</div>`;
}
const pct = (v) => v == null ? "—" : String(r2(v)).replace(".", ",") + " %";
</script>
