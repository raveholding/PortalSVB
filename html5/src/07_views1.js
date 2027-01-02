<script>
/* ════════════════════ VISTAS (1/2) ════════════════════ */

function viewLogin() {
  const staff = S.users.filter((u) => u.active && STAFF_ROLES.includes(u.role));
  const clients = S.users.filter((u) => u.active && !STAFF_ROLES.includes(u.role));
  const ucard = (u) => `<button class="ucard" data-act="login" data-id="${u.id}"><b>${esc(u.name)}</b><span>${ROLES[u.role]}${u.clientId ? " · " + esc(clientName(u.clientId)) : ""}${u.pinHash ? " · 🔒" : ""}</span></button>`;
  return `<div class="login"><div class="card"><div class="card-b" style="padding:32px">
    <div class="logo" style="padding:0;margin-bottom:24px"><div class="logo-mark" style="width:44px;height:44px">VB</div><div><b style="font-size:18px">Sistema Integral SVB</b><span>${esc(S.settings.company)} · plataforma de gestión</span></div></div>
    ${S.demo ? `<div class="card" style="padding:14px 16px;margin-bottom:18px;border-color:var(--warn,#d9a400)"><b>Estás viendo datos de demostración.</b>
      <p class="small muted" style="margin:6px 0 10px">Probá todo lo que quieras. Cuando quieras usarlo con tu empresa, empezá de cero: se borran los datos de ejemplo y quedás vos como Dueño.</p>
      ${btn("Empezar con mis datos", "data-fresh", { tone: "primary", sm: true })}</div>` : ""}
    <p class="muted" style="margin-bottom:18px">Elegí un perfil para ingresar. Cada rol ve sólo los módulos y datos que su permiso habilita (RBAC).</p>
    <div class="eyebrow" style="margin-bottom:10px">Equipo interno</div><div class="users">${staff.map(ucard).join("")}</div>
    ${clients.length ? `<div class="eyebrow" style="margin:22px 0 10px">Portal de clientes</div><div class="users">${clients.map(ucard).join("")}</div>` : ""}
    <div style="margin-top:22px">${btn("Reiniciar portal (dueño: Vincular Business)", "portal-reiniciar", { sm: true, tone: "ghost" })}</div>
    <p class="xs subtle" style="margin-top:24px">Los datos se guardan en este navegador. Exportá un respaldo seguido desde Ajustes. Desarrollado por ${DEV.name} · WhatsApp ${DEV.wa} · ${DEV.email}</p>
  </div></div></div>`;
}

function viewDocs() {
  const list = [...S.contracts].sort((a, b) => (a.endDate ?? "9999").localeCompare(b.endDate ?? "9999"));
  const signed = list.filter((c) => c.status === "signed");
  const exp = signed.filter((c) => fmt.daysUntil(c.endDate) <= 30);
  const expBadge = (c) => { if (c.status !== "signed" || !c.endDate) return '<span class="subtle">—</span>'; const d = fmt.daysUntil(c.endDate); return d < 0 ? pill("crit", "Vencido") : d <= 7 ? pill("crit", d + " días", true) : d <= 30 ? pill("warn", d + " días", true) : pill("ok", d + " días"); };
  return ph("Módulo 2", "Contratos", "Los PDF firmados, los borradores y cuándo vence cada uno.",
    can("docs.write") ? btn("Nuevo contrato", "ctr-new", { tone: "primary", ic: "plus" }) : "") +
  `<div class="grid g4 mb">${kpi("Firmados", signed.length, "", "ok")}${kpi("Borradores / en firma", list.filter((c) => ["draft", "pending_signature"].includes(c.status)).length)}${kpi("Vencen en 30 días", exp.length, "Aviso automático + Telegram", exp.length ? "warn" : "ok")}${kpi("Valor bajo contrato", fmt.money(signed.reduce((a, c) => a + (c.value ?? 0), 0)), "", "brand")}</div>` +
  card("Contratos", table(["Código", "Cliente", "Estado", "Vigencia", "Vence", "Versiones", ">Valor", ""], list.map((c) => {
    const vs = S.contractVersions.filter((v) => v.contractId === c.id).length;
    return `<tr><td><div class="t mono small">${c.code}</div><div class="s">${esc(c.title)}</div></td><td class="t">${esc(clientName(c.clientId))}</td>
      <td>${mapPill(CONTRACT_STATUS, c.status)}</td><td class="xs nowrap">${fmt.date(c.startDate)} → ${fmt.date(c.endDate)}</td><td>${expBadge(c)}</td>
      <td class="xs">v${vs}${c.autoRenew ? " · auto-renueva" : ""}</td><td class="right num">${fmt.money(c.value)}</td>
      <td class="right">${btn("Abrir", "ctr-open", { sm: true, data: { id: c.id } })}</td></tr>`;
  })));
}

