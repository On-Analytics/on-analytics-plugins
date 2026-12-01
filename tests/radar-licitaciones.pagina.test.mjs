// Carga pagina.html en jsdom con una base de datos falsa, con la misma forma que la real,
// y revisa que cada vista se pinte sin errores. Una revisión de sintaxis no basta: un error
// en tiempo de ejecución puede esconder un grupo entero sin avisar.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM, VirtualConsole } from "jsdom";

const html = readFileSync(new URL("../plugins/radar-licitaciones/skills/instalar/assets/pagina.html", import.meta.url), "utf8");
const FUTURE = "2099-12-10", PAST = "2000-01-01";

function fixture() {
  const docs = {
    "config/watchlist": { lastSeen: "2026-01-01T00:00:00Z", processes: [
      { id: "CO1.REQ.CON.ESTADO", addedAt: "2026-01-02T00:00:00Z", radar: "rA" },
      { id: "CO1.REQ.SOLO.RADAR", addedAt: "2026-01-02T00:00:00Z", radar: "rB" },
      { id: "CO1.REQ.A.MANO", addedAt: "2026-01-02T00:00:00Z", radar: null },
      { id: "CO1.REQ.VIEJO", addedAt: "2026-01-02T00:00:00Z" },
      { id: "CO1.REQ.BORRADO", addedAt: "2026-01-02T00:00:00Z", radar: "rBorrado" },
    ] },
    "meta/status": { asOf: "2026-01-01T08:00:00", lastRun: "2026-01-03T00:00:00Z" },
    "processes/CO1.REQ.CON.ESTADO": { id: "CO1.REQ.CON.ESTADO", entidad: "ENTIDAD A", objeto: "OBJETO A", estado: "Publicado",
      fase: "Presentación de observaciones", valor: 1000, fecha_cierre: FUTURE + "T11:00:00", modalidad: "Licitación pública",
      url: "https://community.secop.gov.co/a", asOf: "2026-01-01T08:00:00",
      events: [{ at: "2026-01-02T12:00:00Z", campo: "estado", de: "Borrador", a: "Publicado", texto: "Estado: Borrador → Publicado" }] },
  };
  const item = (id, extra) => Object.assign({ id, entidad: "ENT " + id, objeto: "OBJ " + id, cierre: FUTURE, valor: 5,
    modalidad: "Licitación pública", url: "https://community.secop.gov.co/" + id, estado: "Publicado", fase: "Presentación de ofertas" }, extra);
  const cols = {
    radars: [
      { id: "rA", data: { name: "Radar A", createdAt: "2026-01-01T00:00:00Z", incluir: ["a"], excluirModalidades: ["Mínima cuantía"],
        seen: ["CO1.REQ.CON.ESTADO", "CO1.REQ.VISTO"] } },
      { id: "rB", data: { name: "Radar B", createdAt: "2026-01-02T00:00:00Z", incluir: ["b"], seen: [] } },
    ],
    radarResults: [
      { id: "rA", data: { total: 4, datosAl: "2026-01-01T08:00:00", items: [
        item("CO1.REQ.CON.ESTADO", { fase: "Presentación de observaciones" }),
        item("CO1.REQ.VISTO"),
        item("CO1.REQ.NUEVO", { fase: "Manifestación de interés o precalificación" }),
        item("CO1.REQ.CERRADO", { cierre: PAST }),
      ] } },
      { id: "rB", data: { total: 1, datosAl: "2026-01-01T08:00:00", items: [item("CO1.REQ.SOLO.RADAR", { entidad: "ENTIDAD SOLO RADAR" })] } },
    ],
  };
  return { docs, cols };
}

