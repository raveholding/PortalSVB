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
        ver(pg.evaluate("S.clients.every((c) => !('notes' in c)) && S.clientPrivate.length === 8"), modo + ": notas internas separadas")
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
        # importar y reasignar sistemas
        pg.evaluate("location.hash='#/monitor'"); pg.wait_for_timeout(250); pg.evaluate("S.resources = S.resources.filter((r) => r.clientId); render()"); antes = pg.evaluate("S.resources.length"); pg.click("[data-act=sis-importar]"); pg.wait_for_timeout(150); pg.click(".modal-f .primary"); pg.wait_for_timeout(500)
        ver(pg.evaluate("S.resources.length") == len(sis) and antes == 12, modo + ": agrega los sistemas que faltan")
        ver(pg.evaluate("S.alerts.filter((a) => a.status === 'open').length") == 1, modo + ": una sola alerta por la caída")
        ver(pg.evaluate("ultimaVB() === '27.97' && atrasada('27.64') && !atrasada('29.8') && !atrasada('3.8.2')"), modo + ": última versión VB")
        pg.fill("[data-filtra]", "taller"); ver(pg.locator("#sis-tabla tbody tr:visible").count() == 3, modo + ": filtro de sistemas")
        # vista previa y portal
        pg.evaluate("location.hash='#/cliente?id=c-sebachavez'"); pg.wait_for_timeout(250); pg.click("[data-act=cli-preview]"); pg.wait_for_timeout(200)
        ver("Así ve el portal" in pg.inner_text(".pv-bar"), "vista previa"); n = pg.evaluate("S.tickets.length"); pg.click("[data-act=portal-pago] >> nth=0"); ver(pg.evaluate("S.tickets.length") == n and not pg.inner_html("#modal-root"), "la vista previa no carga nada")
        pg.click("[data-act=cli-preview-fin]")
        pg.evaluate("""() => { saveUser({ name: 'Seba', email: 'seba@x.com', role: 'client_admin', clientId: 'c-sebachavez' }); S.session.userId = S.users.at(-1).id; location.hash = ''; render(); }"""); pg.wait_for_timeout(300)
        for t in ("inicio", "sistema", "pagos", "soporte", "plan"):
            pg.locator(f"[data-act=ptab][data-id={t}]:visible").first.click(); pg.wait_for_timeout(150); foto(pg, f"{modo}-portal-{t}"); desborde("portal " + t); ver("undefined" not in T() and "null" not in T(), f"portal {t} sin huecos")
        pg.locator("[data-act=ptab][data-id=inicio]:visible").first.click(); pg.locator("[data-act=portal-pago]").first.click(); pg.wait_for_timeout(150); pg.click(".modal-f .primary"); pg.wait_for_timeout(250)
        ver("Recibimos tu aviso" in T(), modo + ": aviso de pago"); ver(pg.evaluate("!!pagoInformado('c-sebachavez')"), "el equipo recibe el aviso")
        pg.click("[data-act=theme] >> visible=true"); pg.wait_for_timeout(200); foto(pg, modo + "-portal-claro")
        pg.evaluate("S.session.userId='u1'; location.hash='#/clientes'; render()"); pg.wait_for_timeout(200); foto(pg, modo + "-clientes-claro")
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
print(f"{ok} controles bien, {len(errores)} con falla"); sys.exit(bool(errores))