function contractModal(id) {
  const c = db.get("contracts", id);
  const vs = S.contractVersions.filter((v) => v.contractId === id).sort((a, b) => b.versionNo - a.versionNo);
  const editable = ["draft", "pending_signature"].includes(c.status);
  const actions = [];
  if (can("docs.write") && c.status === "draft") actions.push(btn("Enviar a firma", "ctr-status", { sm: true, data: { id, st: "pending_signature" } }));
  if (can("docs.sign") && editable) actions.push(btn("Marcar firmado", "ctr-sign", { sm: true, tone: "success", data: { id } }));
  if (can("docs.write") && c.status === "signed") actions.push(btn("Renovar 1 año", "ctr-renew", { sm: true, data: { id } }), btn("Rescindir", "ctr-status", { sm: true, tone: "danger", data: { id, st: "terminated" } }));
  openModal(`${c.code} · ${esc(clientName(c.clientId))}`, `
    <div class="row between mb">${mapPill(CONTRACT_STATUS, c.status)}<div class="row">${actions.join("")}</div></div>
    <div class="fgrid small muted mb">
      <div>Título<div class="t" style="color:var(--fg)">${esc(c.title)}</div></div><div>Valor<div style="color:var(--fg)">${fmt.money(c.value)}</div></div>
      <div style="margin-top:10px">Vigencia<div style="color:var(--fg)">${fmt.date(c.startDate)} → ${fmt.date(c.endDate)}</div></div>
      <div style="margin-top:10px">Firma<div style="color:var(--fg)">${c.signedAt ? esc(c.signedBy) + " · " + fmt.dt(c.signedAt) : "—"}</div></div>
    </div>
    ${editable && can("docs.write") ? `<div class="card" style="padding:16px;margin-bottom:16px">
      <div class="fgrid"><label class="field"><span>Inicio</span><input class="in" type="date" id="c-start" value="${c.startDate ?? ""}"></label><label class="field"><span>Fin</span><input class="in" type="date" id="c-end" value="${c.endDate ?? ""}"></label></div>
      ${btn("Guardar fechas", "ctr-dates", { sm: true, data: { id } })}
      <hr style="border:0;border-top:1px solid var(--line2);margin:16px 0">
      ${field("Subir nueva versión (PDF, máx. 25 MB)", `<input class="in" type="file" id="c-file" accept="application/pdf" style="padding-top:7px">`, "Se calcula la huella SHA-256: cualquier alteración posterior es detectable.")}
      ${field("Nota de cambio", `<input class="in" id="c-note" placeholder="Ej.: ajuste cláusula SLA">`)}
      ${btn("Subir versión", "ctr-upload", { tone: "primary", sm: true, ic: "upload", data: { id } })}</div>` : ""}
    <div class="eyebrow" style="margin-bottom:8px">Versiones</div>
    ${vs.length ? `<ul class="list card">${vs.map((v) => `<li class="row between"><div><b>v${v.versionNo}</b> · ${esc(v.fileName)} <span class="xs subtle">(${(v.size / 1024).toFixed(0)} KB)</span>${v.id === c.currentVersionId ? " " + pill("brand", "vigente") : ""}<div class="hash">sha256 ${v.sha256.slice(0, 24)}… · ${esc(userName(v.by))} · ${fmt.dt(v.at)}${v.note ? " · " + esc(v.note) : ""}</div></div>
      <div class="row">${btn("", "ctr-verify", { sm: true, tone: "ghost", ic: "shield", data: { id: v.id } })}${btn("", "ctr-dl", { sm: true, tone: "ghost", ic: "download", data: { id: v.id } })}</div></li>`).join("")}</ul>` : `<p class="subtle small">Sin PDF cargado.</p>`}`, { wide: true, footer: "" });
}

