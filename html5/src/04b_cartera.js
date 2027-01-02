<script>
/* ════════════════════ CARTERA · vencimientos, avisos y salud del cliente ════════════════════
   Mismas reglas que la licencia del Sistema Vincular Business (avisos 10, 3 y 1 día antes,
   días de gracia y suspensión manual). Avisa, nunca corta el sistema del cliente. */
const GRACIA_DIAS = 7;
const PERIODOS = [[1, "1 mes", 0], [3, "3 meses", .05], [6, "6 meses", .1], [12, "1 año", .2], [24, "2 años", .25]];
/* Los planes de vincularbusiness.com.ar: FREE es el punto de venta gratis de /gratis; el resto, los abonos con sus módulos */
const PLANES_WEB = [
  { id: "vb-free", code: "FREE", name: "FREE", tier: 0, price: 0, ai: false, lema: "Para empezar hoy", features: ["Punto de venta en el navegador, con 1 caja", "Sin límite de productos ni ventas", "Stock, caja con arqueo y reportes", "Ticket de 58 u 80 mm (no es factura)", "Respaldo gratis en la nube, si lo activás"] },
  { id: "vb-base", code: "BASE", name: "Base", tier: 1, price: 62500, ai: false, lema: "Ordená tu negocio", features: ["Punto de venta, lector y balanza", "Caja con control, stock, compras y proveedores", "Clientes con sellos y cupones, fiado y factura ARCA", "Calendario e informes de ventas", "Funciona sin internet y sin luz", "Usuarios con permisos y auditoría"] },
  { id: "vb-crecer", code: "CRECER", name: "Crecer", tier: 2, price: 87500, ai: false, lema: "Sumá un canal", features: ["Todo Base", "1 módulo a elección: Club completo, equipo, logística, tienda online o paquete de tu rubro", "Listas de precios y costos en dólares", "Producción con receta y toma de inventario"] },
  { id: "vb-pro", code: "PRO", name: "Pro", tier: 3, price: 119000, ai: false, lema: "Manejalo con datos", features: ["Todo Crecer", "3 módulos a elección", "Finanzas y cartera de cheques", "Turnos automáticos por WhatsApp", "Cartelera TV y estudio de diseño", "Sistema personalizado de tu rubro"] },
  { id: "vb-total", code: "TOTAL", name: "Total", tier: 4, price: 175000, ai: true, lema: "Todo el sistema", features: ["Todo Pro", "Todos los módulos", "Asistente con IA por voz y escrito", "Lee facturas de proveedores con IA", "Contabilidad completa y bots", "Prioridad en soporte"] },
];
/* Textos anteriores: si el plan guardado todavía los tiene tal cual, pasan solos a los nuevos (29/12/2026). Lo editado a mano se respeta. */
const PLANES_ANTES = { 'vb-base': ["Punto de venta, lector y balanza", "Caja, stock, compras y proveedores", "Clientes, fiado y factura ARCA", "Funciona sin internet y sin luz", "Usuarios con permisos y auditoría"], 'vb-crecer': ["Todo Base", "1 módulo a elección", "Club y cupones, equipo, logística, tienda online o paquete de tu rubro"], 'vb-pro': ["Todo Base", "3 módulos a elección", "Launch Pad y centro inteligente", "Finanzas: resultados, flujo y gastos", "Cartelera TV y estudio de diseño", "Sistema personalizado de tu rubro"] };
const PDV_FREE = "https://vincularbusiness.com.ar/gratis/usar";
/* FREE no se cobra ni vence */
const esFree = (s) => !!s && planOf(s)?.code === "FREE";
const PER_TXT = { 1: ["mensual", "por mes"], 3: ["trimestral", "cada 3 meses"], 6: ["semestral", "cada 6 meses"], 12: ["anual", "por año"], 24: ["por 2 años", "cada 2 años"] };
const precioTxt = (s) => esFree(s) ? "Gratis" : `${fmt.money(cuota(s))} ${PER_TXT[mesesDe(s)][1]}`;
/* Módulos extra de la web: Crecer suma 1 a elección, Pro 3 y Total los trae todos */
const MODULOS = { ventas: ["Ventas y fidelización", "Club, cupones, monedero y atención al cliente"], equipo: ["Equipo", "Fichaje, horarios, tareas y legajos"], logistica: ["Logística", "Reparto, preventa, remitos y depósitos"], digital: ["Tienda online", "Tienda, menú QR y pedidos por WhatsApp"], rubro: ["Paquete de su rubro", "Gastronomía, turnos, salud, taller o socios"] };
const MOD_MAX = { CRECER: 1, PRO: 3 };
const modulosTxt = (s) => planOf(s)?.code === "TOTAL" ? "Todos" : (s?.modulos || []).map((m) => MODULOS[m]?.[0]).filter(Boolean).join(", ");
/* Pone los planes de la web en los portales que todavía tenían los primeros abonos (Esencial y Pro + IA).
   Agrega sólo los que faltan y no cambia precios ya editados. Los abonos viejos dejan de ofrecerse;
   quien ya tiene uno lo conserva, con su precio y su vencimiento, hasta que se le cambie el plan. */
