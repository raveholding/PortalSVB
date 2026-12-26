"""Prueba del portal en computadora y celular.  Uso: python3 html5/pruebas/portal.py [carpeta-capturas]"""
import json, sys, pathlib, datetime as dt
from playwright.sync_api import sync_playwright
RAIZ = pathlib.Path(__file__).resolve().parents[2]; CAP = sys.argv[1] if len(sys.argv) > 1 else None
HTML = sys.argv[2] if len(sys.argv) > 2 else str(RAIZ / "index.html")
now = dt.datetime.now(dt.timezone.utc); iso = lambda d: d.strftime("%Y-%m-%dT%H:%M:%S.000Z")
sis = json.loads((RAIZ / "monitor/sistemas.json").read_text())
def ent(s, i):
    caido = "Clinicadelapc" in s["url"]
    return {**s, "ok": not caido, "http": 404 if caido else 200, "lat": 180 + i * 9, "error": "Error 404" if caido else None, "ts": iso(now), "desde": iso(now - dt.timedelta(hours=3)),
        "version": "27.97" if "AlmacenRAVE" in s["url"] else "27.64" if "Sebachavez" in s["url"] else "29.8" if "MovimientoInt" in s["url"] else None, "actualizado": iso(now - dt.timedelta(days=i)),
        "dias": {(now - dt.timedelta(days=d)).strftime("%Y-%m-%d"): [96, 90 if caido and d < 2 else 96] for d in range(20)}, "m": [[iso(now - dt.timedelta(minutes=15 * k)), 150 + k * 7 % 90] for k in range(40, 0, -1)]}
clave = lambda u: u.split("//")[1].lower().rstrip("/")
ESTADO = {"v": 1, "generado": iso(now), "sistemas": {clave(s["url"]): ent(s, i) for i, s in enumerate(sis)}}
errores = []; ok = 0
def ver(c, t):
    global ok
    if c: ok += 1
    else: errores.append(t); print("FALLA", t)
FB = """(() => { const D = window.__D = %s; const snap = (p) => ({ id: p.split('/')[1], exists: () => p in D, data: () => D[p] && JSON.parse(JSON.stringify(D[p])), ref: p });
 const sel = (q) => Object.keys(D).filter((p) => p.startsWith(q.c + '/') && (q.w || []).every(([f, v]) => D[p][f] === v)).map(snap);
 const L = []; const emit = () => L.forEach((l) => l()); window.__den = [];
 const fs = { initializeFirestore: () => ({}), getFirestore: () => ({}), persistentLocalCache: () => 0, persistentMultipleTabManager: () => 0, doc: (_, c, i) => i ? c + '/' + i : c, collection: (_, c) => ({ c }), query: (q, ...x) => ({ c: q.c, w: x.filter(Boolean) }), where: (f, _, v) => [f, v], orderBy: () => null, limit: () => null,
  getDoc: async (p) => snap(p), getDocs: async (q) => ({ docs: sel(q) }), setDoc: async (p, d) => { D[p] = d; }, updateDoc: async (p, d) => Object.assign(D[p], d),
  writeBatch: () => { const o = []; return { set: (p, d) => o.push([p, d]), delete: (p) => o.push([p]), commit: async () => { for (const [p, d] of o) d ? D[p] = JSON.parse(JSON.stringify(d)) : delete D[p]; emit(); } }; },
  onSnapshot: (q, a, b) => { const cb = typeof a === 'function' ? a : b; const seen = {}; const f = () => { if (typeof q === 'string') return cb(snap(q)); const s = sel(q), ch = []; for (const d of s) { const j = JSON.stringify(d.data()); if (seen[d.id] !== j) { ch.push({ type: d.id in seen ? 'modified' : 'added', doc: d }); seen[d.id] = j; } } for (const id of Object.keys(seen)) if (!s.some((d) => d.id === id)) { delete seen[id]; ch.push({ type: 'removed', doc: { id } }); } cb({ docs: s, docChanges: () => ch }); }; L.push(f); setTimeout(f, 5); return () => L.splice(L.indexOf(f), 1); } };
 window.FB = { app: { initializeApp: () => ({}) }, fs, auth: { getAuth: () => ({}), useDeviceLanguage() { }, getRedirectResult: async () => null, signOut: async () => { }, sendEmailVerification: async () => { window.__mail = 1; }, onAuthStateChanged: (a, cb) => setTimeout(() => cb(a.currentUser = { reload: async () => { a.currentUser.emailVerified = !!window.__conf; }, getIdToken: async () => '', email: '%s', emailVerified: %s, displayName: 'Ana', providerData: [] }), 10) } }; })();"""