function render({ tab, open = {}, tweak }) {
  const { docs, cols } = fixture();
  if (tweak) tweak(cols);
  const errors = [];
  const vc = new VirtualConsole();
  vc.on("jsdomError", (e) => errors.push(e.message));
  const dom = new JSDOM(html, { runScripts: "dangerously", pretendToBeVisual: true, url: "https://example.test/", virtualConsole: vc,
    beforeParse(w) {
      const later = (f) => w.setTimeout(f, 1);
      const snap = (d) => ({ exists: !!d, data: () => d });
      const db = {
        doc: (p) => ({ onSnapshot: (cb) => { later(() => cb(snap(docs[p]))); return () => {}; }, set: async () => {}, update: async () => {} }),
        collection: (c) => ({ onSnapshot: (cb) => { later(() => cb({ docs: (cols[c] || []).map((x) => ({ id: x.id, data: () => x.data })) })); return () => {}; } }),
      };
      w.claude = { use: async (n) => (n === "db" ? db : null) };
      w.localStorage.setItem("tab", tab);
      w.localStorage.setItem("radarOpen", JSON.stringify(open));
      w.localStorage.setItem("watchOpen", JSON.stringify(open));
      w.addEventListener("error", (e) => errors.push(e.message));
    } });
  return new Promise((resolve) => setTimeout(() => resolve({ d: dom.window.document, errors, close: () => dom.window.close() }), 200));
}
const text = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : "");

test("Radar: nuevos arriba, vistos plegados, cerrados ocultos, etiquetas de fase y modalidad", async () => {
  const { d, errors, close } = await render({ tab: "radar", open: { rA: true, rB: true } });
  try {
    assert.deepEqual(errors, []);
    const cards = [...d.querySelectorAll("#radars article.card")];
    assert.equal(cards.length, 2);
    const a = cards[0];
    assert.match(text(a.querySelector(".rname")), /Radar A/);
    assert.match(text(a.querySelector(".badge-new")), /1 nuevo/);
    assert.match(text(a.querySelector(".res")), /CO1\.REQ\.NUEVO/, "el nuevo va en la lista principal");
    const vistos = a.querySelector("details.older");
    assert.match(text(vistos.querySelector("summary")), /Ya vistos \(2\)/);
    assert.doesNotMatch(text(a), /CO1\.REQ\.CERRADO/, "un proceso cerrado no se muestra");
    assert.match(text(a), /1 cerró desde la última actualización/);
    assert.ok(a.querySelector(".fase.manif"), "la fase de manifestación de interés va resaltada");
    assert.match(text(a.querySelector(".rfilters")), /sin Mínima cuantía/);
    assert.equal(d.querySelector("#radars .btn[onclick]"), null);
    assert.doesNotMatch(text(d.querySelector("#app")), /Marcar como vistos/, "no hay botón de marcar como vistos");
  } finally { close(); }
});

test("Radar: un radar con procesos nuevos se abre solo", async () => {
  const { d, errors, close } = await render({ tab: "radar" });
  try {
    assert.deepEqual(errors, []);
    const b = [...d.querySelectorAll("#radars article.card")][1];
    assert.equal(b.querySelector(".rtoggle").getAttribute("aria-expanded"), "true", "el radar con novedades abre solo");
    const a = d.querySelector("#radars article.card");
    assert.equal(a.querySelector(".rtoggle").getAttribute("aria-expanded"), "true", "Radar A tiene un nuevo: abre solo");
  } finally { close(); }
});

test("Mis procesos: grupos por radar, a mano y borrados; datos del radar sin estado propio", async () => {
  const { d, errors, close } = await render({ tab: "watch", open: { rA: true, rB: true, _manual: true, _deleted: true } });
  try {
    assert.deepEqual(errors, []);
    assert.equal(text(d.querySelector("#watch-count")), "5 de 30");
    const groups = [...d.querySelectorAll("#watch .wgroup")];
    assert.deepEqual(groups.map((g) => text(g.querySelector(".rname"))),
      ["Radar A (1)", "Radar B (1)", "Agregados a mano (2)", "De radares borrados (1)"]);
    const soloRadar = text(groups[1].querySelector("article.card"));
    assert.match(soloRadar, /ENTIDAD SOLO RADAR/, "sin estado propio, muestra los datos del radar");
    assert.match(soloRadar, /Datos del radar/);
    assert.match(text(groups[0]), /1 cambio nuevo/);
    assert.ok(groups[0].querySelector(".fase.obs"));
    assert.doesNotMatch(text(d.querySelector("#app")), /No se pudo mostrar/, "ninguna tarjeta falló");
    assert.doesNotMatch(text(d.querySelector("#app")), /Marcar como visto/);
  } finally { close(); }
});