const PLANES_VIEJOS = ["ESENCIAL", "PRO_IA"];
/* Sistemas personalizados: son clientes de Vincular Business aunque su base sea propia. «base» = dónde viven sus datos */
const BASES = { equipo: "En su equipo, sin nube", propia: "Nube propia del cliente", vb: "Nube de Vincular Business", rave: "Nube de Rave Holding" };
const PERSONALIZADOS = { "c-sebachavez": "propia", "c-bacano": "equipo", "c-movimientointeligente": "equipo", "c-cannabismatica": "rave", "c-medicinalterps": "rave" };
/* Una sola vez por cliente: si ya tiene el dato cargado, se respeta lo que puso el equipo */
function asegurarPersonalizados() {
  for (const [id, base] of Object.entries(PERSONALIZADOS)) { const c = S.clients.find((x) => x.id === id);
    if (c && c.tipoSistema === undefined) db.update("clients", id, { tipoSistema: "personalizado", base: c.base || base, ...(id === "c-bacano" && c.status === "lead" ? { status: "active" } : {}) }, { silent: true }); }
}
/* Una sola vez: suma los clientes y sistemas de Vincular Business que faltan, sin tocar los cargados ni sus planes */
function sumarClientesVB() {
  if (S.settings.clientesVB || !S.settings.inicio || !S.clients.some((c) => PERSONALIZADOS[c.id])) return;
  const u = currentUser(); if (!u || !can("crm.write")) return;
  const n = realState({ ownerName: u.name, ownerEmail: u.email }), vieja = S.resources.find((r) => claveUrl(r.endpoint) === "raveholding.github.io/sistemaintegralsvb");
  if (vieja) db.update("resources", vieja.id, { endpoint: "https://raveholding.github.io/PortalSVB/", name: "portal-svb", publicName: "Portal de clientes" }, { silent: true });
  for (const { notes, ...c } of n.clients) if (!S.clients.some((x) => x.id === c.id)) { db.insert("clients", { ...c, ownerId: u.id }); if (notes) setNotas(c.id, notes); }
  const hay = new Set(S.resources.map((r) => claveUrl(r.endpoint)));
  for (const r of n.resources) if (r.grupo !== "demo" && !hay.has(claveUrl(r.endpoint))) db.insert("resources", r, { silent: true });
  S.settings.clientesVB = nowISO(); save(); setTimeout(startMonitor, 50);
}
function asegurarPlanes() {
  sumarClientesVB(); asegurarPersonalizados();
  if (!S.plans.length) return; const falta = PLANES_WEB.filter((p) => !S.plans.some((x) => x.id === p.id)), viejos = S.plans.filter((p) => p.active && PLANES_VIEJOS.includes(p.code));
  const conWeb = S.plans.some((p) => p.id === "vb-base"); for (const p of falta) if (viejos.length || (conWeb && p.code === "FREE")) db.insert("plans", { ...p, active: true }, { silent: true });
  for (const p of S.plans) if (PLANES_ANTES[p.id] && JSON.stringify(p.features) === JSON.stringify(PLANES_ANTES[p.id])) db.update("plans", p.id, { features: PLANES_WEB.find((x) => x.id === p.id).features }, { silent: true });
  for (const p of viejos) db.update("plans", p.id, { active: false }, { silent: true });
}
/* Tarjetas de planes con el período de pago, como en la web. pie(plan) = botón o aviso de cada una */
function planesHtml({ actual = null, pie }) {
  const n = UI.periodo ?? 1, [, , d] = PERIODOS.find((x) => x[0] === n), L = S.plans.filter((p) => p.active).sort((a, b) => a.tier - b.tier);
  return `<div class="tabs per" role="group" aria-label="Período de pago">${PERIODOS.map(([m, l, q]) => `<button type="button" data-act="plan-periodo" data-id="${m}" class="${m === n ? "on" : ""}" aria-pressed="${m === n}">${m === 1 ? "Mensual" : l}${q ? ` <small>−${q * 100} %</small>` : ""}</button>`).join("")}</div>
  <div class="planes">${L.map((p) => { const g = !p.price, mes = Math.round(p.price * (1 - d)), tot = Math.round(p.price * n * (1 - d));
    return `<section class="card pl ${p.id === actual ? "actual" : ""} ${p.code === "FREE" ? "free" : ""}"><div class="row between"><h3>${esc(p.name)}</h3>${p.id === actual ? pill("brand", "Tu plan") : ""}</div>${p.lema ? `<p class="lema">${esc(p.lema)}</p>` : ""}
      <div class="pr num">${g ? "$ 0" : fmt.money(mes)}<small>${g ? " para siempre" : " por mes"}</small></div><p class="cada">${g ? "Sin tarjeta y sin vencimiento" : n === 1 ? "Pagás mes a mes" : `Pagás ${fmt.money(tot)} cada ${PERIODOS.find((x) => x[0] === n)[1].replace(/^1 /, "")}. Ahorrás ${fmt.money(p.price * n - tot)}`}</p>
      <ul>${p.features.map((f) => `<li>${esc(f)}</li>`).join("")}</ul><div class="pie">${pie(p)}</div></section>`; }).join("")}</div>`;
}
const diasHasta = (d) => d ? Math.round((Date.parse(d + "T00:00:00Z") - Date.parse(todayISO() + "T00:00:00Z")) / 864e5) : null;
function sumarMeses(d, n) {
  const [y, m, dd] = d.split("-").map(Number); const x = new Date(Date.UTC(y, m - 1 + n, 1));
  const ult = new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth() + 1, 0)).getUTCDate();
  x.setUTCDate(Math.min(dd, ult)); return x.toISOString().slice(0, 10);
}
const SUB_EST = {
  aldia: ["ok", "Al día"], porvencer: ["warn", "Por vencer"], gracia: ["warn", "En gracia"], vencida: ["crit", "Vencido"],
  suspendida: ["crit", "Suspendido"], free: ["ok", "Gratis"], sinfecha: ["", "Sin vencimiento cargado"], sinplan: ["", "Sin plan"],
};
function subEstado(s) {
  if (!s) return { k: "sinplan", dias: null };
  const dias = diasHasta(s.vence);
  if (s.status === "suspended") return { k: "suspendida", dias };
  if (esFree(s)) return { k: "free", dias: null };
  if (!s.vence) return { k: "sinfecha", dias: null };
  return { k: dias < -GRACIA_DIAS ? "vencida" : dias < 0 ? "gracia" : dias <= 10 ? "porvencer" : "aldia", dias };
}
const enDias = (d) => d == null ? "" : d === 0 ? "hoy" : d === 1 ? "mañana" : d > 1 ? `en ${d} días` : d === -1 ? "ayer" : `hace ${-d} días`;
const pagoInformado = (cid) => S.tickets.find((t) => t.clientId === cid && t.category === "facturacion" && t.subject.startsWith("Pago informado") && !["resolved", "closed"].includes(t.status));

