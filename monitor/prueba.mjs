// node monitor/prueba.mjs · prueba el revisor contra un servidor local
import http from "node:http"; import assert from "node:assert/strict"; import { acumular, clave, diaAR } from "./revisar.mjs";
assert.equal(clave("https://raveholding.github.io/AlmacenRAVE/"), "raveholding.github.io/almacenrave");
assert.equal(diaAR(new Date("2026-12-25T01:00:00Z")), "2026-12-24");
let e = acumular(null, { ok: true, http: 200, lat: 10, error: null }, new Date("2026-12-01T12:00:00Z"));
const d0 = e.desde; e = acumular(e, { ok: true, http: 200, lat: 12, error: null }, new Date("2026-12-01T12:15:00Z"));
assert.equal(e.desde, d0); assert.deepEqual(e.dias["2026-12-01"], [2, 2]);
e = acumular(e, { ok: false, http: 404, lat: 9, error: "Error 404" }, new Date("2026-12-01T12:30:00Z"));
assert.deepEqual(e.dias["2026-12-01"], [3, 2]); assert.equal(e.desde, "2026-12-01T12:30:00.000Z"); assert.equal(e.m.length, 3);
for (let i = 0; i < 40; i++) e = acumular(e, { ok: true, http: 200, lat: 1, error: null }, new Date(Date.UTC(2026, 11, 2 + i, 12)));
assert.equal(Object.keys(e.dias).length, 30);
console.log("revisor: ok");
