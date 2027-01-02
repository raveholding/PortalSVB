<script>
/* ════════════════════════════════════════════════════════════════════════════
   NUBE · Firebase (Authentication + Cloud Firestore, región São Paulo)
   - Cada registro de cada tabla es un documento de la colección svbd_<tabla>.
   - El estado en memoria S se sincroniza por diferencias: cada save() compara
     contra la última versión enviada/recibida y sube sólo lo que cambió.
   - Los cambios de otros equipos llegan en tiempo real (onSnapshot) y redibujan.
   - Sin señal: Firestore guarda en el equipo (IndexedDB) y sube al reconectar.
   ════════════════════════════════════════════════════════════════════════════ */
const FIREBASE_CONFIG = {
  apiKey: "AIzaSyA_wrhu1tQfJ1YLPUQW02CRow_W_a2Z48A",
  authDomain: "vincular-business-5279e.firebaseapp.com",
  projectId: "vincular-business-5279e",
  storageBucket: "vincular-business-5279e.firebasestorage.app",
  messagingSenderId: "545253967176",
  appId: "1:545253967176:web:c961bf06cb74a2da459f7d",
};
/* Administradores raíz (también figuran en firestore.rules): pueden inicializar el sistema. */
const SUPERADMINS = ["vincularbusiness@gmail.com"];
const SYNC_COLS = ["users", "clients", "interactions", "plans", "subscriptions", "subChanges", "contracts", "contractVersions", "resources", "alertRules", "alerts", "registers", "sessions", "documents", "movements", "schemes", "employees", "goals", "commissions", "sites", "pages", "pageVersions", "deployments", "leads", "tickets", "ticketMessages", "notifications", "clientPrivate", "recordatorios"];
const PORTAL_READ = ["clients", "subscriptions", "contracts", "contractVersions", "documents", "resources", "tickets", "ticketMessages"];
const PORTAL_WRITE = ["tickets", "ticketMessages", "notifications"];
const LOCAL_FIELDS = { resources: ["lastBeat", "fails"] };
const colRef = (c) => "svbd_" + c;
const STAFF_SET = new Set(["owner", "partner", "admin", "employee", "seller", "technician"]);