/* WhatsApp del cliente, con el aviso que corresponde a su etapa */
const telWa = (p) => { const n = String(p || "").replace(/\D/g, "").replace(/^0+/, ""); return !n ? "" : n.startsWith("54") ? n : "549" + n; };
function textoAviso(c, s) {
  const e = subEstado(s), n = c.tradeName || c.legalName, que = "el plan", f = fmt.date(s?.vence);
  const cierre = " Podés avisar tu pago desde el portal: https://vincularbusiness.com.ar/portal/";
  if (e.k === "porvencer") return `Hola! Te escribimos de Vincular Business. ${que[0].toUpperCase() + que.slice(1)} de ${n} vence ${enDias(e.dias)} (${f}). ¿Coordinamos la renovación? Si te atrasás, tu sistema sigue funcionando igual.${cierre}`;
  if (e.k === "gracia" || e.k === "vencida") return `Hola! Te escribimos de Vincular Business. ${que[0].toUpperCase() + que.slice(1)} de ${n} venció el ${f}. Tu sistema sigue funcionando y tus datos están guardados. ¿Coordinamos el pago para dejarlo al día?${cierre}`;
  if (e.k === "suspendida") return `Hola! Te escribimos de Vincular Business. El plan de ${n} está dado de baja. Tu sistema sigue funcionando igual, con todos tus datos. ¿Coordinamos para reactivarlo?`;
  return `Hola! Te escribimos de Vincular Business por el sistema de ${n}.`;
}
const waBtn = (c, s, label = "WhatsApp") => telWa(c.phone) ? `<a class="btn sm wa" target="_blank" rel="noopener" href="${esc(waLink(telWa(c.phone), textoAviso(c, s)))}">${icon("wa")}${label}</a>` : "";

