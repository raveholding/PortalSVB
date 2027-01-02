<script>
/* ════════════════════ PANEL DEL EQUIPO · Resumen, Clientes, Ficha, Cobros y Sistemas ════════════════════ */
const nombreDe = (c) => c.tradeName || c.legalName;
const accion = (ic, t, attr, d = "", pri = false) => `<${attr.startsWith("href") ? "a" : "button type=\"button\""} class="qa ${pri ? "pri" : ""}" ${attr}>${fe(ic)}<span>${t}${d ? `<small>${d}</small>` : ""}</span></${attr.startsWith("href") ? "a" : "button"}>`;

function pendientes() {
  const p = []; const add = (n, t, d, go) => p.push({ n, t, d, go });
  for (const r of S.resources.filter((r) => r.active)) { const i = info(r); if (i.status === "down") add(2, `${sisNombre(r)}${r.clientId ? " · " + sisTipo(r) : ""}: no funciona`, i.error || "No responde", "#/monitor?r=" + r.id); }
  if (can("crm.read")) for (const c of S.clients.filter((c) => c.status === "active")) {
    const e = subEstado(activeSub(c.id)), go = "#/cliente?id=" + c.id, su = activeSub(c.id), cob = can("billing.manage") && su ? "#/cobros?avisar=" + su.id : go, env = avisadoEste(su) ? " · cobro ya enviado" : " · tocá para mandarle el cobro";
    if (pagoInformado(c.id)) add(2, `${nombreDe(c)} avisó un pago`, "Confirmalo para correr el vencimiento", go);
    else if (["gracia", "vencida"].includes(e.k)) add(e.k === "vencida" ? 2 : 1, `${nombreDe(c)}: plan vencido`, `Venció ${enDias(e.dias)}` + env, cob);
    else if (e.k === "porvencer") add(1, `${nombreDe(c)}: vence ${enDias(e.dias)}`, fmt.date(activeSub(c.id).vence) + " · " + fmt.money(cuota(activeSub(c.id))) + env, cob);
  }
  if (can("tickets.read")) for (const t of S.tickets.filter((t) => ["open", "in_progress"].includes(t.status) && !t.subject.startsWith("Pago informado"))) { const late = new Date(t.slaDue) < Date.now(); if (late || t.priority === "urgent" || t.status === "open") add(late || t.priority === "urgent" ? 2 : 1, `Ticket ${tkNo(t)} · ${clientName(t.clientId)}`, t.subject + (late ? " · respuesta atrasada" : ""), "#/soporte"); }
  if (can("docs.read")) for (const k of S.contracts.filter((k) => k.status === "signed" && !k.autoRenew && diasHasta(k.endDate) <= 30)) add(1, `Contrato de ${clientName(k.clientId)} vence ${enDias(diasHasta(k.endDate))}`, k.code, "#/documentos");
  if (can("inbox.manage") && inboxUnread()) add(1, `${inboxUnread()} consulta${inboxUnread() > 1 ? "s" : ""} sin leer`, "Atención al público", "#/atencion");
  return p.sort((a, b) => b.n - a.n);
}

function viewDashboard() {
  const u = currentUser(), k = kpis(), p = pendientes(), act = S.clients.filter((c) => c.status === "active");
  const deuda = act.filter((c) => !c.propio && ["vencida", "gracia", "suspendida"].includes(subEstado(activeSub(c.id)).k)).length;
  const sinCargar = act.filter((c) => !c.propio && ["sinplan", "sinfecha"].includes(subEstado(activeSub(c.id)).k)).length;
  return ph("Resumen", `Hola, ${esc(u.name.split(" ")[0])}`, p.length ? `Tenés ${p.length} ${p.length === 1 ? "tema" : "temas"} para ver.` : "Todo en orden por ahora.", sello()) + avisoBlanco() +
  `<h4 class="sec">¿Qué querés hacer?</h4><div class="qas mb">
    ${can("billing.manage") ? accion("💳", "Registrar cobro", 'data-act="cobrar"', "Corre el vencimiento", true) : ""}${can("crm.read") ? accion("👥", "Clientes", 'href="#/clientes"', "Fichas y accesos") : ""}
    ${can("monitor.read") ? accion("🖥", "Sistemas", 'href="#/monitor"', "Estado y versiones") : ""}${can("tickets.read") ? accion("🛠", "Soporte", 'href="#/soporte"', "Pedidos de clientes") : ""}
    ${can("crm.read") ? accion("🧾", "Recibos", 'href="#/recibos"', "Imprimir y enviar") : ""}${can("crm.write") ? accion("➕", "Nuevo cliente", 'data-act="client-new"', "Cargar los datos") : ""}</div>
  <div class="grid g4 mb">
    ${kpi("Sistemas funcionando", `${k.resOk} de ${k.resTotal}`, k.resCount.down ? `${k.resCount.down} sin funcionar` : k.resCount.unknown ? `${k.resCount.unknown} sin revisar todavía` : "Sin caídas", k.resCount.down ? "crit" : "")}
    ${kpi("Clientes activos", act.length, deuda ? `${deuda} con el plan vencido` : sinCargar ? `${sinCargar} sin plan o vencimiento cargado` : "Todos al día", deuda ? "warn" : "")}
    ${kpi("Abonos por mes", fmt.money(k.mrr), "Suma de los planes activos")}
    ${kpi("Tickets abiertos", k.openTickets, k.openTickets ? "" : "Nada pendiente")}</div>
  <div class="grid g3">
    ${card("Para resolver", `<ul class="list">${p.slice(0, 12).map((x) => `<li><a class="pend" href="${x.go}">${sdot(x.n === 2 ? "crit" : "warn")}<span class="grow"><b>${esc(x.t)}</b><small>${esc(x.d)}</small></span></a></li>`).join("") || '<li class="empty">No hay nada pendiente</li>'}</ul>`, { cls: "span2" })}
    ${card("Clientes", `<ul class="list">${act.map((c) => ({ c, h: salud(c.id) })).sort((a, b) => b.h.nivel - a.h.nivel).slice(0, 10).map(({ c, h }) => `<li><a class="pend" href="${can("crm.read") ? "#/cliente?id=" + c.id : "#/monitor"}">${sdot(h.tono)}<span class="grow"><b>${esc(nombreDe(c))}</b><small>${c.status === "active" ? "" : CLIENT_STATUS[c.status][1] + " · "}${esc(h.motivos[0] || "Sin problemas")}</small></span></a></li>`).join("") || '<li class="empty">Todavía no hay clientes activos</li>'}</ul>`, { action: can("crm.read") ? '<a class="small" href="#/clientes">Ver todos</a>' : "" })}
  </div>`;
}
/* ───── Empezar en blanco ───── */
const puedeBlanco = () => can("settings.manage") && (!Cloud.on || Cloud.manager);
const avisoBlanco = () => puedeBlanco() && !S.settings.inicio ? `<div class="notice row between wrap"><span>¿Querés empezar en blanco, con los clientes de tus sistemas activos ya cargados?</span><span class="row">${btn("Ahora no", "blanco-no", { sm: true, tone: "ghost" })}${btn("Empezar en blanco", "blanco", { sm: true, tone: "primary" })}</span></div>` : "";
function empezarEnBlanco() {
  if (!puedeBlanco()) throw new Error("Sólo el dueño o un socio puede empezar en blanco");
  const u = currentUser(), n = realState({ ownerName: u.name, ownerEmail: u.email }), mio = (id) => id === "u1" ? u.id : id;
  for (const c of n.clients) c.ownerId = mio(c.ownerId); for (const i of n.interactions) i.userId = mio(i.userId); for (const e of n.employees) e.userId = mio(e.userId);
  const equipo = S.users.filter((x) => STAFF_ROLES.includes(x.role));
  for (const c of SYNC_COLS) if (c !== "users") S[c] = n[c] || [];
  S.users = equipo; S.seq = {}; S.metrics = {}; S.samples = {}; S.demo = false; S.settings.inicio = S.settings.clientesVB = n.settings.inicio; UI.sale = null; UI.monitorRes = null;
  migrarPrivado(); audit("SYSTEM_RESET", "system", null, null, { clientes: S.clients.length, sistemas: S.resources.length }); saveNow(); startMonitor();
}
const sello = () => vigilanciaAlDia() ? `<span class="live"><i></i>Vigilancia 24/7 · última revisión ${fmt.rel(ESTADO.data.generado)}</span>` : `<span class="live off"><i></i>Vigilancia 24/7 sin datos recientes</span>`;