def base():
    c = lambda **k: k
    return {"svb_members/ana@taller.com": c(role="client_admin", clientId="c1", active=True, name="Ana"), "svb_meta/main": c(settings={"company": "Vincular Business"}, rolePerms={}, seq={}, metrics={}, createdAt=iso(now)), "svb_meta/public": c(company="Vincular Business"),
        "svbd_users/u9": c(id="u9", name="Ana", email="Ana@taller.com", role="client_admin", clientId="c1", active=True, _cid="c1"), "svbd_clients/c1": c(id="c1", legalName="Taller Uno", status="active", ownerId="u1", createdAt=iso(now), notes="paga siempre tarde", _cid="c1"), "svbd_clients/c2": c(id="c2", legalName="Otro", status="active", ownerId="u1", _cid="c2"),
        "svbd_plans/p1": c(id="p1", name="Base", tier=1, price=62500, features=["x"], active=True),
        "svbd_tickets/t1": c(id="t1", number=7, clientId="c2", subject="de otro", description="x", category="general", priority="low", status="open", openedBy="u1", at=iso(now), slaDue=iso(now + dt.timedelta(days=9)), _cid="c2"), "svbd_tickets/t2": c(id="t2", number=6, clientId="c1", subject="mío", description="x", category="general", priority="low", status="open", openedBy="u9", at=iso(now), slaDue=iso(now + dt.timedelta(days=9)), _cid="c1"),
        "svbd_ticketMessages/m1": c(id="m1", ticketId="t2", authorId="u1", body="cliente difícil", internal=True, at=iso(now), _cid="c1")}
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    def pagina(w, h, url="?local", init=None):
        cx = b.new_context(viewport={"width": w, "height": h}); pg = cx.new_page()
        pg.on("pageerror", lambda e: ver(False, "error JS: " + str(e)))
        def ruta(r):
            u = r.request.url
            if "functions/v1/monitor" in u: return r.fulfill(json=ESTADO, headers={"access-control-allow-origin": "*"})
            return r.continue_() if u.startswith("file") else r.abort()
        pg.route("**/*", ruta)
        if init: pg.add_init_script(init)
        pg.goto("file://" + HTML + url); pg.wait_for_timeout(700); return pg
    foto = lambda pg, n, full=False: CAP and pg.screenshot(path=f"{CAP}/{n}.png", full_page=full)
    if "--nube" not in sys.argv:
      for modo, w, h in (("pc", 1280, 860), ("cel", 390, 844)):
        pg = pagina(w, h); pg.locator(".ucard").first.click(); pg.wait_for_timeout(400); foto(pg, modo + "-resumen")
        def desborde(n): ver(pg.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), f"{modo}: {n} se pasa de ancho")
        T = lambda: pg.inner_text("#view")
        ver("Clínica de la PC" in T() and "no funciona" in T(), modo + ": el resumen avisa la caída"); desborde("resumen")
        ver(pg.evaluate("S.clients.filter((c) => c.tipoSistema === 'personalizado').length === 5 && S.clients.find((c) => c.id === 'c-bacano').status === 'active'"), modo + ": personalizados son clientes")
        ver(pg.evaluate("(() => { const b = S.clients.find((c) => c.id === 'c-bacano'), g = { ...b }; delete b.tipoSistema; delete b.base; b.status = 'lead'; asegurarPersonalizados(); const uno = b.status === 'active' && b.base === 'equipo'; b.tipoSistema = ''; b.status = 'paused'; b.base = 'vb'; asegurarPersonalizados(); const dos = b.status === 'paused' && b.base === 'vb' && b.tipoSistema === ''; Object.assign(b, g); return uno && dos; })()"), modo + ": personalizados una sola vez, respeta lo cargado")
        ver(pg.evaluate("S.clients.every((c) => !('notes' in c)) && S.clientPrivate.length === 9"), modo + ": notas internas separadas")
        pg.evaluate("""() => {           const d = (n) => addDays(todayISO(), n); const x = [['c-almacenrave','vb-total',40],['c-sebachavez','vb-crecer',3],['c-medicinalterps','vb-pro',-4],['c-cannabismatica','vb-pro',-20]];
          for (const [c, p, n] of x) { const s = createSubscription(c, p); db.update('subscriptions', s.id, { vence: d(n) }); } render(); }""")
        ver(pg.evaluate("S.subscriptions.map((s) => subEstado(s).k).join()") == "aldia,porvencer,gracia,vencida", modo + ": estados de vencimiento")
        ver(pg.evaluate("[sumarMeses('2026-01-31',1), sumarMeses('2026-12-15',1), sumarMeses('2028-02-29',12)].join()") == "2026-02-28,2027-01-15,2029-02-28", "fechas de renovación")
        for r in ("clientes", "cliente?id=c-sebachavez", "cobros", "monitor", "crm", "caja", "soporte", "documentos", "rrhh", "cms", "auditoria", "ajustes"):
            pg.evaluate(f"location.hash='#/{r}'"); pg.wait_for_timeout(250); n = r.split("?")[0]; ver(len(T()) > 60 and pg.evaluate("document.querySelector('#view').dataset.route") == n, f"{modo}: abre {n}")
            if n in ("clientes", "cliente", "cobros", "monitor"): foto(pg, f"{modo}-{n}"); desborde(n)
        # pago con caja abierta
        pg.evaluate("openSession('reg1', 0); location.hash='#/cobros'"); pg.wait_for_timeout(250)
        pg.locator("tr", has_text="SebaChavez").get_by_text("Registrar pago").click(); pg.wait_for_timeout(200); pg.select_option("[name=meses]", "3")
        ver(pg.input_value("[name=amount]") == "249375", "importe trimestral con 5 %"); foto(pg, modo + "-pago"); pg.click(".modal-f .primary"); pg.wait_for_timeout(300)
        ver(pg.evaluate("(() => { const s = activeSub('c-sebachavez'); return s.vence === sumarMeses(addDays(todayISO(), 3), 3) && S.documents.length === 1 && S.documents[0].total === 249375 && subEstado(s).k === 'aldia'; })()"), modo + ": el pago corre el vencimiento y emite recibo")
        # recibo: imprimir en tres tamaños
        ver("Recibo listo" in pg.inner_text("#modal-root") and "wa.me/549" in (pg.locator("#modal-root a.wa").get_attribute("href") or ""), modo + ": ofrece imprimir y WhatsApp")
        with pg.expect_popup() as pw_: pg.click("#modal-root [data-act=doc-print]")
        rc = pw_.value; rc.wait_for_timeout(250); tx = rc.inner_text("body"); ver("249.375" in tx and "SebaChavez" in tx and "0001-00000001" in tx, modo + ": ticket con los datos")
        anchos = []
        for v in ("p80", "p58", "pa4"): rc.select_option("select", v); anchos.append(rc.evaluate("document.querySelector('.tk').getBoundingClientRect().width"))
        ver(anchos[1] < anchos[0] < anchos[2], modo + f": tamaños de papel {anchos}"); ver(rc.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), modo + ": el recibo entra en la pantalla"); CAP and rc.screenshot(path=f"{CAP}/{modo}-ticket.png"); rc.evaluate("localStorage.removeItem('svb_papel')"); rc.close(); pg.click("#modal-root [data-act=modal-close] >> nth=0")
        pg.evaluate("location.hash='#/recibos'"); pg.wait_for_timeout(250); ver(pg.locator("#rec-tabla tbody tr").count() == 1 and "Transferencia" in T(), modo + ": pantalla Recibos"); desborde("recibos"); foto(pg, modo + "-recibos")
        # listas: orden, filtro, columnas, páginas y exportar
        pg.evaluate("location.hash='#/clientes'"); pg.wait_for_timeout(250); nom = lambda: pg.evaluate("[...document.querySelectorAll('#cli-tabla tbody tr')].filter((r) => r.offsetParent).map((r) => r.cells[0].querySelector('b').textContent)")
        n0 = nom()
        if modo == "pc":
            pg.click("#cli-tabla .thsort >> nth=0"); n1 = nom(); pg.click("#cli-tabla .thsort >> nth=0"); n2 = nom(); ver(n1 == n2[::-1] and n1[0] == "Almacén RAVE" and sorted(n1) == sorted(n0), "ordena por cliente"); pg.click("#cli-tabla .thsort >> nth=0"); ver(nom() == n0, "vuelve al orden original")
            pg.click("#cli-tabla .thsort >> nth=3"); f_ = pg.evaluate("[...document.querySelectorAll('#cli-tabla tbody tr')].map((r) => r.cells[3].innerText.split('\\n')[0])"); fe_ = [x.split('/')[::-1] for x in f_ if '/' in x]; ver(fe_ == sorted(fe_) and len(fe_) >= 3 and all('/' not in x for x in f_[len(fe_):]), "ordena fechas y deja vacías al final"); pg.click("#cli-tabla .thsort >> nth=3"); pg.click("#cli-tabla .thsort >> nth=3")
        pg.click("[data-vbt=f]"); pg.select_option(".vbt-pop select >> nth=0", index=1); val = pg.input_value(".vbt-pop select >> nth=0"); ver(0 < len(nom()) < len(n0), modo + ": filtra por " + val); pg.click(".vbt-pop [data-vbt=clr]"); ver(nom() == n0, modo + ": quita filtros")
        pg.click("[data-vbt=c]"); pg.locator(".vbt-pop label", has_text="Plan").locator("input").uncheck(); ver(pg.evaluate("getComputedStyle(document.querySelector('#cli-tabla tbody tr').cells[2]).display") == "none", modo + ": oculta columna"); pg.click(".vbt-pop [data-vbt=cr]"); pg.keyboard.press("Escape")
        pg.click("[data-vbt=e]"); foto(pg, modo + "-exportar")
        with pg.expect_download() as dl: pg.click("[data-vbt=ex]")
        import zipfile, io, xml.dom.minidom as md; z_ = zipfile.ZipFile(dl.value.path()); ver(z_.testzip() is None and [md.parseString(z_.read(n)) for n in z_.namelist()] and "Almacén RAVE" in z_.read("xl/worksheets/sheet1.xml").decode() and dl.value.suggested_filename.endswith(".xlsx"), modo + ": Excel válido"); CAP and dl.value.save_as(f"{CAP}/lista.xlsx")
        pg.click("[data-vbt=e]")
        with pg.expect_download() as dl: pg.click("[data-vbt=ec]")
        cs = pathlib.Path(dl.value.path()).read_text("utf-8-sig"); ver(len(cs.splitlines()) == len(n0) + 1 and '"Ficha' not in cs, modo + ": CSV con todas las filas")
        pg.evaluate("location.hash='#/monitor'"); pg.wait_for_timeout(250); vis = lambda: pg.evaluate("[...document.querySelectorAll('#sis-tabla tbody tr')].filter((r) => r.offsetParent).length"); tot = pg.locator("#sis-tabla tbody tr").count()
        ver(vis() == 10 and f"de {tot}" in pg.inner_text(".vbt-pg"), modo + ": páginas de 10"); pg.click(".vbt-pg [aria-label=Siguiente]"); ver(vis() == min(10, tot - 10), modo + ": página 2"); desborde("sistemas"); pg.evaluate("render()"); ver(vis() == min(10, tot - 10), modo + ": al refrescar queda en la página")
        # barras
        if modo == "pc":
            ver(pg.evaluate("document.querySelector('.side').offsetWidth") == 256 and pg.locator(".side .fe").count() > 12, "barra lateral abierta con íconos"); pg.mouse.move(700, 500); pg.click("[data-act=menu-fijar]"); pg.mouse.move(700, 500); pg.wait_for_timeout(350); ver(pg.evaluate("document.querySelector('.side').offsetWidth") == 68, "se pliega"); x0 = pg.evaluate("document.querySelector('.main').offsetLeft"); foto(pg, "pc-plegada")
            pg.hover(".side .nav"); pg.wait_for_timeout(350); ver(pg.evaluate("document.querySelector('.side').offsetWidth") == 256 and pg.evaluate("document.querySelector('.main').offsetLeft") == x0, "se despliega encima sin mover la pantalla"); pg.click("[data-act=menu-fijar]"); pg.click(".side .sec >> nth=0"); ver(pg.locator(".side a[href='#/clientes']:visible").count() == 0, "cierra un grupo"); pg.evaluate("render()"); ver(pg.locator(".side a[href='#/clientes']:visible").count() == 0, "recuerda el grupo cerrado"); pg.click(".side .sec >> nth=0")
            pg.keyboard.press("F1"); ver("Registrar cobro" in pg.inner_text("#modal-root"), "F1 abre el cobro"); pg.click(".modal-f .primary"); pg.wait_for_timeout(150); ver("Registrar pago" in pg.inner_text("#modal-root"), "sigue al pago del cliente"); pg.keyboard.press("Escape")
        else:
            ver(pg.locator(".bbar > *").count() == 6 and pg.locator(".bbar > *:visible").count() == 6, "barra de abajo con Más"); pg.click(".bbar [data-act=menu]"); pg.wait_for_timeout(350); ver(pg.evaluate("document.querySelector('.side').getBoundingClientRect().left") == 0, "Más abre el menú"); foto(pg, "cel-menu"); pg.mouse.click(370, 300); pg.wait_for_timeout(300); ver(pg.evaluate("document.querySelector('.side').getBoundingClientRect().left") < -200, "tocar afuera lo cierra")
            ver(pg.evaluate("[...document.querySelectorAll('.top button, .bbar > *')].filter((x) => x.offsetParent).every((x) => x.offsetHeight >= 40 && x.offsetWidth >= 40)"), "botones grandes en el celular")
        # asistente
        pg.click("#as-open"); foto(pg, modo + "-asistente")
        def dice(q): pg.evaluate("(q) => { AS.open = true; asPedir(q) }", q); pg.wait_for_timeout(120); return pg.evaluate("AS.log.at(-1).m")
        antes_ = pg.evaluate("JSON.stringify([S.clients, S.subscriptions, S.documents, S.tickets])")
        for q, r in (("¿Qué sistemas están caídos?", "Clínica de la PC"), ("quién debe", "Cannabismatica"), ("qué vence esta semana", "ningún plan"), ("cuánto facturo por mes", "$"), ("cómo está Cannabismatica", "Plan vencido"), ("tickets abiertos", "tickets"), ("imprimir el último recibo", "SebaChavez"), ("imprimime el recibo de bacano", "todavía no tiene"), ("borrá el cliente Bacano", "no lo hago"), ("dar de baja a Bacano", "no lo hago"), ("quién ganó el mundial", "No entendí"), ("escribile a Seba", "Te dejé el mensaje"), ("qué podés hacer", "quién debe"), ("cuántos clientes tengo", "8"), ("qué tengo pendiente", "tema")):
            a_ = dice(q); ver(r.lower() in a_.lower(), f"{modo}: asistente «{q}» → {a_[:90]}")
        ver(pg.evaluate("JSON.stringify([S.clients, S.subscriptions, S.documents, S.tickets])") == antes_, modo + ": el asistente no cambia datos")
        dice("llevame a contratos"); ver(pg.evaluate("route()") == "documentos", "asistente navega"); dice("ficha de Bacano"); ver(pg.evaluate("location.hash").split("=")[-1] == pg.evaluate("S.clients.find((c) => c.tradeName === 'Bacano').id"), "asistente abre ficha")
        dice("registrar pago de SebaChavez"); ver("Registrar pago" in pg.inner_text("#modal-root") and pg.evaluate("S.documents.length") == 1, modo + ": el cobro lo confirma la persona"); pg.evaluate("closeModal(); AS.open = false; asPintar()")
        pg.evaluate("""() => { window.SpeechRecognition = class { start() { setTimeout(() => { this.onresult({ results: [[{ transcript: 'cuántos clientes tengo' }]] }); this.onend(); }, 150); } stop() { } abort() { } }; window.__v = []; speechSynthesis.speak = (u) => __v.push(u.text); AS.open = true; AS.log = []; asPintar(); }""")
        pg.click("[data-act=as-oir]"); ver("Escuchando" in pg.inner_text("#as-dock"), modo + ": micrófono"); pg.wait_for_timeout(400); ver("8 clientes" in pg.inner_text("#as-log") and pg.evaluate("__v.length") == 1, modo + ": contesta hablando"); foto(pg, modo + "-asistente-voz"); pg.evaluate("AS.open = false; asPintar()")
        # importar y reasignar sistemas
        pg.evaluate("location.hash='#/monitor'"); pg.wait_for_timeout(250); pg.evaluate("S.resources = S.resources.filter((r) => r.clientId); render()"); antes = pg.evaluate("S.resources.length"); pg.click("[data-act=sis-importar]"); pg.wait_for_timeout(150); pg.click(".modal-f .primary"); pg.wait_for_timeout(500)
        ver(pg.evaluate("S.resources.length") == len(sis) and antes == 14, modo + ": agrega los sistemas que faltan")
        ver(pg.evaluate("S.alerts.filter((a) => a.status === 'open').length") == 1, modo + ": una sola alerta por la caída")
        ver(pg.evaluate("ultimaVB() === '27.97' && atrasada('27.64') && !atrasada('29.8') && !atrasada('3.8.2')"), modo + ": última versión VB")
        pg.fill("[data-filtra]", "taller"); ver(pg.locator("#sis-tabla tbody tr:visible").count() == 3, modo + ": filtro de sistemas")
        # plan FREE y planes de la web
        pg.evaluate("location.hash='#/crm'"); pg.wait_for_timeout(250); pr = lambda: pg.evaluate("[...document.querySelectorAll('.pl')].map((x) => x.querySelector('h3').textContent + ' ' + x.querySelector('.pr').textContent.replace(/[^0-9]/g, ''))")
        ver(pr() == ["FREE 0", "Base 62500", "Crecer 87500", "Pro 119000", "Total 175000"], f"{modo}: planes de la web {pr()}"); pg.click("[data-act=plan-periodo][data-id='12']"); ver(pr() == ["FREE 0", "Base 50000", "Crecer 70000", "Pro 95200", "Total 140000"], f"{modo}: precios pagando el año {pr()}"); desborde("planes"); foto(pg, modo + "-planes", True); pg.click("[data-act=plan-periodo][data-id='1']")
        mrr = pg.evaluate("kpis().mrr"); pg.evaluate("location.hash='#/cobros'"); pg.wait_for_timeout(200); pg.locator("tr", has_text="Hashishi Grow Labs").get_by_text("Cargar plan").click(); pg.check("[name=planId][value=vb-free]"); pg.click(".modal-f .primary"); pg.wait_for_timeout(250)
        fila = pg.locator("tr", has_text="Hashishi Grow Labs").inner_text(); ver("FREE" in fila and "Gratis" in fila and "No vence" in fila and "Registrar pago" not in fila, f"{modo}: cliente FREE en Cobros: {fila!r}")
        ver(pg.evaluate("(() => { const c = S.clients.find((c) => c.tradeName === 'Hashishi Grow Labs'), s = activeSub(c.id); let e = 0; try { registrarPago(s.id, { vence: '2027-05-05', amount: 1, method: 'cash' }) } catch { e = 1 } return e && s.vence === null && !s.trial && subEstado(s).k === 'free' && salud(c.id).motivos.every((m) => !/lan/.test(m)); })()") and pg.evaluate("kpis().mrr") == mrr, modo + ": FREE no vence, no se cobra y no suma abono")
        pg.evaluate("A.cobrar()"); ver("Hashishi Grow Labs" not in pg.inner_text("#modal-root") and "SebaChavez" in pg.inner_text("#modal-root"), modo + ": FREE no figura para cobrar"); pg.evaluate("closeModal()")
        pg.evaluate("""() => { const c = S.clients.find((c) => c.tradeName === 'Hashishi Grow Labs'); window.__u = S.session.userId; saveUser({ name: 'Baca', email: 'baca@x.com', role: 'client_admin', clientId: c.id }); S.session.userId = S.users.at(-1).id; UI.ptab = 'inicio'; location.hash = ''; render(); }"""); pg.wait_for_timeout(250)
        ver("No pagás nada" in T() and "Avisar un pago" not in T() and "Ya pagué" not in T(), modo + ": inicio del cliente FREE"); foto(pg, modo + "-free-inicio"); pg.locator("[data-act=ptab][data-id=plan]:visible").first.click(); pg.wait_for_timeout(150); ver(pg.locator(".pl.actual").inner_text().startswith("FREE") and pg.locator("[data-act=portal-upgrade]").count() == 4, modo + ": ve su plan FREE y los otros cuatro"); desborde("plan FREE"); foto(pg, modo + "-free-plan", True)
        pg.click("[data-act=plan-periodo][data-id='12']"); pg.click("[data-act=portal-upgrade] >> nth=0"); pg.click("#ask-ok"); pg.wait_for_timeout(250); ver(pg.evaluate("(() => { const t = S.tickets.at(-1); return t.category === 'upgrade' && /Base/.test(t.subject) && /1 año/.test(t.description); })()") and "Ya recibimos" in T(), modo + ": pide pasar de FREE a Base, por año")
        pg.evaluate("S.session.userId = __u; UI.ptab = 'inicio'; UI.periodo = 1; const s = activeSub(S.clients.find((c) => c.tradeName === 'Hashishi Grow Labs').id); changePlan(s.id, 'vb-base'); location.hash = '#/monitor'; render()"); ver(pg.evaluate("subEstado(activeSub(S.clients.find((c) => c.tradeName === 'Hashishi Grow Labs').id)).k") == "sinfecha" and pg.evaluate("S.tickets.at(-1).status") == "resolved", modo + ": pasa de FREE a Base")
        pg.evaluate("(() => { S.plans = S.plans.filter((p) => p.code !== 'FREE'); const b = S.plans.find((p) => p.code === 'BASE'); b.price = 70000; asegurarPlanes(); asegurarPlanes(); })()"); ver(pg.evaluate("S.plans.filter((p) => p.code === 'FREE').length === 1 && S.plans.find((p) => p.code === 'BASE').price === 70000"), modo + ": suma FREE sin tocar los precios cargados"); pg.evaluate("S.plans.find((p) => p.code === 'BASE').price = 62500")
        # vista previa y portal
        pg.evaluate("location.hash='#/cliente?id=c-sebachavez'"); pg.wait_for_timeout(250); pg.click("[data-act=cli-preview]"); pg.wait_for_timeout(200)
        ver("Así ve el portal" in pg.inner_text(".pv-bar"), "vista previa"); n = pg.evaluate("S.tickets.length"); pg.click("[data-act=portal-pago] >> nth=0"); ver(pg.evaluate("S.tickets.length") == n and not pg.inner_html("#modal-root"), "la vista previa no carga nada")
        pg.click("[data-act=cli-preview-fin]")
        pg.evaluate("""() => { saveUser({ name: 'Seba', email: 'seba@x.com', role: 'client_admin', clientId: 'c-sebachavez' }); S.session.userId = S.users.at(-1).id; location.hash = ''; render(); }"""); pg.wait_for_timeout(300)
        for t in ("inicio", "sistema", "pagos", "soporte", "plan"):
            pg.locator(f"[data-act=ptab][data-id={t}]:visible").first.click(); pg.wait_for_timeout(150); foto(pg, f"{modo}-portal-{t}"); desborde("portal " + t); ver("undefined" not in T() and "null" not in T(), f"portal {t} sin huecos")
        pg.locator("[data-act=ptab][data-id=inicio]:visible").first.click(); pg.locator("[data-act=portal-pago]").first.click(); pg.wait_for_timeout(150); pg.click(".modal-f .primary"); pg.wait_for_timeout(250)
        ver("Recibimos tu aviso" in T(), modo + ": aviso de pago"); ver(pg.evaluate("!!pagoInformado('c-sebachavez')"), "el equipo recibe el aviso")
        for q, r in (("cómo está mi sistema", "funciona"), ("cuándo vence mi plan", "Crecer"), ("mi último recibo", "0001-00000001"), ("quién debe", "No entendí"), ("ficha de Bacano", "No entendí"), ("cuántos clientes tengo", "No entendí")):
            pg.evaluate("(q) => { AS.open = true; asPedir(q) }", q); a_ = pg.evaluate("AS.log.at(-1).m"); ver(r.lower() in a_.lower(), f"{modo}: cliente «{q}» → {a_[:90]}")
        pg.evaluate("asPedir('no puedo imprimir tickets')"); pg.wait_for_timeout(150); ver(pg.input_value("#portal-ticket [name=description]") == "no puedo imprimir tickets", modo + ": pedido de ayuda dictado"); pg.evaluate("AS.open = false; asPintar()")
        ver("Registrar cobro" not in pg.inner_text("#root") and pg.locator("[href='#/cobros']").count() == 0, modo + ": el cliente no ve el menú del equipo")
        pg.click("[data-act=theme] >> visible=true"); pg.wait_for_timeout(200); foto(pg, modo + "-portal-oscuro")
        pg.evaluate("S.session.userId='u1'; location.hash='#/clientes'; render()"); pg.wait_for_timeout(200); foto(pg, modo + "-clientes-oscuro")
        ver(pg.evaluate("verifyAudit().ok"), "auditoría íntegra")
    # ───── nube (Firebase simulado) ─────
    pg = pagina(1280, 860, "", FB % (json.dumps(base()), "ana@taller.com", "false")); pg.wait_for_timeout(900)
    ver("Confirmá tu correo" in pg.inner_text("#root") and pg.evaluate("S.clients.length") == 0, "nube: sin confirmar el correo no ve datos"); foto(pg, "alta-confirmar")
    pg.click("[data-act=gate-confirmar]"); pg.wait_for_timeout(200); ver(pg.locator("[data-route=portal]").count() == 0, "nube: no alcanza con tocar el botón")
    pg.click("[data-act=gate-reenviar]"); pg.evaluate("window.__conf = true"); pg.click("[data-act=gate-confirmar]"); pg.wait_for_timeout(900)
    entro = pg.locator("[data-route=portal]").count() == 1; ver(entro, "nube: el cliente entra a su portal")
    if entro and "--nube" not in sys.argv:
        ver(pg.evaluate("S.tickets.length === 1 && S.clients.length === 1"), "nube: sólo ve lo suyo")
        pg.evaluate("createTicket({ clientId: 'c1', subject: 'Ayuda', description: 'No puedo imprimir tickets' })"); pg.wait_for_timeout(900)
        ver(pg.evaluate("Object.entries(__D).some(([k, v]) => k.startsWith('svbd_tickets/') && v.subject === 'Ayuda' && v.number === null && v._cid === 'c1')"), "nube: ticket del cliente guardado")
        ver(pg.evaluate("!Object.keys(__D).some((k) => k.startsWith('svb_audit/'))"), "nube: el cliente no toca la auditoría")
        D = pg.evaluate("__D")
        D.update({"svbd_documents/viejo": {"id": "viejo", "clientId": "c1", "type": "receipt", "total": 5, "pos": 1, "number": 1, "status": "issued", "issuedAt": iso(now), "_cid": "c1"}, "svbd_users/s2": {"id": "s2", "name": "Mateo", "email": "mateo@vb.com", "role": "partner", "active": True, "_cid": None}, "svb_inbox/i1": {"updatedAt": 1, "createdAt": 1, "name": "x", "status": "new", "messages": []}, "svb_audit/a": {"id": 1, "hash": "h", "ts": iso(now), "prev": "", "actorName": "x", "actorRole": "owner", "action": "X", "table": "system"}})
        q = pagina(1280, 860, "", FB % (json.dumps(D), "vincularbusiness@gmail.com", "true")); q.wait_for_timeout(2600)
        ver(q.evaluate("Cloud.ready && Cloud.leader"), "nube: entra el equipo"); 
        ver(q.evaluate("!!S.users.find((u) => u.id === 'u9').entro"), "nube: el equipo ve que el cliente ya entró")
        ver(q.evaluate("Object.values(__D).find((v) => v.subject === 'Ayuda').number") == 8, "nube: numeración correlativa")
        ver(q.evaluate("__D['svbd_ticketMessages/m1']._cid === null && !('notes' in __D['svbd_clients/c1']) && __D['svbd_clientPrivate/c1'].notes === 'paga siempre tarde' && __D['svbd_clientPrivate/c1']._cid === null"), "nube: lo interno queda fuera del alcance del cliente")
        # portal con los abonos viejos: pasa solo a los planes de la web y respeta a quien ya tenía uno
        import copy; V = copy.deepcopy(D); V.pop("svbd_plans/p1")
        V.update({"svbd_plans/p1": {"id": "p1", "code": "ESENCIAL", "name": "Abono Esencial", "tier": 1, "price": 50000, "features": ["x"], "active": True}, "svbd_plans/p2": {"id": "p2", "code": "PRO_IA", "name": "Abono Pro + IA", "tier": 2, "price": 80000, "ai": True, "features": ["x"], "active": True}, "svbd_subscriptions/s1": {"id": "s1", "clientId": "c1", "planId": "p2", "status": "active", "priceOverride": None, "startedAt": "2026-01-01", "vence": "2027-01-28", "_cid": "c1"}})
        w_ = pagina(390, 844, "", FB % (json.dumps(V), "vincularbusiness@gmail.com", "true")); w_.wait_for_timeout(2600)
        ver(w_.evaluate("Object.values(__D).filter((v) => v.tier != null && v.active).map((v) => v.name + ' ' + v.price).sort().join()") == "Base 62500,Crecer 87500,FREE 0,Pro 119000,Total 175000", "nube: los planes viejos pasan a los de la web")
        ver(w_.evaluate("(() => { const s = activeSub('c1'); return s.planId === 'p2' && subPrice(s) === 80000 && s.vence === '2027-01-28'; })()"), "nube: el cliente conserva su plan, precio y vencimiento")
        w_.evaluate("A['sub-editar']({ dataset: { id: 's1' } })"); w_.wait_for_timeout(100); o_ = w_.evaluate("[...document.querySelectorAll('[name=planId]')].map((x) => x.nextElementSibling.querySelector('b').textContent + ' · ' + x.nextElementSibling.querySelector('small').textContent)"); ver([x.split(" ·")[0] for x in o_] == ["FREE", "Base", "Crecer", "Pro", "Total", "Abono Pro + IA"] and "anterior" in o_[-1], f"nube: lista de planes al editar {o_}")
        w_.check("[name=planId][value=vb-pro]"); w_.click(".modal-f .primary"); w_.wait_for_timeout(900); ver(w_.evaluate("(() => { const s = __D['svbd_subscriptions/s1']; return s.planId === 'vb-pro' && s.vence === '2027-01-28'; })()"), "nube: se lo cambia a Pro y sigue el vencimiento"); n_ = w_.evaluate("S.audit.length"); w_.evaluate("asegurarPlanes()"); ver(w_.evaluate("S.audit.length") == n_, "no se repite")
        # cobrar por WhatsApp: FREE sin vencimiento, mensaje, enlace, QR, comprobante y recibo
        K_ = copy.deepcopy(V); K_["svbd_clients/c1"].update(tradeName="Taller Uno I+D", phone="3871234567"); K_["svbd_subscriptions/s1"].update(vence=(now + dt.timedelta(days=5)).strftime("%Y-%m-%d"), priceOverride=70000); K_["svbd_registers/reg1"] = {"id": "reg1", "name": "Caja Principal", "pos": 1, "location": "Salta"}
        for an, al in ((390, 844), (1280, 860)):
            k_ = pagina(an, al, "", FB % (json.dumps(K_), "vincularbusiness@gmail.com", "true")); k_.wait_for_timeout(2600); k_.evaluate("window.open = (u) => { window.__wa = u; return null; }")
            k_.evaluate("A['sub-editar']({ dataset: { id: 's1' } })"); vis = lambda n: k_.locator(f"#modal-form [name={n}]").is_visible()
            ver(vis("vence") and vis("precio"), "cobro: plan pago pide precio y vencimiento"); k_.check("#modal-form [name=planId][value=vb-free]"); ver(not vis("vence") and not vis("precio"), "cobro: el FREE no pide vencimiento"); foto(k_, f"plan-free-{an}")
            k_.check("#modal-form [name=planId][value=vb-pro]"); ver(vis("vence") and k_.input_value("#modal-form [name=vence]") != "", "cobro: al volver a un plan pago propone vencimiento"); k_.evaluate("closeModal()")
            k_.evaluate("location.hash = '#/cobros?avisar=s1'"); k_.wait_for_timeout(500); ver("Datos de cobro" in k_.inner_text("#modal-form"), "cobro: sin alias pide los datos primero")
            k_.fill("[name=alias]", "x"); k_.fill("[name=titular]", "Persona Demo"); k_.click(".modal-f .primary"); ver(k_.locator("[name=alias]").count() == 1, "cobro: rechaza un alias inválido")
            k_.fill("[name=alias]", "negocio.demo.px"); k_.fill("[name=billetera]", "Billetera X"); k_.click(".modal-f .primary"); k_.wait_for_timeout(700); tx_ = k_.input_value("[name=texto]")
            ver(all(x in tx_ for x in ("Hola Taller Uno I+D, ¿cómo estás?", "Abono mensual", "$ 70.000 (setenta mil pesos argentinos)", "Alias: negocio.demo.px", "Titular: Persona Demo", "#/pagar?m=70000&c=Taller%20Uno%20I%2BD")), "cobro: mensaje completo " + tx_); foto(k_, f"cobro-{an}")
            k_.select_option("[name=tipo]", "alta"); k_.fill("[name=monto]", "1250500"); tx_ = k_.input_value("[name=texto]"); ver("100 % BONIFICADA" in tx_ and "un millón doscientos cincuenta mil quinientos pesos" in tx_, "cobro: activación e importe nuevo"); k_.fill("[name=monto]", "70000")
            k_.click("[data-act=cobro-qr]"); k_.wait_for_timeout(200); foto(k_, f"cobro-qr-{an}"); ver(k_.locator("#modal-form svg[role=img] path").count() == 1, "cobro: QR"); k_.click(".modal-f [data-act=sub-cobro]"); k_.wait_for_timeout(150)
            k_.click("[data-act=cobro-wa]"); k_.wait_for_timeout(900); ver(k_.evaluate("__wa").startswith("https://wa.me/5493871234567?text=Hola%20Taller") and k_.evaluate("!!__D['svbd_subscriptions/s1'].avisado") and "Cobro enviado" in k_.inner_text("#view"), "cobro: abre WhatsApp y queda anotado"); foto(k_, f"cobros-{an}")
            ver(k_.evaluate("__D['svb_meta/public'].cobro.alias") == "negocio.demo.px" and k_.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), "cobro: datos publicados y entra en pantalla")
            k_.evaluate("A['sub-pago']({ dataset: { id: 's1' } })"); foto(k_, f"pago-{an}"); k_.set_input_files("[name=adj]", str(RAIZ / "icon-192.png")); k_.click(".modal-f .primary"); k_.wait_for_timeout(1200)
            ver("Recibo listo" in k_.inner_text("#modal-form") and k_.evaluate("S.interactions.some((i) => i.adjunto) && Object.keys(__D).some((x) => x.startsWith('svb_files/pago-') && __D[x]._cid === null)"), "cobro: recibo con la caja cerrada y comprobante guardado")
            foto(k_, f"recibo-listo-{an}")
            with k_.expect_download() as dl: k_.click("[data-act=recibo-enviar]")
            ver(dl.value.suggested_filename.endswith(".png"), "cobro: recibo como imagen"); CAP and dl.value.save_as(f"{CAP}/recibo-{an}.png"); k_.close()
            P_ = {"svb_meta/public": {"company": "Vincular Business", "channels": {}, "cobro": {"alias": "negocio.demo.px", "billetera": "Billetera X", "titular": "Persona Demo", "link": "", "qr": ""}}}
            g_ = pagina(an, al, "#/pagar?m=70000&c=Taller%20Uno%20%3Cb%3E", (FB % (json.dumps(P_), "x", "false")).replace("cb(a.currentUser = {", "cb(null && {")); g_.wait_for_timeout(900); x_ = g_.inner_text("#root")
            ver("negocio.demo.px" in x_ and "$ 70.000" in x_.replace("\u00a0", " ") and "Taller Uno <b>" in x_ and "Persona Demo" in x_, "pagar: página pública sin iniciar sesión " + x_[:200]); foto(g_, f"pagar-{an}"); g_.close()
        ver([pg_ for pg_ in [w_.evaluate("[1, 21, 100, 101, 1000, 21000, 87500, 119000, 1000000, 2500000].map(enLetras).join('|')")]][0] == "un|veintiún|cien|ciento un|mil|veintiún mil|ochenta y siete mil quinientos|ciento diecinueve mil|un millón de|dos millones quinientos mil", "importe en letras")
        # lista de sistemas: arriba el cliente, abajo el tipo
        l_ = pagina(390, 844, "", FB % (json.dumps({**V, "svbd_resources/n1": {"id": "n1", "name": "nube", "publicName": "Base de datos en la nube", "endpoint": "https://x.supabase.co", "kind": "supabase_project", "grupo": "cliente", "clientId": "c1", "active": True}}), "vincularbusiness@gmail.com", "true")); l_.wait_for_timeout(2600); l_.evaluate("location.hash='#/monitor?r=n1'"); l_.wait_for_timeout(400)
        f_ = l_.locator("#sis-tabla tr.sel td").first; ver(f_.locator(".t").inner_text() == l_.evaluate("clientName('c1')") and f_.locator(".s").inner_text().endswith("Base de datos en la nube"), "sistemas: cliente arriba y tipo abajo"); foto(l_, "sistemas-390"); l_.close()
        # repetidos: la misma dirección queda una vez y cada cliente ocupa un solo renglón
        U_ = copy.deepcopy(V); mk = lambda i, u, k, c: {"id": i, "name": i, "publicName": k, "endpoint": u, "kind": "supabase_project" if "nube" in k else "website", "grupo": "cliente", "clientId": c, "active": True}
        for r in (mk("z-equipo", "https://sitio.example/a/", "Sitio y panel", "c1"), mk("a-otro", "https://sitio.example/a", "Sitio repetido", None), mk("b-nube", "https://y.supabase.co", "Base de datos en la nube", "c1")): U_["svbd_resources/" + r["id"]] = r
        for an, al in ((390, 844), (1280, 860)):
            u_ = pagina(an, al, "", FB % (json.dumps(U_), "vincularbusiness@gmail.com", "true")); u_.wait_for_timeout(3500); u_.evaluate("quitarRetirados(); location.hash='#/monitor'"); u_.wait_for_timeout(400)
            ver(u_.evaluate("['z-equipo','a-otro','b-nube'].map((i) => S.resources.find((r) => r.id === i).active).join()") == "true,false,true", "repetidos: queda la ficha del cliente")
            ver(u_.evaluate("[...document.querySelectorAll('#sis-tabla .t[href]')].filter((x) => x.textContent === clientName('c1')).length") == 1 and u_.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), "un renglón por cliente"); ver(u_.evaluate("(() => { const w = document.querySelector('#sis-tabla').closest('.tw'); return w.scrollWidth <= w.clientWidth + 1; })()"), f"sistemas: entra el botón de la derecha {an}"); foto(u_, f"agrupado-{an}")
            u_.evaluate("A['sis-ver']({ dataset: { id: 'c1' } })"); x_ = u_.inner_text("#modal-root"); ver("Sitio y panel" in x_ and "Base de datos en la nube" in x_ and u_.locator("#modal-root [data-act=res-edit]").count() >= 2, "ver: muestra cada sistema del cliente"); foto(u_, f"ver-{an}"); u_.close()
        # formularios: sistema, cliente y avisos
        for i_, th_, sv_ in (("ar3", 1500, "warning"), ("ar4", 4000, "critical")): U_["svbd_alertRules/" + i_] = {"id": i_, "metric": "lat", "op": ">", "threshold": th_, "samples": 3, "severity": sv_, "active": True}
        for an, al in ((390, 844), (1280, 860)):
            u_ = pagina(an, al, "", FB % (json.dumps(U_), "vincularbusiness@gmail.com", "true")); u_.wait_for_timeout(3500); u_.evaluate("quitarRetirados()"); M_ = lambda: u_.inner_text("#modal-root")
            ancho = lambda n: ver(u_.evaluate("(() => { const m = document.querySelector('#modal-form'); return m.scrollWidth <= m.clientWidth + 1; })()"), f"{n}: entra en {an}")
            u_.evaluate("A['res-edit']({ dataset: { id: 'z-equipo' } })"); u_.wait_for_timeout(200); x_ = M_(); ver("¿De quién es?" in x_ and "¿Qué es?" in x_ and "Versión" in x_ and not any(w in x_ for w in ("Región", "técnico", "recurso", "host")), "editar sistema: sin datos técnicos"); ancho("editar sistema"); ver(u_.evaluate("(() => { const b = document.querySelector('#modal-form [type=submit]').getBoundingClientRect(); return b.top > 0 && b.bottom <= innerHeight; })()"), "editar: Guardar siempre a la vista"); foto(u_, f"form-sis-{an}")
            ver(u_.evaluate("document.activeElement.id") == "modal-form", "editar: no abre el teclado solo")
            u_.click("#sis-sugs [data-v='Tienda y sistema']"); u_.click("#modal-form [type=submit]"); u_.wait_for_timeout(300)
            ver(u_.evaluate("(() => { const r = S.resources.find((r) => r.id === 'z-equipo'); return [r.publicName, r.clientId, r.active, r.kind, r.endpoint, r.name].join('|'); })()") == "Tienda y sistema|c1|true|website|https://sitio.example/a/|z-equipo", "editar sistema: guarda")
            u_.evaluate("A['res-new']({ dataset: {} })"); u_.wait_for_timeout(200); u_.select_option("#modal-form [name=dueno]", "g:propio"); ver(u_.locator("#sis-sugs").is_hidden() and "Nombre" in M_(), "sistema propio: pide nombre")
            u_.fill("[name=publicName]", "Otro"); u_.fill("[name=endpoint]", "sitio.example/a"); u_.locator("[name=endpoint]").blur(); u_.wait_for_timeout(200); ver("Ya está cargada" in u_.inner_text("#sis-dir"), "sistema: avisa el repetido al escribir")
            u_.click("#modal-form [type=submit]"); u_.wait_for_timeout(200); ver(u_.evaluate("!S.resources.some((r) => r.publicName === 'Otro')"), "sistema: no guarda repetido")
            u_.fill("[name=endpoint]", "abc.supabase.co"); u_.click("#modal-form [type=submit]"); u_.wait_for_timeout(300); ver(u_.evaluate("(() => { const r = S.resources.find((r) => r.publicName === 'Otro'); return r && [r.kind, r.grupo, r.endpoint].join('|'); })()") == "supabase_project|propio|https://abc.supabase.co", "sistema: el tipo sale de la dirección")
            u_.evaluate("A['client-edit']({ dataset: { id: 'c1' } })"); u_.wait_for_timeout(200); ancho("cliente"); foto(u_, f"form-cli-{an}"); u_.locator(".fsec summary").first.click(); u_.fill("[name=taxId]", "30123456789"); u_.fill("[name=tradeName]", "Taller Uno Centro"); u_.click("#modal-form [type=submit]"); u_.wait_for_timeout(300)
            ver(u_.evaluate("(() => { const c = S.clients.find((c) => c.id === 'c1'); return [c.tradeName, c.legalName, c.taxId, c.status].join('|'); })()") == "Taller Uno Centro|Taller Uno|30-12345678-9|active", "cliente: guarda y conserva la razón social")
            u_.evaluate("A['client-new']()"); u_.wait_for_timeout(200); u_.fill("[name=tradeName]", "Kiosco Sol"); u_.click("#modal-form [type=submit]"); u_.wait_for_timeout(300); ver(u_.evaluate("S.clients.some((c) => c.tradeName === 'Kiosco Sol' && c.legalName === 'Kiosco Sol' && c.status === 'lead')"), "cliente nuevo: alcanza con el nombre")
            v_ = u_.evaluate("JSON.stringify(S.alertRules.map((r) => [r.id, r.active, r.threshold, r.samples, r.severity]))"); u_.evaluate("A.rules()"); u_.wait_for_timeout(200); ancho("avisos"); foto(u_, f"form-avisos-{an}"); u_.click("#modal-form [type=submit]"); u_.wait_for_timeout(300)
            ver(v_ == u_.evaluate("JSON.stringify(S.alertRules.map((r) => [r.id, r.active, r.threshold, r.samples, r.severity]))"), "avisos: guardar sin tocar no cambia nada"); u_.evaluate("A.rules()"); u_.wait_for_timeout(200); u_.fill("[name='th:ar3']", "2.5"); u_.click("#modal-form [type=submit]"); u_.wait_for_timeout(300); ver(u_.evaluate("db.get('alertRules','ar3').threshold") == 2500, "avisos: segundos a milisegundos"); u_.close()
        # plan: período, módulos, precio acordado, forma de pago y primer pago
        W_ = copy.deepcopy(V); W_["svbd_subscriptions/s1"]["status"] = "canceled"; W_ = {k: v for k, v in W_.items() if not k.startswith("svbd_documents/")}; W_["svbd_registers/reg1"] = K_["svbd_registers/reg1"]
        for an, al in ((390, 844), (1280, 860)):
            z_ = pagina(an, al, "", FB % (json.dumps(W_), "vincularbusiness@gmail.com", "true")); z_.wait_for_timeout(2600); ab = lambda: (z_.evaluate("A['sub-alta']({ dataset: { id: 'c1' } })"), z_.wait_for_timeout(100)); nota = lambda: z_.inner_text("#sub-nota").replace("\u00a0", " "); mar = lambda n, v: z_.check(f"#modal-form [name={n}][value='{v}']")
            z_.evaluate("S.settings.cobro = { alias: 'negocio.demo.px', titular: 'Persona Demo' }"); ab(); ver("$ 62.500 por mes" in nota() and z_.locator("#pl-mods").is_hidden(), "plan: Base mensual " + nota())
            mar("planId", "vb-crecer"); mar("meses", 3); ver("$ 249.375 cada 3 meses" in nota() and "$ 83.125 por mes" in nota() and "Ahorra $ 13.125" in nota(), "plan: Crecer trimestral " + nota())
            mar("mods", "digital"); mar("mods", "rubro"); ver(z_.locator("[name=mods]:checked").count() == 1 and z_.is_checked("[value=rubro]"), "plan: Crecer lleva un módulo"); foto(z_, f"plan-crecer-{an}")
            z_.evaluate("document.querySelector('#sub-nota').scrollIntoView()"); foto(z_, f"plan-crecer-b-{an}"); ver(z_.evaluate("(() => { const m = document.querySelector('#modal-form'); return m.scrollWidth <= m.clientWidth + 1; })()"), f"plan: entra en {an}")
            mar("planId", "vb-pro"); mar("mods", "digital"); mar("mods", "ventas"); ver(z_.locator("[name=mods]:checked").count() == 3 and z_.locator("[name=mods]:disabled").count() == 2, "plan: Pro lleva tres")
            z_.fill("[name=precio]", "90000"); mar("meses", 12); ver("$ 1.080.000 por año" in nota() and "Precio acordado" in nota(), "plan: precio acordado " + nota()); z_.fill("[name=phone]", "3875551234"); z_.click("#modal-form [type=submit]"); z_.wait_for_timeout(500)
            ver(z_.evaluate("(() => { const s = activeSub('c1'); return [s.planId, s.meses, s.priceOverride, s.medio, s.modulos.length, s.vence === todayISO(), s.startedAt === s.vence, subPrice(s), cuota(s), cuota(s, 1), db.get('clients', 'c1').phone].join('|'); })()") == "vb-pro|12|90000|transfer|3|true|true|90000|1080000|112500|3875551234", "plan: guarda todo")
            tx_ = z_.input_value("[name=texto]").replace("\u00a0", " "); ver("Activación" in tx_ and "$ 1.080.000" in tx_ and z_.input_value("[name=monto]") == "1080000", "plan: abre el cobro con el importe del período"); z_.evaluate("closeModal()")
            z_.evaluate("A['sub-pago']({ dataset: { id: activeSub('c1').id } })"); ver(z_.input_value("[name=meses]") == "12" and z_.input_value("[name=amount]") == "1080000" and z_.input_value("[name=vence]") == z_.evaluate("sumarMeses(todayISO(), 12)"), "plan: el pago propone su período"); z_.click(".modal-f .primary"); z_.wait_for_timeout(500)
            ver(z_.evaluate("activeSub('c1').vence === sumarMeses(todayISO(), 12) && tipoCobro(activeSub('c1')) === 'mensual' && /Abono anual/.test(mensajeCobro(activeSub('c1'), 'mensual', 1))"), "plan: pagado, vence en un año"); z_.evaluate("closeModal(); location.hash = '#/cliente?id=c1'"); z_.wait_for_timeout(300); ver("por año" in z_.inner_text("#view") and "Transferencia" in z_.inner_text("#view") and "Tienda online" in z_.inner_text("#view"), "plan: se ve en la ficha"); foto(z_, f"plan-ficha-{an}", True); ver(z_.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), "plan: ficha entra")
            z_.evaluate("db.update('subscriptions', activeSub('c1').id, { status: 'canceled' })"); ab(); z_.select_option("[name=medio]", "cash"); z_.select_option("[name=primer]", "aldia"); mar("meses", 6); ver(z_.input_value("[name=vence]") == z_.evaluate("sumarMeses(todayISO(), 6)"), "plan: al día propone la fecha"); z_.click("#modal-form [type=submit]"); z_.wait_for_timeout(400)
            ver(z_.evaluate("(() => { const s = activeSub('c1'); return s.vence === sumarMeses(todayISO(), 6) && cuota(s) === 337500 && /efectivo/.test(mensajeCobro(s, 'mensual', 1)); })()") and z_.locator("#modal-form").count() == 0, "plan: al día en efectivo"); z_.close()
        # buscadores: «di», «diparma» y sin acentos, en el general, el del celular y las listas
        B_ = copy.deepcopy(V); B_["svbd_clients/dp"] = {"id": "dp", "legalName": "Di Parma", "tradeName": "Di Parma", "status": "lead", "industry": "Pizzería", "phone": "387 555-1234", "ownerId": "u1", "createdAt": iso(now)}; B_["svbd_clients/mt"] = {"id": "mt", "legalName": "Medicinal Terps", "tradeName": "Medicinal Terps", "status": "active", "ownerId": "u1", "createdAt": iso(now)}
        for k_, n_ in (("ib1", "Diego Paz"), ("ib2", "Marta Ruiz")): B_["svb_inbox/" + k_] = {"name": n_, "phone": "3870001111", "email": "", "business": "", "topic": "ventas", "status": "open", "messages": [{"from": "visitor", "body": "hola", "at": int(now.timestamp() * 1000)}], "createdAt": int(now.timestamp() * 1000), "updatedAt": int(now.timestamp() * 1000), "lastFrom": "visitor"}
        B_["svbd_resources/dp1"] = {"id": "dp1", "name": "dp1", "publicName": "Sistema en demo", "endpoint": "https://sitio.example/DiParma/", "kind": "website", "grupo": "cliente", "clientId": "dp", "active": True}
        for an, al in ((390, 844), (1280, 860)):
            y_ = pagina(an, al, "", FB % (json.dumps(B_), "vincularbusiness@gmail.com", "true")); y_.wait_for_timeout(2800); vis = lambda t: y_.evaluate("(t) => [...document.querySelectorAll(t + ' tbody tr:not(.vbt-empty)')].filter((r) => r.offsetParent).map((r) => r.innerText)", t)
            y_.evaluate("A.palette(); window.__in = document.querySelector('#pal-in')"); y_.keyboard.type("di", delay=60); ver(y_.evaluate("window.__in.isConnected && window.__in.value === 'di' && document.activeElement === window.__in"), "buscar: el cuadro no se redibuja"); li = lambda: y_.locator("#pal-root li").all_inner_texts()
            ver(li()[0].startswith("Di Parma") and not any(x.startswith(("Medicinal", "Auditor")) for x in li()), f"buscar: «di» trae Di Parma primero {li()[:3]}"); foto(y_, f"buscar-{an}")
            for w1 in ("diparma", "DI PARMA", "parma", "3875551234", "pizzeria", "diparm"): y_.fill("#pal-in", w1); ver(li()[0].startswith("Di Parma"), f"buscar: «{w1}» {li()[:2]}")
            y_.fill("#pal-in", "auditoria"); ver(li()[0].startswith("Auditoría"), "buscar: sin acento"); y_.fill("#pal-in", "zzzz"); ver("Sin resultados" in li()[0], "buscar: sin resultados"); y_.fill("#pal-in", "di"); y_.locator("#pal-root li").first.click(); y_.wait_for_timeout(300); ver(y_.evaluate("location.hash") == "#/cliente?id=dp" and y_.locator("#pal-in").count() == 0, "buscar: abre la ficha")
            y_.evaluate("UI.cliFiltro = 'activos'; location.hash = '#/clientes'"); y_.wait_for_timeout(300); ver(not any("Di Parma" in x for x in vis("#cli-tabla")), "clientes: el prospecto no está en Activos")
            for w1 in ("di", "diparma", "pizzeria", "387 555"): y_.fill("#view [data-filtra]", w1); y_.wait_for_timeout(80); ver([x.count("Di Parma") > 0 for x in vis("#cli-tabla")] == [True], f"clientes: «{w1}» {vis('#cli-tabla')}")
            foto(y_, f"buscar-cli-{an}"); y_.fill("#view [data-filtra]", ""); y_.wait_for_timeout(80); ver(len(vis("#cli-tabla")) > 0 and not any("Di Parma" in x for x in vis("#cli-tabla")), "clientes: al borrar vuelve la pestaña")
            y_.evaluate("UI.sisGrupo = 'demo'; location.hash = '#/monitor'"); y_.wait_for_timeout(300); y_.fill("#view [data-filtra]", "diparma"); y_.wait_for_timeout(80); ver(len(vis("#sis-tabla")) == 1 and "Di Parma" in vis("#sis-tabla")[0], "sistemas: busca en todas las pestañas")
            y_.evaluate("location.hash = '#/atencion'"); y_.wait_for_timeout(500); y_.click("#ib-q"); y_.keyboard.type("di", delay=60); cv_ = lambda: y_.locator(".inbox-list .conv:visible").all_inner_texts(); ver(len(cv_()) == 1 and "Diego" in cv_()[0] and y_.evaluate("(render(), 1)") and len(cv_()) == 1, f"consultas: busca y se mantiene {cv_()}"); y_.fill("#ib-q", "zzz"); ver(y_.locator("[data-sin-res]").is_visible(), "consultas: sin resultados"); y_.fill("#ib-q", "")
            if an > 1000:
                y_.click("#gsearch"); y_.evaluate("window.__g = document.querySelector('#gsearch')"); y_.keyboard.type("di", delay=200); y_.wait_for_timeout(300); ver(y_.evaluate("window.__g.isConnected && document.activeElement === window.__g && window.__g.value === 'di'") and "Di Parma" in y_.locator("#view .list li").first.inner_text(), "buscar arriba: «di»"); foto(y_, "buscar-arriba"); y_.keyboard.press("Enter"); y_.wait_for_timeout(300); ver(y_.evaluate("location.hash") == "#/cliente?id=dp" and y_.input_value("#gsearch") == "", "buscar arriba: Enter abre")
            y_.close()
        # sistemas retirados: se dan de baja solos y no se ofrecen de nuevo; los vigentes quedan
        R_ = copy.deepcopy(V)
        for i_, u_ in (("rv1", "https://pos-vb.vercel.app/"), ("rv2", "https://diparma.vercel.app/"), ("rv3", "https://yendo-vincular.vercel.app/")): R_["svbd_resources/" + i_] = {"id": i_, "name": i_, "publicName": i_, "endpoint": u_, "kind": "website", "grupo": "propio", "clientId": None, "active": True}
        q_ = pagina(1280, 860, "", FB % (json.dumps(R_), "vincularbusiness@gmail.com", "true")); q_.wait_for_timeout(3500); q_.evaluate("quitarRetirados()")
        ver(q_.evaluate("['rv1','rv2','rv3'].map((i) => S.resources.find((r) => r.id === i).active).join()") == "false,false,true" and q_.evaluate("sistemasFaltantes().every((s) => !/pos-vb|diparma\\.vercel/.test(s.url))"), "retirados: salen de la vigilancia"); q_.close()
        # auditoría: aguanta el orden de campos de la nube y dos equipos a la vez; detecta cambios y faltantes
        a_ = pagina(1280, 860, "", FB % (json.dumps(V), "vincularbusiness@gmail.com", "true")); a_.wait_for_timeout(2600)
        r_ = a_.evaluate("""(() => { const c = S.clients[0], out = []; db.update('clients', c.id, { phone: '1', address: 'z' }); const base = JSON.stringify(S.audit); const v = () => verifyAudit();
          const inv = (x) => Array.isArray(x) ? x.map(inv) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().reverse().map((k) => [k, inv(x[k])])) : x;
          S.audit = inv(JSON.parse(base)); out.push(v().ok);
          const rama = S.audit.at(-1), corte = S.audit.slice(0, -1); S.audit = corte; audit('LOGIN', 'users', 'otro', null, { b: 1, a: 2 }); S.audit.push(rama); out.push(v().ok);
          S.audit = JSON.parse(base); S.audit.at(-1).newData.phone = '999'; out.push(v().reason);
          S.audit = JSON.parse(base); S.audit.splice(-2, 1); out.push(v().reason);
          S.audit = JSON.parse(base).map(({ v, ...e }) => e); out.push(v().ok, v().antiguos > 0); S.audit = JSON.parse(base); return out; })()""")
        ver(r_ == [True, True, "Contenido alterado", "Falta el evento anterior", True, True], f"auditoría: comprobaciones {r_}"); a_.close()
        # corte de internet al entrar: nunca se carga lo inicial encima de lo guardado
        SM = {k: v for k, v in V.items() if k != "svb_meta/main"}; fb_ = lambda d: FB % (json.dumps(d), "vincularbusiness@gmail.com", "true")
        for caso, datos, js in (("falla la lectura", V, fb_(V).replace("getDoc: async (p) => snap(p)", "getDoc: async (p) => { if (p === 'svb_meta/main') throw new Error('offline'); return snap(p); }")),
                                ("responde la copia local", {}, fb_({}).replace("getDoc: async (p) => snap(p)", "getDoc: async (p) => ({ ...snap(p), metadata: { fromCache: true } })")), ("falta la configuración", SM, fb_(SM))):
            c_ = pagina(1280, 860, "", js); c_.wait_for_timeout(1500)
            ver("Reintentar" in c_.inner_text("body") and c_.evaluate("Object.keys(__D).length") == len(datos) and c_.evaluate("__D['svbd_clients/c1']?.legalName ?? null") == ("Taller Uno" if datos else None), "nube: sin conexión no reinicia · " + caso); c_.close()
        c_ = pagina(1280, 860, "", fb_({})); c_.wait_for_timeout(2600); ver(c_.evaluate("S.clients.length") == 11, "nube: la primera vez de verdad sí carga lo inicial"); c_.close()
        # quienes usan el FREE: llegan de la web, no ensucian Atención y se suman con un toque
        F_ = copy.deepcopy(V); m_ = int(now.timestamp() * 1000)
        F_["svb_inbox/free_a"] = {"name": "María <b>", "phone": "3874123456", "email": "", "business": "Kiosco Sol", "topic": "free", "status": "new", "channel": "free", "createdAt": m_, "updatedAt": m_, "lastFrom": "visitor", "unreadStaff": True, "unreadVisitor": False, "assignedTo": None, "messages": [{"from": "visitor", "name": "María", "body": "Usa el Punto de venta FREE en el navegador (1.5.0).\nNegocio: Kiosco Sol\nRubro: kiosco\nAceptó", "at": m_}]}
        for an, al in ((390, 844), (1280, 860)):
            f_ = pagina(an, al, "", FB % (json.dumps(F_), "vincularbusiness@gmail.com", "true")); f_.wait_for_timeout(2600)
            ver(f_.evaluate("inboxUnread()") == 0, "free: no cuenta como consulta sin leer")
            f_.evaluate("location.hash='#/clientes?f=free'"); f_.wait_for_timeout(500); x_ = f_.inner_text("#view"); foto(f_, f"free-{an}")
            ver("Kiosco Sol" in x_ and "María <b>" in x_ and "kiosco" in x_ and "Usan el FREE 1" in x_, "free: se ve en Clientes"); ver("5493874123456" in f_.get_attribute("#free-tabla a.btn", "href"), "free: enlace de WhatsApp")
            ver(f_.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), "free: entra en la pantalla")
            f_.click("[data-act=free-cliente]"); f_.wait_for_timeout(900)
            ver(f_.evaluate("(() => { const k = Object.values(__D).filter((v) => v.freeId === 'free_a'); return k.length === 1 && k[0].tradeName === 'Kiosco Sol' && k[0].industry === 'kiosco' && activeSub(k[0].id)?.planId === 'vb-free'; })()"), "free: queda como cliente con plan FREE")
            ver(f_.locator("[data-act=free-cliente]").count() == 0 and f_.evaluate("(() => { try { sumarFree('free_a'); return false; } catch { return true; } })()"), "free: no se suma dos veces")
            f_.click("[data-act=cli-filtro][data-id=activos]"); f_.wait_for_timeout(200); ver("Kiosco Sol" in f_.inner_text("#cli-tabla"), "free: aparece en Activos")
            f_.evaluate("location.hash='#/atencion'"); f_.wait_for_timeout(400); ver("Kiosco Sol" not in f_.inner_text(".inbox-list"), "free: no se mezcla con las consultas"); f_.close()
        # portal real de antes: 5 clientes con plan; suma los que faltan una sola vez y no toca lo cargado
        r5 = w_.evaluate("""(() => { const n = realState({ ownerName: 'x', ownerEmail: 'x@x.com' }), q = ['c-almacenrave', 'c-cannabismatica', 'c-clinicapc', 'c-medicinalterps', 'c-sebachavez'];
          S.clients = n.clients.filter((c) => q.includes(c.id)).map(({ tipoSistema, base, notes, ...c }) => c); S.resources = [{ id: 'r-svb', clientId: null, name: 'sistema-integral-svb', kind: 'website', active: true, endpoint: 'https://raveholding.github.io/SistemaIntegralSVB/' }, { id: 'r-sc-web', clientId: 'c-sebachavez', name: 'sc', kind: 'website', active: true, endpoint: 'https://raveholding.github.io/Sebachavezcarervice/' }, { id: 'r-viejo', clientId: 'c-almacenrave', name: 'v', kind: 'website', active: false, endpoint: 'https://raveholding.github.io/SeguridadRave/' }];
          delete S.settings.clientesVB; S.settings.inicio = '2026-12-25'; const subs = JSON.stringify(S.subscriptions); asegurarPlanes(); const c1 = S.clients.length, r1 = S.resources.length; asegurarPlanes();
          const rep = S.resources.length - new Set(S.resources.map((r) => claveUrl(r.endpoint))).size;
          S.clients = S.clients.filter((c) => c.id !== 'c-hashishi'); asegurarPlanes();
          return [c1, r1 === S.resources.length, rep, subs === JSON.stringify(S.subscriptions), S.clients.some((c) => c.id === 'c-hashishi'), S.clients.filter((c) => c.tipoSistema === 'personalizado').length, S.resources[0].endpoint.endsWith('/PortalSVB/'), S.resources.filter((r) => r.grupo === 'demo').length, S.clients.find((c) => c.id === 'c-bacano').status, S.resources.filter((r) => r.clientId === 'c-bacano').length, S.clients.every((c) => !('notes' in c))]; })()""")
        ver(r5 == [11, True, 0, True, False, 5, True, 0, "active", 1, True], f"nube: suma los clientes que faltan sin tocar lo cargado {r5}")
        # empezar en blanco, en la nube
        ver(q.locator("[data-act=blanco]").count() == 1, "ofrece empezar en blanco"); q.click("[data-act=blanco]"); q.wait_for_timeout(150); q.click(".modal-f .primary"); ver(q.evaluate("S.clients.length") == 2, "sin escribir BORRAR no borra")
        q.fill("[name=ok]", "borrar")
        with q.expect_download() as dl: q.click(".modal-f .primary")
        resp = json.loads(pathlib.Path(dl.value.path()).read_text()); ver(len(resp["clients"]) == 2 and len(resp["documents"]) == 1, "respaldo previo completo"); q.wait_for_timeout(1500)
        N = q.evaluate("__D"); col = lambda c: [k for k in N if k.startswith(c + "/")]
        ver(len(col("svbd_clients")) == 11 and "svbd_clients/c1" not in N, "nube: 11 clientes, sin los viejos"); ver(not col("svbd_tickets") and not col("svbd_documents") and not col("svbd_ticketMessages") and not col("svbd_subscriptions"), "nube: sin tickets ni comprobantes")
        ver("svbd_users/s2" in N and "svbd_users/u9" not in N and "svb_members/ana@taller.com" not in N and "svb_members/mateo@vb.com" in N, "nube: queda el equipo, se quita el acceso de clientes"); ver("svb_inbox/i1" in N and "svb_audit/a" in N, "nube: conserva consultas y auditoría")
        ver(len(col("svbd_resources")) == len(sis) and all("notes" not in N[k] for k in col("svbd_clients")) and q.evaluate("S.clients.every((c) => c.ownerId === currentUser().id)"), "nube: sistemas y responsables"); ver(q.locator(".notice [data-act=blanco]").count() == 0, "no lo vuelve a ofrecer"); foto(q, "blanco-clientes")
        q.evaluate("location.hash='#/cliente?id=c-sebachavez'"); q.wait_for_timeout(300); q.click("[data-act=acc-nuevo]"); q.wait_for_timeout(100); q.click(".modal-f .primary"); q.wait_for_timeout(900)
        ver("#/crear" in q.input_value("#inv-txt") and "schavezcarservice@gmail.com" in q.input_value("#inv-txt"), "invitación con enlace y email"); foto(q, "alta-invitar"); ver(q.evaluate("__D['svb_members/schavezcarservice@gmail.com']?.clientId === 'c-sebachavez'"), "nube: email habilitado"); q.click("[data-act=modal-close]")
        z = pagina(390, 844, "#/crear", (FB % (json.dumps(base()), "x", "false")).replace("cb(a.currentUser = {", "cb(null && {")); z.wait_for_timeout(500); ver("Creá tu cuenta" in z.inner_text("#root"), "el enlace abre la creación de cuenta"); foto(z, "alta-crear")
        q.evaluate("location.hash='#/dashboard'"); q.wait_for_timeout(300); foto(q, "blanco-resumen")
    b.close()
import re as re_; ver(not re_.search(r"14 d.as|mes gratis|primer mes|prueba gratis|en prueba", pathlib.Path(HTML).read_text("utf8"), re_.I), "sin ofertas de prueba gratis")
print(f"{ok} controles bien, {len(errores)} con falla"); sys.exit(bool(errores))