/* Salud: un semáforo por cliente, con el motivo escrito */
function salud(cid) {
  const m = []; let n = 0; const add = (sev, t) => { n = Math.max(n, sev); m.push([sev, t]); };
  for (const r of S.resources.filter((r) => r.active && r.clientId === cid)) {
    const i = info(r); if (i.status === "down") add(2, `${r.publicName || r.name}: no funciona`); else if (i.status === "degraded") add(1, `${r.publicName || r.name}: lento`);
  }
  const e = subEstado(activeSub(cid));
  if (e.k === "vencida" || e.k === "suspendida") add(2, e.k === "vencida" ? `Plan vencido ${enDias(e.dias)}` : "Servicio suspendido");
  else if (e.k === "gracia" || e.k === "porvencer") add(1, e.k === "gracia" ? `Plan vencido ${enDias(e.dias)}` : `Plan vence ${enDias(e.dias)}`);
  if (pagoInformado(cid)) add(1, "Avisó un pago: falta confirmarlo");
  const tk = S.tickets.filter((t) => t.clientId === cid && ["open", "in_progress"].includes(t.status) && t.category !== "facturacion");
  if (tk.some((t) => t.priority === "urgent" || new Date(t.slaDue) < Date.now())) add(2, "Ticket urgente o atrasado"); else if (tk.length) add(1, tk.length === 1 ? "1 ticket abierto" : `${tk.length} tickets abiertos`);
  const k = S.contracts.find((k) => k.clientId === cid && k.status === "signed" && !k.autoRenew && diasHasta(k.endDate) <= 30);
  if (k) add(1, `Contrato vence ${enDias(diasHasta(k.endDate))}`);
  return { nivel: n, tono: ["ok", "warn", "crit"][n], motivos: m.sort((a, b) => b[0] - a[0]).map((x) => x[1]) };
}