/* ───── Clientes ───── */
function viewClientes() {
  if (routeParam("f") === "free") { UI.cliFiltro = "free"; history.replaceState(null, "", "#/clientes"); }
  const verFree = can("inbox.manage"), f = UI.cliFiltro === "free" && !verFree ? "activos" : UI.cliFiltro ?? "activos"; if (verFree && !INBOX.unsub) inboxListen();
  const F = { activos: ["Activos", (c) => c.status === "active"], atencion: ["Para atender", (c, h) => c.status === "active" && h.nivel > 0], pers: ["Personalizados", (c) => c.tipoSistema === "personalizado"], leads: ["Prospectos", (c) => c.status === "lead"], todos: ["Todos", () => true] };
  const filas = S.clients.map((c) => ({ c, h: salud(c.id) })); const L = f === "free" ? [] : filas.map((x) => ({ ...x, fuera: !F[f][1](x.c, x.h) })).sort((a, b) => a.fuera - b.fuera || b.h.nivel - a.h.nivel || nombreDe(a.c).localeCompare(nombreDe(b.c)));
  return ph("Clientes", "Clientes Vincular Business", "El estado de cada cliente: su sistema, su plan y lo que necesita.", can("crm.write") ? btnPapelera() + btn("Nuevo cliente", "client-new", { tone: "primary", ic: "plus" }) : "") +
  `<div class="row wrap mb between"><div class="tabs">${Object.entries(F).map(([k, [l, fn]]) => `<button data-act="cli-filtro" data-id="${k}" class="${k === f ? "on" : ""}">${l} ${filas.filter((x) => fn(x.c, x.h)).length}</button>${k === "activos" && verFree ? `<button data-act="cli-filtro" data-id="free" class="${f === "free" ? "on" : ""}">Usan el FREE ${usanFree().length}</button>` : ""}`).join("")}</div></div>` + (f === "free" ? viewFree() : `
  <div class="card"><div class="vbt-bar"><input class="in" data-filtra="#cli-tabla tbody tr" type="search" autocomplete="off" placeholder="Buscar en todos los clientes" aria-label="Buscar clientes"></div><div class="tw"><table id="cli-tabla"><thead><tr><th>Cliente</th><th>Sistema</th><th>Plan</th><th>Vence</th><th></th></tr></thead><tbody>
  ${L.map(({ c, h, fuera }) => { const s = activeSub(c.id), e = subEstado(s), rs = S.resources.filter((r) => r.active && r.clientId === c.id); const v = rs.map((r) => info(r).version).find(Boolean); const malos = rs.filter((r) => info(r).status === "down").length;
    return `<tr ${fuera ? "data-fuera hidden" : ""} data-busca="${esc([c.legalName, c.industry, c.city, c.phone, c.email, c.taxId, (c.taxId || "").replace(/\D/g, ""), CLIENT_STATUS[c.status]?.[1]].filter(Boolean).join(" · "))}"><td><a class="pend" href="#/cliente?id=${c.id}">${sdot(c.status === "active" ? h.tono : "")}<span><b>${esc(nombreDe(c))}</b><small>${c.status === "active" ? "" : CLIENT_STATUS[c.status][1] + " · "}${esc(h.motivos[0] || c.industry || "Sin problemas")}</small>${c.tipoSistema === "personalizado" ? `<small>Personalizado${BASES[c.base] ? " · " + BASES[c.base] : ""}</small>` : ""}</span></a></td>
      <td data-l="Sistema">${!rs.length ? '<span class="subtle">Sin cargar</span>' : malos ? pill("crit", `${malos} sin funcionar`, true) : rs.some((r) => info(r).status === "operational") ? pill("ok", "Funciona", true) : pill("", "Sin revisar")}${v ? `<div class="s">V${esc(v)}${atrasada(v) ? " · hay una más nueva" : ""}</div>` : ""}</td>
      <td data-l="Plan">${s ? `<span class="t">${esc(planOf(s)?.name)}</span><div class="s">${precioTxt(s)}</div>` : `<span class="subtle">${c.propio ? "Propio" : "Sin plan"}</span>`}</td>
      <td data-l="Vence">${s?.vence ? `<span class="t">${fmt.date(s.vence)}</span><div class="s">${enDias(e.dias)}</div>` : `<span class="subtle">${esFree(s) ? "No vence" : "Sin fecha"}</span>`}</td>
      <td class="right nowrap">${waBtn(c, s)} ${btn("Ficha", "client-open", { sm: true, data: { id: c.id } })}${can("crm.write") ? " " + btnFila("edit", "client-edit", c.id, nombreDe(c)) + (c.propio ? "" : " " + btnFila("del", "client-del", c.id, nombreDe(c))) : ""}</td></tr>`; }).join("") || `<tr><td colspan="5" class="empty">No hay clientes en este filtro</td></tr>`}</tbody></table></div></div>`);
}

