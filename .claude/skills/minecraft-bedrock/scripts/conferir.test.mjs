// Rode com: node --test conferir.test.mjs (baixa os validadores do npm na primeira vez)
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const script = path.join(import.meta.dirname, "conferir.mjs");
const [H, D, S, RH, RM] = [1, 2, 3, 4, 5].map((n) => `7f3c1a0${n}-5b1e-4c7a-9d20-3e8f6a1b2c0${n}`);

function criar({ formato = "1.26.70", chamada = 'source.addEffect("speed", 100)' } = {}) {
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), "addon-teste-"));
  const gravar = (f, c) => {
    const p = path.join(raiz, f);
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, typeof c === "string" ? c : JSON.stringify(c));
  };
  const header = (uuid, name) => ({ name, description: name, uuid, version: [1, 0, 0], min_engine_version: [1, 26, 70] });
  gravar("behavior_packs/teste/manifest.json", {
    format_version: 2,
    header: header(H, "Teste BP"),
    modules: [
      { type: "data", uuid: D, version: [1, 0, 0] },
      { type: "script", language: "javascript", uuid: S, version: [1, 0, 0], entry: "scripts/main.js" },
    ],
    dependencies: [{ uuid: RH, version: [1, 0, 0] }, { module_name: "@minecraft/server", version: "2.12.0" }],
  });
  gravar("resource_packs/teste/manifest.json", {
    format_version: 2,
    header: { ...header(RH, "Teste RP"), pack_scope: "world" },
    modules: [{ type: "resources", uuid: RM, version: [1, 0, 0] }],
  });
  gravar("behavior_packs/teste/items/pena.json", {
    format_version: formato,
    "minecraft:item": {
      description: { identifier: "teste:pena", menu_category: { category: "items" } },
      components: { "minecraft:icon": "feather", "minecraft:display_name": { value: "Pena Veloz" }, "teste:correr": {} },
    },
  });
  gravar(
    "behavior_packs/teste/scripts/main.js",
    `import { system } from "@minecraft/server";
system.beforeEvents.startup.subscribe(({ itemComponentRegistry }) => {
  itemComponentRegistry.registerCustomComponent("teste:correr", { onUse({ source }) { ${chamada}; console.warn("ok"); } });
});
`,
  );
  return raiz;
}
const conferir = (...a) => {
  const r = spawnSync(process.execPath, [script, ...a], { encoding: "utf8" });
  return { status: r.status, texto: r.stdout + r.stderr };
};

test("addon correto passa e gera .mcaddon", () => {
  const raiz = criar();
  const manifesto = path.join(raiz, "behavior_packs/teste/manifest.json");
  const antes = fs.readFileSync(manifesto, "utf8");
  const saida = path.join(raiz, "..", `${path.basename(raiz)}-saida`);
  const r = conferir(raiz, "--pacote", saida);
  assert.equal(r.status, 0, r.texto);
  assert.ok(fs.readdirSync(saida, { recursive: true }).some((f) => f.endsWith(".mcaddon")), r.texto);
  assert.equal(fs.readFileSync(manifesto, "utf8"), antes, "empacotar não pode mudar o projeto");
});
test("API inexistente reprova", () => {
  const r = conferir(criar({ chamada: "source.startRiding(source)" }));
  assert.equal(r.status, 1);
  assert.match(r.texto, /startRiding/);
});
test("componente custom em format_version antigo reprova", () => {
  const r = conferir(criar({ formato: "1.21.70" }));
  assert.equal(r.status, 1);
  assert.match(r.texto, /teste:correr é ignorado/);
});
