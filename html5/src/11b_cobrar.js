<script>
/* ════════════════════ COBRAR POR WHATSAPP ════════════════════
   Mensaje con los datos de pago, enlace y QR, y envío del recibo como imagen.
   El alias y el titular NO van en el código (el repositorio es público): se cargan en Cobros → Datos de cobro. */
const datosCobro = () => S?.settings?.cobro?.alias ? S.settings.cobro : (typeof PUB !== "undefined" && PUB.meta?.cobro) || S?.settings?.cobro || {};
const PORTAL_URL = "https://vincularbusiness.com.ar/portal/";
const linkPago = (c, monto) => `${PORTAL_URL}#/pagar?m=${r2(monto)}&c=${encodeURIComponent(nombreDe(c))}`;

/* 70000 → «setenta mil» */
function enLetras(n) {
  const U = ["", "un", "dos", "tres", "cuatro", "cinco", "seis", "siete", "ocho", "nueve", "diez", "once", "doce", "trece", "catorce", "quince", "dieciséis", "diecisiete", "dieciocho", "diecinueve", "veinte", "veintiún", "veintidós", "veintitrés", "veinticuatro", "veinticinco", "veintiséis", "veintisiete", "veintiocho", "veintinueve"];
  const D = ["", "", "", "treinta", "cuarenta", "cincuenta", "sesenta", "setenta", "ochenta", "noventa"], C = ["", "ciento", "doscientos", "trescientos", "cuatrocientos", "quinientos", "seiscientos", "setecientos", "ochocientos", "novecientos"];
  const tres = (x) => x === 100 ? "cien" : [C[Math.floor(x / 100)], x % 100 < 30 ? U[x % 100] : D[Math.floor(x % 100 / 10)] + (x % 10 ? " y " + U[x % 10] : "")].filter(Boolean).join(" ");
  if (!Number.isInteger(n) || n < 1 || n >= 1e9) return "";
  const M = Math.floor(n / 1e6), m = Math.floor(n % 1e6 / 1e3), r = n % 1e3;
  return [M ? (M === 1 ? "un millón" : tres(M) + " millones") : "", m ? (m === 1 ? "mil" : tres(m) + " mil") : "", r ? tres(r) : ""].filter(Boolean).join(" ") + (M && !m && !r ? " de" : "");
}
const importeTexto = (n) => { const l = enLetras(n), t = fmt.money(n, !Number.isInteger(n)).replace(/\u00a0/g, " "); return l ? `${t} (${l} ${n === 1 ? "peso argentino" : "pesos argentinos"})` : t; };

const yaPago = (cid) => S.interactions.some((i) => i.clientId === cid && /^Pago registrado/.test(i.subject)) || S.documents.some((d) => d.clientId === cid && d.type === "receipt" && d.status !== "voided");
const tipoCobro = (s) => ["porvencer", "gracia", "vencida"].includes(subEstado(s).k) || yaPago(s.clientId) ? "mensual" : "alta";
function mensajeCobro(s, tipo, monto) {
  const c = db.get("clients", s.clientId), n = nombreDe(c), q = datosCobro(), e = subEstado(s), firma = [q.titular, vbEmpresa()].filter(Boolean).join(" – ");
  const det = tipo === "alta"
    ? `Te envío el detalle correspondiente a la activación y puesta en marcha de tu sistema en ${vbEmpresa()}:\n\nConcepto: Activación de sistema, mantenimiento y actualizaciones – ${n}.\nDetalle:\n* Entrega e implementación del sistema 100 % BONIFICADA.\n* Alojamiento en la nube, mantenimiento técnico y actualizaciones.`
    : `Te envío el detalle del abono de tu sistema en ${vbEmpresa()}:\n\nConcepto: Abono mensual, mantenimiento y actualizaciones – ${n}.${s.vence ? `\n${e.dias < 0 ? "Venció" : "Vence"}: ${fmt.date(s.vence)}.` : ""}\nDetalle:\n* Alojamiento en la nube, mantenimiento técnico y actualizaciones.`;
  return `Hola ${n}, ¿cómo estás?\n${det}\n\nImporte: ${importeTexto(monto)}.\n\nPodés abonar a través de transferencia:\n\nAlias: ${q.alias || ""}${q.billetera ? `\nBilletera digital: ${q.billetera}` : ""}${q.titular ? `\nTitular: ${q.titular}` : ""}\n\nPara copiar el alias o ver el QR, entrá acá:\n${linkPago(c, monto)}\n\nUna vez realizado el pago, por favor enviame el comprobante para dejarlo registrado en el sistema. Quedo a tu disposición ante cualquier duda o consulta.\n\nSaludos cordiales,\n${firma}`;
}