/* ───── Ficha completa ───── */
function viewCliente() {
  const id = routeParam("id"), c = db.get("clients", id);
  if (!c) return ph("Clientes", "Cliente no encontrado", "Puede que se haya borrado.", '<a class="btn outline" href="#/clientes">Volver a Clientes</a>');
  const s = activeSub(id), p = planOf(s), e = subEstado(s), h = salud(id), bill = can("billing.manage"), pi = pagoInformado(id);
  const rs = S.resources.filter((r) => r.active && r.clientId === id), tks = S.tickets.filter((t) => t.clientId === id).sort((a, b) => b.at.localeCompare(a.at));
  const ks = S.contracts.filter((k) => k.clientId === id), us = S.users.filter((u) => u.clientId === id), ints = S.interactions.filter((i) => i.clientId === id).sort((a, b) => b.at.localeCompare(a.at));
  const docs = S.documents.filter((d) => d.clientId === id).slice(-6).reverse();
  const dato = (l, v) => v ? `<div><span>${l}</span>${v}</div>` : "";
  return `<a class="small volver" href="#/clientes">← Clientes</a>` + ph(mapPill(CLIENT_STATUS, c.status), esc(nombreDe(c)), h.motivos.length ? h.motivos.map(esc).join(" · ") : "Sin problemas",
    `${waBtn(c, s)}${c.web ? `<a class="btn outline" href="${esc(c.web)}" target="_blank" rel="noopener">${icon("eye")}Abrir su sistema</a>` : ""}${btn("Ver como cliente", "cli-preview", { data: { id } })}${can("crm.write") ? btn("Editar", "client-edit", { data: { id } }) : ""}`) +
  `<div class="grid g3 ficha"><div class="grid span2" style="align-content:start">
    ${card("Sistemas", rs.length ? `<ul class="list">${rs.map((r) => filaSistema(r)).join("")}</ul>` : `<div class="empty">Todavía no tiene sistemas cargados</div>`, { action: can("monitor.manage") ? btn("Agregar", "res-new", { sm: true, ic: "plus", data: { cid: id } }) : "" })}
    ${can("tickets.read") ? card("Tickets", `<ul class="list">${tks.slice(0, 8).map((t) => `<li class="row" style="cursor:pointer" data-act="tk-open" data-id="${t.id}"><span class="grow"><b class="small">${esc(t.subject)}</b><small class="xs subtle"> · ${tkNo(t)} · ${fmt.rel(t.at)}</small></span>${mapPill(TICKET_STATUS, t.status)}</li>`).join("") || '<li class="empty">Sin tickets</li>'}</ul>`, { action: can("tickets.manage") ? btn("Nuevo", "tk-new", { sm: true, ic: "plus", data: { cid: id } }) : "" }) : ""}
    ${card("Historial", `<ul class="list">${ints.slice(0, 12).map((i) => `<li><div class="row"><b class="small grow">${esc(i.subject)}</b><span class="xs subtle">${INT_KIND[i.kind] || ""} · ${esc(userName(i.userId))} · ${fmt.rel(i.at)}</span></div>${i.body ? `<div class="small muted">${esc(i.body)}</div>` : ""}${i.adjunto ? btn("Ver comprobante", "adj-ver", { sm: true, tone: "ghost", data: { id: i.adjunto } }) : ""}</li>`).join("") || '<li class="empty">Sin contactos registrados</li>'}</ul>`, { action: can("crm.write") ? btn("Registrar contacto", "ci-new", { sm: true, data: { id } }) : "" })}
  </div><div class="grid" style="align-content:start">
    ${card("Plan y vencimiento", `<div class="card-b">${s ? `<div class="row between"><b style="font-size:17px">${esc(p?.name)}</b>${mapPill(SUB_EST, e.k)}</div>
        <div class="datos"><div><span>Paga</span>${precioTxt(s)}${mesesDe(s) > 1 && !esFree(s) ? ` (${fmt.money(subPrice(s))} por mes)` : ""}</div>${s.medio && !esFree(s) ? `<div><span>Cómo paga</span>${METHODS[s.medio]}</div>` : ""}${modulosTxt(s) ? `<div><span>Módulos</span>${esc(modulosTxt(s))}</div>` : ""}<div><span>Vence</span>${esFree(s) ? "No vence" : s.vence ? `${fmt.date(s.vence)} (${enDias(e.dias)})` : "Sin cargar"}</div></div>
        ${pi ? `<div class="notice">Avisó un pago ${fmt.rel(pi.at)}: ${esc(pi.description)}</div>` : ""}
        ${bill ? `<div class="row wrap">${esFree(s) ? "" : btn(pi ? "Confirmar pago" : "Registrar pago", "sub-pago", { tone: "primary", sm: true, data: { id: s.id } }) + (s.status === "suspended" ? "" : btn(icon("wa") + "Cobrar", "sub-cobro", { tone: "wa", sm: true, data: { id: s.id } }))}${btn(esFree(s) ? "Cambiar de plan" : "Editar plan", "sub-editar", { sm: true, data: { id: s.id } })}${s.status === "suspended" ? btn("Reactivar", "sub-susp", { sm: true, tone: "success", data: { id: s.id } }) : btn("Suspender", "sub-susp", { sm: true, tone: "ghost", data: { id: s.id } })}${btn("Baja", "cm-cancel", { sm: true, tone: "ghost", data: { id: s.id } })}</div>` : ""}`
      : c.propio ? '<p class="muted">Es un sistema propio: no tiene plan ni vencimiento.</p>' : `<p class="muted mb">No tiene un plan cargado.</p>${bill ? btn("Cargar plan", "sub-alta", { tone: "primary", sm: true, data: { id } }) : ""}`}</div>`)}
    ${card("Acceso al portal", `<ul class="list">${us.map((u) => `<li class="row wrap"><span class="grow"><b class="small">${esc(u.name)}</b><div class="xs subtle">${esc(u.email)}</div></span>${!u.active ? pill("", "Inactivo") : u.entro ? pill("ok", "Ya entró") : pill("info", "Invitado")}${can("settings.manage") ? btn("Invitar", "acc-invitar", { sm: true, data: { id: u.id } }) + btn("Reiniciar", "acc-reiniciar", { sm: true, tone: "ghost", data: { id: u.id } }) + btnFila("edit", "acc-editar", u.id, u.email) + btnFila("del", "acc-del", u.id, u.email) : ""}</li>`).join("") || '<li class="empty">Todavía no está invitado</li>'}</ul>`, { action: can("settings.manage") ? btn("Invitar al portal", "acc-nuevo", { sm: true, data: { cid: id } }) : "" })}
    ${card("Datos", `<div class="card-b datos" style="margin:0">${dato("Razón social", esc(c.legalName))}${dato("CUIT", esc(c.taxId))}${dato("IVA", esc(c.taxCondition))}${dato("Email", esc(c.email))}${dato("Teléfono", esc(c.phone))}${dato("Dirección", esc([c.address, c.city].filter(Boolean).join(", ")))}${dato("Rubro", esc(c.industry))}${dato("Sistema", esc([c.systemName, c.tipoSistema === "personalizado" ? "Personalizado" : ""].filter(Boolean).join(" · ")))}${dato("Sus datos", BASES[c.base])}${dato("Alta", c.altaDate && fmt.date(c.altaDate))}${dato("Entrega", c.entregaDate && fmt.date(c.entregaDate))}${dato("Notas internas", esc(notasDe(id)))}</div>`, { action: btn("Imprimir", "client-ficha", { sm: true, tone: "ghost", ic: "print", data: { id } }) })}
    ${can("docs.read") ? card("Contratos", `<ul class="list">${ks.map((k) => `<li class="row" style="cursor:pointer" data-act="ctr-open" data-id="${k.id}"><span class="grow"><b class="small">${esc(k.title)}</b><div class="xs subtle">${k.code}${k.endDate ? " · hasta " + fmt.date(k.endDate) : ""}</div></span>${mapPill(CONTRACT_STATUS, k.status)}</li>`).join("") || '<li class="empty">Sin contratos</li>'}</ul>`, { action: btn("Imprimir modelo", "client-contrato", { sm: true, tone: "ghost", data: { id } }) }) : ""}
    ${docs.length ? card("Comprobantes", `<ul class="list">${docs.map((d) => `<li class="row small"><span class="grow">${docLabel(d)}<div class="xs subtle">${esc(mesTxt(d.periodo) || "")}${d.periodo ? " · " : ""}${fmt.date(pagadoEl(d))}</div></span><b>${fmt.money(d.total)}</b>${btn("Ver", "doc-ver", { sm: true, tone: "ghost", ic: "eye", data: { id: d.id } })}</li>`).join("")}</ul>`) : ""}
  </div></div>`;
}
function filaSistema(r) {
  const i = info(r), g = can("monitor.manage") && !isPortalUser() && !UI.preview;
  return `<li><div class="row wrap">${sdot(HEALTH[i.status][0], i.status === "down")}<span class="grow"><b class="small">${esc(r.publicName || r.name)}</b><div class="xs subtle">${i.version ? "V" + esc(i.version) + (g && atrasada(i.version) ? ` (última: V${ultimaVB()})` : "") + " · " : ""}${i.actualizado ? "actualizado " + fmt.rel(i.actualizado) + " · " : ""}revisado ${fmt.rel(i.last)}</div></span>
    ${i.up != null ? `<span class="xs subtle num">${pct(i.up)}</span>` : ""}${mapPill(HEALTH, i.status, false)}${g ? btn("", "res-edit", { sm: true, tone: "ghost", ic: "settings", data: { id: r.id } }).replace("<button", '<button aria-label="Editar sistema"') : ""}</div>${tira30(i)}</li>`;
}

/* ───── Vencimientos y cobros ───── */
const avisadoEste = (s) => s?.avisado && (s.avisado.vence || null) === (s.vence || null) ? s.avisado : null;
const avisadoTxt = (s) => { const a = !esFree(s) && avisadoEste(s); return a ? `<div class="s">Cobro enviado ${fmt.rel(a.at)}</div>` : ""; };
function viewCobros() {
  const L = S.clients.filter((c) => c.status === "active" && !c.propio).map((c) => { const s = activeSub(c.id); return { c, s, e: subEstado(s), pi: pagoInformado(c.id) }; })
    .sort((a, b) => !!b.pi - !!a.pi || (a.s?.vence ?? "9999").localeCompare(b.s?.vence ?? "9999"));
  const n = (...k) => L.filter((x) => k.includes(x.e.k)), bill = can("billing.manage"), tot = (a) => fmt.money(a.reduce((t, x) => t + cuota(x.s), 0));
  const ven = n("vencida", "gracia"), por = n("porvencer"), av = routeParam("avisar");
  if (av) { history.replaceState(null, "", "#/cobros"); if (bill && db.get("subscriptions", av)) afterHooks.push(() => A["sub-cobro"]({ dataset: { id: av } })); }
  return ph("Cobros", "Vencimientos y cobros", "Quién vence, quién avisó un pago y a quién escribirle.", bill ? btn("Datos de cobro", "cobro-datos", { ic: "settings" }) + btn("Planes y precios", "plans", { ic: "settings" }) : "") +
  `<div class="grid g4 mb">${kpi("Pagos para confirmar", L.filter((x) => x.pi).length, "", L.some((x) => x.pi) ? "warn" : "")}${kpi("Vencidos", ven.length, ven.length ? tot(ven) : "", ven.length ? "crit" : "")}${kpi("Vencen en 10 días", por.length, por.length ? tot(por) : "", por.length ? "warn" : "")}${kpi("Al día", n("aldia", "free").length, n("free").length ? `${n("free").length} con el plan FREE` : "")}</div>
  <div class="card"><div class="tw"><table><thead><tr><th>Cliente</th><th>Plan</th><th>Vence</th><th>Estado</th><th></th></tr></thead><tbody>${L.map(({ c, s, e, pi }) => `<tr>
    <td><a class="t" href="#/cliente?id=${c.id}">${esc(nombreDe(c))}</a>${pi ? `<div class="s t-warn">Avisó un pago ${fmt.rel(pi.at)}</div>` : ""}</td><td data-l="Plan">${s ? `<span class="t">${esc(planOf(s)?.name)}</span><div class="s">${precioTxt(s)}</div>` : '<span class="subtle">Sin plan</span>'}</td>
    <td data-l="Vence">${s?.vence ? `<span class="t">${fmt.date(s.vence)}</span><div class="s">${enDias(e.dias)}</div>` : `<span class="subtle">${esFree(s) ? "No vence" : "Sin fecha"}</span>`}</td><td data-l="Estado">${mapPill(SUB_EST, e.k)}${avisadoTxt(s)}</td>
    <td class="right nowrap">${bill && s && !esFree(s) && s.status !== "suspended" ? btn(icon("wa") + "Cobrar", "sub-cobro", { sm: true, tone: "wa", data: { id: s.id } }) : ["porvencer", "gracia", "vencida", "suspendida"].includes(e.k) ? waBtn(c, s, "Avisar") : ""} ${bill ? (!s ? btn("Cargar plan", "sub-alta", { sm: true, data: { id: c.id } }) : esFree(s) ? btn("Cambiar de plan", "sub-editar", { sm: true, data: { id: s.id } }) : btn(pi ? "Confirmar pago" : "Registrar pago", "sub-pago", { sm: true, tone: pi ? "primary" : "outline", data: { id: s.id } })) + (s ? " " + btnFila("edit", "sub-editar", s.id, "el plan de " + nombreDe(c)) + " " + btnFila("del", "sub-del", s.id, "el plan de " + nombreDe(c)) : "") : ""}</td></tr>`).join("") || '<tr><td colspan="5" class="empty">Todavía no hay clientes activos</td></tr>'}</tbody></table></div></div>`;
}