test("Pestañas: solo se ve la pestaña elegida (el atributo hidden oculta de verdad)", async () => {
  for (const [tab, visible, oculto] of [["radar", "#panel-radar", "#panel-watch"], ["watch", "#panel-watch", "#panel-radar"]]) {
    const { d, errors, close } = await render({ tab });
    try {
      assert.deepEqual(errors, []);
      const css = (sel) => d.defaultView.getComputedStyle(d.querySelector(sel)).display;
      assert.notEqual(css(visible), "none", `en la pestaña ${tab}, ${visible} debe verse`);
      assert.equal(css(oculto), "none", `en la pestaña ${tab}, ${oculto} no debe verse`);
    } finally { close(); }
  }
});

test("El objeto sale completo: la página no lo recorta", async () => {
  const { d, errors, close } = await render({ tab: "radar", open: { rA: true } });
  try {
    assert.deepEqual(errors, []);
    const obj = d.querySelector("#radars .res-item .obj");
    assert.ok(obj, "hay un objeto en pantalla");
    const st = d.defaultView.getComputedStyle(obj);
    assert.notEqual(st.overflow, "hidden", "el objeto no debe ocultar texto");
    assert.ok(!/line-clamp/.test(html.match(/\.obj\{[^}]*\}/)[0]), "el estilo de .obj no debe limitar líneas");
  } finally { close(); }
});

test("Radar con tope: 100 procesos (50 + publicados desde la última vez), total de la primera llamada", async () => {
  const item = (i) => ({ id: "CO1.REQ.T" + i, entidad: "ENT " + i, objeto: "OBJ " + i, cierre: FUTURE, valor: 5,
    modalidad: "Licitación pública", url: "https://community.secop.gov.co/T" + i, estado: "Publicado", fase: "Presentación de ofertas" });
  const items = Array.from({ length: 100 }, (_, i) => item(i));
  const tweak = (cols) => {
    cols.radars[1].data.seen = items.slice(0, 60).map((x) => x.id);
    cols.radarResults[1].data = { total: 455, datosAl: "2026-01-01T08:00:00", items };
  };
  const { d, errors, close } = await render({ tab: "radar", open: { rB: true }, tweak });
  try {
    assert.deepEqual(errors, []);
    const b = [...d.querySelectorAll("#radars article.card")][1];
    assert.match(text(b.querySelector(".badge-new")), /40 nuevos/);
    assert.match(text(b.querySelector("details.older summary")), /Ya vistos \(60\)/);
  } finally { close(); }
  const plegado = await render({ tab: "radar", open: { rB: false }, tweak });
  try {
    assert.deepEqual(plegado.errors, []);
    const b = [...plegado.d.querySelectorAll("#radars article.card")][1];
    assert.match(text(b.querySelector(".rsum")), /455 procesos abiertos/, "el total es el de la primera llamada, no los guardados");
  } finally { plegado.close(); }
});

