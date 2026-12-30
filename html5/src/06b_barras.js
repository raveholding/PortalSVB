<script>
/* ════════════════════ BARRAS DEL SISTEMA VINCULAR BUSINESS ════════════════════
   Lateral con íconos a color, grupos plegables y pie de usuario; superior con estados, buscador, avisos y asistente;
   y barra de abajo en el celular. La usan el panel del equipo y el portal del cliente. */
const MENU = { leer(k, d) { try { return JSON.parse(localStorage.getItem("svb_menu_" + k)) ?? d; } catch { return d; } }, poner(k, v) { try { localStorage.setItem("svb_menu_" + k, JSON.stringify(v)); } catch { } } };
const menuPlegado = () => MENU.leer("plegado", innerWidth < 1100);
const PIN_I = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 17v5M9 3h6l-1 7 4 4H6l4-4z"/></svg>';
const PLIEGA_I = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 17l-5-5 5-5M18 17l-5-5 5-5"/></svg>';
const FLECHA_I = '<svg class="fl" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
const GRUPO_IC = { Clientes: "👥", Sistemas: "🖥", Finanzas: "💰", Empresa: "💼" };

/* items: { id, label, g, badge, activo, attr, candado } */
function vbLateral({ marca, sub, principal, items, u, rol, salir, publico }) {
  /* v3.4.1: los grupos arrancan abiertos; se olvida una sola vez lo que hubiera quedado cerrado */
  if (MENU.leer("orden", 0) < 341) { MENU.poner("cerrados", []); MENU.poner("orden", 341); }
  const cerr = MENU.leer("cerrados", []), grupos = [];
  for (const x of items) { let g = grupos.find((q) => q.g === (x.g || "")); if (!g) grupos.push(g = { g: x.g || "", L: [] }); g.L.push(x); }
  const linea = (x) => `<${x.attr.startsWith("href") ? "a" : 'a role="button" tabindex="0"'} ${x.attr} class="${x.activo ? "active" : ""}" ${x.activo ? 'aria-current="page"' : ""} title="${esc(x.label)}" ${x.candado ? `aria-label="${esc(x.label)} (bloqueado: mejorar plan)" style="opacity:.6"` : ""}>${fe(IC[x.id])}<span class="t">${esc(x.label)}</span>${x.candado ? icon("lock") : ""}${x.badge ? `<span class="badge" data-badge="${x.id}">${x.badge}</span>` : ""}</a>`;
  const nav = grupos.map(({ g, L }) => {
    if (!g || L.length < 2) return L.map(linea).join("");
    const ab = !cerr.includes(g) || L.some((x) => x.activo);
    return `<button type="button" class="sec" data-act="menu-grupo" data-id="${esc(g)}" aria-expanded="${ab}" title="${esc(g)}"><span class="gi">${fe(GRUPO_IC[g])}</span><span class="t">${esc(g)}</span>${!ab && L.some((x) => x.badge) ? '<i class="pt"></i>' : ""}${FLECHA_I}</button><div class="grupo" ${ab ? "" : "hidden"}>${L.map(linea).join("")}</div>`;
  }).join("");
  const pl = menuPlegado(); document.documentElement.classList.toggle("plegada", pl);
  return `<aside class="side" id="side" aria-label="Menú principal">
    <div class="logo"><div class="logo-mark">VB</div><div><b>${esc(marca)}</b><span>${esc(sub)}</span></div></div>
    ${principal ? `<button type="button" class="cobrar" data-act="${principal.act}" title="${esc(principal.t)}">${fe(principal.ic)}<span>${esc(principal.t)}</span>${principal.k ? `<kbd>${principal.k}</kbd>` : ""}</button>` : ""}
    <nav class="nav">${nav}</nav>
    <div class="side-foot"><button type="button" class="pin" data-act="menu-fijar" aria-pressed="${!pl}" title="${pl ? "Dejar fijo" : "Plegar menú"}">${pl ? PIN_I : PLIEGA_I}<span>${pl ? "Dejar fijo" : "Plegar menú"}</span></button>
      <div class="side-user"><div class="avatar">${esc((u.name || "?")[0].toUpperCase())}</div><div class="grow"><b>${esc(u.name)}</b><small>${esc(rol)}</small></div>${salir ? `<button type="button" data-act="logout" aria-label="Cerrar sesión" title="Cerrar sesión">${fe("🚪")}</button>` : ""}</div>
      ${isStandalone() || !salir ? "" : `<button type="button" class="pin inst" data-act="install">${fe("📲")}<span>Instalar la app</span></button>`}<div class="acc"><a class="w" target="_blank" rel="noopener" href="${esc(waLink(S.settings.channels?.whatsapp || "5493874484132", "Hola Vincular Business"))}" aria-label="WhatsApp de Vincular Business">${icon("wa")}</a>${publico}</div>
      <div class="firma">Desarrollado por <b>Vincular Business</b></div></div>
  </aside><div class="side-bg" data-act="menu"></div>`;
}
function vbSuperior({ nombre, chips = "", buscar = "", avisos = null, publico = "" }) {
  return `<header class="top"><button type="button" class="ib solo-cel" data-act="menu" aria-label="Abrir menú">${icon("menu")}</button><b class="emp">${esc(nombre)}</b>${chips}${buscar}<div class="top-right"${buscar ? "" : ' style="margin-left:auto"'}>
    ${avisos == null ? "" : `<button type="button" class="ib solo-cel" data-act="palette" aria-label="Buscar">${fe("🔍")}</button><button type="button" class="ib ${UI.notifOpen ? "on" : ""}" data-act="notif" aria-label="Notificaciones${avisos ? `: ${avisos} sin leer` : ""}">${fe("🔔")}${avisos ? `<span class="n">${avisos > 99 ? "99+" : avisos}</span>` : ""}</button>`}
    ${UI.preview ? "" : `<button type="button" class="ib" id="as-open" data-act="as-abrir" aria-label="Asistente" title="Asistente">${fe("✨")}</button>`}
    <button type="button" class="ib" data-act="theme" aria-label="Tema claro u oscuro" title="Tema claro u oscuro">${fe(themeIsLight() ? "🌙" : "☀")}</button>${publico}${UI.preview ? "" : `<span class="install-slot">${installBtn()}</span>`}</div></header>`;
}
/* accesos: [id, etiqueta, activo, atributo, aviso] */
const vbAbajo = (L) => `<nav class="bbar" aria-label="Accesos principales">${L.map(([id, l, on, attr, n]) => `<${attr.startsWith("href") ? "a" : 'button type="button"'} ${attr} class="${on ? "on" : ""}" ${on ? 'aria-current="page"' : ""}>${fe(IC[id])}<span>${l}</span>${n ? `<span class="badge">${n}</span>` : ""}</${attr.startsWith("href") ? "a" : "button"}>`).join("")}<button type="button" data-act="menu">${icon("menu")}<span>Más</span></button></nav>`;
</script>
