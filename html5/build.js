// Ensambla ../index.html desde src/ y transpila cada <script> a ES2017
// (compatible con iPhone iOS 11+ y Android Chrome 61+).  Uso: cd html5 && npm install && npm run build
const fs = require("fs"), path = require("path"), esbuild = require("esbuild");
const src = (f) => fs.readFileSync(path.join(__dirname, "src", f), "utf8");
const head = src("01_head.html").replace("<!--GUARD-->", src("00_guard.html"))
  .replace("</style>", src("01c_style.css") + src("01d_v3.css") + src("01e_vb.css") + "</style>")
  .replace('<link rel="canonical"', '<link rel="manifest" href="manifest.webmanifest">\n<link rel="apple-touch-icon" href="icon-192.png">\n<meta name="apple-mobile-web-app-capable" content="yes">\n<meta name="mobile-web-app-capable" content="yes">\n<meta name="apple-mobile-web-app-title" content="Vincular">\n<meta name="apple-mobile-web-app-status-bar-style" content="default">\n<link rel="preconnect" href="https://firestore.googleapis.com">\n<link rel="preconnect" href="https://www.gstatic.com">\n<link rel="canonical"');
const parts = ["02_core.js", "02b_cloud.js", "03_seed.js", "04_logic.js", "04b_cartera.js", "05_monitor.js", "05b_estado.js", "06a_iconos.js", "06b_barras.js", "06_ui.js", "07_views1.js", "08_views2.js", "09_events.js", "14_calculadora.js", "15_calendario.js", "07b_panel.js", "07c_papelera.js", "08b_portal.js", "08c_funciones.js", "10_cloudui.js", "10b_qr.js", "11_print.js", "11b_cobrar.js", "12_tablas.js", "13_asistente.js"].map(src);
const sistemas = JSON.stringify(JSON.parse(fs.readFileSync(path.join(__dirname, "..", "monitor", "sistemas.json"), "utf8")));
const html = (head + parts.join("").replace("/*SISTEMAS*/[]", () => sistemas) + src("00_fb.html")).replace(/<script>([\s\S]*?)<\/script>/g, (m, code) =>
  code.includes("__svbShowError = show") ? m
    : "<script>\n" + esbuild.transformSync(code, { loader: "js", target: "es2017", charset: "utf8" }).code + "</script>");
if (!html.includes('rel="manifest"')) throw new Error("Falta la ficha de la app (manifest)");
fs.writeFileSync(path.join(__dirname, "..", "index.html"), html);
console.log("index.html generado:", (html.length / 1024).toFixed(0), "KB");