test("Radar leído por Claude: busca, nivel y motivo, orden por nivel y luego cierre, relevantes de revisados", async () => {
  const it = (id, extra) => Object.assign({ id, entidad: "ENT " + id, objeto: "OBJ " + id, valor: 5, modalidad: "Mínima cuantía",
    url: "https://community.secop.gov.co/" + id, estado: "Publicado", fase: "Presentación de ofertas" }, extra);
  const tweak = (cols) => {
    cols.radars[1].data = { name: "Radar B", createdAt: "2026-01-02T00:00:00Z", busco: "Desarrollo de software y soporte de TI",
      departamento: "Valle del Cauca", tiposContrato: ["Prestación de servicios", "Consultoría"], seen: [] };
    cols.radarResults[1].data = { total: 3, revisados: 111, datosAl: "2026-01-01T08:00:00", items: [
      it("CO1.REQ.MEDIA.PRONTO", { relevancia: "media", motivo: "Licencias con soporte", cierre: "2099-01-05" }),
      it("CO1.REQ.ALTA.TARDE", { relevancia: "alta", motivo: "Mantenimiento de equipos de cómputo", cierre: "2099-03-01" }),
      it("CO1.REQ.ALTA.PRONTO", { relevancia: "alta", motivo: "Soporte técnico", cierre: "2099-02-01" }),
    ] };
  };
  const { d, errors, close } = await render({ tab: "radar", open: { rB: true }, tweak });
  try {
    assert.deepEqual(errors, []);
    const b = [...d.querySelectorAll("#radars article.card")][1];
    assert.match(text(b.querySelector(".busco")), /Busca: Desarrollo de software y soporte de TI/);
    assert.equal(b.querySelector(".chip.ex"), null, "sin frases no hay chips de excluir");
    assert.match(text(b.querySelector(".rfilters")), /Prestación de servicios/, "los tipos de contrato se ven entre los filtros");
    assert.match(text(b.querySelector(".rfilters")), /Consultoría/, "todos los tipos, no solo el primero");
    const ids = [...b.querySelectorAll(".res .pid")].map((x) => x.textContent);
    assert.deepEqual(ids, ["CO1.REQ.ALTA.PRONTO", "CO1.REQ.ALTA.TARDE", "CO1.REQ.MEDIA.PRONTO"], "primero el nivel, luego el cierre");
    const first = b.querySelector(".res-item");
    assert.match(text(first.querySelector(".tier.alta")), /^Encaja$/);
    assert.match(text(first.querySelector(".why")), /Por qué, según Claude: Soporte técnico/);
    assert.match(text(b.querySelectorAll(".res-item")[2].querySelector(".tier.media")), /Encaja en parte/);
    assert.match(text(b), /Claude leyó 111 procesos abiertos y guardó 3 que encajan/);
  } finally { close(); }
  const plegado = await render({ tab: "radar", open: { rB: false }, tweak });
  try {
    assert.deepEqual(plegado.errors, []);
    const b = [...plegado.d.querySelectorAll("#radars article.card")][1];
    assert.match(text(b.querySelector(".rsum")), /3 relevantes de 111 revisados/);
  } finally { plegado.close(); }
});

test("Radar leído por Claude sin coincidencias: lo dice sin parecer un error", async () => {
  const tweak = (cols) => {
    cols.radars[1].data = { name: "Radar B", createdAt: "2026-01-02T00:00:00Z", busco: "Algo muy específico", seen: [] };
    cols.radarResults[1].data = { total: 0, revisados: 90, datosAl: "2026-01-01T08:00:00", items: [] };
  };
  const { d, errors, close } = await render({ tab: "radar", open: { rB: true }, tweak });
  try {
    assert.deepEqual(errors, []);
    const b = [...d.querySelectorAll("#radars article.card")][1];
    assert.match(text(b), /Ninguno de los procesos abiertos revisados encaja con lo que buscas/);
  } finally { close(); }
});

test("Radar de antes con un solo tipoContrato (texto): se sigue viendo", async () => {
  const tweak = (cols) => {
    cols.radars[1].data = { name: "Radar B", createdAt: "2026-01-02T00:00:00Z", busco: "Capacitación en IA",
      tipoContrato: "Prestación de servicios", seen: [] };
    cols.radarResults[1].data = { total: 0, revisados: 10, datosAl: "2026-01-01T08:00:00", items: [] };
  };
  const { d, errors, close } = await render({ tab: "radar", open: { rB: true }, tweak });
  try {
    assert.deepEqual(errors, []);
    const b = [...d.querySelectorAll("#radars article.card")][1];
    assert.match(text(b.querySelector(".rfilters")), /Prestación de servicios/);
  } finally { close(); }
});
