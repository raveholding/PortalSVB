
<script>
/* ════════════════════ EDITAR, BORRAR Y DESHACER ════════════════════
   Los mismos dos botones en todas las listas. Borrar nunca es definitivo: lo quitado va a la Papelera con todo lo que tenía y se deshace
   desde el aviso o desde «Papelera». Los recibos no se borran: se anulan. Un cliente con recibos o contratos pasa a «Baja» y conserva su historia.
   Se guarda en clientPrivate (sólo la lee el equipo), con id «papelera-…». */
const BI = { edit: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>', del: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v5M14 11v5"/>', undo: '<path d="M9 14 4 9l5-5M4 9h11a5 5 0 0 1 0 10h-3"/>' };
const bi = (k) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${BI[k]}</svg>`;
const btnFila = (k, act, id, que) => `<button type="button" class="btn sm bfila ${k}" data-act="${act}" data-id="${esc(id)}" title="${k === "edit" ? "Editar" : "Borrar"}" aria-label="${k === "edit" ? "Editar" : "Borrar"} ${esc(que)}">${bi(k)}</button>`;
const papelera = () => (S.clientPrivate || []).filter((x) => x.papelera).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
const btnPapelera = () => papelera().length ? btn(bi("undo") + `Papelera ${papelera().length}`, "papelera") : "";

/* filas: [tabla, id] que se quitan · cambios: [tabla, id, {campos nuevos}] que se modifican. Devuelve lo necesario para volver atrás. */
function aPapelera(titulo, { filas = [], cambios = [], extra = {} }) {
  const F = filas.map(([c, id]) => [c, structuredClone(db.get(c, id))]).filter((x) => x[1]), C = cambios.map(([c, id, n]) => { const r = db.get(c, id); return [c, id, Object.fromEntries(Object.keys(n).map((k) => [k, r[k] ?? null]))]; });
  const p = db.insert("clientPrivate", { id: "papelera-" + uid(), papelera: true, titulo, by: currentUser().id, datos: JSON.stringify({ F, C, ...extra }) }, { silent: true });
  for (const [c, r] of F) { if (c === "resources") resolveAlerts("hb:" + r.id); db.remove(c, r.id); } for (const [c, id, n] of cambios) { if (c === "resources") resolveAlerts("hb:" + id); db.update(c, id, n); }
  return p;
}
async function deshacer(id) {
  const p = db.get("clientPrivate", id); if (!p?.papelera) throw new Error("Eso ya se deshizo"); const d = JSON.parse(p.datos);
  for (const [c] of [...d.F, ...d.C]) need({ resources: "monitor.manage", subscriptions: "billing.manage", users: "settings.manage" }[c] || "crm.write");
  if (d.C.some(([c, i]) => !db.get(c, i))) throw new Error("Primero deshacé el borrado del cliente"); const s = d.C.find(([c, , a]) => c === "subscriptions" && a.status !== "canceled"); if (s && activeSub(db.get("subscriptions", s[1]).clientId)) throw new Error("Ese cliente ya tiene otro plan cargado");
  for (const [c, r] of d.F) if (c === "users" && S.users.some((u) => u.email.toLowerCase() === r.email.toLowerCase())) throw new Error(`${r.email} ya tiene acceso`);
  if (d.free) { need("inbox.manage"); await freeVuelve(d.free); }
  for (const [c, r] of d.F) if (!db.get(c, r.id)) { const n = db.insert(c, r); if (!("createdAt" in r)) delete n.createdAt; } for (const [c, i, a] of d.C) db.update(c, i, a);
  S.clientPrivate = S.clientPrivate.filter((x) => x.id !== id); save(); if (d.F.concat(d.C).some(([c]) => c === "resources")) setTimeout(startMonitor, 50);
}
function avisoDeshacer(msg, p) {
  $$(".toast.con-boton").forEach((x) => x.remove()); const el = document.createElement("div"); el.className = "toast ok con-boton"; el.setAttribute("role", "status"); el.innerHTML = `<span>${esc(msg)}</span><button type="button" data-act="deshacer" data-id="${esc(p.id)}">Deshacer</button>`;
  $("#toasts").appendChild(el); setTimeout(() => el.remove(), 9000);
}
/* Un cliente se lleva su plan, sistemas, accesos, notas e historial */
function borrarCliente(id) {
  need("crm.write"); const c = db.get("clients", id), n = nombreDe(c); if (c.propio) throw new Error("Es un sistema propio: editalo en lugar de borrarlo");
  if (S.documents.some((d) => d.clientId === id) || S.contracts.some((x) => x.clientId === id)) { if (c.status === "churned") throw new Error(`${n} ya está de baja. Tiene recibos o contratos, así que no se borra`); return [aPapelera(`${n} (pasado a Baja)`, { cambios: [["clients", id, { status: "churned" }]] }), `${n} pasó a Baja: conserva sus recibos`]; }
  const de = (t) => (S[t] || []).filter((x) => x.clientId === id).map((x) => [t, x.id]), tk = de("tickets"), U = de("users"); if (U.length) need("settings.manage");
  const filas = [["clients", id], ["clientPrivate", id], ...de("subscriptions"), ...de("resources"), ...U, ...de("interactions"), ...tk, ...(S.ticketMessages || []).filter((m) => tk.some((t) => t[1] === m.ticketId)).map((m) => ["ticketMessages", m.id])];
  return [aPapelera(n, { filas }), `${n} se borró`];
}
/* Contactos del FREE: viven en la bandeja de entrada, no en las tablas */
async function freeBorra(id) {
  need("inbox.manage"); const c = INBOX.list.find((x) => x.id === id && x.topic === "free"); if (!c) throw new Error("No se encontró ese contacto");
  const { fs } = Cloud.fb; await fs.deleteDoc(fs.doc(Cloud.db, "svb_inbox", id)); INBOX.list = INBOX.list.filter((x) => x.id !== id); return aPapelera(`${c.business || c.name} (usaba el FREE)`, { extra: { free: c } });
}
async function freeVuelve(c) {
  const { fs } = Cloud.fb, { id, ...d } = c, ref = fs.doc(Cloud.db, "svb_inbox", id), base = Object.fromEntries(["name", "phone", "email", "business", "topic", "channel", "createdAt", "updatedAt", "lastFrom", "unreadStaff", "unreadVisitor"].filter((k) => d[k] !== undefined).map((k) => [k, d[k]]));
  await fs.setDoc(ref, { ...base, status: "new", messages: d.messages.slice(0, 1) }); await fs.updateDoc(ref, d); if (!INBOX.list.some((x) => x.id === id)) INBOX.list.push(c);
}
const borrar = async (titulo, texto, fn, ok = "Borrar") => { if (!(await ask(texto, { title: titulo, ok, danger: true }))) return; try { const [p, m] = await fn(); closeModal(); if (route() === "cliente" && !db.get("clients", routeParam("id"))) location.hash = "#/clientes"; render(); avisoDeshacer(m, p); } catch (e) { toast(e.message, "err"); } };

Object.assign(A, {
  papelera: () => openModal("Papelera", `<p class="small muted mb">Lo que borraste, con todo lo que tenía. Se guarda hasta que lo deshagas.</p><ul class="list">${papelera().map((p) => `<li class="row"><span class="grow"><b class="small">${esc(p.titulo)}</b><div class="xs subtle">${fmt.rel(p.createdAt)} · ${esc(userName(p.by))}</div></span>${btn(bi("undo") + "Deshacer", "deshacer", { sm: true, data: { id: p.id } })}</li>`).join("") || '<li class="empty">Está vacía</li>'}</ul>`),
  deshacer: async (el) => { el.disabled = true; try { await deshacer(el.dataset.id); $$(".toast.con-boton").forEach((x) => x.remove()); closeModal(); render(); toast("Listo: volvió como estaba"); } catch (e) { el.disabled = false; toast(e.message, "err"); } },
  "client-del": (el) => { const c = db.get("clients", el.dataset.id), rec = S.documents.some((d) => d.clientId === c.id) || S.contracts.some((x) => x.clientId === c.id); borrar(rec ? "Dar de baja" : "Borrar cliente", rec ? `${nombreDe(c)} tiene recibos o contratos, así que no se borra: pasa a «Baja» y conserva su historia.` : `Se quita ${nombreDe(c)} con su plan, sus accesos y sus sistemas en el portal. Su sistema sigue funcionando. Lo podés deshacer.`, () => borrarCliente(c.id), rec ? "Dar de baja" : "Borrar"); },
  "res-del": (el) => { const r = db.get("resources", el.dataset.id); borrar("Borrar sistema", "Deja de figurar en el portal y de revisarse. El sistema en sí no se toca. Lo podés deshacer.", () => { need("monitor.manage"); return [aPapelera(`Sistema · ${sisNombre(r)}`, { cambios: [["resources", r.id, { active: false }]] }), "Sistema borrado del portal"]; }); },
  "sub-del": (el) => { const s = db.get("subscriptions", el.dataset.id), n = clientName(s.clientId); borrar("Borrar plan", `${n} queda sin plan ni vencimiento. Los recibos no se tocan. Lo podés deshacer.`, () => { need("billing.manage"); return [aPapelera(`Plan de ${n}`, { cambios: [["subscriptions", s.id, { status: "canceled" }]] }), "Plan borrado"]; }); },
  "acc-del": (el) => { const u = db.get("users", el.dataset.id); borrar("Borrar acceso", `${u.email} deja de poder entrar al portal. Lo podés deshacer.`, () => { need("settings.manage"); if (!u.clientId) throw new Error("El equipo se administra desde Ajustes"); return [aPapelera(`Acceso de ${u.email}`, { filas: [["users", u.id]] }), "Acceso borrado"]; }); },
  "acc-editar": (el) => { const u = db.get("users", el.dataset.id); openModal("Editar acceso", `<div class="fgrid">${field("Nombre *", `<input class="in" name="name" value="${esc(u.name)}">`)}${field("Email *", `<input class="in" name="email" type="email" value="${esc(u.email)}">`, "Si lo cambiás, crea su cuenta con el nuevo.")}${field("WhatsApp", `<input class="in" name="phone" type="tel" placeholder="387 555 1234" value="${esc(u.phone)}">`)}${field("Qué puede hacer", `<select class="in" name="role">${opts([["client_admin", "Administrador"], ["client_user", "Usuario"]], u.role)}</select>`, "El administrador también pide cambios de plan.")}</div>`, { submit: (f) => { const d = formData(f), email = d.email.trim().toLowerCase(); saveUser({ name: d.name.trim(), email, role: d.role, clientId: u.clientId, phone: telInv(d.phone) || null, ...(email !== u.email ? { entro: null } : {}) }, u.id); return "Acceso actualizado"; } }); },
  "free-del": (el) => { const c = INBOX.list.find((x) => x.id === el.dataset.id); borrar("Borrar contacto", `Se quita a ${c.business || c.name} de los que usan el FREE. Su punto de venta sigue andando en su equipo. Lo podés deshacer.`, async () => [await freeBorra(c.id), "Contacto borrado"]); },
  "free-edit": (el) => { const c = INBOX.list.find((x) => x.id === el.dataset.id); openModal("Editar contacto", `<div class="fgrid">${field("Negocio", `<input class="in" name="business" value="${esc(c.business)}">`)}${field("Rubro", `<input class="in" name="rubro" value="${esc(rubroFree(c))}">`)}${field("Nombre *", `<input class="in" name="name" value="${esc(c.name)}">`)}${field("WhatsApp", `<input class="in" name="phone" type="tel" value="${esc(c.phone)}">`)}</div>`, { submit: (f) => { need("inbox.manage"); const d = formData(f), n = d.name.trim(); if (n.length < 2) throw new Error("Poné el nombre"); const M = structuredClone(c.messages || []); if (M[0]) { const r = `Rubro: ${d.rubro.trim() || "—"}`; M[0].body = /^Rubro: .*$/m.test(M[0].body) ? M[0].body.replace(/^Rubro: .*$/m, () => r) : `${M[0].body}\n${r}`; }
    const x = { name: n, business: d.business.trim(), phone: d.phone.trim(), messages: M }, { fs } = Cloud.fb; Object.assign(c, x); fs.updateDoc(fs.doc(Cloud.db, "svb_inbox", c.id), x).catch((e) => toast("No se guardó: " + e.message, "err")); return "Contacto actualizado"; } }); },
});
</script>
