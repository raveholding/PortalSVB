<script>
/* ════════════════════ FUNCIONES, CONEXIONES Y GUÍA · según el tipo de sistema de cada cliente ════════════════════
   El catálogo sigue el reparto por plan confirmado el 29/12/2026 (Base, Crecer, Pro, Total y lo que va aparte).
   No se guarda nada nuevo en la nube salvo lo que el equipo marca en la ficha: clients.tipoVB, clients.fx y clients.cx.
   El portal nunca prende ni apaga nada en el sistema del cliente: muestra y recibe pedidos (entran como ticket). */
const TIPOS_VB = { comercio: "Comercio", mayorista: "Mayorista o distribuidora", gastro: "Gastronomía", moda: "Ropa, bazar u óptica", turnos: "Turnos, belleza o salud", gimnasio: "Gimnasio o entrenamiento", taller: "Taller o servicio técnico", ong: "ONG de cannabis medicinal" };
const TIPO_KW = [[/ong|cannabis medicinal|reprocann/i, "ong"], [/taller|mec[aá]nic|servicio t[eé]cnico|lubricentro|car service/i, "taller"], [/gimnas|entrena|fitness|box\b/i, "gimnasio"], [/barber|peluquer|est[eé]tic|u[ñn]as|salud|m[eé]dic|odont|consultorio|spa/i, "turnos"], [/pizz|gastro|restaur|\bbar\b|cafeter|helader|comida|parrilla/i, "gastro"], [/mayorist|distribuid/i, "mayorista"], [/ropa|indument|textil|moda|bazar|regaler|[oó]ptica/i, "moda"]];
const tipoVB = (c) => c.tipoVB || (TIPO_KW.find(([r]) => r.test([c.industry, c.systemName].filter(Boolean).join(" "))) || [0, "comercio"])[1];
const VENDE = ["comercio", "mayorista", "gastro", "moda", "turnos", "gimnasio", "taller"], TIENDAS = ["comercio", "mayorista", "gastro", "moda"];
/* [clave, grupo, ícono, nombre, para qué sirve, nivel (1 Base · 2 Crecer · 3 Pro · 4 Total · 9 aparte), módulo a elección, tipos (vacío = todos)] */
const FUNCIONES = [
  ["vender", "Ventas y caja", "🧾", "Punto de venta", "Vendé con lector o tocando. Funciona sin luz y sin internet, en equipos con batería.", 1, "", VENDE],
  ["dispensa", "Ventas y caja", "📦", "Dispensa", "Entregá en gramos, con combos que podés editar y ticket opcional.", 1, "", ["ong"]],
  ["caja", "Ventas y caja", "💵", "Caja y cierre a ciegas", "Quien atiende cuenta sin ver cuánto debería haber. La diferencia la ves vos.", 1, "", []],
  ["control", "Ventas y caja", "🛡", "Control de caja", "Ventas borradas sin cobrar, con quién, a qué hora y por qué.", 1, "", []],
  ["arca", "Ventas y caja", "📄", "Factura ARCA", "Factura y nota de crédito desde la venta, con tu certificado.", 1, "", TIENDAS.concat("turnos", "gimnasio")],
  ["consulta", "Ventas y caja", "🔍", "Consultar precio y stock", "Mirá un precio sin cargarlo en la venta.", 1, "", []],
  ["fiado", "Ventas y caja", "📝", "Fiado y cuenta corriente", "Quién debe, cuánto y desde cuándo.", 1, "", ["comercio", "mayorista", "gastro", "moda", "taller"]],
  ["stock", "Productos y compras", "📦", "Stock y compras", "Existencias, proveedores y órdenes de compra.", 1, "", []],
  ["etiquetas", "Productos y compras", "🏷", "Etiquetas y códigos", "Imprimí precios y códigos. Un producto puede tener varios.", 1, "", TIENDAS],
  ["listas", "Productos y compras", "💰", "Listas de precios y dólar", "Un precio por tipo de cliente, y costos en dólares que se actualizan juntos.", 2, "", ["comercio", "mayorista", "gastro", "moda"]],
  ["produccion", "Productos y compras", "🧩", "Producción con receta", "Descuenta los ingredientes y calcula el costo real.", 2, "", ["comercio", "mayorista", "gastro"]],
  ["toma", "Productos y compras", "📋", "Toma de inventario con el celular", "Contá la mercadería escaneando.", 2, "", ["comercio", "mayorista", "moda"]],
  ["facturaia", "Productos y compras", "✨", "Lectura de facturas con IA", "Una foto a la factura del proveedor carga los datos. Los revisás antes de guardar.", 4, "", TIENDAS],
  ["clientes", "Clientes y Club", "👥", "Clientes, sellos y cupones", "Fichas, tarjeta de sellos y cupones de descuento.", 1, "", VENDE],
  ["club", "Clientes y Club", "🎁", "Club completo y sorteos", "Ruleta, cashback, niveles, cumpleaños, monedero y sorteos.", 2, "ventas", VENDE],
  ["atencion", "Clientes y Club", "💬", "Atención al cliente", "WhatsApp, Instagram y el chat de tu web en una bandeja.", 2, "ventas", VENDE],
  ["tienda", "Online", "🌐", "Tienda o menú online", "Tus productos en la web, con el stock del local.", 2, "digital", VENDE],
  ["turnoswa", "Online", "📅", "Turnos automáticos por WhatsApp", "El cliente saca su turno sin que nadie conteste.", 3, "", ["turnos", "gimnasio", "taller"]],
  ["push", "Online", "🔔", "Notificaciones al celular", "Avisos a los clientes de tu Club.", 3, "", ["gastro"]],
  ["cartel", "Online", "🖥", "Cartelera TV y estudio de diseño", "Tus ofertas en el televisor, con el precio al día.", 3, "", TIENDAS],
  ["equipo", "Equipo y reparto", "👤", "Fichaje, horarios y tareas", "Entradas, turnos, vales y tareas del día.", 2, "equipo", []],
  ["reparto", "Equipo y reparto", "📤", "Reparto y preventa", "Pedidos en la calle, hoja de ruta y rendición del repartidor.", 2, "logistica", ["comercio", "mayorista", "gastro", "moda"]],
  ["permisos", "Equipo y reparto", "🔒", "Permisos y auditoría", "Cada persona ve lo suyo y todo queda registrado.", 1, "", []],
  ["calendario", "Informes y finanzas", "📅", "Calendario y recordatorios", "Vencimientos, turnos, tareas y avisos en un lugar.", 1, "", []],
  ["informes", "Informes y finanzas", "📈", "Informes", "Qué se movió, quién lo hizo y cuánto dejó, contra el período anterior.", 1, "", []],
  ["finanzas", "Informes y finanzas", "💳", "Finanzas y cheques", "Resultados, flujo de plata y cartera de cheques.", 3, "", TIENDAS.concat("turnos", "gimnasio")],
  ["contable", "Informes y finanzas", "📊", "Contabilidad completa", "Para trabajar junto a tu contador.", 4, "", TIENDAS],
  ["salon", "De tu rubro", "📋", "Salón, comandas y cocina", "Plano de mesas, cuenta por QR, dividir y propinas.", 2, "rubro", ["gastro"]],
  ["agenda", "De tu rubro", "📅", "Agenda y fichas", "Turnos por profesional, fichas y liquidación.", 2, "rubro", ["turnos"]],
  ["socios", "De tu rubro", "👥", "Socios, cuotas y rutinas", "Asistencia, vencimientos y app para el socio.", 2, "rubro", ["gimnasio"]],
  ["ordenes", "De tu rubro", "🛠", "Órdenes de trabajo", "Del ingreso a la entrega, con presupuesto, repuestos y garantía.", 2, "rubro", ["taller"]],
  ["variantes", "De tu rubro", "🏷", "Talles y colores", "Stock por variante y etiqueta para cada prenda.", 2, "rubro", ["moda"]],
  ["pacientes", "De tu rubro", "👥", "Pacientes y legajos", "Documentos, REPROCANN con aviso de vencimiento e historia clínica.", 2, "rubro", ["ong"]],
  ["lotes", "De tu rubro", "🔄", "Trazabilidad por lote", "De qué lote salió cada entrega.", 2, "rubro", ["ong"]],
  ["asistente", "Inteligencia", "🎙", "Asistente por voz", "Le hablás y lo hace. Confirmás antes de guardar lo importante.", 4, "", []],
  ["nfc", "Se contrata aparte", "📲", "Tarjetas y llaveros NFC", "Fichaje, socios y Club con un toque.", 9, "", []],
  ["portero", "Se contrata aparte", "🚪", "Portero digital", "Apertura con huella, rostro o tarjeta. Necesita equipo e instalación.", 9, "", ["gimnasio", "mayorista", "turnos", "comercio"]],
].map(([id, g, ic, n, d, nivel, mod, tipos]) => ({ id, g, ic, n, d, nivel, mod, tipos }));
/* Sistemas personalizados: lo que hoy tiene cada uno. Lo que el equipo marque en la ficha manda sobre esto. */
const FX_BASE = {
  "c-sebachavez": { no: ["asistente", "nfc", "arca", "turnoswa", "club"], sumar: ["atencion"], txt: { clientes: ["Club y fidelización", "Puntos, niveles, premios y recordatorios de service."], tienda: ["Menú digital y pedidos", "Tus servicios y productos en la web, con turnos online y pedidos por WhatsApp."] } },
  "c-bacano": { no: ["asistente", "finanzas"], sumar: ["turnoswa"] },
  "c-movimientointeligente": { no: ["arca", "finanzas"], sumar: ["turnoswa", "calendario", "consulta", "informes"] },
  "c-cannabismatica": { no: [], sumar: ["calendario", "consulta", "informes"] },
  "c-medicinalterps": { no: [], sumar: [] },
};
const FX_EST = { on: ["ok", "En tu sistema"], sumar: ["info", "Podés sumarla"], plan: ["", ""], aparte: ["", "Se contrata aparte"] };
const NIVEL = { 1: "Base", 2: "Crecer", 3: "Pro", 4: "Total" };
function fxEstado(c, s, f) {
  const m = c.fx?.[f.id]; if (m) return m === "no" ? null : m;
  if (f.tipos.length && !f.tipos.includes(tipoVB(c))) return null;
  const b = FX_BASE[c.id]; if (b) { if (b.no.includes(f.id)) return null; if (b.sumar.includes(f.id)) return "sumar"; }
  if (f.nivel === 9) return "aparte";
  if (c.propio || c.tipoSistema === "personalizado") return f.nivel === 4 && f.id !== "asistente" ? "sumar" : "on";
  const p = planOf(s); if (p?.code === "FREE") return ["vender", "caja", "stock"].includes(f.id) ? "on" : "plan"; if (!p || !["BASE", "CRECER", "PRO", "TOTAL"].includes(p.code)) return "plan";
  if (p.code === "TOTAL") return "on"; if (f.nivel > p.tier) return "plan";
  if (!f.mod) return "on"; const L = s.modulos || []; return L.includes(f.mod) ? "on" : L.length < (MOD_MAX[p.code] || 0) ? "sumar" : "plan";
}
const fxPedida = (cid, n) => S.tickets.some((t) => t.clientId === cid && t.subject === "Quiero: " + n && !["resolved", "closed"].includes(t.status));
function fxLista(c, s) { const X = FX_BASE[c.id]?.txt || {}; return FUNCIONES.map((f) => ({ f: X[f.id] ? { ...f, n: X[f.id][0], d: X[f.id][1] } : f, e: fxEstado(c, s, f) })).filter((x) => x.e); }
const fxDesde = (f, p) => p && f.nivel <= p.tier ? "Con otro módulo" : `Desde ${NIVEL[f.nivel]}`;
function viewFunciones(d) {
  const L = fxLista(d.c, d.s), on = L.filter((x) => x.e === "on"), q = !on.length ? "todas" : ["falta", "todas"].includes(UI.fxVer) ? UI.fxVer : "tengo", V = q === "tengo" ? on : q === "falta" ? L.filter((x) => x.e !== "on") : L;
  const fila = ({ f, e }) => `<li class="row fx ${e}"><span class="fx-i">${fe(f.ic)}</span><span class="grow"><b>${esc(f.n)}</b><div class="small muted">${esc(f.d)}</div></span><span class="fx-a">${e === "on" ? pill("ok", "En tu sistema", true) : fxPedida(d.cid, f.n) ? pill("info", "Pedido enviado", true) : `<small class="subtle">${e === "plan" ? fxDesde(f, d.p) : FX_EST[e][1]}</small>${btn("Quiero esta", "fx-pedir", { sm: true, data: { id: f.id } })}`}</span></li>`;
  const G = [...new Set(V.map((x) => x.f.g))];
  return `<div class="fx-cab mb"><div><h1>Funciones de tu sistema</h1><p class="muted">${esc(TIPOS_VB[tipoVB(d.c)])}. ${on.length ? `Tenés ${on.length} de ${L.length}.` : "Cuando carguemos tu plan, vas a ver cuáles tenés."}</p></div>
    <div class="tabs" role="group" aria-label="Qué funciones ver">${[["tengo", "Las que tengo"], ["falta", "Para sumar"], ["todas", "Todas"]].map(([k, l]) => `<button type="button" data-act="fx-ver" data-id="${k}" class="${q === k ? "on" : ""}" aria-pressed="${q === k}">${l}</button>`).join("")}</div></div>
  ${V.length ? `<div class="grid g2 fx-g">${G.map((g) => card(g, `<ul class="list">${V.filter((x) => x.f.g === g).map(fila).join("")}</ul>`)).join("")}</div>` : `<div class="card"><div class="empty">${q === "falta" ? "Tenés todas las funciones de tu tipo de sistema" : "Todavía no cargamos las funciones de tu sistema"}</div></div>`}
  <p class="small muted" style="margin-top:14px">Los módulos se prenden y se apagan en tu sistema, en Configuración → Módulos. Si pedís una función, te confirmamos el precio antes de activarla.</p>`;
}
/* ───── conexiones ───── */
const CONEXIONES = [["nube", "🌐", "Nube", "Varios equipos con los mismos datos y copia fuera del local.", []], ["arca", "📄", "ARCA", "Para emitir facturas con CAE. Hace falta el certificado de tu CUIT.", TIENDAS.concat("turnos", "gimnasio")], ["mp", "💳", "Mercado Pago", "Avisa cuando una transferencia o un QR está aprobado.", VENDE], ["wa", "💬", "WhatsApp e Instagram", "Los mensajes entran a tu sistema.", VENDE], ["impresora", "🖨", "Impresora de tickets", "De 58 u 80 mm.", []], ["lector", "🔍", "Lector de códigos", "USB o inalámbrico.", VENDE], ["balanza", "📦", "Balanza", "Etiquetas con peso o importe.", ["comercio", "mayorista", "gastro"]], ["huella", "👤", "Lector de huella", "Ingreso, fichaje o identificación.", ["ong", "gimnasio"]]];
const CX_EST = { ok: ["ok", "Funcionando"], proceso: ["warn", "En proceso"], pend: ["", "Sin conectar"], no: ["", "No la usás"] };
const cxEstado = (c, k) => c.cx?.[k] || (k === "nube" ? (["propia", "vb", "rave"].includes(c.base) ? "ok" : c.base === "equipo" ? "pend" : "") : "");
function cardConexiones(d) {
  const L = CONEXIONES.filter(([k, , , , t]) => (!t.length || t.includes(tipoVB(d.c)) || d.c.cx?.[k]) && cxEstado(d.c, k) !== "no");
  return card("Conexiones y equipos", `<ul class="list">${L.map(([k, ic, n, x]) => { const e = cxEstado(d.c, k), t = "Conectar: " + n; return `<li class="row fx"><span class="fx-i">${fe(ic)}</span><span class="grow"><b>${n}</b><div class="small muted">${k === "nube" && d.c.base === "equipo" && !d.c.cx?.nube ? "Tus datos están sólo en tu equipo. " : ""}${x}</div></span><span class="fx-a">${e ? pill(...CX_EST[e], true) : ""}${e === "ok" || e === "proceso" ? "" : S.tickets.some((z) => z.clientId === d.cid && z.subject === t && !["resolved", "closed"].includes(z.status)) ? pill("info", "Pedido enviado", true) : btn("Conectar", "cx-pedir", { sm: true, data: { id: k } })}</span></li>`; }).join("")}</ul>`, { sub: "Lo que ya funciona y lo que podés sumar", cls: "mb" });
}
/* ───── guía rápida ───── */
const ATAJOS = {
  tienda: [["F11", "Buscar un producto"], ["F1 a F4", "Efectivo, débito, crédito y fiado"], ["F8", "Factura ARCA"], ["F12", "Cobrar"], ["Alt + P", "Consultar un precio sin cargarlo"], ["Alt + C", "Calculadora"], ["Alt + A", "Calendario"]],
  taller: [["F1", "Venta de mostrador"], ["F2", "Orden nueva"], ["Ctrl + K", "Buscar cualquier cosa"], ["Alt + P", "Consultar un precio sin cargarlo"], ["Alt + C", "Calculadora"], ["Alt + A", "Calendario"]],
  ong: [["F1", "Dispensa"], ["Alt + C", "Calculadora"]],
};
const PREGUNTAS = [["Se cortó internet", "Seguí trabajando: el sistema guarda todo en el equipo. Si usás la nube, se sube solo cuando vuelve la conexión."], ["Se cortó la luz", "Usá un celular, una tablet o una notebook con batería. Sin la nube, cada equipo tiene sus propios datos."], ["No imprime", "Revisá que la impresora esté prendida y con papel. Si sigue igual, reiniciala y probá una impresión de prueba desde tu sistema. Si no sale, pedinos ayuda."], ["Alguien olvidó su clave", "La cambia el administrador de tu comercio, desde los usuarios del sistema. Nosotros no vemos ni pedimos claves."], ["¿Cómo resguardo mis datos?", "Descargá un respaldo desde la Configuración de tu sistema y guardalo fuera del equipo, una vez por semana."], ["¿Cómo se actualiza?", "Solo. Si aparece el aviso de versión nueva, tocalo cuando termines la venta."]];
function cardGuia(d) {
  const t = tipoVB(d.c), A0 = t === "taller" && d.c.id === "c-sebachavez" ? ATAJOS.taller : t === "ong" ? ATAJOS.ong : d.c.tipoSistema === "personalizado" ? null : ATAJOS.tienda;
  return `<div class="grid g2 guia">${A0 ? card("Atajos del teclado", `<div class="card-b atajos">${A0.map(([k, x]) => `<div><kbd>${k}</kbd><span>${x}</span></div>`).join("")}</div>`) : ""}${card("Respuestas rápidas", `<div class="card-b">${PREGUNTAS.map(([q, r]) => `<details><summary>${q}</summary><p>${r}</p></details>`).join("")}</div>`)}</div>`;
}
/* ───── pedidos frecuentes ───── */
const PEDIDOS = [["👤", "Usuario nuevo", "consulta", "Necesito sumar un usuario", "Nombre:\nQué hace en el local:\nQué tiene que poder ver:"], ["🖥", "Otro equipo", "consulta", "Quiero usar el sistema en otro equipo", "¿Computadora, tablet o celular?\n¿Dónde lo vas a usar?"], ["🏷", "Cambiar mis datos o el logo", "consulta", "Cambiar datos del negocio", "¿Qué dato hay que cambiar?\nCómo tiene que quedar:"], ["👋", "Aprender más", "consulta", "Necesito una capacitación", "¿Qué te gustaría aprender?\n¿Cuántas personas son?\nDías y horarios que te quedan bien:"], ["✨", "Tengo una idea", "nueva_funcion", "Idea para mi sistema", "¿Qué te gustaría que haga?\n¿Qué problema te resolvería?"], ["⚠", "Algo no funciona", "bug", "Algo no funciona", "¿Qué estabas haciendo?\n¿Qué mensaje apareció?\n¿Pasa en todos los equipos?"]];
const pedidosRapidos = () => `<h4 class="sec">¿Qué necesitás?</h4><div class="qas mb">${PEDIDOS.map(([ic, t], i) => accion(ic, t, `data-act="ped-rapido" data-id="${i}"`)).join("")}</div>`;
function pedirAlgo(cid, subject, description, category) {
  if (S.tickets.some((t) => t.clientId === cid && t.subject === subject && !["resolved", "closed"].includes(t.status))) return toast("Ya recibimos ese pedido", "warn");
  createTicket({ clientId: cid, subject, description, category }); toast("Recibimos tu pedido. Te respondemos en Soporte"); render();
}
["fx-ver"].forEach((x) => PREVIEW_OK.add(x));
{ const i = PTABS.findIndex((t) => t[0] === "sistema"); PTABS.splice(i, 0, ["funciones", "Funciones", "docs"]); IC.funciones = "🧩"; }
{ const s0 = PV.sistema, h0 = PV.soporte, i0 = PV.inicio;
  PV.funciones = viewFunciones;
  PV.sistema = (d) => s0(d) + `<div style="height:16px"></div>` + cardConexiones(d) + card("Datos de tu empresa", `<div class="card-b"><div class="datos" style="margin:0 0 14px">${[["Nombre", d.c.tradeName || d.c.legalName], ["Razón social", d.c.legalName], ["CUIT", d.c.taxId], ["Correo", d.c.email], ["Teléfono", d.c.phone], ["Dirección", [d.c.address, d.c.city].filter(Boolean).join(", ")]].filter((x) => x[1]).map(([l, v]) => `<div><span>${l}</span>${esc(v)}</div>`).join("")}</div>${btn("Pedir un cambio", "ped-rapido", { sm: true, data: { id: 2 } })}</div>`);
  PV.soporte = (d) => pedidosRapidos() + h0(d) + `<div style="height:16px"></div>` + cardGuia(d);
  PV.inicio = (d) => { const L = fxLista(d.c, d.s), on = L.filter((x) => x.e === "on").length; return i0(d) + (on ? `<div style="height:16px"></div>` + card("Tu sistema", `<div class="card-b row wrap between"><span><b>Tenés ${on} funciones</b><div class="small muted">${L.length > on ? `Podés sumar ${L.length - on} más` : "Tenés todas las de tu tipo de sistema"}</div></span>${btn("Ver funciones", "ptab", { data: { id: "funciones" } })}</div>`) : ""); }; }
