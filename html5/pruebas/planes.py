"""Plan de cada cliente para su sistema (svb_planes), con Firebase simulado.  Uso: python3 html5/pruebas/planes.py"""
import json, re, pathlib
from playwright.sync_api import sync_playwright
RAIZ = pathlib.Path(__file__).resolve().parents[2]; src = (RAIZ / "html5/pruebas/portal.py").read_text()
# reutiliza el Firebase simulado y los datos de portal.py
pre = src[:src.index("with sync_playwright() as p:")]; ns = {"__file__": str(RAIZ / "html5/pruebas/portal.py")}; exec(compile(pre, "portal.py", "exec"), ns)
FB, base = ns["FB"], ns["base"]; R = []
def ver(c, t): R.append(bool(c)); print("OK   " if c else "FALLA", t)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    def abre(extra, niega=False):
        D = base(); D.update(extra); pg = b.new_context(viewport={"width": 1280, "height": 860}).new_page(); pg.on("pageerror", lambda e: ver(False, "error JS " + str(e)))
        pg.route("**/*", lambda r: r.continue_() if r.request.url.startswith("file") else r.abort())
        js = FB % (json.dumps(D), "vincularbusiness@gmail.com", "true")
        if niega: js += ";(() => { const o = FB.fs.setDoc; FB.fs.setDoc = async (p, d) => { if (String(p).startsWith('svb_planes/')) { const e = new Error('no'); e.code = 'permission-denied'; throw e; } return o(p, d); }; })();"
        pg.add_init_script(js); pg.goto("file://" + str(RAIZ / "index.html")); pg.wait_for_timeout(2600); return pg
    cli = lambda i, n, **k: {f"svbd_clients/{i}": {"id": i, "legalName": n, "tradeName": n, "status": "active", "ownerId": "u1", "createdAt": ns["iso"](ns["now"]), "_cid": i, **k}}
    M = {**cli("c-membranassalta", "Membranas Salta"), **cli("c-repuestost", "Repuestos T"), **{f"svbd_plans/vb-{c.lower()}": {"id": f"vb-{c.lower()}", "name": c, "code": c, "tier": t, "price": 1000 * t, "features": [], "active": True} for t, c in ((1, "BASE"), (2, "CRECER"), (3, "PRO"), (4, "TOTAL"))}}
    pg = abre(M); ver(pg.evaluate("Cloud.ready && Cloud.staff"), "entra el equipo"); K = "Object.keys(__D).filter((k) => k.startsWith('svb_planes/')).join()"
    ver(pg.evaluate(K) == "", "sin plan cargado no publica nada")
    def plan(cid, pid, mods): pg.evaluate("([c, p, m]) => { let s = activeSub(c) || createSubscription(c, p); db.update('subscriptions', s.id, { planId: p, modulos: m, vence: '2027-02-01' }); }", [cid, pid, mods]); pg.wait_for_timeout(1000)
    d = lambda: pg.evaluate("(() => { const x = { ...(__D['svb_planes/c-membranassalta'] || {}) }; delete x.at; return x; })()")
    plan("c-membranassalta", "vb-pro", ["logistica", "ventas", "equipo"]); ver(d() == {"plan": "PRO", "mods": "equipo,logistica,ventas", "fx": ""}, f"publica sólo plan y módulos {d()}")
    plan("c-repuestost", "vb-base", []); ver(pg.evaluate(K) == "svb_planes/c-membranassalta", "sólo los sistemas marcados")
    plan("c-membranassalta", "vb-crecer", ["logistica"]); pg.evaluate("db.update('clients', 'c-membranassalta', { fx: { club: 'on', salon: 'no' } })"); pg.wait_for_timeout(1000); ver(d() == {"plan": "CRECER", "mods": "logistica", "fx": "club"}, f"cambia el plan y suma una función aparte {d()}")
    pg.evaluate("db.update('subscriptions', activeSub('c-membranassalta').id, { vence: '2026-01-01' })"); pg.wait_for_timeout(900); ver(d()["plan"] == "CRECER", "vencido: no cambia nada en el sistema")
    pg.evaluate("A['sub-editar']({ dataset: { id: activeSub('c-membranassalta').id } })"); pg.wait_for_timeout(200); ver("se ajustan solos" in pg.inner_text("#pl-nota"), "Cargar plan lo avisa"); pg.screenshot(path="/tmp/portal_plan.png")
    q = abre(M, True); q.evaluate("() => { const s = createSubscription('c-membranassalta', 'vb-pro'); db.update('subscriptions', s.id, { modulos: [] }); }"); q.wait_for_timeout(1200)
    ver(q.evaluate("Cloud.status === 'ok' && Object.keys(__D).some((k) => k.startsWith('svbd_subscriptions/') && __D[k].planId === 'vb-pro')") and q.evaluate("!!Cloud.planesErr"), "si las reglas todavía no están, el portal guarda igual y avisa")
print(sum(R), "de", len(R))
