"""Recibos: ver antes de imprimir, mes que paga, corregir, meses atrasados.  Uso: python3 html5/pruebas/recibos.py"""
import pathlib
from playwright.sync_api import sync_playwright
RAIZ = pathlib.Path(__file__).resolve().parents[2]; R = []
def ver(c, t): R.append(bool(c)); print("OK   " if c else "FALLA", t)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    for modo, w, h in (("pc", 1366, 860), ("cel", 390, 844)):
        g = b.new_context(viewport={"width": w, "height": h}).new_page(); g.on("pageerror", lambda e: ver(False, "error JS " + str(e))); g.route("**/*", lambda r: r.continue_() if r.request.url.startswith("file") else r.abort())
        g.goto("file://" + str(RAIZ / "index.html") + "?local"); g.wait_for_timeout(700); g.locator(".ucard").first.click(); g.wait_for_timeout(300)
        g.evaluate("() => { const s = createSubscription('c-cannabismatica', 'vb-crecer'); db.update('subscriptions', s.id, { vence: addDays(todayISO(), 25) }); db.update('clients','c-cannabismatica',{phone:'3875551234'}); location.hash = '#/recibos'; }"); g.wait_for_timeout(300)
        v0 = g.evaluate("activeSub('c-cannabismatica').vence"); g.evaluate("A['sub-pago']({ dataset: { id: activeSub('c-cannabismatica').id } })"); g.wait_for_timeout(150)
        mes = g.evaluate("(() => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 2); return d.toISOString().slice(0, 7); })()"); g.fill("[name=periodo]", mes); ver(g.input_value("[name=vence]") == v0 and g.is_disabled("[name=vence]"), modo + ": mes viejo, el vencimiento no se mueve")
        g.fill("[name=paidAt]", mes + "-15"); g.screenshot(path=f"/tmp/rec-{modo}-pago.png"); g.click(".modal-f [type=submit]"); g.wait_for_timeout(500)
        d = g.evaluate("S.documents.at(-1)"); ver(d["periodo"] == mes and d["paidAt"] == mes + "-15" and g.evaluate("activeSub('c-cannabismatica').vence") == v0, f"{modo}: recibo de {mes}, sin correr el vencimiento")
        g.click("#modal-root [data-act=doc-ver]"); g.wait_for_timeout(500); f = g.frame_locator(".ver-doc iframe"); t = f.locator("body").inner_text(); m = g.evaluate("mesTxt(S.documents.at(-1).periodo)"); ver("Mes que paga" in t and m in t and "Emitido" in t, modo + ": se ve el recibo sin imprimir"); ver(g.evaluate("!S.audit.some((a) => a.action === 'PRINT')"), modo + ": ver no cuenta como impreso"); g.screenshot(path=f"/tmp/rec-{modo}-ver.png")
        ver(g.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), modo + ": no se pasa de ancho")
        g.click("#modal-root [data-act=doc-corregir]"); g.wait_for_timeout(150); g.fill("[name=periodo]", "2026-11"); g.fill("[name=paidAt]", "2026-11-28"); g.click(".modal-f [type=submit]"); g.wait_for_timeout(500)
        ver("noviembre 2026" in g.frame_locator(".ver-doc iframe").locator("body").inner_text() and g.evaluate("S.documents.at(-1).number") == d["number"], modo + ": corrige mes y fecha, mismo número"); ver(g.evaluate("decodeURIComponent(waRecibo(S.documents.at(-1).id, true))").find("noviembre 2026") > 0, modo + ": el WhatsApp dice el mes")
        g.evaluate("closeModal(); render()"); g.wait_for_timeout(200); ver("noviembre 2026" in g.inner_text("#rec-tabla") and "28/11/2026" in g.inner_text("#rec-tabla"), modo + ": la lista muestra mes y fecha de pago"); g.screenshot(path=f"/tmp/rec-{modo}-lista.png")
        g.evaluate("A['sub-pago']({ dataset: { id: activeSub('c-cannabismatica').id } })"); g.wait_for_timeout(150); g.click(".modal-f [type=submit]"); g.wait_for_timeout(400); ver(g.evaluate("activeSub('c-cannabismatica').vence") > v0, modo + ": un pago del mes sí corre el vencimiento")
    ver(g.evaluate("[cuitValido('30-71234567-2'), cuitValido('20-12345678-6'), cuitValido('20123456786')].join()") == g.evaluate("[false, true, true].join()"), "CUIT: dígito verificador")
print(sum(R), "de", len(R))