/* ───── Sistemas ───── */
function viewMonitor() {
  const g = UI.sisGrupo ?? "todos", all = S.resources.filter((r) => r.active), manage = can("monitor.manage"), falt = manage ? sistemasFaltantes() : [], k = kpis();
  const L = sisPorCliente(all).map((x) => ({ ...x, fuera: g !== "todos" && grupoDe(x.R[0]) !== g })).sort((a, b) => a.fuera - b.fuera), cuenta = (id) => sisPorCliente(all.filter((r) => id === "todos" || grupoDe(r) === id)).length;
  const sel = db.get("resources", routeParam("r") || UI.monitorRes), si = sel && info(sel), alerts = [...S.alerts].sort((a, b) => b.openedAt.localeCompare(a.openedAt)).slice(0, 20), samples = sel ? S.samples[sel.id] ?? [] : [];
  if (sel) { UI.monitorRes = sel.id; afterHooks.push(() => drawChart($("#chart"), samples, { key: "lat", warn: 3000, crit: 6000, unit: "ms", max: null })); }
  return ph("Sistemas", "Sistemas de clientes y propios", "Si funcionan, qué versión tienen y cuándo se actualizaron.", sello() + (manage ? btn("Revisar ahora", "sis-revisar") + btn("Agregar sistema", "res-new", { tone: "primary", ic: "plus" }) : "")) +
  (falt.length ? `<div class="notice row between wrap"><span>Hay ${falt.length} sistemas publicados que todavía no están en el portal (${falt.filter((x) => x.grupo === "demo").length} son demos).</span>${btn("Elegir cuáles agregar", "sis-importar", { sm: true })}</div>` : "") +
  `<div class="grid g4 mb">${kpi("Funcionan", k.resCount.operational ?? 0)}${kpi("Lentos", k.resCount.degraded ?? 0, "", k.resCount.degraded ? "warn" : "")}${kpi("No funcionan", k.resCount.down ?? 0, "", k.resCount.down ? "crit" : "")}${kpi("Última versión VB", ultimaVB() ? "V" + ultimaVB() : "—", ((n) => n ? `${n} ${n === 1 ? "sistema tiene" : "sistemas tienen"} una anterior` : "")(all.filter((r) => atrasada(info(r).version)).length))}</div>
  <div class="row wrap mb between"><div class="tabs">${[["todos", "Todos"], ...Object.entries(GRUPOS)].map(([id, l]) => `<button data-act="sis-grupo" data-id="${id}" class="${id === g ? "on" : ""}">${l} ${cuenta(id)}</button>`).join("")}</div>
    <input class="in" style="max-width:260px" data-filtra="#sis-tabla tbody tr" type="search" autocomplete="off" placeholder="Buscar en todos los sistemas" aria-label="Buscar sistemas"></div>
  <div class="grid g3"><div class="card span2"><div class="tw"><table id="sis-tabla"><thead><tr><th>Sistema</th><th>Estado</th><th>Versión</th><th>30 días</th><th></th></tr></thead><tbody>${L.map(({ R, peor, nombre, fuera }) => { const i = info(peor), v = R.map(info).find((x) => x.version) || R.map(info).find((x) => x.actualizado) || {}, varios = R.length > 1, up = R.map((r) => info(r).up).filter((x) => x != null), web = R.find(isHttpRes);
    return `<tr ${fuera ? "data-fuera hidden" : ""} data-busca="${esc(R.map((r) => r.endpoint).join(" "))}" class="${R.some((r) => r.id === sel?.id) ? "sel" : ""}"><td><a class="t" href="#/monitor?r=${peor.id}">${esc(nombre)}</a><div class="s" style="white-space:normal;max-width:170px">${esc(R.map(sisTipo).join(" · "))}</div></td>
    <td data-l="Estado">${mapPill(HEALTH, i.status)}<div class="s">${varios && i.status !== "operational" ? esc(sisTipo(peor)) + " · " : i.lat != null ? i.lat + " ms · " : ""}${fmt.rel(i.last)}</div></td><td data-l="Versión">${v.version ? `<span class="t">V${esc(v.version)}</span>` : '<span class="subtle">—</span>'}<div class="s">${v.actualizado ? fmt.rel(v.actualizado) : ""}</div></td>
    <td data-l="30 días" class="num">${pct(up.length ? Math.min(...up) : null)}</td><td class="right nowrap">${web ? `<a class="btn sm ghost" href="${esc(web.endpoint)}" target="_blank" rel="noopener" aria-label="Abrir ${esc(nombre)}">${icon("eye")}</a>` : ""}${varios ? btn("Ver", "sis-ver", { sm: true, data: { id: R[0].clientId } }) : manage ? btnFila("edit", "res-edit", peor.id, nombre) + " " + btnFila("del", "res-del", peor.id, nombre) : ""}</td></tr>`; }).join("") || '<tr><td colspan="5" class="empty">No hay sistemas en este grupo</td></tr>'}</tbody></table></div></div>
  <div class="grid" style="align-content:start">
    ${sel ? card(esc(sisNombre(sel)), `<div class="card-b"><p class="small muted" style="margin:0 0 8px">${esc(sisTipo(sel))}</p><div class="row between"><span>${mapPill(HEALTH, si.status)}</span><span class="xs subtle">${si.siempre ? "Vigilado 24/7" : "Se revisa sólo con el portal abierto"}</span></div>${si.error ? `<p class="small t-crit" style="margin-top:8px">${esc(si.error)}</p>` : ""}${tira30(si)}<canvas id="chart" class="chart" style="height:170px;margin-top:14px"></canvas><div class="xs subtle">Tiempo de respuesta en milisegundos</div>${manage ? `<div class="row wrap" style="margin-top:12px">${btn(sel.status === "maintenance" ? "Terminar mantenimiento" : "Poner en mantenimiento", "res-maint", { sm: true, data: { id: sel.id } })}</div>` : ""}</div>`) : ""}
    ${card("Alertas", `<ul class="list" style="max-height:420px;overflow:auto">${alerts.map((a) => `<li style="${a.status === "resolved" ? "opacity:.6" : ""}"><div class="row">${mapPill(SEV, a.severity)}<span class="xs subtle" style="margin-left:auto">${fmt.rel(a.openedAt)}</span></div><div class="small" style="margin-top:6px">${esc(a.title)}</div><div class="row between xs subtle"><span>${a.status === "resolved" ? "Resuelta " + fmt.rel(a.resolvedAt) : a.status === "acknowledged" ? "La tomó " + esc(userName(a.ackBy)) : "Abierta"}</span>${manage && a.status === "open" ? btn("Tomar", "ack", { sm: true, data: { id: a.id } }) : ""}</div></li>`).join("") || '<li class="empty">Sin alertas</li>'}</ul>`, { action: manage ? btn("Cuándo avisar", "rules", { sm: true, tone: "ghost" }) : "" })}
  </div></div>`;
}
/* Un sistema se carga con tres cosas: de quién es, qué es y su dirección. El resto (tipo, estado, versión) lo averigua el portal. */
const QUE_ES = ["Sistema de gestión", "Tienda y sistema", "Sistema del taller", "Sitio y panel", "Tienda online", "Página web", "Base de datos en la nube"];
const duenoDe = (r) => r.clientId ? "c:" + r.clientId : "g:" + (r.id ? grupoDe(r) : r.grupo || "");
function sistemaResumen(r) {
  const i = info(r), c = r.clientId && db.get("clients", r.clientId), s = c && activeSub(c.id), e = c && !c.propio && subEstado(s), dato = (l, v, x = "") => `<div><span>${l}</span><b>${v}</b>${x ? `<small>${x}</small>` : ""}</div>`;
  return `<div class="sis-res"><div class="row between wrap"><span class="row">${mapPill(HEALTH, i.status)}<span class="xs subtle">${i.last ? "revisado " + fmt.rel(i.last) : "sin revisar todavía"}</span></span><span class="row">${isHttpRes(r) ? `<a class="btn sm outline" href="${esc(r.endpoint)}" target="_blank" rel="noopener">${icon("eye")}Abrir</a>` : ""}${c && telWa(c.phone) ? `<a class="btn sm wa" href="${esc(waLink(telWa(c.phone)))}" target="_blank" rel="noopener">${icon("wa")}WhatsApp</a>` : ""}</span></div>
    ${i.error ? `<p class="small t-crit" style="margin:10px 0 0">${esc(i.error)}</p>` : ""}
    <div class="sis-datos">${dato("Versión", i.version ? "V" + esc(i.version) : "—", atrasada(i.version) ? `La última es V${ultimaVB()}` : "")}${dato("Actualizado", i.actualizado ? fmt.rel(i.actualizado) : "—")}${dato("Funcionó", pct(i.up), "últimos 30 días")}${e ? dato("Plan", esc(planOf(s)?.name || "Sin plan"), s?.vence && !esFree(s) ? `Vence ${enDias(e.dias)}` : SUB_EST[e.k][1]) : ""}</div>
    ${c ? `<a class="small" href="#/cliente?id=${c.id}" data-act="client-open" data-id="${c.id}">Ver la ficha de ${esc(nombreDe(c))} →</a>` : ""}</div>`;
}
function sistemaForm(r = {}) {
  const d = duenoDe(r), op = (v, l) => `<option value="${esc(v)}" ${v === d ? "selected" : ""}>${esc(l)}</option>`, cl = [...S.clients].sort((a, b) => nombreDe(a).localeCompare(nombreDe(b)));
  return `${r.id ? sistemaResumen(r) : ""}
    ${field("¿De quién es?", `<select class="in" name="dueno">${r.id || d !== "g:" ? "" : '<option value="">Elegí…</option>'}<optgroup label="Clientes">${cl.map((c) => op("c:" + c.id, nombreDe(c))).join("")}</optgroup><optgroup label="No es de un cliente">${op("g:propio", "Nuestro")}${op("g:demo", "Demo")}${op("g:sinasignar", "Todavía no sé")}</optgroup></select>`)}
    <label class="field"><span id="sis-que"></span><input class="in" name="publicName" autocomplete="off" value="${esc(r.publicName || r.name)}"><small id="sis-que-n"></small></label>
    <div class="sugs" id="sis-sugs">${QUE_ES.map((q) => `<button type="button" data-act="sis-que" data-v="${esc(q)}">${q}</button>`).join("")}</div>
    ${field("Dirección", `<input class="in" name="endpoint" type="url" inputmode="url" autocomplete="off" placeholder="https://…" value="${esc(r.endpoint)}">`)}<p class="small" id="sis-dir" role="status" style="margin:-4px 0 0"></p>`;
}
/* Acompaña mientras se completa: cambia los textos según el dueño y prueba la dirección en el momento */
function sistemaVivo(r = {}) {
  const f = $("#modal-form"); if (!f?.dueno) return; const el = f.elements;
  const quien = () => { const c = el.dueno.value.startsWith("c:"); $("#sis-que").textContent = c ? "¿Qué es?" : "Nombre"; $("#sis-que-n").textContent = c ? "Así lo ve el cliente en su portal." : ""; $("#sis-sugs").hidden = !c; marca();
    if (c && !el.endpoint.value) { const w = db.get("clients", el.dueno.value.slice(2))?.web; if (w && !S.resources.some((x) => x.active && claveUrl(x.endpoint) === claveUrl(w))) { el.endpoint.value = w; probar(); } } };
  const marca = () => $$("#sis-sugs button").forEach((b) => b.classList.toggle("on", b.dataset.v === el.publicName.value.trim()));
  let n = 0; const probar = async () => { const yo = ++n, p = $("#sis-dir"), u = urlSis(el.endpoint.value), di = (t, c = "") => { p.className = "small " + c; p.textContent = t; };
    if (!u || (r.id && u === r.endpoint)) return di(""); if (!urlOk(u)) return di("Revisá la dirección: tiene que ser como https://ejemplo.com", "t-warn");
    const ya = sisRepetido(u, r.id); if (ya) return di(`Ya está cargada: ${sisNombre(ya)}`, "t-crit");
    di("Probando…", "muted"); const x = await checkHttp(u); if (yo !== n || !p.isConnected) return;
    di(x.ok ? `Responde bien${SISTEMAS_VB.some((s) => claveUrl(s.url) === claveUrl(u)) ? " y queda vigilada 24/7" : ". Se revisa mientras el portal esté abierto"}` : `${x.error}. Podés guardarla igual.`, x.ok ? "t-ok" : "t-warn"); };
  el.dueno.onchange = quien; el.publicName.oninput = marca; el.endpoint.onchange = probar; quien();
}
const urlSis = (u) => { u = String(u || "").trim(); return u && !/^[a-z]+:\/\//i.test(u) ? "https://" + u : u; };
const urlOk = (u) => /^https:\/\/[^\s/]+\.[^\s]+/.test(u);
function leerSistema(f, r = {}) {
  need("monitor.manage"); const d = formData(f), n = d.publicName.trim(), u = urlSis(d.endpoint), c = d.dueno.startsWith("c:") ? d.dueno.slice(2) : null;
  if (!d.dueno) throw new Error("Elegí de quién es"); if (n.length < 2) throw new Error(c ? "Contá qué es: por ejemplo, Tienda y sistema" : "Poné el nombre"); if (!urlOk(u)) throw new Error("Revisá la dirección: tiene que ser como https://ejemplo.com");
  const ya = sisRepetido(u, r.id); if (ya) throw new Error(`Esa dirección ya está cargada: ${sisNombre(ya)}`);
  return { publicName: n, endpoint: u, clientId: c, grupo: c ? "cliente" : d.dueno.slice(2), kind: /\.supabase\.co$/i.test(new URL(u).hostname) ? "supabase_project" : r.kind && r.kind !== "supabase_project" ? r.kind : "website", name: r.name || slugSis(n) };
}

/* ───── Acceso de los clientes: el equipo habilita el email y cada uno crea su cuenta ───── */
const URL_ALTA = "https://vincularbusiness.com.ar/portal/#/crear";
const textoInv = (u) => { const n = nombreDe(db.get("clients", u.clientId)); return `Hola${u.name && u.name !== n ? " " + u.name.split(" ")[0] : ""}! Ya podés entrar al portal de Vincular Business de ${n}: ves el estado de tu sistema, tus pagos y pedís soporte.\n\n1. Entrá a ${URL_ALTA}\n2. Creá tu cuenta con este email: ${u.email}\n3. Confirmá el correo que te llega`; };
const telInv = (v) => { const x = String(v || "").trim(); if (!x) return ""; const n = telWa(x); if (n.length < 12 || n.length > 14) throw new Error("Revisá el WhatsApp: va con el código de área, por ejemplo 387 555 1234"); return n; };
/* Abre WhatsApp con el mensaje listo. Sin número, WhatsApp deja elegir el contacto. El envío lo toca siempre una persona. */
function invitarWa(u, tel, texto) {
  window.open(waLink(tel, texto), "_blank", "noopener"); const c = db.get("clients", u.clientId);
  if (tel && !telWa(c.phone) && can("crm.write")) db.update("clients", c.id, { phone: tel });
  db.insert("interactions", { clientId: c.id, userId: currentUser().id, kind: "note", subject: "Invitación al portal por WhatsApp", body: u.email, at: nowISO() });
}
function invitar(u, abierto = false) {
  const c = db.get("clients", u.clientId);
  openModal("Invitar a " + esc(u.name), `<p class="muted mb">${abierto ? "Se abrió WhatsApp con el mensaje listo: tocá enviar. Si no se abrió, mandalo desde acá." : "Mandale este mensaje. La primera vez que entre crea su cuenta con su contraseña o con Google."}</p>
    ${field("WhatsApp", `<input class="in" name="phone" type="tel" placeholder="387 555 1234" value="${esc(u.phone || c.phone)}">`, "Si lo dejás vacío, elegís el contacto en WhatsApp.")}${field("Mensaje", `<textarea class="in" id="inv-txt" rows="8">${esc(textoInv(u))}</textarea>`)}`,
    { footer: `<div class="modal-f" style="flex-wrap:wrap">${btn("Copiar", "acc-copiar")}${btn(icon("mail") + "Correo", "acc-correo", { data: { id: u.id } })}${btn(icon("wa") + "Enviar por WhatsApp", "acc-wa", { tone: "wa", data: { id: u.id } })}</div>` });
}

/* ───── Acciones ───── */
/* Plan → período → cómo paga. El precio, el ahorro y las fechas se calculan solos y se ven antes de guardar. */
const MEDIOS_PLAN = ["transfer", "mercadopago", "cash", "debit", "credit", "other"];
function subForm(s, cid) {
  const c = db.get("clients", cid), L = S.plans.filter((p) => p.active || p.id === s?.planId).sort((a, b) => b.active - a.active || a.tier - b.tier);
  const el = s?.planId ?? (c.tipoSistema === "personalizado" ? "vb-pro" : "vb-base"), act = L.some((p) => p.id === el) ? el : L[0]?.id;
  const op = (n, v, on, a, b) => `<label class="op"><input type="radio" name="${n}" value="${esc(v)}" ${on ? "checked" : ""}><span><b>${a}</b><small ${n === "meses" ? `data-per="${v}"` : ""}>${b}</small></span></label>`;
  return `<fieldset class="ops"><legend>Plan</legend>${L.map((p) => op("planId", p.id, p.id === act, esc(p.name), `${p.price ? fmt.money(p.price) + " por mes" : "Gratis"}${p.active ? "" : " · plan anterior"}`)).join("")}</fieldset>
    <p class="small muted" id="pl-nota" style="margin:-6px 0 14px"></p>
    <fieldset class="ops" id="pl-mods"><legend id="pl-mods-t"></legend>${Object.entries(MODULOS).map(([k, [n, d]]) => `<label class="op ancho"><input type="checkbox" name="mods" value="${k}" ${s?.modulos?.includes(k) ? "checked" : ""}><span><b>${n}</b><small>${d}</small></span></label>`).join("")}</fieldset>
    <div id="pl-pago"><fieldset class="ops"><legend>Cada cuánto paga</legend>${PERIODOS.map(([n, l, d]) => op("meses", n, n === mesesDe(s), `${n === 1 ? "Mensual" : l}${d ? ` <i>−${d * 100} %</i>` : ""}`, "")).join("")}</fieldset>
    <div class="fgrid">${field("Cómo paga", `<select class="in" name="medio">${opts(MEDIOS_PLAN.map((m) => [m, METHODS[m]]), s?.medio ?? "transfer")}</select>`)}
      ${field("Precio acordado por mes (opcional)", `<input class="in num" type="number" min="0" step="0.01" inputmode="decimal" name="precio" value="${s?.priceOverride ?? ""}">`, "Sólo si arreglaste otro precio. Es el final: no se le suma descuento.")}
      ${s ? field("Próximo vencimiento", `<input class="in" type="date" name="vence" value="${s.vence || ""}">`) : `${field("Empieza", `<input class="in" type="date" name="inicio" value="${todayISO()}">`)}${field("Primer pago", `<select class="in" name="primer">${opts([["cobrar", "Mandarle el cobro ahora"], ["pago", "Ya pagó: registrar el pago"], ["luego", "Cobrarlo más adelante"], ["aldia", "Ya está al día"]], "cobrar")}</select>`)}${field("Pagado hasta", `<input class="in" type="date" name="vence">`)}`}
      ${!telWa(c.phone) && can("crm.write") ? field("WhatsApp del cliente", `<input class="in" name="phone" type="tel" placeholder="387 555 1234">`, "Para mandarle los cobros.") : ""}</div></div>
    <div class="sis-res pl-res" id="sub-nota" role="status"></div>`;
}
function leerSub(f, s) {
  need("billing.manage"); const d = formData(f), p = db.get("plans", d.planId); if (!p) throw new Error("Elegí un plan");
  if (p.code === "FREE") return { planId: p.id, priceOverride: null, vence: null, trial: false, meses: 1, medio: null, modulos: [] };
  const meses = +d.meses || 1, precio = String(d.precio ?? "").trim(), iso = (x) => /^\d{4}-\d\d-\d\d$/.test(x || ""); if (precio !== "" && !(Number(precio) > 0)) throw new Error("El precio acordado tiene que ser mayor que 0. Si no hay, dejalo vacío");
  const mods = new FormData(f).getAll("mods").slice(0, MOD_MAX[p.code] ?? 0), r = { planId: p.id, priceOverride: precio === "" ? null : r2(precio), trial: false, meses, medio: d.medio, modulos: mods };
  if (s) return { ...r, vence: d.vence || null };
  if (!iso(d.inicio)) throw new Error("Elegí cuándo empieza"); if (d.primer === "aldia" && !iso(d.vence)) throw new Error("Elegí hasta cuándo está pagado");
  return { ...r, startedAt: d.inicio, vence: d.primer === "aldia" ? d.vence : d.inicio };
}
function planVivo(s, cid) {
  const f = $("#modal-form"), e = f?.elements; if (!e?.planId) return; const c = db.get("clients", cid); let tocado = false;
  const pinta = (ev) => { const p = db.get("plans", e.planId.value), free = p.code === "FREE", max = MOD_MAX[p.code] || 0, meses = +e.meses.value, v = { planId: p.id, meses, priceOverride: Number(e.precio.value) > 0 ? r2(e.precio.value) : null };
    const M = [...f.querySelectorAll("[name=mods]")]; if (max === 1 && ev?.target?.name === "mods" && ev.target.checked) M.forEach((m) => { m.checked = m === ev.target; });
    let n = 0; M.forEach((m) => { if (m.checked && ++n > max && max) { m.checked = false; n--; } }); M.forEach((m) => { m.disabled = max > 1 && n >= max && !m.checked; });
    $("#pl-mods").hidden = !max; $("#pl-mods-t").textContent = max === 1 ? "Qué módulo suma" : `Qué módulos suma (${n} de ${max})`; $("#pl-pago").hidden = free;
    $("#pl-nota").textContent = (conPlanAuto(cid) && !free ? "Al guardar, los módulos de su sistema se ajustan solos" + (max ? (max > 1 ? ". Elegí abajo cuáles suma; si no elegís, no se oculta ninguno. " : ". Elegí abajo cuál suma; si no elegís, no se oculta ninguno. ") : ". ") : "") + (c.tipoSistema === "personalizado" && p.tier < 3 && PLANES_WEB.some((x) => x.id === p.id) ? "Su sistema es personalizado: en la web, esos arrancan desde Pro." : p.code === "TOTAL" ? "Incluye todos los módulos y el asistente con IA." : p.code === "BASE" ? "El sistema base completo, sin módulos extra." : p.lema || "");
    f.querySelectorAll("[data-per]").forEach((x) => { const k = +x.dataset.per; x.textContent = `${fmt.money(cuota({ planId: p.id, meses: k }, k) / k)} por mes`; });
    e.precio.placeholder = String(Math.round(cuota({ planId: p.id, meses }) / meses));
    if (e.primer) { const al = e.primer.value === "aldia"; e.vence.closest(".field").hidden = !al; if (ev?.target === e.vence) tocado = true; if (!tocado && e.inicio.value) e.vence.value = sumarMeses(e.inicio.value, meses); } else if (!free && !e.vence.value && ev?.target?.name === "planId") e.vence.value = sumarMeses(todayISO(), meses);
    const R = $("#sub-nota"); if (free) { R.innerHTML = "<b>Gratis para siempre</b><p>No lleva precio ni vencimiento.</p>"; return; }
    const tot = cuota(v), lista = p.price * meses, aho = lista - tot, ini = e.inicio?.value;
    const cuando = s ? (e.vence.value ? `Vence el ${fmt.date(e.vence.value)}.` : "Sin vencimiento cargado.") : e.primer.value === "aldia" ? (e.vence.value ? `Próximo cobro: ${fmt.date(e.vence.value)}.` : "") : ini ? `Primer pago: ${fmt.date(ini)}. Cuando lo registres, vence el ${fmt.date(sumarMeses(ini, meses))}.` : "";
    R.innerHTML = `<span class="xs subtle">${esc(nombreDe(c))} paga</span><div class="num tot">${fmt.money(tot, !Number.isInteger(tot))} <small>${PER_TXT[meses][1]}</small></div><p>${meses > 1 ? `Son ${fmt.money(tot / meses)} por mes. ` : ""}${v.priceOverride != null ? "Precio acordado. " : ""}${aho > 0 ? `Ahorra ${fmt.money(aho)}${meses > 1 ? " frente a pagar mes a mes" : ""}. ` : ""}${cuando}</p>`; };
  f.addEventListener("change", pinta); f.addEventListener("input", (ev) => { if (/number|date/.test(ev.target.type)) pinta(ev); }); pinta();
}
Object.assign(A, {
  "acc-nuevo": (el) => { const c = db.get("clients", el.dataset.cid), op = (v, a, b, on) => `<label class="op ancho"><input type="radio" name="role" value="${v}" ${on ? "checked" : ""}><span><b>${a}</b><small>${b}</small></span></label>`;
    openModal("Invitar al portal", `<div class="fgrid">${field("Nombre *", `<input class="in" name="name" value="${esc(nombreDe(c))}">`)}${field("WhatsApp", `<input class="in" name="phone" type="tel" placeholder="387 555 1234" value="${esc(c.phone)}">`, "La invitación le llega por acá.")}${field("Email *", `<input class="in" name="email" type="email" value="${esc(c.email)}">`, "Con este email crea su cuenta.", "full")}</div>
    <fieldset class="ops"><legend>Qué puede hacer</legend>${op("client_admin", "Administrador", "Ve todo, pide soporte y cambios de plan", true)}${op("client_user", "Usuario", "Ve el sistema y pide soporte")}</fieldset>`,
      { submitLabel: "Invitar", submit: (f) => { const d = formData(f), tel = telInv(d.phone); const u = saveUser({ name: d.name.trim(), email: d.email.trim().toLowerCase(), role: d.role, clientId: c.id, active: true, phone: tel || null }); if (tel) invitarWa(u, tel, textoInv(u)); setTimeout(() => invitar(u, !!tel), 60); return "Acceso habilitado"; } });
    const f = $("#modal-form"), b = f.querySelector("[type=submit]"), pinta = () => { const si = !!f.elements.phone.value.trim(); b.innerHTML = si ? icon("wa") + "Invitar por WhatsApp" : "Habilitar acceso"; }; f.elements.phone.addEventListener("input", pinta); pinta(); },
  "acc-invitar": (el) => invitar(db.get("users", el.dataset.id)),
  "acc-wa": (el) => { const f = $("#modal-form"), txt = $("#inv-txt").value.trim(); if (!txt) return toast("El mensaje está vacío", "err"); let tel; try { tel = telInv(f.elements.phone.value); } catch (e) { return toast(e.message, "err"); }
    run(() => { need("settings.manage"); const u = db.get("users", el.dataset.id); if (tel && tel !== u.phone) db.update("users", u.id, { phone: tel }); invitarWa(u, tel, txt); closeModal(); render(); }, "Se abrió WhatsApp con el mensaje listo: tocá enviar"); },
  "acc-correo": (el) => { const u = db.get("users", el.dataset.id); window.open(`mailto:${encodeURIComponent(u.email)}?subject=${encodeURIComponent("Tu acceso al portal de Vincular Business")}&body=${encodeURIComponent($("#inv-txt").value.replace(/\n/g, "\r\n"))}`, "_self"); },
  "acc-copiar": async () => { const x = $("#inv-txt"); try { await navigator.clipboard.writeText(x.value); toast("Mensaje copiado"); } catch { x.select(); toast("Copialo desde el cuadro", "warn"); } },
  "acc-reiniciar": async (el) => { const u = db.get("users", el.dataset.id); need("settings.manage"); if (!(await ask(`Si ${u.email} ya tenía cuenta, le llega un correo para elegir una contraseña nueva. Si todavía no la creó, la crea al entrar.`, { title: "Reiniciar acceso", ok: "Reiniciar" }))) return;
    if (Cloud.on) await CloudAuth.reset(u.email).catch((e) => { if (!/No existe/.test(e.message)) throw e; }); db.update("users", u.id, { entro: null, active: true, pinHash: null }); render(); invitar(db.get("users", u.id)); },
  "blanco-no": () => { S.settings.inicio = nowISO(); save(); render(); },
  blanco: () => openModal("Empezar en blanco", `<p>Se borra del portal todo lo cargado: clientes, planes, pagos, caja, contratos, tickets, equipo de trabajo, páginas y accesos de clientes.</p>
    <p style="margin-top:10px">Quedan cargados los clientes de los sistemas publicados, con sus sistemas asignados y los planes de la web. Se conservan los usuarios del equipo, los ajustes, la auditoría y las consultas de Atención al público.</p>
    <p style="margin:10px 0 14px">Antes se descarga un respaldo en este equipo. Los sistemas de los clientes no se tocan.</p>
    ${field("Para confirmar, escribí BORRAR", `<input class="in" name="ok" autocomplete="off">`)}`, { submitLabel: "Empezar en blanco", submit: (f) => { if (formData(f).ok.trim().toUpperCase() !== "BORRAR") throw new Error("Escribí BORRAR para confirmar"); A["data-export"](); empezarEnBlanco(); location.hash = "#/clientes"; return `Listo: ${S.clients.length} clientes cargados`; } }),
  "cli-filtro": (el) => { UI.cliFiltro = el.dataset.id; render(); }, "sis-grupo": (el) => { UI.sisGrupo = el.dataset.id; render(); },
  "cli-preview": (el) => { UI.preview = el.dataset.id; UI.ptab = "inicio"; render(); window.scrollTo(0, 0); }, "cli-preview-fin": () => { UI.preview = null; render(); },
  "ci-new": (el) => openModal("Registrar contacto", `<div class="fgrid">${field("Tipo", `<select class="in" id="ci-kind">${opts(Object.entries(INT_KIND).filter(([k]) => k !== "ticket"))}</select>`)}${field("Asunto", `<input class="in" id="ci-subject">`)}${field("Detalle", `<textarea class="in" id="ci-body" rows="3"></textarea>`, "", "full")}</div>`, { footer: `<div class="modal-f">${btn("Guardar", "ci-add", { tone: "primary", data: { id: el.dataset.id } })}</div>` }),
  "sub-alta": (el) => { const cid = el.dataset.id; openModal(`Plan de ${esc(clientName(cid))}`, subForm(null, cid), { submitLabel: "Guardar plan", submit: (f) => { const d = leerSub(f), x = formData(f), cobra = d.vence !== null; const s = createSubscription(cid, d.planId, d.priceOverride); db.update("subscriptions", s.id, d); if (x.phone?.trim() && cobra) db.update("clients", cid, { phone: x.phone.trim() });
    if (cobra && x.primer === "cobrar") setTimeout(() => A["sub-cobro"]({ dataset: { id: s.id } }), 60); if (cobra && x.primer === "pago") setTimeout(() => A["sub-pago"]({ dataset: { id: s.id } }), 60); return "Plan cargado"; } }); planVivo(null, cid); },
  "sub-editar": (el) => { const s = db.get("subscriptions", el.dataset.id); openModal(`Plan de ${esc(clientName(s.clientId))}`, subForm(s, s.clientId), { submit: (f) => { const d = leerSub(f, s), x = formData(f); if (d.planId !== s.planId) changePlan(s.id, d.planId); db.update("subscriptions", s.id, d); if (x.phone?.trim() && d.vence) db.update("clients", s.clientId, { phone: x.phone.trim() }); return "Plan actualizado"; } }); planVivo(s, s.clientId); },
  "sub-susp": async (el) => { const s = db.get("subscriptions", el.dataset.id), sus = s.status === "suspended"; if (!(await ask(sus ? "El cliente vuelve a figurar activo en su portal." : "En el portal, el cliente va a ver el servicio como suspendido. Esto no apaga su sistema ni borra sus datos.", { title: sus ? "Reactivar servicio" : "Suspender servicio", ok: sus ? "Reactivar" : "Suspender", danger: !sus }))) return; run(() => { need("billing.manage"); db.update("subscriptions", s.id, { status: sus ? "active" : "suspended" }); }, sus ? "Servicio reactivado" : "Servicio suspendido"); },
  "plan-periodo": (el) => { UI.periodo = +el.dataset.id; render(); },
  "sub-pago": (el) => { const s = db.get("subscriptions", el.dataset.id); if (esFree(s)) return toast("El plan FREE no se cobra. Primero pasalo a otro plan.", "warn"); const desde = s.vence && diasHasta(s.vence) >= -GRACIA_DIAS ? s.vence : todayISO(), op = can("pos.operate"), caja = op && !!openSessionOf();
    const calc = (n) => cuota(s, n), m0 = mesesDe(s), viejo = () => { const p = $("#modal-form [name=periodo]")?.value; return !!(p && s.vence && p < desde.slice(0, 7)); };
    openModal(`Registrar pago · ${esc(clientName(s.clientId))}`, `<div class="fgrid">${field("Mes que paga", `<input class="in" type="month" name="periodo" value="${desde.slice(0, 7)}" max="${sumarMeses(todayISO(), 24).slice(0, 7)}">`, "Sale en el recibo. Si es un mes ya vencido, el vencimiento no se mueve.")}${field("Día del pago", `<input class="in" type="date" name="paidAt" value="${todayISO()}" max="${todayISO()}">`)}
      ${field("Cada cuánto", `<select class="in" name="meses">${PERIODOS.map(([n, l, d]) => `<option value="${n}" data-vence="${sumarMeses(desde, n)}" data-total="${calc(n)}" ${n === m0 ? "selected" : ""}>${l}${d ? ` (${d * 100} % de descuento)` : ""}</option>`).join("")}</select>`)}
      ${field("Nuevo vencimiento", `<input class="in" type="date" name="vence" value="${sumarMeses(desde, m0)}">`)}${field("Importe", `<input class="in num" type="number" min="0" step="0.01" name="amount" value="${calc(m0)}">`)}${field("Medio de pago", `<select class="in" name="method">${opts(Object.entries(METHODS), s.medio || "transfer")}</select>`)}
      ${field("Comprobante que te mandó el cliente (opcional)", `<input class="in" type="file" name="adj" accept="image/*,application/pdf">`, "Foto, captura o PDF. Queda en su historial; sólo lo ve el equipo.", "full")}</div>
      <label class="row small"><input type="checkbox" name="recibo" ${op ? "checked" : "disabled"}> Emitir recibo para imprimir o enviar</label><p class="xs subtle" style="margin-top:6px">${!op ? "Tu usuario no opera la caja: se corre el vencimiento sin recibo." : caja ? "El cliente ve el recibo en su portal." : "El cliente ve el recibo en su portal. La caja está cerrada: se abre sola, con fondo $ 0, para registrar el cobro."}</p>`, {
      submitLabel: "Registrar pago", submit: (f) => { const d = formData(f), adj = d.adj?.size ? d.adj : null; const doc = registrarPago(s.id, { vence: d.vence || s.vence, amount: Number(d.amount), method: d.method, recibo: !!d.recibo, detalle: `${planOf(s)?.name || "Abono"} · ${PERIODOS.find((q) => q[0] === +d.meses)[1]}`, periodo: d.periodo || null, paidAt: d.paidAt || null, atrasado: viejo() }); if (adj) { const it = S.interactions[S.interactions.length - 1]; guardarComprobante(it.id, adj).then(() => { toast("Comprobante guardado"); render(); }).catch((e) => toast("El pago quedó registrado, pero no se guardó el comprobante: " + e.message, "err")); }
      if (doc) setTimeout(() => reciboListo(doc.id), 60); return `Pago registrado${doc ? " · " + docLabel(doc) : ""}`; } });
    const sel = $("#modal-form [name=meses]"); sel.onchange = () => { const o = sel.selectedOptions[0]; $("#modal-form [name=vence]").value = o.dataset.vence; $("#modal-form [name=amount]").value = o.dataset.total; };
    const per = $("#modal-form [name=periodo]"), ven = $("#modal-form [name=vence]"); per.oninput = () => { const v = viejo(); ven.disabled = v; ven.value = v ? s.vence : sel.selectedOptions[0].dataset.vence; }; },
  "plans-web": async () => { if (!(await ask("Se cargan FREE, Base, Crecer, Pro y Total con los precios mensuales de la web. Los planes anteriores se conservan sólo si algún cliente los usa.", { title: "Usar los planes de la web", ok: "Usar estos planes" }))) return; run(() => { need("billing.manage");
    for (const p of PLANES_WEB) db.get("plans", p.id) ? db.update("plans", p.id, { ...p, active: true }) : db.insert("plans", { ...p, active: true });
    for (const p of S.plans) if (!PLANES_WEB.some((x) => x.id === p.id) && !S.subscriptions.some((s) => s.planId === p.id && s.status !== "canceled")) db.update("plans", p.id, { active: false }); closeModal(); }, "Planes actualizados"); },
  "sis-revisar": async (el) => { el.disabled = true; await cargarEstado(true); startMonitor(); toast(vigilanciaAlDia() ? "Estado actualizado" : "Sin datos de la vigilancia 24/7: se revisa desde este equipo", vigilanciaAlDia() ? "ok" : "warn"); render(); },
  "sis-ver": (el) => { const R = (sisPorCliente(S.resources.filter((r) => r.active && r.clientId === el.dataset.id))[0] || { R: [] }).R; openModal(`Sistemas de ${esc(clientName(el.dataset.id))}`, `<ul class="list">${R.map((r) => { const i = info(r); return `<li><div class="row between wrap"><span class="grow"><b>${esc(sisTipo(r))}</b><div class="xs subtle">${i.version ? "V" + esc(i.version) + " · " : ""}revisado ${fmt.rel(i.last)} · ${pct(i.up)} en 30 días</div></span>${mapPill(HEALTH, i.status)}</div><div class="row wrap" style="margin-top:8px">${isHttpRes(r) ? `<a class="btn sm" href="${esc(r.endpoint)}" target="_blank" rel="noopener">Abrir</a>` : ""}${can("monitor.manage") ? btnFila("edit", "res-edit", r.id, sisTipo(r)) + btnFila("del", "res-del", r.id, sisTipo(r)) : ""}</div></li>`; }).join("")}</ul>`, { footer: `<div class="modal-f">${btn("Cerrar", "modal-close", { tone: "ghost" })}</div>` }); },
  "sis-importar": () => { const L = sistemasFaltantes(); openModal("Agregar sistemas publicados", Object.entries(GRUPOS).map(([g, l]) => { const x = L.filter((s) => s.grupo === g); return x.length ? `<div class="eyebrow" style="margin:10px 0 6px">${l}</div>${x.map((s) => `<label class="row" style="padding:7px 0"><input type="checkbox" name="s" value="${esc(s.url)}" checked><span>${esc(s.nombre)}</span></label>`).join("")}` : ""; }).join("") + '<p class="xs subtle" style="margin-top:12px">Después podés asignar cada uno a su cliente con «Editar».</p>', { submitLabel: "Agregar", submit: (f) => { need("monitor.manage"); const q = new FormData(f).getAll("s"); const v = L.filter((s) => q.includes(s.url)); if (!v.length) throw new Error("Elegí al menos uno");
    for (const s of v) altaSistema({ name: slugSis(s.nombre), publicName: s.nombre, kind: s.tipo === "nube" ? "supabase_project" : "website", grupo: s.grupo === "cliente" ? "sinasignar" : s.grupo, endpoint: s.url, ...(s.cliente && S.clients.some((c) => c.id === s.cliente) ? { clientId: s.cliente, grupo: "cliente" } : {}) }); setTimeout(startMonitor, 50); return `${v.length} sistemas agregados`; } }); },
  "sis-que": (el) => { const x = $("#modal-form [name=publicName]"); x.value = el.dataset.v; x.dispatchEvent(new Event("input")); },
  "res-new": (el) => { openModal("Agregar sistema", sistemaForm({ clientId: el.dataset.cid }), { submitLabel: "Agregar", submit: (f) => { altaSistema(leerSistema(f)); setTimeout(startMonitor, 50); return "Sistema agregado"; } }); sistemaVivo(); },
  "res-edit": (el) => { const r = db.get("resources", el.dataset.id); openModal(esc(sisNombre(r)), sistemaForm(r), { submit: (f) => { db.update("resources", r.id, leerSistema(f, r)); setTimeout(startMonitor, 50); return "Cambios guardados"; }, footer: `<div class="modal-f">${btn("Quitar del portal", "res-del", { tone: "ghost", data: { id: r.id } })}<span class="grow"></span><button class="btn primary" type="submit">Guardar</button></div>` }); sistemaVivo(r); },
});
/* filtro instantáneo de tablas, sin redibujar */
document.addEventListener("input", (ev) => { if (ev.target.dataset?.filtra) filtrarLista(ev.target); });
</script>