function viewCrm() {
  const clients = [...S.clients].sort((a, b) => (a.tradeName || a.legalName).localeCompare(b.tradeName || b.legalName));
  const plans = S.plans.filter((p) => p.active).sort((a, b) => a.tier - b.tier), top = plans[plans.length - 1];
  const k = kpis();
  const cands = S.subscriptions.filter((s) => s.status === "active" && s.planId !== top?.id);
  const uplift = cands.reduce((a, s) => a + (top.price - subPrice(s)), 0);
  const lastInt = (cid) => S.interactions.filter((i) => i.clientId === cid).sort((a, b) => b.at.localeCompare(a.at))[0];
  return ph("Planes", "Planes y ventas", "Los planes de la web, quién tiene cada uno y a quién ofrecerle uno mejor.",
    (can("billing.manage") ? btn("Planes", "plans", { ic: "settings" }) : "") + (can("crm.write") ? btn("Nuevo cliente", "client-new", { tone: "primary", ic: "plus" }) : "")) +
  `<div class="grid g4 mb">${kpi("Abonos por mes", fmt.money(k.mrr), "", "brand")}${kpi("Clientes activos", k.activeClients, "", "ok")}${kpi("Prospectos", S.clients.filter((c) => c.status === "lead").length, "", "info")}${kpi("Si todos pasaran a " + (top?.name ?? "Total"), fmt.money(uplift), `${cands.length} con un plan menor`, "warn")}</div>
  <div class="mb">${planesHtml({ pie: (p) => { const n = S.subscriptions.filter((s) => s.planId === p.id && s.status === "active").length; return `<p class="xs subtle">${n === 1 ? "1 cliente en este plan" : n + " clientes en este plan"}</p>`; } })}</div>` +
  card("Cartera de clientes", table(["Cliente", "Estado", "Plan", ">Abono", "Responsable", "Último contacto", ""], clients.map((c) => {
    const s = activeSub(c.id), p = planOf(s), li = lastInt(c.id);
    const prev = s && top && p.id !== top.id ? prorate(s, top.id) : 0;
    return `<tr><td><div class="t">${esc(c.tradeName || c.legalName)}</div><div class="s">${esc(c.industry || "—")} · ${esc(c.city || "—")} · ${esc(c.taxId || "sin CUIT")}</div></td>
      <td>${mapPill(CLIENT_STATUS, c.status)}</td><td>${p ? pill(p.ai ? "brand" : p.code === "FREE" ? "ok" : "", p.name) : '<span class="subtle">—</span>'}</td>
      <td class="right num t">${s ? (esFree(s) ? "Gratis" : fmt.money(subPrice(s))) : "—"}</td><td>${esc(userName(c.ownerId))}</td><td class="xs">${li ? fmt.rel(li.at) : "—"}</td>
      <td class="right nowrap">${can("billing.manage") && s && top && p.id !== top.id ? btn("Pasar a " + esc(top.name), "upgrade", { sm: true, tone: "primary", ic: "spark", data: { id: s.id, plan: top.id, prev } }) : ""} ${btn("Ficha", "client-open", { sm: true, data: { id: c.id } })}</td></tr>`;
  })));
}
const CLIENT_STATUS = { active: ["ok", "Activo"], lead: ["info", "Prospecto"], paused: ["warn", "Pausado"], churned: ["crit", "Baja"] };
const INT_KIND = { call: "Llamada", whatsapp: "WhatsApp", email: "Email", meeting: "Reunión", demo: "Demo", note: "Nota", ticket: "Ticket" };