Object.assign(A, {
  "fx-ver": (el) => { UI.fxVer = el.dataset.id; render(); },
  "fx-pedir": (el) => { const cid = currentUser().clientId, c = db.get("clients", cid), f = c && fxLista(c, activeSub(cid)).find((x) => x.f.id === el.dataset.id)?.f; if (f) pedirAlgo(cid, "Quiero: " + f.n, "Pedido desde Funciones del portal. " + f.d, "nueva_funcion"); },
  "cx-pedir": (el) => { const k = CONEXIONES.find((x) => x[0] === el.dataset.id), cid = currentUser().clientId; if (k && cid) pedirAlgo(cid, "Conectar: " + k[2], "Pedido desde Conexiones del portal.", "consulta"); },
  "ped-rapido": (el) => { const p = PEDIDOS[el.dataset.id]; if (!p) return; UI.ptab = "soporte"; render(); const f = $("#portal-ticket"); if (!f) return; f.querySelector("[name=subject]").value = p[3]; f.querySelector("[name=category]").value = p[2]; const t = f.querySelector("[name=description]"); t.value = p[4]; f.scrollIntoView({ block: "center" }); t.focus(); t.setSelectionRange(p[4].indexOf("\n") < 0 ? p[4].length : p[4].indexOf("\n"), p[4].indexOf("\n") < 0 ? p[4].length : p[4].indexOf("\n")); },
  /* equipo: qué ve cada cliente */
  "fx-editar": (el) => { const c = db.get("clients", el.dataset.id), s = activeSub(c.id), t = tipoVB(c), cat = FUNCIONES.filter((f) => !f.tipos.length || f.tipos.includes(t) || c.fx?.[f.id]), TXT = { on: "En su sistema", sumar: "Puede sumarla", plan: "En otro plan", aparte: "Aparte" };
    openModal("Funciones y conexiones", `${field("Tipo de sistema", `<select class="in" name="tipoVB">${opts(Object.entries(TIPOS_VB), t)}</select>`, "Si lo cambiás, guardá y volvé a abrir para ver sus funciones.")}
      <h4 class="sec">Conexiones</h4><div class="fgrid">${CONEXIONES.map(([k, , n]) => field(n, `<select class="in" name="cx_${k}">${opts([["", "Sin indicar"], ["ok", "Funcionando"], ["proceso", "En proceso"], ["pend", "Sin conectar"], ["no", "No la usa"]], c.cx?.[k] || "")}</select>`)).join("")}</div>
      <h4 class="sec">Funciones</h4><div class="fgrid">${cat.map((f) => { const x = { ...c, fx: { ...c.fx, [f.id]: "" } }, e = fxEstado(x, s, f); return field(f.n, `<select class="in" name="fx_${f.id}">${opts([["", "Automático: " + (e ? TXT[e].toLowerCase() : "no se muestra")], ["on", "En su sistema"], ["sumar", "Puede sumarla"], ["no", "No mostrar"]], c.fx?.[f.id] || "")}</select>`); }).join("")}</div>`, { wide: true, submit: (fm) => { const d = formData(fm), fx = { ...c.fx }, cx = {};
      for (const [k, v] of Object.entries(d)) { if (k.startsWith("fx_")) { if (v) fx[k.slice(3)] = v; else delete fx[k.slice(3)]; } if (k.startsWith("cx_") && v) cx[k.slice(3)] = v; }
      db.update("clients", c.id, { tipoVB: d.tipoVB, fx, cx }); return "Guardado. El cliente ya lo ve en su portal"; } }); },
});
{ const v0 = viewCliente; viewCliente = function () { const h = v0(), id = routeParam("id"), c = db.get("clients", id); if (!c) return h; const L = fxLista(c, activeSub(id)), on = L.filter((x) => x.e === "on").length, cx = CONEXIONES.filter(([k]) => cxEstado(c, k) === "ok").map((x) => x[2]);
  const k = card("Funciones y conexiones", `<div class="card-b datos" style="margin:0"><div><span>Tipo</span>${TIPOS_VB[tipoVB(c)]}</div><div><span>Funciones</span>${on} de ${L.length}</div><div><span>Funcionando</span>${cx.join(", ") || "Sin indicar"}</div></div>`, { action: can("crm.write") ? btn("Editar", "fx-editar", { sm: true, data: { id } }) : "" });
  const m = h.lastIndexOf('<div class="grid" style="align-content:start">'), j = m < 0 ? -1 : m + '<div class="grid" style="align-content:start">'.length; return j < 0 ? h : h.slice(0, j) + k + h.slice(j); }; }
</script>