/* QR propio, sin servicios de afuera */
function qrSvg(texto, px = 200) {
  const q = qrcode(0, "M"); q.addData(texto); q.make(); const n = q.getModuleCount(), m = 4; let d = "";
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x + m} ${y + m}h1v1h-1z`;
  return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Código QR" width="${px}" height="${px}" viewBox="0 0 ${n + 2 * m} ${n + 2 * m}" shape-rendering="crispEdges" style="max-width:100%;border-radius:12px"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}
const filaDato = (l, v, copia) => `<div class="row between" style="padding:10px 0;border-bottom:1px solid var(--line);gap:10px"><span style="text-align:left;min-width:0"><span class="xs subtle" style="display:block">${l}</span><b style="overflow-wrap:anywhere">${esc(v)}</b></span>${copia != null ? btn("Copiar", "pg-copiar", { sm: true, data: { v: copia } }) : ""}</div>`;

/* Página pública #/pagar: la abre el cliente desde el enlace o el QR. El importe viene en el enlace; el alias, siempre de la nube. */
function viewPagar() {
  if (Cloud.on) pubEnsure();
  const q = Cloud.on ? PUB.meta?.cobro : datosCobro(), listo = !Cloud.on || PUB.meta, m = Number(routeParam("m")), monto = m > 0 && m < 1e9 ? r2(m) : 0, quien = String(routeParam("c") || "").slice(0, 80);
  const wa = waLink((Cloud.on ? pubCh() : S.settings.channels || {}).whatsapp || "549" + DEV.wa.replace(/\D/g, ""), `Hola Vincular Business! ${quien ? `Soy de ${quien}. ` : ""}Ya hice el pago${monto ? ` de ${fmt.money(monto).replace(/\u00a0/g, " ")}` : ""}. Te envío el comprobante.`);
  return `<div class="gate"><div class="gate-card" style="text-align:center"><div style="width:54px;margin:0 auto 10px">${VB_LOGO()}</div><h1 style="font-size:20px">Pago a Vincular Business</h1>${quien ? `<p class="muted">${esc(quien)}</p>` : ""}
    ${monto ? `<div class="num" style="font-size:34px;font-weight:800;margin:14px 0 6px">${fmt.money(monto, !Number.isInteger(monto))}</div>` : ""}
    ${window.FB === null && !q?.alias ? `<p class="muted" style="margin:14px 0">No pudimos cargar los datos. Revisá tu conexión o pedilos por WhatsApp.</p>` : !listo ? '<div class="spin" style="margin:24px auto"></div>' : !q?.alias ? `<p class="muted" style="margin:14px 0">Pedinos los datos de pago por WhatsApp.</p>`
      : `${filaDato("Alias", q.alias, q.alias)}${monto ? filaDato("Importe", fmt.money(monto, !Number.isInteger(monto)), String(monto).replace(".", ",")) : ""}${q.billetera ? filaDato("Billetera", q.billetera) : ""}${q.titular ? filaDato("Titular", q.titular) : ""}
        ${q.link ? `<a class="btn primary block" style="margin-top:14px" target="_blank" rel="noopener noreferrer" href="${esc(q.link)}">Pagar con un toque</a>` : ""}
        ${q.qr ? `<p class="small muted" style="margin:16px 0 8px">O escaneá este QR desde tu billetera:</p><img alt="QR para pagar" src="${esc(q.qr)}" style="width:220px;max-width:100%;border-radius:12px;background:#fff">` : `<p class="small muted" style="margin:14px 0 0">Copiá el alias, abrí tu banco o billetera y elegí «Transferir». Antes de confirmar, fijate que el titular sea el de arriba.</p>`}`}
    <a class="btn wa block" style="margin-top:14px" target="_blank" rel="noopener" href="${esc(wa)}">${icon("wa")}Ya pagué: enviar comprobante</a></div></div>`;
}

/* Imagen elegida → JPG liviano; un PDF pasa como está */
async function achicar(file, max, calidad = .8) {
  if (!/^image\//.test(file.type)) { if (file.type !== "application/pdf") throw new Error("Elegí una foto o un PDF"); if (file.size > 3e6) throw new Error("El PDF supera los 3 MB"); return file; }
  const url = URL.createObjectURL(file);
  try {
    const im = await new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ko(new Error("No se pudo leer esa imagen: probá con una captura")); i.src = url; });
    const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)), cv = document.createElement("canvas"); cv.width = Math.max(1, Math.round(im.naturalWidth * k)); cv.height = Math.max(1, Math.round(im.naturalHeight * k));
    const g = cv.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(im, 0, 0, cv.width, cv.height);
    return await new Promise((ok, ko) => cv.toBlob((b) => b ? ok(b) : ko(new Error("No se pudo leer esa imagen")), "image/jpeg", calidad));
  } finally { URL.revokeObjectURL(url); }
}
const comoTexto = (blob) => new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => ko(r.error); r.readAsDataURL(blob); });
async function guardarComprobante(intId, file) {
  const b = await achicar(file, 1400), key = "pago-" + intId; await Files.put(key, b);
  db.update("interactions", intId, { adjunto: key }, { silent: true }); return key;
}

/* Recibo como imagen, para mandarlo adjunto */
function reciboCanvas(id) {
  const d = db.get("documents", id), pagos = S.movements.filter((m) => m.documentId === d.id && !m.reversesId), W = 720, P = 48;
  const filas = [["Fecha", fmt.dt(d.issuedAt)], ["Cliente", d.customerName], ...d.items.map((i) => ["Concepto", i.desc + (i.qty > 1 ? ` × ${i.qty}` : "")]), ["Medio de pago", [...new Set(pagos.map((m) => METHODS[m.method]))].join(" y ") || "—"]];
  const cv = document.createElement("canvas"), g = cv.getContext("2d"), F = (p, w = 400) => { g.font = `${w} ${p}px "Segoe UI",Roboto,Arial,sans-serif`; };
  const partir = (t, ancho) => { const L = [""]; for (const w of String(t ?? "").split(/\s+/)) { const x = (L[L.length - 1] + " " + w).trim(); if (g.measureText(x).width > ancho && L[L.length - 1]) L.push(w); else L[L.length - 1] = x; } return L; };
  F(26, 600); const R = filas.map(([k, v]) => [k, partir(v, W - 2 * P - 210)]), alto = 470 + R.reduce((a, [, l]) => a + l.length * 34 + 18, 0) + (d.status === "voided" ? 60 : 0);
  cv.width = W; cv.height = alto; g.fillStyle = "#fff"; g.fillRect(0, 0, W, alto); g.fillStyle = "#0b0b0c"; g.fillRect(0, 0, W, 130); g.fillStyle = "#FF7A1A"; g.fillRect(0, 130, W, 6);
  g.fillStyle = "#fff"; F(34, 800); g.fillText(vbEmpresa(), P, 62); g.fillStyle = "#c9ced6"; F(20); g.fillText(`${VB_WEB} · WhatsApp ${DEV.wa}`, P, 98);
  let y = 192; g.fillStyle = "#111214"; F(32, 800); g.fillText(docLabel(d), P, y); y += 14;
  if (d.status === "voided") { y += 44; g.fillStyle = "#b42318"; F(30, 800); g.fillText("ANULADO", P, y); }
  for (const [k, L] of R) { y += 18; g.fillStyle = "#6b717c"; F(22); g.fillText(k, P, y + 28); g.fillStyle = "#111214"; F(26, 600); for (const l of L) { y += 34; g.fillText(l, P + 210, y - 6); } }
  y += 34; g.fillStyle = "#e3e3de"; g.fillRect(P, y, W - 2 * P, 2); y += 58; g.fillStyle = "#111214"; F(28, 700); g.fillText("Total pagado", P, y); F(40, 800); g.textAlign = "right"; g.fillText(fmt.money(d.total, true), W - P, y + 2); g.textAlign = "left";
  g.fillStyle = "#6b717c"; F(20); g.fillText(d.cae ? "CAE " + d.cae : "Comprobante interno. No reemplaza a la factura.", P, y + 58); g.fillStyle = "#C2410C"; F(24, 700); g.fillText("¡Gracias por elegirnos!", P, y + 96);
  return cv;
}
async function enviarRecibo(id) {
  const d = db.get("documents", id), blob = await new Promise((ok) => reciboCanvas(id).toBlob(ok, "image/png")), nombre = docLabel(d).replace(/[^\wáéíóúñ-]+/gi, "-") + ".png", file = new File([blob], nombre, { type: "image/png" });
  if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title: docLabel(d), text: `${docLabel(d)} · ${fmt.money(d.total, true)} · ¡Gracias!` }); audit("SHARE", "documents", id, null, { label: docLabel(d) }); save(); return; } catch (e) { if (e.name === "AbortError") return; } }
  const a = document.createElement("a"), u = URL.createObjectURL(blob); a.href = u; a.download = nombre; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 2000);
  toast("Se descargó la imagen del recibo: adjuntala en el chat");
}

/* Plan FREE: sin precio ni vencimiento en el formulario */
function subFormFree() {
  const sel = $("#modal-form [name=planId]"); if (!sel) return;
  const pinta = () => { const free = db.get("plans", sel.value)?.code === "FREE", v = $("#modal-form [name=vence]"), p = $("#modal-form [name=precio]");
    v.closest(".field").hidden = p.closest(".field").hidden = free; if (free) p.value = v.value = ""; else if (!v.value) v.value = sumarMeses(todayISO(), 1);
    $("#sub-nota").textContent = free ? "El plan FREE es gratis para siempre: no lleva precio ni vencimiento." : $("#sub-nota").dataset.t; };
  sel.addEventListener("change", pinta); if (db.get("plans", sel.value)?.code === "FREE") pinta();
}

Object.assign(A, {
  "cobro-datos": (el) => { need("billing.manage"); const q = S.settings.cobro || {}, volver = el?.dataset?.id;
    openModal("Datos de cobro", `<p class="small muted mb">Van en los mensajes de cobro, en el enlace de pago y en el portal de tus clientes. Los ve cualquiera que tenga el enlace.</p><div class="fgrid">
      ${field("Alias *", `<input class="in" name="alias" autocapitalize="none" autocomplete="off" value="${esc(q.alias)}">`)}${field("Billetera o banco", `<input class="in" name="billetera" value="${esc(q.billetera)}">`)}
      ${field("Titular *", `<input class="in" name="titular" value="${esc(q.titular)}">`, "Como figura al transferir.", "full")}
      ${field("Enlace de pago (opcional)", `<input class="in" name="link" type="url" placeholder="https://" value="${esc(q.link)}">`, "Si tu billetera te da un link para cobrar, pegalo acá.", "full")}
      ${field("QR de tu billetera (opcional)", `<input class="in" type="file" name="qr" accept="image/*">`, q.qr ? "Ya hay uno cargado. Elegí otro para cambiarlo." : "Subí la captura del QR de cobro que te da tu billetera.", "full")}
      ${q.qr ? '<label class="row small full"><input type="checkbox" name="sinqr"> Quitar el QR cargado</label>' : ""}</div>`, { submit: (f) => { need("billing.manage"); const d = formData(f), alias = d.alias.trim(), link = d.link.trim();
        if (!/^[a-z0-9.-]{6,20}$/i.test(alias)) throw new Error("Revisá el alias: de 6 a 20 letras, números, puntos o guiones"); if (d.titular.trim().length < 3) throw new Error("Escribí el titular"); if (link && !/^https:\/\/[^\s"'<>]+$/.test(link)) throw new Error("El enlace tiene que empezar con https://");
        const antes = S.settings.cobro || {}, nuevo = { alias, billetera: d.billetera.trim(), titular: d.titular.trim(), link, qr: d.sinqr ? "" : antes.qr || "" }, sin = ({ qr, ...x }) => ({ ...x, qr: qr ? "cargado" : "" });
        S.settings.cobro = nuevo; audit("UPDATE", "settings", "cobro", sin(antes), sin(nuevo)); save();
        if (d.qr?.size) achicar(d.qr, 520, .85).then(comoTexto).then((t) => { if (t.length > 3e5) throw new Error("Esa imagen es muy pesada"); S.settings.cobro = { ...S.settings.cobro, qr: t }; save(); render(); toast("QR cargado"); }).catch((e) => toast(e.message, "err"));
        if (volver) setTimeout(() => A["sub-cobro"]({ dataset: { id: volver } }), 40); return "Datos de cobro guardados"; } }); },
  "sub-cobro": (el) => { need("billing.manage"); const s = db.get("subscriptions", el.dataset.id); if (!s || esFree(s)) return toast("El plan FREE no se cobra", "warn"); if (!datosCobro().alias) { toast("Primero cargá tu alias y titular", "warn"); return A["cobro-datos"]({ dataset: { id: s.id } }); }
    const c = db.get("clients", s.clientId), t0 = tipoCobro(s), m0 = subPrice(s);
    openModal(`Cobrar · ${esc(nombreDe(c))}`, `<div class="fgrid">${field("Qué le cobrás", `<select class="in" name="tipo">${opts([["alta", "Activación del sistema"], ["mensual", "Abono mensual"]], t0)}</select>`)}${field("Importe", `<input class="in num" type="number" min="1" step="0.01" name="monto" value="${m0 || ""}">`)}
      ${field("Mensaje", `<textarea class="in" name="texto" rows="12">${esc(mensajeCobro(s, t0, m0))}</textarea>`, "Podés corregirlo antes de enviarlo. Si cambiás el importe, se arma de nuevo.", "full")}</div>${telWa(c.phone) ? "" : '<p class="small t-warn">Este cliente no tiene teléfono cargado: WhatsApp te va a pedir que elijas el chat.</p>'}`,
      { wide: true, footer: `<div class="modal-f" style="flex-wrap:wrap">${btn("Ver QR", "cobro-qr", { data: { id: s.id } })}${btn("Copiar", "cobro-copiar")}${btn(icon("wa") + "Enviar por WhatsApp", "cobro-wa", { tone: "wa", data: { id: s.id } })}</div>` });
    const f = $("#modal-form"), arma = () => { const m = Number(f.monto.value); if (m > 0) f.texto.value = mensajeCobro(s, f.tipo.value, r2(m)); }; f.tipo.onchange = arma; f.monto.oninput = arma; },
  "cobro-wa": (el) => { const f = $("#modal-form"), s = db.get("subscriptions", el.dataset.id), c = db.get("clients", s.clientId), m = Number(f.monto.value), texto = f.texto.value.trim(); if (!(m > 0)) return toast("Poné el importe", "err"); if (!texto) return toast("El mensaje está vacío", "err");
    window.open(waLink(telWa(c.phone), texto), "_blank", "noopener"); 
    run(() => { need("billing.manage"); db.update("subscriptions", s.id, { avisado: { at: nowISO(), vence: s.vence || null } }, { silent: true }); db.insert("interactions", { clientId: c.id, userId: currentUser().id, kind: "note", subject: `Cobro preparado por WhatsApp · ${fmt.money(r2(m))}`, body: f.tipo.value === "alta" ? "Activación del sistema" : "Abono mensual", at: nowISO() }); closeModal(); }, "Se abrió WhatsApp con el mensaje listo: tocá enviar"); },
  "cobro-copiar": async () => { const x = $("#modal-form [name=texto]"); try { await navigator.clipboard.writeText(x.value); toast("Mensaje copiado"); } catch { x.select(); toast("Copialo desde el cuadro", "warn"); } },
  "cobro-qr": (el) => { const s = db.get("subscriptions", el.dataset.id), c = db.get("clients", s.clientId), m = Number($("#modal-form [name=monto]")?.value) || subPrice(s), u = linkPago(c, m), q = datosCobro();
    openModal("QR de pago", `<div style="text-align:center"><b>${esc(nombreDe(c))}</b><div class="num" style="font-size:28px;font-weight:800;margin:4px 0 12px">${fmt.money(m)}</div>${qrSvg(u, 230)}<p class="small muted" style="margin-top:12px">Se escanea con la cámara del celular: abre la página con el importe y el alias <b>${esc(q.alias)}</b> para copiar.</p></div>`, { footer: `<div class="modal-f" style="flex-wrap:wrap">${btn("Volver", "sub-cobro", { tone: "ghost", data: { id: s.id } })}<a class="btn outline" target="_blank" rel="noopener" href="${esc(u)}">Abrir la página</a>${btn("Imprimir", "cobro-qr-imp", { tone: "primary", ic: "print", data: { id: s.id, m } })}</div>` }); },
  "cobro-qr-imp": (el) => { const s = db.get("subscriptions", el.dataset.id), c = db.get("clients", s.clientId), m = Number(el.dataset.m), q = datosCobro();
    vbAbrir("QR de pago · " + nombreDe(c), `<div class="tk"><div class="marca">${VB_LOGO()}<div><b>${esc(vbEmpresa())}</b><span>${VB_WEB}</span></div></div><hr><div class="c"><b>${esc(nombreDe(c))}</b><br><span style="font-size:20px;font-weight:800">${fmt.money(m)}</span><br>${qrSvg(linkPago(c, m), 210)}<br>Escaneá para ver los datos de pago</div><hr><table><tr><td>Alias</td><td class="r"><b>${esc(q.alias)}</b></td></tr>${q.billetera ? `<tr><td>Billetera</td><td class="r">${esc(q.billetera)}</td></tr>` : ""}</table><div class="c">Titular: ${esc(q.titular)}</div></div>`, { ancho: 480, papel: true }); },
  "pg-copiar": async (el) => { try { await navigator.clipboard.writeText(el.dataset.v); el.textContent = "Copiado"; setTimeout(() => { el.textContent = "Copiar"; }, 1800); } catch { toast("Mantené apretado el dato para copiarlo", "warn"); } },
  "recibo-enviar": (el) => run(() => enviarRecibo(el.dataset.id)),
  "adj-ver": async (el) => { const w = window.open("", "_blank"); try { const b = await Files.get(el.dataset.id); if (!b) throw new Error("No se encontró el comprobante"); const u = URL.createObjectURL(b); if (w) w.location = u; else openModal("Comprobante", `<img alt="Comprobante" src="${u}" style="max-width:100%">`); } catch (e) { w?.close(); toast(e.message, "err"); } },
});
PREVIEW_OK.add("pg-copiar");
</script>
