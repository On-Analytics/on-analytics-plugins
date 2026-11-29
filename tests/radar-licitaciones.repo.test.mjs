// Reglas del repositorio para radar-licitaciones que no dependen de un navegador.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const base = new URL("../plugins/radar-licitaciones/", import.meta.url);
const read = (p) => readFileSync(new URL(p, base), "utf8");

test("la versión de la página coincide con la de plugin.json", () => {
  const plugin = JSON.parse(read(".claude-plugin/plugin.json"));
  const m = /<meta name="radar-licitaciones-version" content="([^"]+)">/.exec(read("skills/instalar/assets/pagina.html"));
  assert.ok(m, "pagina.html no tiene la etiqueta radar-licitaciones-version");
  assert.equal(m[1], plugin.version, "sube juntas la etiqueta de pagina.html y version en plugin.json");
});

test("las dos copias de esquema.md son idénticas", () => {
  assert.equal(
    read("skills/radar/references/esquema.md"),
    read("skills/seguimiento/references/esquema.md"),
    "si cambias una copia de esquema.md, copia el archivo completo a la otra",
  );
});