/* Modo local (sin nube): se activa con ?local en la dirección y queda guardado en este navegador; ?nube lo desactiva. */
const LOCAL_MODE = (() => { try { const q = location.search + location.hash; if (/[?&#]nube\b/.test(q)) localStorage.removeItem("svb_local"); else if (/[?&#]local\b/.test(q)) localStorage.setItem("svb_local", "1"); return localStorage.getItem("svb_local") === "1"; } catch { return /[?&#]local\b/.test(location.search + location.hash); } })();
const Cloud = {
  on: !LOCAL_MODE, fb: null, app: null, auth: null, db: null,
  user: null, email: "", member: null, role: null, cid: null, superadmin: false,
  ready: false, phase: "boot",          // boot · auth · loading · pending · ready · error
  error: "", unsubs: [], last: {}, metaLast: "", pubLast: "", membersLast: {}, auditSent: new Set(),
  timer: null, pushing: false, again: false, status: "idle", leader: false, leaderTimer: null,
  device: (() => { try { let d = localStorage.getItem("svb_device"); if (!d) { d = uid(); localStorage.setItem("svb_device", d); } return d; } catch { return uid(); } })(),
  get staff() { return this.superadmin || STAFF_SET.has(this.role); },
  get portal() { return !this.superadmin && (this.role === "client_admin" || this.role === "client_user"); },
  get manager() { return this.superadmin || this.role === "owner" || this.role === "partner"; },
};

function emptyState() {
  const s = { version: 1, demo: false, createdAt: nowISO(), session: { userId: null }, settings: { company: "Vincular Business", cuit: "", heartbeatSec: 60, telegram: { token: "", chatId: "", minSeverity: "warning", enabled: false }, simulate: false, channels: {} }, rolePerms: structuredClone(DEFAULT_ROLE_PERMS), metrics: {}, samples: {}, seq: {}, audit: [] };
  for (const c of SYNC_COLS) s[c] = [];
  return s;
}
function cidOf(c, row) {
  // Lo interno del equipo nunca lleva la empresa: así el portal del cliente no lo puede leer ni pidiéndolo a mano.
  if (c === "clientPrivate" || (c === "ticketMessages" && row.internal)) return null;
  if (c === "clients") return row.id;
  if (row.clientId) return row.clientId;
  if (c === "ticketMessages") return S.tickets.find((t) => t.id === row.ticketId)?.clientId ?? null;
  if (c === "contractVersions") return S.contracts.find((k) => k.id === row.contractId)?.clientId ?? null;
  if (c === "notifications" && Cloud.portal) return Cloud.cid;
  return null;
}
function cloudRow(c, row) {
  const o = JSON.parse(JSON.stringify(row));
  for (const k of LOCAL_FIELDS[c] ?? []) delete o[k];
  return o;
}
const metaOf = () => JSON.stringify({ settings: S.settings, rolePerms: S.rolePerms, seq: S.seq, metrics: S.metrics, createdAt: S.createdAt });

/* ───── arranque ───── */
function cloudBoot() {
  const go = () => {
    if (!window.FB) { Cloud.phase = "error"; Cloud.error = "No se pudo conectar con la nube. Revisá tu conexión a internet y volvé a intentar."; render(); return; }
    try {
      const { app, auth, fs } = window.FB; Cloud.fb = window.FB;
      Cloud.app = app.initializeApp(FIREBASE_CONFIG);
      Cloud.auth = auth.getAuth(Cloud.app);
      auth.useDeviceLanguage(Cloud.auth);
      try {
        Cloud.db = fs.initializeFirestore(Cloud.app, { ignoreUndefinedProperties: true, localCache: fs.persistentLocalCache({ tabManager: fs.persistentMultipleTabManager() }) });
      } catch (e) { console.warn("Caché local no disponible", e); Cloud.db = fs.getFirestore(Cloud.app); }
      Cloud.phase = "auth";
      auth.onAuthStateChanged(Cloud.auth, (u) => cloudUser(u).catch((e) => { console.error(e); Cloud.phase = "error"; Cloud.error = e.message || String(e); render(); }));
      // resultado de un ingreso con Google por redirección (celulares)
      auth.getRedirectResult(Cloud.auth).catch((e) => toast(authMsg(e), "err"));
    } catch (e) { console.error(e); Cloud.phase = "error"; Cloud.error = e.message; render(); }
  };
  if (window.FB !== undefined) go(); else window.addEventListener("fb-ready", go, { once: true });
}

function cloudStop() {
  Cloud.unsubs.forEach((f) => { try { f(); } catch { } }); Cloud.unsubs = [];
  clearInterval(Cloud.leaderTimer); clearInterval(monitorTimer); clearTimeout(Cloud.timer);
  Cloud.ready = false; Cloud.leader = false; Cloud.last = {}; Cloud.metaLast = ""; Cloud.pubLast = ""; Cloud.membersLast = {}; Cloud.auditSent = new Set();
}

async function cloudUser(u) {
  cloudStop();
  S = emptyState();
  Cloud.user = u; Cloud.member = null; Cloud.role = null; Cloud.cid = null;
  if (!u) { Cloud.phase = "auth"; render(); return; }
  const { fs } = Cloud.fb;
  Cloud.email = (u.email || "").toLowerCase();
  Cloud.superadmin = !!u.emailVerified && SUPERADMINS.includes(Cloud.email);
  Cloud.phase = "loading"; render();
  let m = null;
  try { const snap = await fs.getDoc(fs.doc(Cloud.db, "svb_members", Cloud.email)); m = snap.exists() ? snap.data() : null; }
  catch (e) { if (!Cloud.superadmin) { Cloud.phase = "pending"; render(); return; } }
  if ((!m || m.active === false) && !Cloud.superadmin) { Cloud.phase = "pending"; render(); return; }
  // Cada uno crea su propia cuenta: antes de mostrar datos hay que probar que el correo es suyo (clientes y equipo).
  if (!Cloud.superadmin && !u.emailVerified) { Cloud.phase = "verify"; render(); return; }
  Cloud.member = m; Cloud.role = Cloud.superadmin ? "owner" : m.role; Cloud.cid = m?.clientId || null;

  if (Cloud.staff) {
    // La carga inicial pisa lo guardado: sólo se hace si la nube CONFIRMA que está vacía. Un corte de internet no es una nube vacía.
    const sinNube = () => new Error("No se pudo leer la nube. Revisá tu conexión y tocá Reintentar: tus datos están guardados.");
    const meta = await fs.getDoc(fs.doc(Cloud.db, "svb_meta", "main")).catch(() => { throw sinNube(); });
    if (!meta.exists()) {
      if (meta.metadata?.fromCache) throw sinNube();
      const hay = await fs.getDocs(fs.query(fs.collection(Cloud.db, "svbd_clients"), fs.limit(1))).catch(() => { throw sinNube(); });
      if (hay.docs.length || hay.metadata?.fromCache) throw sinNube();
      if (!Cloud.manager) { Cloud.phase = "pending"; Cloud.error = "El sistema todavía no fue inicializado por un administrador."; render(); return; }
      await cloudBootstrap(u);
    }
  }
  await cloudSubscribe();
  // vincular el usuario del sistema con la cuenta que ingresó
  let me = S.users.find((x) => (x.email || "").toLowerCase() === Cloud.email);
  if (!me && Cloud.superadmin) {
    me = db.insert("users", { name: u.displayName || Cloud.email.split("@")[0], email: Cloud.email, role: "owner", clientId: null, overrides: {}, active: true });
  }
  // El portal no descarga la lista de usuarios: el cliente entra con SU propio registro.
  if (!me && Cloud.portal && Cloud.cid) me = await portalUser(m);
  if (!me || me.active === false) { Cloud.phase = "pending"; render(); return; }
  if (Cloud.superadmin && me.role !== "owner") me.role = "owner";
  S.session.userId = me.id;
  Cloud.ready = true; Cloud.phase = "ready";
  window.__svbStarted = true;
  audit("LOGIN", "users", me.id, null, { role: me.role, via: u.providerData?.[0]?.providerId || "password" });
  if (Cloud.staff) { migrarPrivado(); pendientesDelPortal(); }
  cloudPush();
  if (Cloud.staff) { leaderLoop(); try { processExpirations(); } catch (e) { console.error(e); } }
  startMonitor();
  if (!location.hash || location.hash === "#" || location.hash.startsWith("#/acceso")) location.hash = isPortalUser() ? "" : "#/dashboard";
  render();
  inboxListen();
  if (Cloud.portal) { const k = "svb_alta_" + me.id; let ya = false; try { ya = !!localStorage.getItem(k); localStorage.setItem(k, "1"); } catch { } if (!ya) notify({ kind: "alta", title: `${me.name} entró al portal`, body: clientName(me.clientId), link: "#/cliente?id=" + me.clientId, dedupe: "alta:" + me.id }); }
}

async function portalUser(m) {
  const { fs } = Cloud.fb; let row = null;
  try {
    const q = await fs.getDocs(fs.query(fs.collection(Cloud.db, colRef("users")), fs.where("_cid", "==", Cloud.cid)));
    row = q.docs.map((d) => d.data()).find((d) => (d.email || "").toLowerCase() === Cloud.email) || null;
  } catch (e) { console.warn("Usuario del portal", e.message); }
  const u = { id: row?.id || "m:" + Cloud.email, name: row?.name || m.name || Cloud.email.split("@")[0], email: Cloud.email, role: m.role, clientId: m.clientId, overrides: {}, active: m.active !== false };
  S.users.push(u); return u;
}

/* Primera vez: crea la configuración y carga los clientes iniciales */
async function cloudBootstrap(u) {
  const st = realState({ ownerName: u.displayName || "Administrador", ownerEmail: (u.email || "").toLowerCase() });
  S = st;
  audit("SYSTEM_INIT", "system", null, null, { company: S.settings.company, cloud: "firebase" });
  Cloud.ready = true;                    // permite el envío inicial
  await cloudPush(true);
  Cloud.ready = false;
  S = emptyState(); Cloud.last = {}; Cloud.metaLast = ""; Cloud.pubLast = ""; Cloud.auditSent = new Set(); Cloud.membersLast = {};
}

function cloudSubscribe() {
  const { fs } = Cloud.fb;
  const waits = [];
  const listen = (q, onSnap) => new Promise((ok) => {
    let first = true;
    const un = fs.onSnapshot(q, { includeMetadataChanges: false }, (snap) => { onSnap(snap, first); if (first) { first = false; ok(); } }, (err) => { console.warn("Lectura rechazada", err.code, err.message); if (first) { first = false; ok(); } });
    Cloud.unsubs.push(un);
  });
  const cols = Cloud.staff ? SYNC_COLS : PORTAL_READ;
  for (const c of cols) {
    Cloud.last[c] = new Map();
    const ref = fs.collection(Cloud.db, colRef(c));
    const q = Cloud.staff ? ref : fs.query(ref, fs.where("_cid", "==", Cloud.cid));
    waits.push(listen(q, (snap, first) => applySnap(c, snap, first)));
  }
  if (Cloud.portal) { for (const c of PORTAL_WRITE) if (!Cloud.last[c]) Cloud.last[c] = new Map(); }
  // planes: visibles para todos los usuarios con acceso
  if (!Cloud.staff) { Cloud.last.plans = new Map(); waits.push(listen(fs.collection(Cloud.db, colRef("plans")), (snap) => applySnap("plans", snap))); }
  if (Cloud.staff) {
    waits.push(listen(fs.doc(Cloud.db, "svb_meta", "main"), (snap) => {
      if (!snap.exists()) return; const d = snap.data();
      const j = JSON.stringify({ settings: d.settings, rolePerms: d.rolePerms, seq: d.seq ?? {}, metrics: d.metrics ?? {}, createdAt: d.createdAt });
      if (j === Cloud.metaLast) return; Cloud.metaLast = j;
      const o = JSON.parse(j); S.settings = { ...emptyState().settings, ...o.settings }; S.rolePerms = { ...DEFAULT_ROLE_PERMS, ...o.rolePerms }; S.seq = o.seq; S.metrics = o.metrics; S.createdAt = o.createdAt || S.createdAt;
      S.rolePerms.owner = ALL_PERMS; S.rolePerms.partner = ALL_PERMS;
      remoteRender();
    }));
    waits.push(listen(fs.query(fs.collection(Cloud.db, "svb_audit"), fs.orderBy("id")), (snap) => {
      for (const ch of snap.docChanges()) {
        if (ch.type !== "added") continue;
        const e = ch.doc.data(); if (Cloud.auditSent.has(e.hash)) continue;
        Cloud.auditSent.add(e.hash); if (!S.audit.some((x) => x.hash === e.hash)) S.audit.push(e);
      }
      S.audit.sort((a, b) => a.id - b.id || String(a.ts).localeCompare(String(b.ts)));
      remoteRender(["auditoria"]);
    }));
    waits.push(listen(fs.doc(Cloud.db, "svb_meta", "samples"), (snap) => {
      if (!snap.exists() || Cloud.leader) return; const d = snap.data().data || {};
      S.samples = d; for (const r of S.resources) { const a = d[r.id]; if (a && a.length) r.lastBeat = a[a.length - 1].ts; }
      remoteRender(["dashboard", "monitor"]);
    }));
  } else {
    waits.push(listen(fs.doc(Cloud.db, "svb_meta", "public"), (snap) => { if (snap.exists()) { S.settings.company = snap.data().company || S.settings.company; S.settings.channels = snap.data().channels || S.settings.channels; S.settings.cobro = snap.data().cobro || {}; remoteRender(); } }));
  }
  return Promise.all(waits);
}

function applySnap(c, snap) {
  const last = Cloud.last[c] || (Cloud.last[c] = new Map());
  let changed = false;
  for (const ch of snap.docChanges()) {
    const id = ch.doc.id;
    if (ch.type === "removed") {
      last.delete(id);
      const i = S[c].findIndex((x) => x.id === id); if (i >= 0) { S[c].splice(i, 1); changed = true; }
      continue;
    }
    const d = ch.doc.data(); delete d._cid; delete d._by; delete d._at;
    const j = JSON.stringify(d);
    if (last.get(id) === j) continue;
    // notas internas viejas que se guardaron a nombre de la empresa: se vuelven a subir sin ella
    const expuesta = Cloud.staff && c === "ticketMessages" && d.internal && ch.doc.data()._cid;
    last.set(id, expuesta ? "" : j); if (expuesta) cloudSchedule();
    const i = S[c].findIndex((x) => x.id === id);
    if (i >= 0) { const keep = {}; for (const k of LOCAL_FIELDS[c] ?? []) if (S[c][i][k] !== undefined) keep[k] = S[c][i][k]; S[c][i] = Object.assign(d, keep); }
    else S[c].push(d);
    changed = true;
  }
  if (changed) {
    if (c === "notifications" || c === "tickets") pendientesDelPortal();
    if (c === "notifications") S.notifications.sort((a, b) => String(b.at).localeCompare(String(a.at)));
    remoteRender();
  }
}

/* Lo que crea un cliente desde su portal lo completa el equipo líder: número correlativo del ticket y aviso por Telegram. */
function pendientesDelPortal() {
  if (Cloud.ready && Cloud.leader && Cloud.manager) asegurarPlanes();
  if (Cloud.ready && Cloud.manager) for (const n of S.notifications.filter((n) => n.kind === "alta")) { const u = S.users.find((u) => "alta:" + u.id === n.dedupe); if (u && !(u.entro >= n.at)) db.update("users", u.id, { entro: n.at }, { silent: true }); }
  if (!Cloud.ready || !Cloud.leader) return;
  for (const t of S.tickets.filter((t) => t.number == null).sort((a, b) => a.at.localeCompare(b.at))) db.update("tickets", t.id, { number: S.tickets.reduce((a, x) => Math.max(a, x.number || 0), 0) + 1 }, { silent: true });
  for (const n of S.notifications.filter((n) => n.tg)) { n.tg = false; save(); if (Date.now() - new Date(n.at) < 864e5) sendTelegram(n.severity, n.title + (n.body ? "\n" + n.body : "")); }
}

let rrTimer = null;
function remoteRender(routes) {
  if (!Cloud.ready) return;
  clearTimeout(rrTimer);
  rrTimer = setTimeout(() => { try { rerenderIf(routes || ROUTES.map((r) => r.id).concat(["portal"]), true); } catch (e) { console.error(e); } }, 120);
}

/* ───── envío de cambios (diferencial) ───── */
function cloudSchedule() { if (!Cloud.ready) return; clearTimeout(Cloud.timer); Cloud.timer = setTimeout(cloudPush, 500); }
async function cloudPush(force = false) {
  if (!Cloud.ready || !Cloud.db) return;
  if (Cloud.pushing) { Cloud.again = true; return; }
  Cloud.pushing = true; clearTimeout(Cloud.timer);
  const { fs } = Cloud.fb; const ops = [];
  try {
    const cols = Cloud.staff ? SYNC_COLS : PORTAL_WRITE;
    for (const c of cols) {
      const last = Cloud.last[c] || (Cloud.last[c] = new Map());
      if (c === "users" && !Cloud.manager && !force) continue;
      const seen = new Set();
      for (const row of S[c]) {
        if (!row || !row.id) continue;
        seen.add(row.id);
        const o = cloudRow(c, row), j = JSON.stringify(o);
        if (last.get(row.id) === j) continue;
        last.set(row.id, j);
        ops.push(["set", fs.doc(Cloud.db, colRef(c), String(row.id)), { ...o, _cid: cidOf(c, row), _by: Cloud.email, _at: Date.now() }]);
      }
      if (Cloud.staff) for (const id of [...last.keys()]) if (!seen.has(id)) { last.delete(id); ops.push(["del", fs.doc(Cloud.db, colRef(c), String(id))]); }
    }
    if (Cloud.staff) {
      const m = metaOf();
      if (m !== Cloud.metaLast) { Cloud.metaLast = m; ops.push(["set", fs.doc(Cloud.db, "svb_meta", "main"), { ...JSON.parse(m), updatedAt: Date.now(), by: Cloud.email }]); }
      const pub = JSON.stringify({ company: S.settings.company, channels: S.settings.channels || {}, cobro: S.settings.cobro || {} });
      if (pub !== Cloud.pubLast) { Cloud.pubLast = pub; ops.push(["set", fs.doc(Cloud.db, "svb_meta", "public"), JSON.parse(pub)]); }
    }
    if (Cloud.manager) {
      const cur = {};
      for (const u of S.users) if (u.email) cur[u.email.toLowerCase()] = JSON.stringify({ role: u.role, clientId: u.clientId || null, active: u.active !== false, name: u.name });
      for (const [em, j] of Object.entries(cur)) if (Cloud.membersLast[em] !== j) { Cloud.membersLast[em] = j; ops.push(["set", fs.doc(Cloud.db, "svb_members", em), { ...JSON.parse(j), updatedAt: Date.now() }]); }
      for (const em of Object.keys(Cloud.membersLast)) if (!cur[em]) { delete Cloud.membersLast[em]; ops.push(["del", fs.doc(Cloud.db, "svb_members", em)]); }
    }
    for (const e of S.audit) if (!Cloud.auditSent.has(e.hash)) { Cloud.auditSent.add(e.hash); ops.push(["set", fs.doc(Cloud.db, "svb_audit", e.hash.slice(0, 40)), JSON.parse(JSON.stringify(e))]); }
    if (!ops.length) { setSync("ok"); publicarPlanes(); return; }
    setSync("sync");
    for (let i = 0; i < ops.length; i += 400) {
      const b = fs.writeBatch(Cloud.db);
      for (const [k, ref, data] of ops.slice(i, i + 400)) k === "set" ? b.set(ref, data) : b.delete(ref);
      await b.commit();
    }
    setSync("ok"); publicarPlanes();
  } catch (e) {
    console.error("Error al guardar en la nube", e);
    setSync("err", e.code === "permission-denied" ? "Sin permiso para guardar ese cambio en la nube" : e.message);
  } finally {
    Cloud.pushing = false;
    if (Cloud.again) { Cloud.again = false; cloudSchedule(); }
  }
}
/* ───── plan de cada cliente para su sistema ─────
   Los sistemas marcados con "plan" en monitor/sistemas.json prenden y apagan sus módulos leyendo svb_planes/<cliente>. El documento es público:
   lleva sólo el plan, los módulos a elección y las funciones sumadas aparte. Nunca nombre, precio ni vencimiento. Va aparte del resto:
   si falla no frena el guardado. Sin plan vigente no se toca: la falta de pago no apaga nada. */
const conPlanAuto = (cid) => SISTEMAS_VB.some((x) => x.plan && x.cliente === cid);
function planParaSistema(c) {
  const s = activeSub(c.id), p = planOf(s); if (!p || !["BASE", "CRECER", "PRO", "TOTAL"].includes(p.code)) return null;
  const fx = Object.entries(c.fx || {}).filter(([, v]) => v === "on").map(([k]) => k).sort();
  return { plan: p.code, mods: MOD_MAX[p.code] ? (s.modulos || []).slice(0, MOD_MAX[p.code]).sort().join(",") : "", fx: fx.join(",") };
}
async function publicarPlanes() {
  if (!Cloud.ready || !Cloud.staff || Cloud.planesOcupado) return; Cloud.planesOcupado = true;
  const { fs } = Cloud.fb, M = Cloud.planes || (Cloud.planes = {});
  try {
    for (const c of S.clients.filter((x) => conPlanAuto(x.id))) {
      const d = planParaSistema(c); if (!d) continue; const j = JSON.stringify(d); if (M[c.id] === j) continue;
      const ref = fs.doc(Cloud.db, "svb_planes", c.id);
      if (!(c.id in M)) { const a = await fs.getDoc(ref), v = a.exists() ? a.data() : {}; if (JSON.stringify({ plan: v.plan, mods: v.mods, fx: v.fx }) === j) { M[c.id] = j; continue; } }
      await fs.setDoc(ref, { ...d, at: Date.now() }); M[c.id] = j;
    }
    Cloud.planesErr = "";
  } catch (e) { if (!Cloud.planesErr) toast("El plan quedó guardado, pero todavía no llega al sistema del cliente", "warn"); Cloud.planesErr = e.code || e.message; console.warn("planes", e.message); }
  finally { Cloud.planesOcupado = false; }
}
function setSync(st, msg = "") {
  const prev = Cloud.status; Cloud.status = st;
  const el = document.getElementById("sync-ind");
  if (el) { el.className = "sync " + st + (navigator.onLine ? "" : " off"); el.title = syncTitle(); }
  if (st === "err" && prev !== "err") toast("Nube: " + msg, "err");
}
const syncTitle = () => !navigator.onLine ? "Sin conexión · los cambios se guardan en el equipo y se suben al volver la señal" : Cloud.status === "sync" ? "Guardando en la nube…" : Cloud.status === "err" ? "Hubo un error al guardar. Revisá tu conexión o permisos." : "Todo guardado en la nube";
window.addEventListener("online", () => { setSync(Cloud.status); toast("Conexión recuperada: sincronizando"); cloudSchedule(); });
window.addEventListener("offline", () => { setSync(Cloud.status); toast("Sin conexión: seguís trabajando y se sube al volver la señal", "warn"); });

/* ───── equipo «líder»: un solo equipo corre chequeos, vencimientos y muestras ───── */
function leaderLoop() {
  const { fs } = Cloud.fb; const ref = fs.doc(Cloud.db, "svb_meta", "leader");
  const tick = async () => {
    try {
      const s = await fs.getDoc(ref); const d = s.exists() ? s.data() : null;
      const mine = !d || d.device === Cloud.device || Date.now() - (d.beat || 0) > 150000;
      if (mine) await fs.setDoc(ref, { device: Cloud.device, beat: Date.now(), by: Cloud.email });
      if (mine !== Cloud.leader) { Cloud.leader = mine; if (mine) startMonitor(); }
      if (mine) pendientesDelPortal();
    } catch (e) { console.warn("líder", e.message); }
  };
  tick(); clearInterval(Cloud.leaderTimer); Cloud.leaderTimer = setInterval(tick, 60000);
}
let samplesLastPush = 0;
function pushSamples() {
  if (!Cloud.ready || !Cloud.leader || Date.now() - samplesLastPush < 115000) return;
  samplesLastPush = Date.now(); const { fs } = Cloud.fb; const data = {};
  for (const [k, v] of Object.entries(S.samples)) data[k] = v.slice(-60);
  fs.setDoc(fs.doc(Cloud.db, "svb_meta", "samples"), { data: JSON.parse(JSON.stringify(data)), at: Date.now() }).catch((e) => console.warn(e.message));
}

/* ───── archivos (PDF de contratos) en Firestore, en partes de 700 KB ───── */
const CloudFiles = {
  async put(key, blob, cid = null) {
    if (!Cloud.ready) return;
    const { fs } = Cloud.fb;
    const b64 = await new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1] || ""); r.onerror = () => ko(r.error); r.readAsDataURL(blob); });
    const N = 700000, parts = Math.ceil(b64.length / N) || 1;
    for (let i = 0; i < parts; i++) await fs.setDoc(fs.doc(Cloud.db, "svb_files", `${key}__${i}`), { key, i, parts, type: blob.type || "application/pdf", data: b64.slice(i * N, (i + 1) * N), _cid: cid, at: Date.now() });
  },
  async get(key) {
    if (!Cloud.ready) return null;
    const { fs } = Cloud.fb;
    const first = await fs.getDoc(fs.doc(Cloud.db, "svb_files", `${key}__0`)); if (!first.exists()) return null;
    const f = first.data(); let b64 = f.data;
    for (let i = 1; i < f.parts; i++) { const p = await fs.getDoc(fs.doc(Cloud.db, "svb_files", `${key}__${i}`)); b64 += p.data().data; }
    const bin = atob(b64), arr = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return new Blob([arr], { type: f.type });
  },
};

/* ───── autenticación ───── */
function authMsg(e) {
  const m = { "auth/invalid-credential": "Email o contraseña incorrectos. Las contraseñas de antes del 2 de enero de 2027 ya no sirven: entrá con Google, tocá «Olvidé mi contraseña» o, si todavía no creaste tu cuenta, «Primera vez»", "auth/wrong-password": "Email o contraseña incorrectos. Las contraseñas de antes del 2 de enero de 2027 ya no sirven: entrá con Google, tocá «Olvidé mi contraseña» o, si todavía no creaste tu cuenta, «Primera vez»", "auth/user-not-found": "No existe una cuenta con ese email", "auth/too-many-requests": "Demasiados intentos. Esperá unos minutos o restablecé la contraseña", "auth/email-already-in-use": "Ese email ya tiene cuenta: ingresá o restablecé la contraseña", "auth/weak-password": "La contraseña debe tener al menos 6 caracteres", "auth/invalid-email": "Email inválido", "auth/popup-closed-by-user": "Se cerró la ventana de Google antes de terminar", "auth/network-request-failed": "Sin conexión a internet", "auth/unauthorized-domain": "El ingreso con Google todavía no está habilitado en esta dirección. Ingresá con tu email y contraseña, o creá tu cuenta con «Primera vez»." };
  return m[e?.code] || e?.message || String(e);
}
const CloudAuth = {
  async google() {
    const { auth } = Cloud.fb; const p = new auth.GoogleAuthProvider(); p.setCustomParameters({ prompt: "select_account" });
    try { await auth.signInWithPopup(Cloud.auth, p); }
    catch (e) { if (["auth/popup-blocked", "auth/operation-not-supported-in-this-environment", "auth/cancelled-popup-request"].includes(e.code)) return auth.signInWithRedirect(Cloud.auth, p); throw new Error(authMsg(e)); }
  },
  async email(email, pass) { try { await Cloud.fb.auth.signInWithEmailAndPassword(Cloud.auth, email.trim(), pass); } catch (e) { throw new Error(authMsg(e)); } },
  /* Relee la cuenta después de tocar el enlace del correo */
  async confirmar() { const u = Cloud.auth.currentUser; await u.reload(); if (!Cloud.auth.currentUser.emailVerified) return false; await u.getIdToken(true); await cloudUser(Cloud.auth.currentUser); return true; },
  async reenviar() { try { await Cloud.fb.auth.sendEmailVerification(Cloud.auth.currentUser); } catch (e) { throw new Error(authMsg(e)); } },
  async signup(email, pass) { try { const r = await Cloud.fb.auth.createUserWithEmailAndPassword(Cloud.auth, email.trim(), pass); await Cloud.fb.auth.sendEmailVerification(r.user).catch((e) => console.warn("Correo de confirmación", e.message)); } catch (e) { throw new Error(authMsg(e)); } },
  async reset(email) { try { await Cloud.fb.auth.sendPasswordResetEmail(Cloud.auth, email.trim()); } catch (e) { throw new Error(authMsg(e)); } },
  async logout() { try { audit("LOGOUT", "users", currentUser()?.id, null, null); await cloudPush(); } catch { } await Cloud.fb.auth.signOut(Cloud.auth); location.hash = ""; },
  /* Crea la cuenta de acceso de otra persona sin cerrar la sesión actual (app secundaria) */
  async createFor(email, pass) {
    const { app, auth } = Cloud.fb;
    const sec = app.getApps().find((a) => a.name === "alta") || app.initializeApp(FIREBASE_CONFIG, "alta");
    const a2 = auth.getAuth(sec);
    try { await auth.createUserWithEmailAndPassword(a2, email.trim(), pass); await auth.signOut(a2); return true; }
    catch (e) { if (e.code === "auth/email-already-in-use") return false; throw new Error(authMsg(e)); }
  },
};
</script>
