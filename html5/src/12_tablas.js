<script>
/* ════════════════════ LISTAS DEL SISTEMA VINCULAR BUSINESS ════════════════════
   Mismo comportamiento que p5n-tablas y p2b-sort del sistema: ordenar tocando el título, «Filtrar», «Columnas», «Fecha»,
   páginas y tarjetas en el celular. Suma «Exportar» (Excel, CSV o imprimir). Se aplica sola a las tablas de #view y no cambia datos.
   Excepciones: table[data-vbt-off], tablas para completar, de menos de 3 columnas o vacías. */
(() => {
  const ST = {}, ORD = {}, PS = [10, 25, 50, 100, 0];
  const LS = (k) => { try { return JSON.parse(localStorage.getItem("vbt." + k) || "null"); } catch { return null; } }, LSs = (k, v) => { try { localStorage.setItem("vbt." + k, JSON.stringify(v)); } catch { } };
  const SEC = /^medio$|vigencia|versiones|visitas|leads|conv|referencia|usuario|huella|entidad|m[eé]todo|excepc|notas|oper[oó]|responsable|[uú]ltimo/i, NAME = /^(cliente|nombre|integrante|contacto|usuario|sistema)$/i;
  const txt = (e) => (e && e.textContent || "").replace(/\s+/g, " ").trim();
  /* dato principal de una celda: lo grande, sin el renglón chico de abajo */
  const cv = (td) => { if (!td) return ""; if (td.dataset.v != null) return td.dataset.v; const p = td.querySelector(".t,.pill,b"); return txt(p || td); };
  /* celda completa para exportar: los renglones se separan con « · » */
  const todo = (td) => { if (!td) return ""; const c = td.cloneNode(true); c.querySelectorAll(".vbt-av,button,.btn,svg").forEach((x) => x.remove()); c.querySelectorAll(".s,small,div").forEach((x) => { if (txt(x)) x.prepend(" · "); }); return txt(c).replace(/^(· ?)+/, "").replace(/( ·)+ /g, " · "); };
  const I = (p) => `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  const ico = { f: I('<path d="M3 5h18l-7 8v6l-4-2v-4z"/>'), c: I('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16M15 4v16"/>'), d: I('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>'), e: I('<path d="M12 3v12M7 10l5 5 5-5M4 17v3h16v-3"/>') };
  const AVC = ["#e8f0fe|#1a56c4", "#fde8e8|#b4232a", "#e6f4ea|#1e7a46", "#fff4dc|#7a4f00", "#f3e8fd|#6b2fb3", "#e0f7f7|#0b6665", "#fde8f3|#a3246b", "#eef0f3|#3d4654"];
  const avC = (s) => { let h = 0; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) | 0; return AVC[Math.abs(h) % AVC.length].split("|"); };
  const ini = (s) => { const w = s.replace(/[^A-Za-zÀ-ÿ0-9\s]/g, " ").trim().split(/\s+/).filter(Boolean); return ((w[0] || "?")[0] + (w.length > 1 ? w[w.length - 1][0] : "")).toUpperCase(); };
  const pDate = (t) => { const m = /^(\d{1,2})\/(\d{1,2})\/(\d{2,4})(?:,? (\d{1,2}):(\d{2}))?/.exec(t); if (!m) return null; let y = +m[3]; if (y < 100) y += 2000; return new Date(y, +m[2] - 1, +m[1], +(m[4] || 0), +(m[5] || 0)).getTime(); };
  const heads = (tb) => [...tb.querySelectorAll(":scope>thead>tr:last-child>th")], filas = (tb) => [...tb.querySelectorAll(":scope>tbody>tr:not(.vbt-empty)")].filter((r) => r.cells.length > 1);
  const tit = (h) => txt(h.querySelector(".thl") || h);

  function ok(tb) {
    if (tb.dataset.vbtOff != null || tb.closest("[data-vbt-off]") || heads(tb).length < 3) return false;
    const R = filas(tb); if (!R.length || tb.querySelector("td[rowspan]")) return false;
    return R.filter((r) => r.querySelector("input:not([type=checkbox]),select,textarea,.check")).length <= R.length / 2;
  }
  const info_ = (tb) => heads(tb).map((h, i) => ({ i, t: tit(h), fixed: !tit(h) }));
  const wrapOf = (tb) => tb.closest(".tw") || tb;
  function cols(tb, hid) { heads(tb).forEach((h, i) => h.classList.toggle("vbt-c", hid.includes(i))); filas(tb).forEach((r) => [...r.cells].forEach((c, i) => c.classList.toggle("vbt-c", hid.includes(i)))); }
  function autoHide(tb) {
    cols(tb, []); const w = wrapOf(tb), room = w.clientWidth + 2; if (!w.clientWidth || tb.scrollWidth <= room || innerWidth <= 600) return [];
    const C = info_(tb).filter((c) => !c.fixed && c.i > 0 && !/^(importe|total|monto)$/i.test(c.t)), hid = [];
    for (const c of [...C.filter((c) => SEC.test(c.t)).reverse(), ...C.filter((c) => !SEC.test(c.t)).reverse()]) { if (C.length - hid.length <= 3) break; hid.push(c.i); cols(tb, hid); if (tb.scrollWidth <= room) break; }
    return hid;
  }

  /* orden */
  const COL = new Intl.Collator("es", { sensitivity: "base", numeric: true });
  const valor = (td) => { const t = cv(td); if (!t || /^[—–-]$|^sin /i.test(t)) return null; const d = pDate(t); if (d != null) return d; const m = /^([-−]?)\s*\$?\s*(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d+))?\s*(?:%|d[ií]as?|ms|s)?$/.exec(t); return m ? (m[1] ? -1 : 1) * Number(m[2].replace(/\./g, "") + (m[3] ? "." + m[3] : "")) : t; };
  function ordenar(tb, key) {
    const o = ORD[key]; heads(tb).forEach((h, i) => { const m = h.querySelector(".thmark"); if (!m) return; const on = o && o.i === i; m.textContent = on ? (o.d > 0 ? "▲" : "▼") : "↕"; h.setAttribute("aria-sort", on ? (o.d > 0 ? "ascending" : "descending") : "none"); });
    const R = filas(tb); R.forEach((r, i) => { r._oi ??= i; }); const V = new Map(R.map((r) => [r, o ? valor(r.cells[o.i]) : null])), num = [...V.values()].every((v) => v == null || typeof v === "number");
    R.sort((a, b) => { if (!o) return a._oi - b._oi; const x = V.get(a), y = V.get(b); if (x == null || y == null) return (x == null) - (y == null) || a._oi - b._oi; return (num ? x - y : COL.compare(String(x), String(y))) * o.d || a._oi - b._oi; });
    tb.tBodies[0].append(...R);
  }

  /* tarjetas en el celular */
  function tarjetas(tb) {
    if (innerWidth > 600) return tb.classList.remove("vbc-a"); tb.classList.add("vbc-a"); const H = heads(tb).map(tit);
    filas(tb).forEach((r) => { let main = false; [...r.cells].forEach((td, i) => { const l = H[i] || "", act = !l && td.querySelector("button,.btn"); if (act) td.classList.add("vbc-act"); else if (!main && txt(td)) { td.classList.add("vbc-main"); main = true; } if (l && !act) td.dataset.l = l; }); });
  }
  const saveLS = (k) => LSs(k, { ps: ST[k].ps, cols: ST[k].cols });

  function apply(tb, idx) {
    if (!ok(tb)) return; const key = `${tb.closest("[data-route]")?.dataset.route || "x"}${isPortalUser() || UI.preview ? "." + (UI.ptab || "") : ""}|${idx}|${heads(tb).map(tit).join(",").slice(0, 90)}`; tb.dataset.vbk = key;
    if (!ST[key]) { const s = LS(key) || {}; ST[key] = { pg: 0, f: {}, d: null, ps: s.ps ?? 10, cols: s.cols || null }; } const st = ST[key];
    heads(tb).forEach((h, i) => { const l = tit(h); if (!l || h.querySelector(".thsort")) return; h.innerHTML = `<button type="button" class="thsort" data-vbt="o" data-i="${i}" aria-label="Ordenar por ${esc(l)}"><span class="thl">${esc(l)}</span><span class="thmark" aria-hidden="true">↕</span></button>`; });
    const w = wrapOf(tb), C = info_(tb); let bar = w.previousElementSibling?.classList.contains("vbt-bar") ? w.previousElementSibling : null;
    if (!bar) { bar = document.createElement("div"); bar.className = "vbt-bar"; w.before(bar); } let tools = bar.querySelector(".vbt-tools"); if (!tools) { tools = document.createElement("div"); tools.className = "vbt-tools"; bar.append(tools); } tools.dataset.k = key;
    let pg = w.nextElementSibling?.classList.contains("vbt-pg") ? w.nextElementSibling : null; if (!pg) { pg = document.createElement("div"); pg.className = "vbt-pg"; w.after(pg); } pg.dataset.k = key;
    const ni = C.findIndex((c) => NAME.test(c.t));
    if (ni >= 0) filas(tb).forEach((r) => { const a = r.cells[ni]; if (!a || a.querySelector(".vbt-av")) return; const n = cv(a); if (!/[A-Za-zÀ-ÿ]/.test(n) || /^sin |consumidor/i.test(n)) return; const [bg, fg] = avC(n), s = document.createElement("span"), box = document.createElement("div"), inn = document.createElement("div"); s.className = "vbt-av"; s.style.cssText = `background:${bg};color:${fg}`; s.dataset.i = ini(n); s.setAttribute("aria-hidden", "true"); a.dataset.v = n; box.className = "vbt-nm"; inn.append(...a.childNodes); box.append(s, inn); a.append(box); });
    ordenar(tb, key); tarjetas(tb);
    const hid = (st.cols || autoHide(tb)).filter((i) => C[i] && !C[i].fixed); cols(tb, hid);
    const R = filas(tb), vis0 = R.filter((r) => !r.hidden), cats = [], dts = [];
    for (const c of C) { if (c.fixed || c.i === ni) continue; const V = new Map(); let n = 0, d = 0; for (const r of R) { if (r.dataset.fuera != null) continue; const v = cv(r.cells[c.i]); if (!v || /^[—–-]$/.test(v)) continue; n++; if (pDate(v) != null) d++; V.set(v, (V.get(v) || 0) + 1); }
      if (n && d / n >= .6) dts.push(c); else if (V.size >= 2 && V.size <= 15 && n >= 3 && [...V.values()].some((x) => x > 1)) cats.push({ ...c, vals: [...V.keys()].sort(COL.compare) }); }
    const pass = (r) => { for (const [i, v] of Object.entries(st.f)) if (v && cv(r.cells[+i]) !== v) return false; if (st.d && (st.d.a || st.d.b)) { const t = pDate(cv(r.cells[st.d.c])); if (t == null || (st.d.a && t < st.d.a) || (st.d.b && t > st.d.b)) return false; } return true; };
    const vis = vis0.filter(pass), n = vis.length, ps = st.ps || n || 1, pages = Math.max(1, Math.ceil(n / ps)); st.pg = Math.max(0, Math.min(st.pg, pages - 1)); const from = st.pg * ps, on = new Set(vis.slice(from, from + ps));
    R.forEach((r) => r.classList.toggle("vbt-h", !on.has(r)));
    const nf = Object.values(st.f).filter(Boolean).length, hayF = nf || st.d && (st.d.a || st.d.b); tb.querySelector("tr.vbt-empty")?.remove();
    if (!n) { const e = document.createElement("tr"); e.className = "vbt-empty"; e.innerHTML = `<td colspan="${C.length}" class="empty">No hay filas con ${hayF ? `esos filtros. <button type="button" class="vbt-b" data-vbt="clr">Quitar filtros</button>` : document.querySelector("#view [data-filtra]")?.value.trim() ? "esa búsqueda." : "ese estado."}</td>`; tb.tBodies[0].append(e); }
    const b = (k, l, act, num) => `<button type="button" class="vbt-b ${act ? "on" : ""}" data-vbt="${k}" aria-haspopup="true" aria-label="${l}" title="${l}">${ico[k]}<span>${l}</span>${num ? `<em>${num}</em>` : ""}</button>`;
    tools.innerHTML = (cats.length ? b("f", "Filtrar", nf, nf) : "") + b("c", "Columnas", hid.length, hid.length) + (dts.length ? b("d", "Fecha", st.d && (st.d.a || st.d.b)) : "") + b("e", "Exportar");
    tb._v = { key, cats, dts, C, hid, vis };
    pg.hidden = vis0.length <= 10 && !hayF; if (pg.hidden) { pg.innerHTML = ""; return; }
    const nb = [], add = (i) => nb.push(`<button type="button" data-vbt="p" data-p="${i}" class="${i === st.pg ? "on" : ""}" aria-label="Página ${i + 1}" ${i === st.pg ? 'aria-current="page"' : ""}>${i + 1}</button>`);
    if (pages <= 6) for (let i = 0; i < pages; i++) add(i); else { add(0); if (st.pg > 2) nb.push("<span>…</span>"); for (let i = Math.max(1, st.pg - 1); i <= Math.min(pages - 2, st.pg + 1); i++) add(i); if (st.pg < pages - 3) nb.push("<span>…</span>"); add(pages - 1); }
    pg.innerHTML = `<span>${n ? `Mostrando ${from + 1} a ${Math.min(n, from + ps)} de ${n}` : "Sin resultados"}</span>${pages > 1 ? `<nav aria-label="Páginas"><button type="button" data-vbt="p" data-p="${st.pg - 1}" ${st.pg ? "" : "disabled"} aria-label="Anterior">‹</button>${nb.join("")}<button type="button" data-vbt="p" data-p="${st.pg + 1}" ${st.pg < pages - 1 ? "" : "disabled"} aria-label="Siguiente">›</button></nav>` : ""}<label>Filas <select class="in" data-vbt-ps aria-label="Filas por página">${PS.map((x) => `<option value="${x}" ${x === st.ps ? "selected" : ""}>${x || "Todas"}</option>`).join("")}</select></label>`;
  }
  const run_ = () => { [...document.querySelectorAll("#view table")].forEach((tb, i) => { try { apply(tb, i); } catch (e) { console.error("lista", e); } }); };
  const tabla = (k) => [...document.querySelectorAll("#view table")].find((t) => t.dataset.vbk === k);

  /* ventanitas */
  let pop = null; const cerrar = () => { pop?.remove(); pop = null; };
  function abrir(bt, tb, k) {
    cerrar(); const { key, cats, dts, C, hid } = tb._v, st = ST[key]; pop = document.createElement("div"); pop.className = "vbt-pop"; pop.setAttribute("role", "dialog"); pop._k = k; pop._key = key;
    const B = (a, l) => `<button type="button" class="vbt-b" data-vbt="${a}"><span>${l}</span></button>`, iso = (t) => { if (!t) return ""; const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
    if (k === "c") pop.innerHTML = `<h4>Columnas visibles</h4>${C.filter((c) => !c.fixed).map((c) => `<label><input type="checkbox" data-ci="${c.i}" ${hid.includes(c.i) ? "" : "checked"}> ${esc(c.t)}</label>`).join("")}<div class="vbt-pa">${B("cr", "Mostrar todas")}</div>`;
    if (k === "f") pop.innerHTML = `<h4>Filtrar</h4>${cats.map((c) => `<label class="bl">${esc(c.t)}<select class="in" data-fi="${c.i}"><option value="">Todos</option>${c.vals.map((v) => `<option ${st.f[c.i] === v ? "selected" : ""}>${esc(v)}</option>`).join("")}</select></label>`).join("")}<div class="vbt-pa">${B("clr", "Quitar filtros")}</div>`;
    if (k === "d") { const d = st.d || { c: dts[0].i }; pop.innerHTML = `<h4>Fecha</h4>${dts.length > 1 ? `<label class="bl">Columna<select class="in" data-dc>${dts.map((c) => `<option value="${c.i}" ${c.i === d.c ? "selected" : ""}>${esc(c.t)}</option>`).join("")}</select></label>` : ""}<label class="bl">Desde<input class="in" type="date" data-da value="${iso(d.a)}"></label><label class="bl">Hasta<input class="in" type="date" data-db value="${iso(d.b)}"></label><div class="vbt-pa">${B("dh", "Hoy")}${B("dm", "Este mes")}${B("dx", "Quitar")}</div>`; }
    if (k === "e") pop.innerHTML = `<h4>Exportar esta lista</h4><p class="xs subtle">Sale lo que estás viendo, con tus filtros y columnas.</p><div class="vbt-pa v">${B("ex", fe("📊") + "Excel")}${B("ec", fe("📄") + "CSV")}${B("ei", fe("🖨") + "Imprimir o PDF")}</div>`;
    pop.setAttribute("aria-label", pop.querySelector("h4").textContent); document.body.append(pop); const r = bt.getBoundingClientRect(); pop.style.top = r.bottom + scrollY + 6 + "px"; pop.style.left = Math.max(8, Math.min(r.right - pop.offsetWidth, innerWidth - pop.offsetWidth - 8)) + scrollX + "px"; pop.querySelector("input,select,button")?.focus({ preventScroll: true });
  }

  /* exportar */
  const datos = (tb) => { const { C, hid, vis } = tb._v, K = C.filter((c) => !c.fixed && !hid.includes(c.i)); return { K, H: K.map((c) => c.t), R: vis.map((r) => K.map((c) => todo(r.cells[c.i]))), N: vis.map((r) => K.map((c) => { const v = valor(r.cells[c.i]); return typeof v === "number" && pDate(cv(r.cells[c.i])) == null && todo(r.cells[c.i]) === cv(r.cells[c.i]) && !/%|d[ií]a|ms/.test(cv(r.cells[c.i])) ? v : null; })) }; };
  const bajar = (n, blob) => { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = n; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
  const segura = (s) => /^[=+@\t]|^-(?![\d.,\s$]*$)/.test(s) ? "'" + s : s;
  const CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  function zip(A_) {
    const te = new TextEncoder(), P = [], D = []; let off = 0, cd = 0; const u = (...v) => { const b = new Uint8Array(v.reduce((a, x) => a + x[1], 0)); let p = 0; for (const [x, n] of v) for (let i = 0; i < n; i++) b[p++] = (x >>> (8 * i)) & 255; return b; };
    for (const [n, s] of A_) { const N = te.encode(n), d = te.encode(s); let c = 0xFFFFFFFF; for (const x of d) c = CRC[(c ^ x) & 255] ^ (c >>> 8); c = (c ^ 0xFFFFFFFF) >>> 0; const com = [[20, 2], [0x800, 2], [0, 2], [0, 2], [33, 2], [c, 4], [d.length, 4], [d.length, 4], [N.length, 2], [0, 2]];
      P.push(u([0x04034b50, 4], ...com), N, d); const h = u([0x02014b50, 4], [20, 2], ...com, [0, 2], [0, 2], [0, 2], [0, 4], [off, 4]); D.push(h, N); cd += h.length + N.length; off += 30 + N.length + d.length; }
    return new Blob([...P, ...D, u([0x06054b50, 4], [0, 4], [A_.length, 2], [A_.length, 2], [cd, 4], [off, 4], [0, 2])], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  }
  function xlsx({ H, R, N }) {
    const x = (s) => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/[&<>"]/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[m])), c = (s, e = "") => `<c t="inlineStr"${e}><is><t xml:space="preserve">${x(s)}</t></is></c>`, X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', M = "http://schemas.openxmlformats.org/spreadsheetml/2006/main", O = "http://schemas.openxmlformats.org/officeDocument/2006/relationships", Q = "http://schemas.openxmlformats.org/package/2006/";
    const an = H.map((h, i) => Math.min(50, Math.max(10, h.length + 3, ...R.map((r) => r[i].length + 2))));
    return zip([["[Content_Types].xml", `${X}<Types xmlns="${Q}content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`],
      ["_rels/.rels", `${X}<Relationships xmlns="${Q}relationships"><Relationship Id="r1" Type="${O}/officeDocument" Target="xl/workbook.xml"/></Relationships>`], ["xl/workbook.xml", `${X}<workbook xmlns="${M}" xmlns:r="${O}"><sheets><sheet name="Lista" sheetId="1" r:id="r1"/></sheets></workbook>`],
      ["xl/_rels/workbook.xml.rels", `${X}<Relationships xmlns="${Q}relationships"><Relationship Id="r1" Type="${O}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="r2" Type="${O}/styles" Target="styles.xml"/></Relationships>`],
      ["xl/styles.xml", `${X}<styleSheet xmlns="${M}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFF841A"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="3"><xf/><xf fontId="1" fillId="2" applyFont="1" applyFill="1"/><xf numFmtId="4" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`],
      ["xl/worksheets/sheet1.xml", `${X}<worksheet xmlns="${M}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" state="frozen"/></sheetView></sheetViews><cols>${an.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("")}</cols><sheetData><row>${H.map((h) => c(h, ' s="1"')).join("")}</row>${R.map((r, i) => `<row>${r.map((v, j) => N[i][j] != null ? `<c${Number.isInteger(N[i][j]) ? "" : ' s="2"'}><v>${N[i][j]}</v></c>` : c(v)).join("")}</row>`).join("")}</sheetData></worksheet>`]]);
  }
  function exportar(tb, k) {
    const D = datos(tb), nom = txt(document.querySelector("#view h1")) || "Lista", arch = nom.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + "-" + todayISO(); if (!D.R.length) return toast("No hay filas para exportar", "warn");
    if (k === "ex") bajar(arch + ".xlsx", xlsx(D));
    if (k === "ec") bajar(arch + ".csv", new Blob(["\ufeff" + [D.H, ...D.R].map((r) => r.map((v) => `"${segura(v).replace(/"/g, '""')}"`).join(";")).join("\r\n")], { type: "text/csv" }));
    if (k === "ei") return vbAbrir(nom, `<div class="a4 lista">${vbCabeceraA4(esc(nom), `${D.R.length} ${D.R.length === 1 ? "fila" : "filas"}`)}<table><thead><tr>${D.H.map((h) => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${D.R.map((r) => `<tr>${r.map((v) => `<td>${esc(v)}</td>`).join("")}</tr>`).join("")}</tbody></table>${vbPieA4(nom)}</div>`);
    toast(k === "ex" ? "Excel descargado" : "CSV descargado");
  }

  document.addEventListener("click", (e) => {
    const b = e.target.closest?.("[data-vbt]"); if (!b) { if (pop && !e.target.closest(".vbt-pop")) cerrar(); return; }
    const k = b.dataset.vbt, enPop = pop?.contains(b), key = enPop ? pop._key : b.closest("[data-k]")?.dataset.k || b.closest("table")?.dataset.vbk, tb = tabla(key), st = ST[key]; if (!tb || !st) return; e.preventDefault();
    if (["c", "f", "d", "e"].includes(k)) return pop && pop._k === k && pop._key === key ? cerrar() : abrir(b, tb, k);
    if (k === "o") { const i = +b.dataset.i, o = ORD[key]; if (!o || o.i !== i) ORD[key] = { i, d: 1 }; else if (o.d > 0) o.d = -1; else delete ORD[key]; st.pg = 0; run_(); return tabla(key)?.querySelectorAll("th")[i]?.querySelector("button")?.focus({ preventScroll: true }); }
    if (k === "p") { st.pg = +b.dataset.p; run_(); const y = wrapOf(tb).getBoundingClientRect().top; if (y < 90) scrollTo({ top: y + scrollY - 140 }); return; }
    if (["ex", "ec", "ei"].includes(k)) { cerrar(); return exportar(tb, k); }
    if (k === "cr") { st.cols = []; saveLS(key); run_(); return pop.querySelectorAll("[data-ci]").forEach((x) => x.checked = true); }
    const h = new Date(); h.setHours(0, 0, 0, 0); const dc = st.d?.c ?? tb._v.dts[0]?.i;
    if (k === "clr") { st.f = {}; st.d = null; } if (k === "dx") st.d = null; if (k === "dh") st.d = { c: dc, a: +h, b: +h + 864e5 - 1 }; if (k === "dm") st.d = { c: dc, a: +new Date(h.getFullYear(), h.getMonth(), 1), b: +new Date(h.getFullYear(), h.getMonth() + 1, 1) - 1 };
    st.pg = 0; cerrar(); run_();
  });
  document.addEventListener("change", (e) => {
    const t = e.target; if (t.dataset?.vbtPs != null) { const k = t.closest("[data-k]").dataset.k; ST[k].ps = +t.value; ST[k].pg = 0; saveLS(k); return run_(); }
    if (!pop?.contains(t)) return; const k = pop._key, st = ST[k];
    if (t.dataset.ci != null) { st.cols = [...pop.querySelectorAll("[data-ci]")].filter((x) => !x.checked).map((x) => +x.dataset.ci); saveLS(k); }
    else if (t.dataset.fi != null) { st.f[t.dataset.fi] = t.value; st.pg = 0; }
    else { const g = (s) => pop.querySelector(s)?.value, P = (s, f) => { if (!s) return null; const [y, m, d] = s.split("-").map(Number); return +new Date(y, m - 1, d + (f ? 1 : 0)) - (f ? 1 : 0); }; st.d = { c: +(g("[data-dc]") ?? tabla(k)._v.dts[0].i), a: P(g("[data-da]")), b: P(g("[data-db]"), true) }; st.pg = 0; }
    run_();
  });
  document.addEventListener("input", (e) => { if (e.target.dataset?.filtra) { Object.values(ST).forEach((s) => s.pg = 0); setTimeout(run_, 0); } });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") cerrar(); });
  let rz, ancho = innerWidth; addEventListener("resize", () => { if (innerWidth === ancho) return; ancho = innerWidth; cerrar(); clearTimeout(rz); rz = setTimeout(run_, 120); });
  window.vbtRefresh = run_; window.vbtCerrar = cerrar;
})();
</script>
