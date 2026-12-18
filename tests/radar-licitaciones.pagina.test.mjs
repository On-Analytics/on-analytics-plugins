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
    "processes/CO1.REQ.CON.ESTADO": { id: "CO1.REQ.CON.ESTADO", entidad: "ENTIDAD A", departamento: "Santander", objeto: "OBJETO A", estado: "Publicado",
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
      { id: "rB", data: { total: 1, datosAl: "2026-01-01T08:00:00", items: [item("CO1.REQ.SOLO.RADAR", { entidad: "ENTIDAD SOLO RADAR", departamento: "Boyacá" })] } },
    ],
  };
  return { docs, cols };
}

function render({ tab, open = {}, tweak, tweakDocs }) {
  const { docs, cols } = fixture();
  if (tweak) tweak(cols);
  if (tweakDocs) tweakDocs(docs);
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
    assert.match(soloRadar, /Departamento\s*Boyacá/, "sin estado propio, el departamento sale del radar");
    assert.match(text(groups[0].querySelector("article.card")), /Departamento\s*Santander/, "con estado propio, su departamento");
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

test("Diseño On Analytics: tema oscuro único, tipografías del sistema, acento naranja y barra de marca", () => {
  const css = html.match(/<style>[\s\S]*?<\/style>/)[0];
  assert.match(css, /--accent:#e2793f/i, "el acento es el naranja del sistema");
  assert.match(css, /--surface-900:#1b1a18/i);
  assert.match(css, /color-scheme:dark/, "tema oscuro");
  assert.doesNotMatch(css, /prefers-color-scheme|data-theme/, "sin tema claro");
  assert.match(html, /family=Cormorant\+Garamond[^"]*family=Karla/, "las dos tipografías, desde Google Fonts");
  assert.doesNotMatch(html, /IBM\+Plex|IBM Plex/, "ya no usa la tipografía anterior");
  assert.doesNotMatch(css, /box-shadow/, "sin sombras");
  assert.doesNotMatch(css, /border-radius:\s*(?:[3-9]|[1-9]\d)px/, "bordes casi rectos");
  assert.match(html, /<nav class="topbar"[\s\S]*On Analytics/, "barra de marca");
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
      departamentos: ["Valle del Cauca", "Cauca"], seen: [] };
    cols.radarResults[1].data = { total: 3, revisados: 111, datosAl: "2026-01-01T08:00:00", items: [
      it("CO1.REQ.MEDIA.PRONTO", { relevancia: "media", motivo: "Licencias con soporte", cierre: "2099-01-05" }),
      it("CO1.REQ.ALTA.TARDE", { relevancia: "alta", motivo: "Mantenimiento de equipos de cómputo", cierre: "2099-03-01" }),
      it("CO1.REQ.ALTA.PRONTO", { relevancia: "alta", motivo: "Soporte técnico", cierre: "2099-02-01", departamento: "Cauca" }),
    ] };
  };
  const { d, errors, close } = await render({ tab: "radar", open: { rB: true }, tweak });
  try {
    assert.deepEqual(errors, []);
    const b = [...d.querySelectorAll("#radars article.card")][1];
    assert.match(text(b.querySelector(".busco")), /Busca: Desarrollo de software y soporte de TI/);
    assert.equal(b.querySelector(".chip.ex"), null, "sin frases no hay chips de excluir");
    assert.match(text(b.querySelector(".rfilters")), /Valle del Cauca/, "los departamentos se ven entre los filtros");
    assert.equal(b.querySelectorAll(".rfilters .chip").length, 2, "un chip por departamento");
    const ids = [...b.querySelectorAll(".res .pid")].map((x) => x.textContent);
    assert.deepEqual(ids, ["CO1.REQ.ALTA.PRONTO", "CO1.REQ.ALTA.TARDE", "CO1.REQ.MEDIA.PRONTO"], "primero el nivel, luego el cierre");
    const first = b.querySelector(".res-item");
    assert.match(text(first.querySelector(".tier.alta")), /^Relevancia alta$/);
    assert.match(text(first.querySelector(".why")), /Por qué, según Claude: Soporte técnico/);
    assert.match(text(first.querySelector(".res-meta")), /Cauca/, "cada proceso muestra su departamento");
    assert.match(text(b.querySelectorAll(".res-item")[2].querySelector(".tier.media")), /Relevancia media/);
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
    assert.match(text(b), /qué licitaciones nuevas hay/, "dice cómo ver lo nuevo");
    assert.doesNotMatch(text(b), /te avisará/, "nada le llega solo al usuario: no prometas avisos");
  } finally { close(); }
});

test("Radar: los procesos sin fecha de cierre van después de los que sí tienen, con su etiqueta y su conteo", async () => {
  const it = (id, extra) => Object.assign({ id, entidad: "ENT " + id, objeto: "OBJ " + id, valor: 5, modalidad: "Contratación régimen especial",
    url: "https://community.secop.gov.co/" + id, estado: "Publicado", fase: "Presentación de ofertas" }, extra);
  const tweak = (cols) => {
    cols.radars[1].data = { name: "Radar B", createdAt: "2026-01-02T00:00:00Z", busco: "IA", terminos: ["inteligencia artificial"], seen: [] };
    cols.radarResults[1].data = { total: 3, revisados: 100, revisadosSinCierre: 40, datosAl: "2026-01-01T08:00:00", items: [
      it("CO1.REQ.SIN.ALTA", { relevancia: "alta", motivo: "Plataforma de IA", cierre: null, sinCierre: true, publicado: "2026-12-01" }),
      it("CO1.REQ.CON.MEDIA", { relevancia: "media", motivo: "Licencias", cierre: "2099-03-01" }),
      it("CO1.REQ.SIN.MEDIA", { relevancia: "media", motivo: "Asistente", sinCierre: true }),
    ] };
  };
  const { d, errors, close } = await render({ tab: "radar", open: { rB: true }, tweak });
  try {
    assert.deepEqual(errors, []);
    const b = [...d.querySelectorAll("#radars article.card")][1];
    const ids = [...b.querySelectorAll(".res .pid")].map((x) => x.textContent);
    assert.deepEqual(ids, ["CO1.REQ.CON.MEDIA", "CO1.REQ.SIN.ALTA", "CO1.REQ.SIN.MEDIA"], "primero los que tienen cierre, aunque sean de menor nivel");
    const items = b.querySelectorAll(".res-item");
    assert.equal(items[0].querySelector(".closes.nodate"), null);
    for (const i of [1, 2]) {
      const chip = items[i].querySelector(".closes.nodate");
      assert.ok(chip, "etiqueta propia para los que no publican cierre");
      assert.match(text(chip), /^Sin fecha de cierre$/);
      assert.match(chip.getAttribute("title"), /confirma en SECOP/);
    }
    assert.match(text(b), /Claude leyó 100 procesos abiertos y 40 sin fecha de cierre, y guardó 3 que encajan/);
    assert.doesNotMatch(text(b), /null|undefined|NaN|Cerró/);
  } finally { close(); }
  const plegado = await render({ tab: "radar", open: { rB: false }, tweak });
  try {
    assert.deepEqual(plegado.errors, []);
    const b = [...plegado.d.querySelectorAll("#radars article.card")][1];
    assert.match(text(b.querySelector(".rsum")), /3 relevantes de 140 revisados/);
    assert.doesNotMatch(text(b.querySelector(".rsum")), /próximo cierre 2026|NaN/);
  } finally { plegado.close(); }
});

// ---- Mejoras de la página (0.1.38): tarjeta, filtros, pestañas, "ver más", accesibilidad ----
const click = (el) => el.dispatchEvent(new el.ownerDocument.defaultView.MouseEvent("click", { bubbles: true }));
const filtrable = (cols) => {
  const it = (id, extra) => Object.assign({ id, entidad: "ENT " + id, objeto: "OBJ " + id, valor: 2500000000, modalidad: "Licitación pública",
    url: "https://community.secop.gov.co/" + id, estado: "Publicado", fase: "Presentación de ofertas", cierre: FUTURE, departamento: "Antioquia" }, extra);
  cols.radars[1].data = { name: "Radar B", createdAt: "2026-01-02T00:00:00Z", busco: "x", seen: [] };
  cols.radarResults[1].data = { total: 4, revisados: 50, datosAl: "2026-01-01T08:00:00", items: [
    it("CO1.REQ.F1", { relevancia: "alta", motivo: "m1" }),
    it("CO1.REQ.F2", { relevancia: "media", departamento: "Boyacá", fase: "Presentación de observaciones" }),
    it("CO1.REQ.F3", { relevancia: "media", departamento: "Boyacá" }),
    it("CO1.REQ.F4", { relevancia: "alta", departamento: "Cauca" }),
  ] };
};

test("Tarjeta: el objeto va primero, luego la entidad y el motivo; un solo cierre y valor compacto", async () => {
  const { d, errors, close } = await render({ tab: "radar", open: { rB: true }, tweak: filtrable });
  try {
    assert.deepEqual(errors, []);
    const item = [...d.querySelectorAll("#radars article.card")][1].querySelector(".res-item");
    const kids = [...item.children].map((c) => c.className.split(" ")[0]);
    assert.deepEqual(kids.slice(0, 3), ["obj", "ent", "why"], "objeto, entidad y motivo, en ese orden");
    assert.match(text(item.querySelector(".chips")), /Nuevo/);
    assert.match(text(item.querySelector(".closes")), /^Cierra en \d+ días · /, "el cierre va una sola vez, con su fecha");
    assert.doesNotMatch(text(item.querySelector(".res-meta")), /Cierre/, "la fecha de cierre ya no se repite en la línea de datos");
    assert.match(text(item.querySelector(".res-meta")), /\$2\.500 M/, "valor compacto");
    assert.match(item.querySelector(".res-meta span").getAttribute("title"), /2\.500\.000\.000/, "el valor completo va en el título");
    assert.equal(d.querySelectorAll("[style]").length, 0, "sin estilos en línea");
  } finally { close(); }
});

test("Cierre con hora: «3:30 p. m.» junto a la fecha cuando la entidad la publica; sin hora o con hora inválida, solo la fecha", async () => {
  const conHora = (cols) => {
    filtrable(cols);
    const items = cols.radarResults[1].data.items;
    items[0].cierreHora = "15:30";
    items[1].cierreHora = "09:05";
    items[2].cierreHora = "25:99";
  };
  const { d, errors, close } = await render({ tab: "radar", open: { rB: true }, tweak: conHora });
  try {
    assert.deepEqual(errors, []);
    const chips = [...[...d.querySelectorAll("#radars article.card")][1].querySelectorAll(".res-item .closes")].map((c) => text(c));
    assert.ok(chips.some((t) => /· .+, 3:30 p\. m\.$/.test(t)), "15:30 se muestra como 3:30 p. m.");
    assert.ok(chips.some((t) => /, 9:05 a\. m\.$/.test(t)), "09:05 se muestra como 9:05 a. m.");
    assert.ok(chips.some((t) => /^Cierra en \d+ días · [^,]+$/.test(t)), "sin hora o con hora inválida: solo la fecha");
    assert.ok(chips.every((t) => !/NaN|undefined|null|25:99/.test(t)), "ninguna hora inválida llega a la pantalla");
    const titulo = [...d.querySelectorAll(".res-item .closes")].map((c) => c.getAttribute("title")).find((t) => /3:30/.test(t));
    assert.match(titulo, /hora de Colombia/);
  } finally { close(); }
});

test("Filtros del radar: por relevancia, fase y departamento, sin escribir en la base de datos", async () => {
  const { d, errors, close } = await render({ tab: "radar", open: { rB: true }, tweak: filtrable });
  try {
    assert.deepEqual(errors, []);
    const b = () => [...d.querySelectorAll("#radars article.card")][1];
    const ids = () => [...b().querySelectorAll(".res .pid")].map((x) => x.textContent);
    assert.equal(ids().length, 4);
    const chip = (label) => [...b().querySelectorAll(".fchip")].find((x) => text(x).startsWith(label));
    assert.ok(chip("Alta") && chip("Media"), "grupo de relevancia");
    assert.ok(chip("Boyacá") && chip("Antioquia") && chip("Cauca"), "grupo de departamento");
    click(chip("Media"));
    assert.deepEqual(ids().sort(), ["CO1.REQ.F2", "CO1.REQ.F3"]);
    assert.equal(chip("Media").getAttribute("aria-pressed"), "true");
    click(chip("Presentación de observaciones"));
    assert.deepEqual(ids(), ["CO1.REQ.F2"], "los grupos se combinan con Y");
    click(chip("Cauca"));
    assert.match(text(b()), /Ningún proceso cumple estos filtros/);
    click([...b().querySelectorAll(".btn")].find((x) => /Quitar filtros/.test(text(x))));
    assert.equal(ids().length, 4, "quitar filtros los devuelve todos");
    assert.match(text(b().querySelector(".badge-new")), /4 nuevos/, "el contador de nuevos no depende del filtro");
  } finally { close(); }
});

test("Radar: los términos de búsqueda se ven plegados y de solo lectura; un radar viejo muestra los suyos", async () => {
  const base = { name: "Radar B", createdAt: "2026-01-02T00:00:00Z", busco: "IA", seen: [] };
  const { d, errors, close } = await render({ tab: "radar", open: { rB: true }, tweak: (cols) => {
    cols.radars[1].data = Object.assign({}, base, { terminos: ["inteligencia artificial", "chatbot"], excluirSinCierre: ["refrigerios"] });
  } });
  try {
    assert.deepEqual(errors, []);
    const b = [...d.querySelectorAll("#radars article.card")][1];
    const sec = b.querySelector(".rterms");
    assert.ok(sec, "hay un bloque de términos");
    const det = sec.closest("details");
    assert.ok(det && /^Detalles del radar/.test(text(det.querySelector("summary"))), "los términos van dentro de «Detalles del radar»");
    assert.equal(det.open, false, "va plegado");
    assert.match(text(sec.querySelector(".plabel")), /^Términos de búsqueda \(2\)$/, "cuenta los términos");
    assert.deepEqual([...sec.querySelectorAll(".chip")].map((x) => text(x)), ["inteligencia artificial", "chatbot", "sin refrigerios"]);
    assert.equal(sec.querySelectorAll("button, input").length, 0, "solo lectura: sin botones ni campos");
    assert.match(text(sec), /díselo a Claude/);
    assert.doesNotMatch(text(b), /null|undefined/);
  } finally { close(); }
  const viejo = await render({ tab: "radar", open: { rB: true }, tweak: (cols) => {
    cols.radars[1].data = Object.assign({}, base, { terminosSinCierre: ["machine learning"] });
  } });
  try {
    assert.deepEqual(viejo.errors, []);
    assert.match(text(viejo.d.querySelectorAll("#radars article.card")[1]), /Términos de búsqueda \(1\)/, "un radar de la 0.1.45 a la 0.1.47 sigue mostrando sus términos");
  } finally { viejo.close(); }
  const sin = await render({ tab: "radar", open: { rB: true }, tweak: (cols) => { cols.radars[1].data = Object.assign({}, base); } });
  try {
    assert.deepEqual(sin.errors, []);
    assert.doesNotMatch(text(sin.d.querySelectorAll("#radars article.card")[1]), /Términos de búsqueda/, "sin términos no aparece el bloque");
  } finally { sin.close(); }
});

test("Filtros: el grupo «Modalidad» filtra, se combina con los demás y no cuenta el relleno", async () => {
  const tweak = (cols) => {
    filtrable(cols);
    const m = ["Selección abreviada subasta inversa", "Contratación régimen especial", "Contratación régimen especial", "No Definido"];
    cols.radarResults[1].data.items.forEach((x, i) => { x.modalidad = m[i]; });
  };
  const { d, errors, close } = await render({ tab: "radar", open: { rB: true }, tweak });
  try {
    assert.deepEqual(errors, []);
    const b = () => [...d.querySelectorAll("#radars article.card")][1];
    const ids = () => [...b().querySelectorAll(".res .pid")].map((x) => x.textContent);
    const grupo = () => [...b().querySelectorAll(".fgroup")].find((g) => /^Modalidad/.test(text(g.querySelector(".flabel"))));
    const chip = (label) => [...grupo().querySelectorAll(".fchip")].find((x) => text(x).startsWith(label));
    assert.ok(grupo(), "aparece el grupo de modalidad");
    assert.equal(grupo().querySelectorAll(".fchip").length, 2, "una por modalidad real, sin «No Definido»");
    assert.match(text(chip("Contratación régimen especial")), /especial2$/, "cada opción trae su conteo");
    assert.match(text(chip("Selección abreviada subasta inversa")), /inversa1$/);
    click(chip("Contratación régimen especial"));
    assert.deepEqual(ids().sort(), ["CO1.REQ.F2", "CO1.REQ.F3"]);
    assert.equal(chip("Contratación régimen especial").getAttribute("aria-pressed"), "true");
    const rel = [...b().querySelectorAll(".fchip")].find((x) => text(x).startsWith("Alta"));
    click(rel);
    assert.deepEqual(ids(), [], "se combina con los otros grupos con Y");
    assert.match(text(b()), /Ningún proceso cumple estos filtros/);
    click([...b().querySelectorAll(".btn")].find((x) => /Quitar filtros/.test(text(x))));
    assert.equal(ids().length, 4, "quitar filtros los devuelve todos");
  } finally { close(); }
});

test("Filtros en una columna lateral: panel junto a los resultados, grupos plegados por defecto, conteo de activos y detalles plegados", async () => {
  const tweak = (cols) => {
    filtrable(cols);
    const m = ["Selección abreviada subasta inversa", "Contratación régimen especial", "Contratación régimen especial", "Mínima cuantía"];
    cols.radarResults[1].data.items.forEach((x, i) => { x.modalidad = m[i]; });
    cols.radars[1].data.departamentos = ["Antioquia", "Boyacá"];
  };
  const { d, errors, close } = await render({ tab: "radar", open: { rB: true }, tweak });
  try {
    assert.deepEqual(errors, []);
    const b = () => [...d.querySelectorAll("#radars article.card")][1];
    const cuerpo = b().querySelector(".rbody.withside");
    assert.ok(cuerpo, "con 3+ procesos el cuerpo lleva columna de filtros");
    assert.ok(cuerpo.querySelector(":scope > aside.fside .fbar"), "el panel de filtros está a un lado");
    assert.ok(cuerpo.querySelector(":scope > .rmain .res"), "los resultados van en la columna principal");
    assert.equal(b().querySelector(".rmain .fbar"), null, "ya no hay barra de filtros encima de los resultados");
    assert.ok(b().querySelector(".fbtn"), "hay botón «Filtros» para pantallas angostas");
    const det = b().querySelector("details.rdetails");
    assert.ok(det && det.open === false, "los datos del radar van plegados");
    assert.match(text(det.querySelector("summary")), /^Detalles del radar$/);
    assert.match(text(det), /Antioquia/, "el detalle trae los departamentos del radar");
    const grupo = (n) => [...b().querySelectorAll(".fgroup")].find((g) => new RegExp("^" + n).test(text(g.querySelector(".flabel"))));
    for (const g of ["Relevancia", "Fase", "Departamento", "Modalidad"]) assert.equal(grupo(g).tagName, "DETAILS", g + " se puede mostrar u ocultar");
    for (const g of ["Relevancia", "Fase", "Departamento", "Modalidad"]) assert.equal(grupo(g).open, false, g + " empieza plegado");
    /* mostrar un grupo lo deja abierto aunque la lista se vuelva a pintar */
    const rel = grupo("Relevancia");
    rel.open = true; rel.dispatchEvent(new d.defaultView.Event("toggle"));
    click([...grupo("Modalidad").querySelectorAll(".fchip")][0]);
    assert.equal(grupo("Relevancia").open, true, "lo que el usuario muestra se queda abierto");
    assert.equal(grupo("Modalidad").open, true, "un grupo con un valor elegido se abre");
    click([...b().querySelectorAll(".fhead .btn")].find((x) => /Quitar filtros/.test(text(x))));
    assert.equal(grupo("Relevancia").open, true, "quitar filtros no cambia lo que el usuario abrió");
    const fase = grupo("Fase");
    fase.open = true; fase.dispatchEvent(new d.defaultView.Event("toggle"));
    fase.open = false; fase.dispatchEvent(new d.defaultView.Event("toggle"));
    fase.open = true; fase.dispatchEvent(new d.defaultView.Event("toggle"));
    click([...grupo("Modalidad").querySelectorAll(".fchip")][0]);
    click([...b().querySelectorAll(".fhead .btn")].find((x) => /Quitar filtros/.test(text(x))));
    assert.equal(grupo("Fase").open, true, "mostrar de nuevo un grupo también se recuerda");
    assert.match(text(b().querySelector(".fhead")), /^Filtros$/);
    assert.equal([...b().querySelectorAll(".fhead .btn")].length, 0, "sin filtros no hay «Quitar filtros»");
    click([...grupo("Modalidad").querySelectorAll(".fchip")].find((x) => text(x).startsWith("Mínima cuantía")));
    assert.equal(grupo("Modalidad").open, true, "un grupo con un valor elegido queda abierto");
    assert.match(text(grupo("Modalidad").querySelector(".flabel")), /^Modalidad1$/);
    assert.ok(grupo("Modalidad").querySelector(".flabel .fpill"), "el grupo muestra cuántos valores hay elegidos");
    assert.match(text(b().querySelector(".fhead")), /^Filtros1/);
    assert.equal(b().querySelector(".fhead .fpill").getAttribute("title"), "1 filtro activo");
    assert.match(text(b().querySelector(".fbtn")), /Filtros \(1\)/);
    assert.ok([...b().querySelectorAll(".fhead .btn")].some((x) => /Quitar filtros/.test(text(x))));
    click([...b().querySelectorAll(".fhead .btn")].find((x) => /Quitar filtros/.test(text(x))));
    assert.match(text(b().querySelector(".fhead")), /^Filtros$/);
  } finally { close(); }
  const poco = await render({ tab: "radar", open: { rA: true, rB: true } });
  try {
    const bb = [...poco.d.querySelectorAll("#radars article.card")][1];
    assert.equal(bb.querySelector(".rbody.withside"), null, "con menos de 3 procesos no hay columna de filtros");
    assert.equal(bb.querySelector(".fside"), null);
  } finally { poco.close(); }
});

test("Filtros: el grupo «Palabra clave» usa los términos del radar, sin tildes ni mayúsculas y por palabra completa", async () => {
  const tweak = (cols) => {
    filtrable(cols);
    cols.radars[1].data.terminos = ["inteligencia artificial", "chatbot", "RPA", "automatización de procesos"];
    const textos = [
      "Plataforma de INTELIGENCIA ARTIFICIAL para atención",
      "Un chatbot con inteligencia artificial generativa",
      "ADQUIRIR CARPAS DE ESTRUCTURA ENSAMBLABLE",
      "AUTOMATIZACION DE PROCESOS administrativos",
    ];
    cols.radarResults[1].data.items.forEach((x, i) => { x.objeto = textos[i]; });
  };
  const { d, errors, close } = await render({ tab: "radar", open: { rB: true }, tweak });
  try {
    assert.deepEqual(errors, []);
    const b = () => [...d.querySelectorAll("#radars article.card")][1];
    const ids = () => [...b().querySelectorAll(".res .pid")].map((x) => x.textContent).sort();
    const grupo = () => [...b().querySelectorAll(".fgroup")].find((g) => /^Palabra clave/.test(text(g.querySelector(".flabel"))));
    const chip = (label) => [...grupo().querySelectorAll(".fchip")].find((x) => text(x).startsWith(label));
    assert.ok(grupo(), "aparece el grupo de palabras clave");
    assert.equal(grupo().tagName, "DETAILS", "va plegado como los grupos largos");
    const opciones = [...grupo().querySelectorAll(".fchip")].map((x) => text(x));
    assert.deepEqual(opciones, ["inteligencia artificial2", "chatbot1", "automatización de procesos1", "Sin palabra clave1"],
      "una opción por término que aparece, la más frecuente primero, y «Sin palabra clave» al final; «RPA» no aparece dentro de «CARPAS»");
    click(chip("chatbot"));
    assert.deepEqual(ids(), ["CO1.REQ.F2"]);
    click(chip("Sin palabra clave"));
    assert.deepEqual(ids(), ["CO1.REQ.F2", "CO1.REQ.F3"], "dentro del grupo es «o»");
    const alta = [...b().querySelectorAll(".fchip")].find((x) => text(x).startsWith("Alta"));
    click(alta);
    assert.deepEqual(ids(), [], "con otro grupo es «y»");
    assert.match(text(b().querySelector(".fhead")), /^Filtros3/);
    click([...b().querySelectorAll(".fhead .btn")].find((x) => /Quitar filtros/.test(text(x))));
    assert.equal(ids().length, 4);
  } finally { close(); }
  const sin = await render({ tab: "radar", open: { rB: true }, tweak: filtrable });
  try {
    assert.deepEqual(sin.errors, []);
    const b = [...sin.d.querySelectorAll("#radars article.card")][1];
    assert.ok(![...b.querySelectorAll(".fgroup")].some((g) => /^Palabra clave/.test(text(g.querySelector(".flabel")))), "sin términos no hay grupo");
  } finally { sin.close(); }
});

test("Filtros: solo aparecen los grupos con dos o más valores y solo con 3+ procesos", async () => {
  const { d, errors, close } = await render({ tab: "radar", open: { rA: true, rB: true } });
  try {
    assert.deepEqual(errors, []);
    const [a, bb] = [...d.querySelectorAll("#radars article.card")];
    assert.equal(bb.querySelector(".fbar"), null, "un radar con un solo proceso no tiene filtros");
    assert.ok(a.querySelector(".fbar"), "Radar A tiene 3 procesos abiertos");
    assert.equal(a.querySelectorAll('.fgroup[aria-label="Departamento"]').length, 0, "un solo departamento no es un grupo");
    assert.ok(a.querySelector('.fgroup[aria-label="Fase"]'), "dos fases distintas sí");
  } finally { close(); }
});

test("Lista larga: 25 a la vez con «Ver más»", async () => {
  const tweak = (cols) => {
    const items = Array.from({ length: 60 }, (_, i) => ({ id: "CO1.REQ.L" + i, entidad: "E", objeto: "O" + i, cierre: FUTURE, valor: 5,
      url: "https://community.secop.gov.co/L" + i, estado: "Publicado", fase: "Presentación de ofertas" }));
    cols.radarResults[1].data = { total: 60, datosAl: "2026-01-01T08:00:00", items };
  };
  const { d, errors, close } = await render({ tab: "radar", open: { rB: true }, tweak });
  try {
    assert.deepEqual(errors, []);
    const b = () => [...d.querySelectorAll("#radars article.card")][1];
    assert.equal(b().querySelectorAll(".res-item").length, 25);
    const more = b().querySelector(".more");
    assert.match(text(more), /Ver 25 más \(quedan 35\)/);
    click(more);
    assert.equal(b().querySelectorAll(".res-item").length, 50);
    assert.match(text(b().querySelector(".more")), /Ver 10 más \(quedan 10\)/);
  } finally { close(); }
});

test("Pestañas: avisan de lo nuevo y se manejan con el teclado", async () => {
  const { d, errors, close } = await render({ tab: "radar", open: { rA: true } });
  try {
    assert.deepEqual(errors, []);
    assert.match(text(d.querySelector("#tab-radar .tabn")), /2 nuevos/, "NUEVO de Radar A y SOLO.RADAR de Radar B; el cerrado y el visto no cuentan");
    assert.match(text(d.querySelector("#tab-watch .tabn")), /1 cambio/);
    assert.equal(d.querySelector("#tab-radar").getAttribute("aria-controls"), "panel-radar");
    assert.equal(d.querySelector("#panel-radar").getAttribute("role"), "tabpanel");
    assert.equal(d.querySelector("#tab-watch").tabIndex, -1, "solo la pestaña activa entra en el orden de tabulación");
    d.querySelector(".tabs").dispatchEvent(new d.defaultView.KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    assert.equal(d.querySelector("#tab-watch").getAttribute("aria-selected"), "true");
    assert.equal(d.querySelector("#panel-watch").hidden, false);
  } finally { close(); }
});

test("Sin novedades, las pestañas y el encabezado no muestran la palabra «null»", async () => {
  const tweak = (cols) => { cols.radars.forEach((r) => { r.data.seen = ["CO1.REQ.CON.ESTADO", "CO1.REQ.VISTO", "CO1.REQ.NUEVO", "CO1.REQ.SOLO.RADAR"]; }); };
  const { d, errors, close } = await render({ tab: "radar", tweak });
  try {
    assert.deepEqual(errors, []);
    assert.equal(text(d.querySelector("#tab-radar")), "Radar", "sin nuevos, la pestaña dice solo «Radar»");
    assert.equal(text(d.querySelector("#tab-watch")).replace(/ \d+ cambios?$/, ""), "Mis procesos");
    assert.doesNotMatch(text(d.querySelector("#app")), /null|undefined/, "ningún «null» en pantalla");
  } finally { close(); }
  const vacio = await render({ tab: "radar", tweak: (cols) => { cols.radars = []; cols.radarResults = []; } });
  try {
    assert.equal(text(vacio.d.querySelector("#tab-radar")), "Radar");
    assert.doesNotMatch(text(vacio.d.querySelector("#app")), /null|undefined/, "ningún «null» en un entorno vacío");
  } finally { vacio.close(); }
});

// ---- Pestaña «Perfil» (0.1.41): solo lectura, solo los campos con dato ----
const PERFIL = {
  nombre: "Acme Consultores S.A.S.", nit: "900123456",
  ofrece: ["Capacitación en inteligencia artificial", "Consultoría en transformación digital"],
  noOfrece: ["Obra civil"], regiones: ["Antioquia", "Cundinamarca"], modalidades: [],
  vmin: 50000000, vmax: 800000000, capacidadMax: null,
  experiencia: ["8 contratos de capacitación con alcaldías, 2022–2025"], certificaciones: ["ISO 9001"],
  secop: { datosAl: "2026-01-01T08:00:00", contratos: 8, valorTotal: 640000000, desde: "2023-01-01", hasta: "2025-12-31" },
  createdAt: "2026-01-02T00:00:00Z", updatedAt: "2026-01-03T10:00:00Z",
};

test("Perfil: muestra los campos con dato, sin los vacíos, y dice que se cambia desde el chat", async () => {
  const { d, errors, close } = await render({ tab: "perfil", tweakDocs: (docs) => { docs["perfil/empresa"] = PERFIL; } });
  try {
    assert.deepEqual(errors, []);
    const card = d.querySelector("#perfil article.card");
    assert.ok(card, "hay una tarjeta de perfil");
    assert.match(text(card.querySelector(".rname")), /Acme Consultores S\.A\.S\./);
    assert.match(text(card.querySelector(".pid")), /NIT 900123456/);
    const labels = [...card.querySelectorAll(".plabel")].map((x) => text(x));
    assert.deepEqual(labels, ["Qué ofrece", "Qué no hace", "Dónde trabaja", "Tamaño de contrato", "Experiencia", "Certificaciones", "Contratos en SECOP"],
      "los campos vacíos (modalidades, capacidad) no aparecen");
    assert.match(text(card), /Capacitación en inteligencia artificial/);
    assert.match(text(card), /De \$\s?50\.000\.000 a \$\s?800\.000\.000/);
    assert.match(text(card), /8 contratos · \$\s?640\.000\.000 · /);
    assert.ok(card.querySelector(".chip.ex"), "lo que no hace va marcado como exclusión");
    assert.match(text(d.querySelector("#fresh")), /Perfil actualizado/);
    assert.match(text(d.querySelector("#hint")), /actualiza mi perfil/);
    assert.match(text(d.querySelector("#panel-perfil")), /díselo a Claude/);
    assert.equal(d.querySelectorAll("#panel-perfil input, #panel-perfil textarea, #panel-perfil select, #panel-perfil form").length, 0, "sin formulario: no se edita desde la página");
    assert.equal(d.querySelectorAll("#panel-perfil .btn:not(.quiet)").length, 0, "sin botones de acción");
    assert.doesNotMatch(text(d.querySelector("#app")), /null|undefined/, "ningún «null» en pantalla");
  } finally { close(); }
});

test("Perfil: sin perfil explica cómo se arma, sin prometer un formulario", async () => {
  const { d, errors, close } = await render({ tab: "perfil" });
  try {
    assert.deepEqual(errors, []);
    assert.equal(d.querySelector("#perfil article.card"), null);
    const e = text(d.querySelector("#perfil .empty"));
    assert.match(e, /Aún no hay perfil de tu empresa/);
    assert.match(e, /crea el perfil de mi empresa/);
    assert.match(e, /No es un requisito/);
    assert.match(text(d.querySelector("#fresh")), /Sin perfil todavía/);
    assert.doesNotMatch(text(d.querySelector("#app")), /null|undefined/);
  } finally { close(); }
});

test("Perfil: un perfil casi vacío o con datos raros no rompe la página", async () => {
  for (const raro of [{ nombre: null, nit: null, ofrece: [], updatedAt: null }, { ofrece: "no es lista", vmin: "x", secop: "texto", regiones: [1, null, "  ", "Cauca"] }]) {
    const { d, errors, close } = await render({ tab: "perfil", tweakDocs: (docs) => { docs["perfil/empresa"] = raro; } });
    try {
      assert.deepEqual(errors, []);
      assert.ok(d.querySelector("#perfil article.card"), "el perfil existe, se muestra algo");
      assert.match(text(d.querySelector("#perfil .rname")), /Tu empresa/);
      assert.doesNotMatch(text(d.querySelector("#app")), /null|undefined|NaN/);
    } finally { close(); }
  }
});

test("Perfil: el texto guardado se muestra como texto, nunca como HTML", async () => {
  const { d, errors, close } = await render({ tab: "perfil", tweakDocs: (docs) => {
    docs["perfil/empresa"] = { nombre: "<img src=x onerror=alert(1)>", ofrece: ["<b>negrita</b>"], updatedAt: "2026-01-03T10:00:00Z" };
  } });
  try {
    assert.deepEqual(errors, []);
    assert.equal(d.querySelector("#perfil img"), null);
    assert.equal(d.querySelector("#perfil li b"), null);
    assert.match(text(d.querySelector("#perfil li")), /<b>negrita<\/b>/);
  } finally { close(); }
});

test("Pestañas: tres, con el perfil visible solo en la suya y recorridas con el teclado", async () => {
  const { d, errors, close } = await render({ tab: "perfil", tweakDocs: (docs) => { docs["perfil/empresa"] = PERFIL; } });
  try {
    assert.deepEqual(errors, []);
    const css = (sel) => d.defaultView.getComputedStyle(d.querySelector(sel)).display;
    assert.notEqual(css("#panel-perfil"), "none");
    assert.equal(css("#panel-radar"), "none");
    assert.equal(css("#panel-watch"), "none");
    assert.equal(d.querySelector("#tab-perfil").getAttribute("aria-selected"), "true");
    assert.equal(d.querySelector("#tab-radar").tabIndex, -1);
    const key = (k) => d.querySelector(".tabs").dispatchEvent(new d.defaultView.KeyboardEvent("keydown", { key: k, bubbles: true }));
    const sel = () => ["radar", "watch", "perfil"].find((k) => d.querySelector("#tab-" + k).getAttribute("aria-selected") === "true");
    key("ArrowRight"); assert.equal(sel(), "radar", "de la última vuelve a la primera");
    key("ArrowLeft"); assert.equal(sel(), "perfil", "de la primera va a la última");
    key("Home"); assert.equal(sel(), "radar");
    key("End"); assert.equal(sel(), "perfil");
    click(d.querySelector("#tab-watch")); assert.equal(sel(), "watch");
    assert.match(text(d.querySelector("#hint")), /actualiza mis procesos/, "al salir del perfil, el encabezado vuelve a su frase");
  } finally { close(); }
});

// ---- Skill «aviso» (0.1.50): la página ignora la colección «correos» ----
test("Aviso: con documentos en «correos» la página se pinta igual, sin errores y sin mostrarlos", async () => {
  const base = await render({ tab: "radar", open: { rA: true, rB: true } });
  const con = await render({ tab: "radar", open: { rA: true, rB: true }, tweak: (cols) => {
    cols.correos = [
      { id: "rA", data: { ids: ["CO1.REQ.NUEVO", "CO1.REQ.VISTO"], enviadoAt: "2026-01-03T10:00:00Z" } },
      { id: "rB", data: { ids: ["CO1.REQ.SOLO.RADAR"], enviadoAt: "2026-01-03T10:00:00Z" } },
    ];
  } });
  try {
    assert.deepEqual(con.errors, []);
    assert.equal(text(con.d.querySelector("#app")), text(base.d.querySelector("#app")), "mismo contenido con y sin «correos»");
    assert.match(text(con.d.querySelector("#radars article.card .badge-new")), /1 nuevo/, "«nuevo» sigue saliendo de seen, no de correos");
    assert.doesNotMatch(text(con.d.querySelector("#app")), /enviadoAt|correos/);
  } finally { base.close(); con.close(); }
});
