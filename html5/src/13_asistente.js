<script>
/* ════════════════════ ASISTENTE POR TEXTO Y VOZ ════════════════════
   Mismo criterio que el del Sistema Vincular Business: entiende frases con reglas propias (sin inteligencia externa ni costo),
   respeta los permisos de quien lo usa y no ejecuta nada crítico: para cobrar, anular o borrar abre la pantalla y confirma la persona.
   El micrófono se enciende sólo al tocarlo; el audio no se guarda en el portal. */
const AS = { open: false, log: [], oye: false, rec: null, opc: null, uid: null };
const asFold = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[¿?¡!.,;:()"«»]/g, " ").replace(/\s+/g, " ").trim();
const asLee = () => MENU.leer("voz", false);
const asSR = () => window.SpeechRecognition || window.webkitSpeechRecognition;
const asBt = (t, act, data = {}) => ({ t, act, data }), asIr = (t, href) => ({ t, href });
const plur = (n, a, b) => `${n} ${n === 1 ? a : b}`;

/* Busca clientes por nombre; nunca inventa coincidencias */
function asClientes(q) {
  const T = asFold(q).split(" ").filter((w) => w && !["de", "del", "la", "el", "los", "las", "a", "al", "para", "por", "cliente", "favor"].includes(w)); if (!T.length) return [];
  const hay = (c) => asFold([c.tradeName, c.legalName, c.industry].join(" ")), L = S.clients.filter((c) => T.every((w) => hay(c).includes(w))), ex = L.filter((c) => asFold(nombreDe(c)) === T.join(" "));
  return ex.length ? ex : L;
}
function asCon(q, fn) {
  const L = asClientes(q); if (!L.length) return { m: `No encontré ningún cliente que se llame «${q.trim()}».`, b: [asIr("Ver clientes", "#/clientes")] };
  if (L.length === 1) return fn(L[0]);
  AS.opc = { L: L.slice(0, 6), fn }; return { m: "Encontré varios. ¿Cuál? Decime el número:\n" + AS.opc.L.map((c, i) => `${i + 1}. ${nombreDe(c)}`).join("\n") };
}
const asLista = (L, f, max = 8) => L.slice(0, max).map((x) => "• " + f(x)).join("\n") + (L.length > max ? `\n… y ${L.length - max} más.` : "");
const asSis = (r) => `${r.publicName || r.name}: ${HEALTH[info(r).status][1].toLowerCase()}`;

/* [permiso, frase, respuesta, ejemplo] — se prueba en orden */
const AS_EQUIPO = [
  [null, /\b(borra|borrar|elimina|eliminar|anula|anular|suspende|suspender|da de baja|dar de baja|cerra la caja|cerrar la caja|cambia\w* (el |los )?(permiso|rol|clave|contrasena))\b/, () => ({ m: "Eso no lo hago por texto ni por voz, para que no pase por error. Hacelo en pantalla, que pide confirmación.", b: [asIr("Clientes", "#/clientes"), asIr("Caja", "#/caja")] })],
  ["billing.manage", /^(?:registra(?:r|me)?|carga(?:r|me)?|anota(?:r|me)?|cobra(?:r|le)?)(?: (?:el|un|una))?(?: (?:pago|cobro))?(?: (?:de|del|a|al) (.+))?$/, (x) => x[1] ? asCon(x[1], (c) => { const s = activeSub(c.id); return s ? { m: `Te abrí el cobro de ${nombreDe(c)}. Revisá el importe y confirmalo vos.`, hace: () => A["sub-pago"]({ dataset: { id: s.id } }) } : { m: `${nombreDe(c)} no tiene un plan cargado.`, b: [asIr("Abrir ficha", "#/cliente?id=" + c.id)] }; }) : { m: "Elegí el cliente y confirmá el importe.", hace: () => A.cobrar() }, "registrar pago de SebaChavez"],
  ["crm.write", /^(?:nuevo|agrega(?:r|me)?(?: un)?(?: nuevo)?|carga(?:r|me)?(?: un)?(?: nuevo)?|crea(?:r|me)?(?: un)?(?: nuevo)?) cliente$/, () => ({ m: "Te abrí el formulario de cliente nuevo.", hace: () => A["client-new"]() }), "nuevo cliente"],
  ["tickets.manage", /^(?:nuevo|abri(?:r)?|crea(?:r)?|carga(?:r)?)(?: un)?(?: nuevo)? (?:ticket|pedido)$/, () => ({ m: "Te abrí el ticket nuevo.", hace: () => A["tk-new"]() }), "nuevo ticket"],
  ["crm.read", /\b(?:imprimi|imprimir|imprimime|mostrame|ver)\b.*\b(?:recibo|comprobante|factura)s?(?: (?:de|del|a) (.+))?$/, (x) => { const r = (d, n) => d ? { m: `${docLabel(d)} de ${d.customerName}, por ${fmt.money(d.total, true)}.`, b: [asBt("Imprimir", "doc-print", { id: d.id }), ...(waRecibo(d.id, true) ? [asBt("Enviar por WhatsApp", "doc-wa", { id: d.id })] : [])] } : { m: `${n} todavía no tiene recibos.`, b: [asIr("Ver recibos", "#/recibos")] }; const ult = (f) => [...S.documents].filter(f).sort((a, b) => b.issuedAt.localeCompare(a.issuedAt))[0]; return x[1] ? asCon(x[1], (c) => r(ult((d) => d.clientId === c.id), nombreDe(c))) : r(ult(() => true), "El portal"); }, "imprimir el último recibo"],
  ["crm.read", /\b(?:quien(?:es)?|que clientes?|cuales?)\b.*\b(?:deb\w+|vencid\w+|atrasad\w+|no pag\w+)|^(?:vencidos|deudores|morosos)$/, () => { const L = S.clients.filter((c) => c.status === "active" && ["vencida", "gracia"].includes(subEstado(activeSub(c.id)).k)); return { m: L.length ? `${plur(L.length, "cliente tiene", "clientes tienen")} el plan vencido:\n${asLista(L, (c) => `${nombreDe(c)}, venció ${enDias(subEstado(activeSub(c.id)).dias)}, ${fmt.money(subPrice(activeSub(c.id)))}`)}` : "No hay ningún plan vencido.", b: [asIr("Vencimientos y cobros", "#/cobros")] }; }, "quién debe"],
  ["crm.read", /\b(?:vence|vencen|vencimientos?|por vencer)\b(?!.* (?:de|del) \w)/, () => { const L = S.clients.filter((c) => c.status === "active" && subEstado(activeSub(c.id)).k === "porvencer"); return { m: L.length ? `En los próximos 10 días:\n${asLista(L, (c) => `${nombreDe(c)}, ${enDias(subEstado(activeSub(c.id)).dias)}`)}` : "No vence ningún plan en los próximos 10 días.", b: [asIr("Vencimientos y cobros", "#/cobros")] }; }, "qué vence esta semana"],
  ["crm.read", /\b(?:pagos? (?:para|por|a|sin) confirmar|quien aviso|avisaron (?:un )?pago)\b/, () => { const L = S.clients.filter((c) => pagoInformado(c.id)); return { m: L.length ? `Avisaron un pago:\n${asLista(L, nombreDe)}` : "No hay pagos para confirmar.", b: [asIr("Vencimientos y cobros", "#/cobros")] }; }],
  ["crm.read", /\b(?:cuanto (?:factur|cobr|entr|gan)\w*|abonos?|ingresos? (?:por|del) mes)\b/, () => { const k = kpis(); return { m: `Los planes activos suman ${fmt.money(k.mrr)} por mes. En ${fmt.date(todayISO()).slice(3)} emitiste comprobantes por ${fmt.money(k.sales)}.` }; }, "cuánto facturo por mes"],
  ["crm.read", /\b(?:gratis|(?:plan|usan|tienen) free|free)\b/, () => { const L = S.clients.filter((c) => esFree(activeSub(c.id))); return { m: L.length ? `Con el plan FREE:\n${asLista(L, nombreDe)}` : "Todavía no hay clientes con el plan FREE.", b: [asIr("Planes y ventas", "#/crm")] }; }],
  ["crm.read", /\bcuantos clientes\b/, () => ({ m: `Tenés ${plur(kpis().activeClients, "cliente activo", "clientes activos")}.`, b: [asIr("Ver clientes", "#/clientes")] })],
  ["tickets.read", /\b(?:tickets?|pedidos? de (?:ayuda|soporte)|reclamos)\b/, () => { const L = S.tickets.filter((t) => ["open", "in_progress"].includes(t.status)); return { m: L.length ? `Hay ${plur(L.length, "ticket abierto", "tickets abiertos")}:\n${asLista(L, (t) => `${clientName(t.clientId)}: ${t.subject}`, 6)}` : "No hay tickets abiertos.", b: [asIr("Ir a Soporte", "#/soporte")] }; }, "tickets abiertos"],
  ["monitor.read", /^(?:como (?:esta|anda|funciona)|funciona|anda)(?: bien)?(?: el sistema)? (?:de |del )?(?!los sistemas|todo|todos)(.+)$/, (x) => asCon(x[1], (c) => { const R = S.resources.filter((r) => r.active && r.clientId === c.id), h = salud(c.id); return { m: `${nombreDe(c)}\n${R.length ? asLista(R, asSis) : "• Sin sistemas cargados"}\n${h.motivos.length ? asLista(h.motivos, (m) => m) : "• Sin problemas"}`, b: can("crm.read") ? [asIr("Abrir ficha", "#/cliente?id=" + c.id)] : [] }; }), "cómo está Cannabismatica"],
  ["monitor.read", /\b(?:sistemas?|caid[oa]s?|funciona(?:n)?|anda(?:n)? todo|servidores?)\b/, () => { const k = kpis(), L = S.resources.filter((r) => r.active && info(r).status === "down"); return { m: L.length ? `${k.resOk} de ${k.resTotal} sistemas funcionan. Sin funcionar:\n${asLista(L, (r) => `${r.publicName || r.name}${r.clientId ? ", de " + clientName(r.clientId) : ""}`)}` : k.resOk ? `Funcionan ${k.resOk} de ${k.resTotal} sistemas. No hay caídas.` : "Todavía no tengo datos de los sistemas.", b: [asIr("Ver sistemas", "#/monitor")] }; }, "qué sistemas están caídos"],
  [null, /\b(?:pendientes?|que (?:tengo|hay) (?:para|que) (?:hacer|resolver|ver)|novedades|resumen de hoy)\b/, () => { const L = pendientes(); return { m: L.length ? `Tenés ${plur(L.length, "tema", "temas")} para ver:\n${asLista(L, (p) => `${p.t}. ${p.d}`, 6)}` : "No tenés nada pendiente." }; }, "qué tengo pendiente"],
  ["crm.read", /^(?:whatsapp|escribi(?:le|r|rle)?|manda(?:le|r)?(?: un)?(?: whatsapp| mensaje)?)(?: a| al)? (.+)$/, (x) => asCon(x[1], (c) => telWa(c.phone) ? { m: `Te dejé el mensaje listo para ${nombreDe(c)}. Lo mandás vos desde WhatsApp.`, b: [asIr("Abrir WhatsApp", waLink(telWa(c.phone), textoAviso(c, activeSub(c.id))))] } : { m: `${nombreDe(c)} no tiene teléfono cargado.`, b: [asIr("Abrir ficha", "#/cliente?id=" + c.id)] }), "escribile a SebaChavez"],
  ["crm.read", /^(?:(?:abri(?:r|me)?|busca(?:r|me)?|mostra(?:r|me)?|ver) )?(?:a |al )?(?:la )?(?:ficha|cliente)(?: de| del)? (.+)$/, (x) => asCon(x[1], (c) => ({ m: `Te abrí la ficha de ${nombreDe(c)}.`, ir: "#/cliente?id=" + c.id })), "ficha de Bacano"],
];
const asSub = () => activeSub(currentUser().clientId);
const AS_CLIENTE = [
  [null, /\b(?:funciona|anda|estado|caido|sistema)\b(?!.*\bno\b)/, () => { const c = db.get("clients", currentUser().clientId), R = S.resources.filter((r) => r.active && r.clientId === c.id); return { m: R.length ? asLista(R, asSis) : "Todavía no hay datos de tu sistema.", b: [...(c.web ? [asIr("Abrir mi sistema", c.web)] : []), asBt("Ver detalle", "ptab", { id: "sistema" })] }; }, "cómo está mi sistema"],
  [null, /\b(?:vence|vencimiento|cuanto (?:pago|sale|cuesta|debo)|mi plan|abono)\b/, () => { const s = asSub(), e = subEstado(s); return { m: esFree(s) ? "Tenés el plan FREE: no pagás nada y no vence." : s ? `Tenés el plan ${planOf(s)?.name}, ${fmt.money(subPrice(s))} por mes.${s.vence ? ` ${e.dias < 0 ? "Venció" : "Vence"} el ${fmt.date(s.vence)}, ${enDias(e.dias)}.` : ""}` : "Todavía no hay un plan cargado.", b: [asBt("Ver pagos", "ptab", { id: "pagos" })] }; }, "cuándo vence mi plan"],
  [null, /\b(?:planes|cambiar de plan|mejorar (?:mi |el )?plan)\b/, () => ({ m: "Te muestro los planes.", hace: () => A.ptab({ dataset: { id: "plan" } }) }), "qué planes hay"],
  [null, /\b(?:pague|avisar (?:un )?pago|ya pague|transferi)\b/, () => ({ m: "Completá los datos y tocá «Avisar pago».", hace: () => A["portal-pago"]() }), "ya pagué"],
  [null, /\b(?:recibos?|facturas?|comprobantes?)\b/, () => { const d = S.documents.filter((d) => d.type !== "ticket").sort((a, b) => b.issuedAt.localeCompare(a.issuedAt))[0]; return d ? { m: `Tu último comprobante es ${docLabel(d)}, por ${fmt.money(d.total, true)}.`, b: [asBt("Imprimir", "doc-print", { id: d.id }), asBt("Ver todos", "ptab", { id: "pagos" })] } : { m: "Todavía no tenés comprobantes." }; }, "mi último recibo"],
  [null, /\b(?:ayuda|problema|no (?:funciona|anda|puedo|me deja)|error|soporte|reclamo)\b/, (x, txt) => ({ m: "Te abrí el pedido de ayuda con lo que me contaste. Completalo y tocá «Enviar pedido».", hace: () => { A["portal-ayuda"](); const f = $("#portal-ticket"); if (f?.description && !/^(ayuda|soporte)$/i.test(txt.trim())) f.description.value = txt; } }), "no puedo imprimir tickets"],
  [null, /\b(?:whatsapp|hablar|persona|llamar|telefono|contacto)\b/, () => ({ m: `Podés escribirnos al ${DEV.wa}.`, b: [asIr("Abrir WhatsApp", waVB("Hola, soy de " + clientName(currentUser().clientId) + " y necesito ayuda."))] }), "hablar con una persona"],
];
function asResponder(raw) {
  const t = asFold(raw).replace(/^(?:hola|che|por favor|oye|asistente|vincular)\s+/, "").replace(/\s+(?:por favor|gracias)$/, ""), cli = isPortalUser(), R = (cli ? AS_CLIENTE : AS_EQUIPO);
  if (AS.opc) { const o = AS.opc, n = +t || ["uno", "dos", "tres", "cuatro", "cinco", "seis"].indexOf(t.replace(/^el /, "")) + 1; AS.opc = null; if (o.L[n - 1]) return o.fn(o.L[n - 1]); }
  if (/^(ayuda|que podes hacer|que sabes hacer|que puedo (?:decir|preguntar|pedir)(?:te)?|comandos)$/.test(t) && !(cli && t === "ayuda")) return { m: "Podés pedirme, escribiendo o hablando:\n" + R.filter((r) => r[3] && (!r[0] || can(r[0]))).map((r) => "• " + r[3]).join("\n") + (cli ? "" : "\n• ir a contratos") };
  if (/^(hola|buen dia|buenos dias|buenas|buenas tardes|buenas noches)$/.test(asFold(raw))) return { m: "¡Hola! ¿Qué necesitás?" };
  if (/^(gracias|genial|perfecto|listo)$/.test(asFold(raw))) return { m: "¡De nada!" };
  const m = t.match(/^(?:llevame|ir|anda|vamos|abri(?:r|me)?|mostra(?:r|me)?|ver)(?: a| al)?(?: la| el| los| las)?(?: pantalla(?: de)?| seccion(?: de)?)? (.+)$/), w = asFold(m ? m[1] : t), igual = (l) => { l = asFold(l); return l === w || (m && (l.includes(w) || w.includes(l))); };
  if (cli) { const p = PTABS.find((p) => igual(p[1])); if (p) return { m: `Listo, estás en ${p[1]}.`, hace: () => A.ptab({ dataset: { id: p[0] } }) }; }
  else { const r = ROUTES.find((r) => !r.oculta && (!r.perm || can(r.perm)) && igual(r.label)); if (r) return { m: `Listo, estás en ${r.label}.`, ir: "#/" + r.id }; }
  if (/\b(?:tema|modo) (?:claro|oscuro)\b/.test(t)) return /claro/.test(t) === themeIsLight() ? { m: "Ya está así." } : { m: "Cambié el tema.", hace: () => A.theme() };
  for (const [p, re, fn] of R) { const x = t.match(re); if (!x) continue; if (p && !can(p)) return { m: "Tu usuario no tiene permiso para ver eso." }; return fn(x, raw); }
  if (!cli && can("crm.read") && t.length > 2) { const L = asClientes(t); if (L.length === 1) return { m: `${nombreDe(L[0])}. ${salud(L[0].id).motivos.join(". ") || "Sin problemas"}.`, b: [asIr("Abrir ficha", "#/cliente?id=" + L[0].id)] }; }
  return { m: "No entendí eso, así que no hice nada. Decime «qué podés hacer» y te muestro ejemplos." };
}
function asDecir(t) { try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t.replace(/[•\n]+/g, ". ").slice(0, 600)); u.lang = "es-AR"; speechSynthesis.speak(u); } catch { } }
function asPedir(raw, voz = false) {
  raw = String(raw || "").trim().slice(0, 200); if (!raw || !currentUser()) return; AS.log.push({ u: 1, m: raw }); let r;
  try { r = asResponder(raw); } catch (e) { console.error(e); r = { m: "No pude hacerlo. No se cambió nada." }; }
  AS.log.push({ m: r.m, b: r.b }); AS.log = AS.log.slice(-40); if (voz || asLee()) asDecir(r.m);
  if (r.ir || r.hace) { if (innerWidth <= 860 || r.hace) AS.open = false; if (r.ir) location.hash = r.ir; if (r.hace) { try { r.hace(); } catch (e) { toast(e.message, "err"); } } if (!AS.open) toast(r.m); }
  asPintar();
}
function asOir() {
  if (AS.oye) { try { AS.rec.stop(); } catch { } return; }
  const SR = asSR(); if (!SR) return;
  const falla = (m) => { AS.oye = false; AS.log.push({ m }); asPintar(); };
  try { speechSynthesis?.cancel(); } catch { }
  try {
    const r = AS.rec = new SR(); r.lang = "es-AR"; r.interimResults = false; r.maxAlternatives = 1;
    r.onresult = (e) => { AS.oye = false; asPedir(e.results[0]?.[0]?.transcript, true); };
    r.onerror = (e) => { if (e.error === "aborted") return; falla({ "not-allowed": "El micrófono está bloqueado. Habilitalo en los permisos del navegador, o escribime.", "service-not-allowed": "Este navegador no permite usar la voz. Podés escribirme.", "no-speech": "No escuché nada. Tocá el micrófono y probá de nuevo.", "audio-capture": "No encontré un micrófono en este equipo.", network: "Para usar la voz hace falta internet. Podés escribirme." }[e.error] || "No pude escuchar. Podés escribirme."); };
    r.onend = () => { if (AS.oye) { AS.oye = false; asPintar(); } }; AS.oye = true; asPintar(); r.start();
  } catch { falla("No pude encender el micrófono. Podés escribirme."); }
}
function asPintar() {
  let d = $("#as-dock"); const u = currentUser(), ver = AS.open && u && !UI.preview && route() !== "contacto";
  if (AS.uid !== (u?.id ?? null)) { AS.uid = u?.id ?? null; AS.log = []; AS.opc = null; if (!u) AS.open = false; }
  $("#as-open")?.classList.toggle("on", !!ver); if (!ver) { d?.remove(); if (AS.oye) { AS.oye = false; try { AS.rec.abort(); } catch { } } return; }
  const antes = $("#as-i"), txt = antes?.value || "", foco = document.activeElement === antes;
  if (!d) { d = document.createElement("section"); d.id = "as-dock"; d.setAttribute("role", "dialog"); d.setAttribute("aria-label", "Asistente"); document.body.append(d); }
  const sug = (isPortalUser() ? AS_CLIENTE : AS_EQUIPO).filter((r) => r[3] && (!r[0] || can(r[0])) && !/ (de|a) [A-Z]/.test(r[3])).slice(0, 4), lee = asLee();
  d.innerHTML = `<div class="as-h">${fe("✨")}<b>Asistente</b><span class="chip ${AS.oye ? "crit" : "ok"}" role="status">${AS.oye ? "Escuchando…" : "Listo"}</span>
      <button type="button" data-act="as-leer" aria-pressed="${lee}" aria-label="${lee ? "Dejar de leer las respuestas" : "Leer las respuestas en voz alta"}" title="${lee ? "Lee las respuestas" : "No lee las respuestas"}">${fe(lee ? "🔊" : "🔇")}</button><button type="button" data-act="as-abrir" aria-label="Cerrar asistente">${icon("x")}</button></div>
    <div class="as-log" id="as-log" aria-live="polite">${AS.log.length ? AS.log.map((m) => `<div class="as-m ${m.u ? "u" : "a"}">${esc(m.m)}${m.b?.length ? `<div>${m.b.map((b) => b.href ? `<a class="btn sm outline" href="${esc(b.href)}" ${/^http/.test(b.href) ? 'target="_blank" rel="noopener"' : 'data-act="as-ir"'}>${esc(b.t)}</a>` : btn(esc(b.t), b.act, { sm: true, data: b.data })).join("")}</div>` : ""}</div>`).join("") : `<div class="as-m a">¡Hola! ${asSR() ? "Escribime o tocá el micrófono y hablame." : "Escribime lo que necesitás."}</div>`}</div>
    ${AS.log.length ? "" : `<div class="as-sug">${sug.map((r) => `<button type="button" data-act="as-sug">${esc(r[3])}</button>`).join("")}</div>`}
    <form class="as-in" id="as-form"><input class="in" id="as-i" aria-label="Escribí tu pedido" placeholder="Escribí o hablá…" autocomplete="off" maxlength="200">${asSR() ? `<button type="button" class="${AS.oye ? "oye" : ""}" data-act="as-oir" aria-pressed="${AS.oye}" aria-label="${AS.oye ? "Detener el micrófono" : "Hablar"}">${fe("🎙")}</button>` : ""}<button type="submit" class="env" aria-label="Enviar">${icon("send")}</button></form>
    <p class="as-p">${asSR() ? "El micrófono se enciende sólo cuando lo tocás. La voz la interpreta el servicio de tu navegador." : "Este navegador no tiene reconocimiento de voz. En Chrome sí funciona."}</p>`;
  const i = $("#as-i"); i.value = txt; if (foco || (!antes && innerWidth > 860)) i.focus({ preventScroll: true }); const l = $("#as-log"); l.scrollTop = l.scrollHeight;
}
Object.assign(A, {
  "as-abrir": () => { AS.open = !AS.open; asPintar(); if (!AS.open) { try { speechSynthesis.cancel(); } catch { } $("#as-open")?.focus(); } },
  "as-oir": asOir, "as-sug": (el) => asPedir(el.textContent), "as-ir": (el) => { if (innerWidth <= 860) AS.open = false; location.hash = el.getAttribute("href"); asPintar(); },
  "as-leer": () => { MENU.poner("voz", !asLee()); if (!asLee()) try { speechSynthesis.cancel(); } catch { } asPintar(); },
});
document.addEventListener("submit", (e) => { if (e.target.id === "as-form") { const i = $("#as-i"), v = i.value; i.value = ""; asPedir(v); } });
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && AS.open && !$("#modal-root").innerHTML) A["as-abrir"](); });
</script>
