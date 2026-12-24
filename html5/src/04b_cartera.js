<script>
/* ════════════════════ CARTERA · vencimientos, avisos y salud del cliente ════════════════════
   Mismas reglas que la licencia del Sistema Vincular Business (avisos 10, 3 y 1 día antes,
   días de gracia y suspensión manual). Avisa, nunca corta el sistema del cliente. */
const GRACIA_DIAS = 7;
const PERIODOS = [[1, "1 mes", 0], [3, "3 meses", .05], [6, "6 meses", .1], [12, "1 año", .2], [24, "2 años", .25]];
const PLANES_WEB = [
  { id: "vb-base", code: "BASE", name: "Base", tier: 1, price: 62500, ai: false, features: ["Ventas, caja y stock", "Factura electrónica ARCA", "Clientes, fiado y cuenta corriente", "Usuarios, permisos y reportes"] },
  { id: "vb-crecer", code: "CRECER", name: "Crecer", tier: 2, price: 87500, ai: false, features: ["Todo lo del plan Base", "1 módulo extra a elección"] },
  { id: "vb-pro", code: "PRO", name: "Pro", tier: 3, price: 119000, ai: false, features: ["Todo lo del plan Base", "3 módulos extra a elección"] },
  { id: "vb-total", code: "TOTAL", name: "Total", tier: 4, price: 175000, ai: true, features: ["Todos los módulos", "Asistente de voz e IA", "Prioridad en soporte"] },
];
const diasHasta = (d) => d ? Math.round((Date.parse(d + "T00:00:00Z") - Date.parse(todayISO() + "T00:00:00Z")) / 864e5) : null;
function sumarMeses(d, n) {
  const [y, m, dd] = d.split("-").map(Number); const x = new Date(Date.UTC(y, m - 1 + n, 1));
  const ult = new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth() + 1, 0)).getUTCDate();
  x.setUTCDate(Math.min(dd, ult)); return x.toISOString().slice(0, 10);
}
const SUB_EST = {
  aldia: ["ok", "Al día"], prueba: ["info", "En prueba"], porvencer: ["warn", "Por vencer"], gracia: ["warn", "En gracia"], vencida: ["crit", "Vencido"],
  suspendida: ["crit", "Suspendido"], sinfecha: ["", "Sin vencimiento cargado"], sinplan: ["", "Sin plan"],
};
function subEstado(s) {
  if (!s) return { k: "sinplan", dias: null };
  const dias = diasHasta(s.vence);
  if (s.status === "suspended") return { k: "suspendida", dias };
  if (!s.vence) return { k: "sinfecha", dias: null };
  return { k: dias < -GRACIA_DIAS ? "vencida" : dias < 0 ? "gracia" : dias <= 10 ? "porvencer" : s.trial ? "prueba" : "aldia", dias };
}
const enDias = (d) => d == null ? "" : d === 0 ? "hoy" : d === 1 ? "mañana" : d > 1 ? `en ${d} días` : d === -1 ? "ayer" : `hace ${-d} días`;
const pagoInformado = (cid) => S.tickets.find((t) => t.clientId === cid && t.category === "facturacion" && t.subject.startsWith("Pago informado") && !["resolved", "closed"].includes(t.status));

/* WhatsApp del cliente, con el aviso que corresponde a su etapa */
const telWa = (p) => { const n = String(p || "").replace(/\D/g, "").replace(/^0+/, ""); return !n ? "" : n.startsWith("54") ? n : "549" + n; };
function textoAviso(c, s) {
  const e = subEstado(s), n = c.tradeName || c.legalName, que = s?.trial ? "la prueba gratis" : "el plan", f = fmt.date(s?.vence);
  const cierre = " Podés avisar tu pago desde el portal: https://vincularbusiness.com.ar/portal/";
  if (e.k === "porvencer" || e.k === "prueba") return `Hola! Te escribimos de Vincular Business. ${que[0].toUpperCase() + que.slice(1)} de ${n} vence ${enDias(e.dias)} (${f}). ¿Lo renovamos así seguís sin cortes?${cierre}`;
  if (e.k === "gracia" || e.k === "vencida") return `Hola! Te escribimos de Vincular Business. ${que[0].toUpperCase() + que.slice(1)} de ${n} venció el ${f}. Tu sistema sigue funcionando y tus datos están guardados. ¿Coordinamos el pago para dejarlo al día?${cierre}`;
  if (e.k === "suspendida") return `Hola! Te escribimos de Vincular Business. El servicio de ${n} está suspendido y tus datos siguen guardados. ¿Coordinamos para reactivarlo?`;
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
  for (const s of S.subscriptions.filter((s) => s.status === "active" && s.vence)) {
    const d = diasHasta(s.vence); const et = d < 0 ? "v" : [1, 3, 10].find((x) => d <= x); if (et == null) continue;
    notify({ kind: "billing", title: d < 0 ? `Venció el plan de ${clientName(s.clientId)}` : `El plan de ${clientName(s.clientId)} vence ${enDias(d)}`, body: fmt.date(s.vence) + " · " + fmt.money(subPrice(s)), severity: d <= 1 ? "critical" : "warning", telegram: true, link: "#/cobros", dedupe: `ven:${s.id}:${s.vence}:${et}` });
  }
}

/* Registrar un pago: corre el vencimiento, cierra el aviso del cliente y, si se pide, emite el recibo en la caja */
function registrarPago(subId, { vence, amount, method, recibo, detalle }) {
  need("billing.manage");
  const s = db.get("subscriptions", subId); amount = r2(amount);
  if (!/^\d{4}-\d\d-\d\d$/.test(vence || "")) throw new Error("Elegí el nuevo vencimiento");
  if (s.vence && vence <= s.vence) throw new Error("El nuevo vencimiento tiene que ser posterior al actual");
  if (!(amount >= 0)) throw new Error("Importe inválido");
  let doc = null;
  if (recibo) {
    const caja = openSessionOf(); if (!caja) throw new Error("Para emitir el recibo abrí la caja, o destildá «Emitir recibo»");
    if (!(amount > 0)) throw new Error("El recibo necesita un importe mayor a cero");
    doc = issueDocument({ sessionId: caja.id, type: "receipt", clientId: s.clientId, items: [{ desc: detalle, qty: 1, price: amount, tax: 0 }], payments: [{ method, amount, reference: "" }] });
  }
  db.update("subscriptions", subId, { vence, trial: false, status: "active" });
  const p = pagoInformado(s.clientId); if (p) db.update("tickets", p.id, { status: "resolved", resolvedAt: nowISO() });
  db.insert("interactions", { clientId: s.clientId, userId: currentUser().id, kind: "note", subject: `Pago registrado · ${fmt.money(amount)}`, body: `${METHODS[method]} · nuevo vencimiento ${fmt.date(vence)}${doc ? " · " + docLabel(doc) : ""}`, at: nowISO() });
  return doc;
}
</script>