function avisarVencimientos() {
  for (const s of S.subscriptions.filter((s) => s.status === "active" && s.vence && !esFree(s))) {
    const d = diasHasta(s.vence); const et = d < 0 ? "v" : [1, 3, 10].find((x) => d <= x); if (et == null) continue;
    notify({ kind: "billing", title: d < 0 ? `Venció el plan de ${clientName(s.clientId)}` : `El plan de ${clientName(s.clientId)} vence ${enDias(d)}`, body: fmt.date(s.vence) + " · " + fmt.money(cuota(s)) + " · Tocá para mandarle el cobro por WhatsApp", severity: d <= 1 ? "critical" : "warning", telegram: true, link: "#/cobros?avisar=" + s.id, dedupe: `ven:${s.id}:${s.vence}:${et}` });
  }
}

/* Registrar un pago: corre el vencimiento, cierra el aviso del cliente y, si se pide, emite el recibo en la caja */
/* Mes que paga un recibo («2026-11») y día en que se cobró. Son aparte de la fecha de emisión, que no cambia. */
const MESES_ES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const mesTxt = (p) => /^\d{4}-(0[1-9]|1[0-2])$/.test(p || "") ? `${MESES_ES[+p.slice(5) - 1]} ${p.slice(0, 4)}` : "";
const pagadoEl = (d) => d.paidAt || d.issuedAt;
function corregirRecibo(id, { periodo, paidAt }) {
  need("billing.manage"); const d = db.get("documents", id);
  if (!d || d.status !== "issued") throw new Error("Ese comprobante está anulado");
  if (!["receipt", "deposit_receipt"].includes(d.type)) throw new Error("Las facturas no se corrigen: se hace una nota de crédito");
  if (periodo && !mesTxt(periodo)) throw new Error("Elegí el mes que paga");
  if (!/^\d{4}-\d\d-\d\d$/.test(paidAt || "")) throw new Error("Elegí el día del pago");
  if (paidAt > todayISO()) throw new Error("El día del pago no puede ser posterior a hoy");
  db.update("documents", id, { periodo: periodo || null, paidAt }); return db.get("documents", id);
}
function registrarPago(subId, { vence, amount, method, recibo, detalle, periodo = null, paidAt = null, atrasado = false }) {
  need("billing.manage");
  const s = db.get("subscriptions", subId); amount = r2(amount);
  if (esFree(s)) throw new Error("El plan FREE no se cobra. Primero pasalo a otro plan");
  if (!/^\d{4}-\d\d-\d\d$/.test(vence || "")) throw new Error("Elegí el nuevo vencimiento");
  if (paidAt && (!/^\d{4}-\d\d-\d\d$/.test(paidAt) || paidAt > todayISO())) throw new Error("El día del pago no puede ser posterior a hoy");
  if (!atrasado && s.vence && vence <= s.vence) throw new Error("El nuevo vencimiento tiene que ser posterior al actual");
  if (!(amount >= 0)) throw new Error("Importe inválido");
  let doc = null;
  if (recibo) {
    if (!(amount > 0)) throw new Error("El recibo necesita un importe mayor a cero");
    if (!openSessionOf() && !S.registers.length) throw new Error("No hay ninguna caja creada: destildá «Emitir recibo»");
    const caja = openSessionOf() || openSession(S.registers[0].id, 0);
    doc = issueDocument({ sessionId: caja.id, type: "receipt", clientId: s.clientId, items: [{ desc: detalle, qty: 1, price: amount, tax: 0 }], payments: [{ method, amount, reference: "" }] });
    if (periodo || paidAt) db.update("documents", doc.id, { periodo, paidAt: paidAt || todayISO() });
  }
  if (!atrasado) db.update("subscriptions", subId, { vence, trial: false, status: "active" });
  const p = pagoInformado(s.clientId); if (p) db.update("tickets", p.id, { status: "resolved", resolvedAt: nowISO() });
  db.insert("interactions", { clientId: s.clientId, userId: currentUser().id, kind: "note", subject: `Pago registrado · ${fmt.money(amount)}`, body: `${METHODS[method]} ${periodo ? " · " + mesTxt(periodo) : ""}${atrasado ? "" : ` · nuevo vencimiento ${fmt.date(vence)}`}${doc ? " · " + docLabel(doc) : ""}`, at: nowISO() });
  return doc;
}
</script>