/* Arriba lo que se usa todos los días; lo demás, en secciones que muestran qué hay cargado sin abrirlas. */
function clientForm(c = {}) {
  const sec = (t, hay, html) => { const h = hay.filter(Boolean).join(" · "); return `<details class="fsec"><summary><b>${t}</b><span>${h ? esc(h) : "Sin cargar"}</span></summary><div class="fgrid">${html}</div></details>`; };
  const rubros = [...new Set(["Almacén", "Kiosco", "Carnicería", "Gimnasio", "Taller", "Barbería", "Gastronomía", "Distribuidora", "Indumentaria", "Servicio técnico", "ONG", ...S.clients.map((x) => x.industry)].filter(Boolean))].sort((a, b) => a.localeCompare(b));
  return `<div class="fgrid">
    ${field("Nombre del negocio *", `<input class="in" name="tradeName" autocomplete="off" value="${esc(c.tradeName || c.legalName)}">`)}
    ${field("WhatsApp", `<input class="in" name="phone" type="tel" placeholder="387 555 1234" value="${esc(c.phone)}">`)}
    ${field("Rubro", `<input class="in" name="industry" list="dl-rubros" autocomplete="off" value="${esc(c.industry)}"><datalist id="dl-rubros">${rubros.map((r) => `<option value="${esc(r)}">`).join("")}</datalist>`)}
    ${field("Email", `<input class="in" name="email" type="email" value="${esc(c.email)}">`)}
    ${field("Estado", `<select class="in" name="status">${opts(Object.entries(CLIENT_STATUS).map(([k, v]) => [k, v[1]]), c.status ?? "lead")}</select>`)}
    ${field("Ciudad", `<input class="in" name="city" value="${esc(c.city ?? "Salta")}">`)}
    ${field("Notas", `<textarea class="in" name="notes" rows="2">${esc(c.id ? notasDe(c.id) : "")}</textarea>`, "Sólo las ve el equipo.", "full")}</div>
    ${sec("Datos para facturar", [c.legalName !== c.tradeName && c.legalName, c.taxId, c.address], `
    ${field("Razón social", `<input class="in" name="legalName" value="${esc(c.legalName)}">`, "Si la dejás vacía, se usa el nombre del negocio.")}
    ${field("CUIT o CUIL", `<input class="in" name="taxId" inputmode="numeric" placeholder="30-12345678-1" value="${esc(c.taxId)}">`)}
    ${field("Condición IVA", `<select class="in" name="taxCondition">${opts([["", "Sin cargar"], ["RI", "Responsable inscripto"], ["Monotributo", "Monotributo"], ["Exento", "Exento"], ["CF", "Consumidor final"]], c.taxCondition)}</select>`)}
    ${field("Dirección", `<input class="in" name="address" value="${esc(c.address)}">`)}`)}
    ${sec("Su sistema", [c.systemName, c.tipoSistema === "personalizado" && "Personalizado", BASES[c.base]], `
    ${field("Sistema contratado", `<input class="in" name="systemName" placeholder="Ej.: Sistema VB Pro" value="${esc(c.systemName)}">`)}
    ${field("Dirección del sistema", `<input class="in" name="web" type="url" placeholder="https://…" value="${esc(c.web)}">`)}
    ${field("Tipo de sistema", `<select class="in" name="tipoSistema">${opts([["", "Estándar"], ["personalizado", "Personalizado"]], c.tipoSistema ?? "")}</select>`)}
    ${field("Dónde están sus datos", `<select class="in" name="base">${opts([["", "Sin cargar"], ...Object.entries(BASES)], c.base ?? "")}</select>`)}
    ${field("Fecha de alta", `<input class="in" name="altaDate" type="date" value="${esc(c.altaDate)}">`)}
    ${field("Fecha de entrega", `<input class="in" name="entregaDate" type="date" value="${esc(c.entregaDate)}">`)}
    ${field("Quién lo atiende", `<select class="in" name="ownerId">${opts(S.users.filter((u) => STAFF_ROLES.includes(u.role) && u.active).map((u) => [u.id, u.name]), c.ownerId ?? currentUser().id)}</select>`)}`)}`;
}
const leerCliente = (f) => { const d = formData(f); d.tradeName = d.tradeName.trim(); if (d.tradeName.length < 2) throw new Error("Poné el nombre del negocio"); d.legalName = d.legalName.trim() || d.tradeName; const n = d.taxId.replace(/\D/g, ""); d.taxId = n.length === 11 ? `${n.slice(0, 2)}-${n.slice(2, 10)}-${n.slice(10)}` : d.taxId.trim(); return d; };

</script>
