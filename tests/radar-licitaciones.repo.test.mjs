// Reglas del repositorio para radar-licitaciones que no dependen de un navegador.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";

const base = new URL("../plugins/radar-licitaciones/", import.meta.url);
const read = (p) => readFileSync(new URL(p, base), "utf8");

test("la versión de la página coincide con la de plugin.json", () => {
  const plugin = JSON.parse(read(".claude-plugin/plugin.json"));
  const m = /<meta name="radar-licitaciones-version" content="([^"]+)">/.exec(read("skills/instalar/assets/pagina.html"));
  assert.ok(m, "pagina.html no tiene la etiqueta radar-licitaciones-version");
  assert.equal(m[1], plugin.version, "sube juntas la etiqueta de pagina.html y version en plugin.json");
});

test("las copias de esquema.md son idénticas", () => {
  const skills = readdirSync(new URL("skills/", base)).filter((s) =>
    existsSync(new URL(`skills/${s}/references/esquema.md`, base)),
  );
  assert.deepEqual(skills.sort(), ["perfil", "radar", "seguimiento"]);
  const radar = read("skills/radar/references/esquema.md");
  for (const s of skills) {
    assert.equal(
      read(`skills/${s}/references/esquema.md`),
      radar,
      `si cambias una copia de esquema.md, copia el archivo completo a las otras (difiere: ${s})`,
    );
  }
});

test("el esquema documenta el radar que lee: busco, nivel, motivo y revisados, sin frases", () => {
  const esquema = read("skills/radar/references/esquema.md");
  for (const campo of ["busco", "tiposContrato", "relevancia", "motivo", "revisados"]) {
    assert.ok(esquema.includes("| `" + campo + "` |"), `falta el campo ${campo}`);
  }
  for (const viejo of ["frases_incluir", "frases_excluir"]) {
    assert.ok(!esquema.includes("| `incluir` (si no está vacía) | `" + viejo + "` |"), `el radar ya no pasa ${viejo}`);
  }
});

test("el esquema documenta el perfil de la empresa", () => {
  const esquema = read("skills/radar/references/esquema.md");
  assert.match(esquema, /### `perfil\/empresa`/);
  for (const campo of ["ofrece", "noOfrece", "regiones", "vmin", "vmax", "capacidadMax", "experiencia", "certificaciones"]) {
    assert.ok(esquema.includes("| `" + campo + "` |"), `falta el campo ${campo}`);
  }
});
