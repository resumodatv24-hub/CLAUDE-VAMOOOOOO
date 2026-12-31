// Roda o script do mod com um Minecraft falso: node desastres-naturais.test.mjs
import assert from "node:assert";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";

// O "mct export addon" troca esta versão pela mais nova e quebra o mod no Minecraft 1.21.90.
for (const pacote of ["cajado-do-raio/behavior_packs/cajado_do_raio", "desastres-naturais/behavior_packs/desastres_naturais_bp"]) {
  const { dependencies } = JSON.parse(readFileSync(new URL(`${pacote}/manifest.json`, import.meta.url), "utf8"));
  assert.equal(dependencies.find((d) => d.module_name).version, "2.0.0", pacote);
}

const tarefas = new Map();
let proximoId = 0, tick = 0, aoReceber, log = [], descarregado = false;
const anotar = (tipo) => (...args) => { log.push([tipo, ...args]); };
const agendar = (fn, espera, repetir) => { tarefas.set(++proximoId, { fn, em: tick + Math.max(espera, 1), repetir }); return proximoId; };
function avancar(ticks) {
  for (const fim = tick + ticks; tick < fim; ) {
    tick++;
    for (const [id, tarefa] of [...tarefas]) if (tarefas.has(id) && tarefa.em <= tick) {
      if (tarefa.repetir) tarefa.em = tick + tarefa.repetir; else tarefas.delete(id);
      tarefa.fn();
    }
  }
}

class Entidade {
  location = { x: 5, y: 64, z: 5 };
  applyImpulse = anotar("impulso");
}
class Player extends Entidade {
  isValid = true;
  onScreenDisplay = { setTitle: anotar("titulo") };
  applyImpulse() { throw new Error("applyImpulse não funciona em jogador"); }
  applyKnockback = anotar("empurrao");
  playSound() {}
  sendMessage = anotar("mensagem");
  runCommand = anotar("comando");
}
const jogador = new Player();
const dim = {
  id: "minecraft:overworld", heightRange: { min: -64, max: 320 },
  getPlayers: () => [jogador], getEntities: () => [jogador, new Entidade()], playSound() {},
  getTopmostBlock({ x, z }) {
    if (descarregado) throw new falso.LocationInUnloadedChunkError();
    assert(Number.isInteger(x) && Number.isInteger(z));
    return { x, y: -60, z, typeId: x % 2 ? "minecraft:bedrock" : "minecraft:chest", isLiquid: false };
  },
  spawnParticle: anotar("particula"), createExplosion: anotar("explosao"), setWeather: anotar("clima"),
  spawnEntity: anotar("entidade"), runCommand: anotar("setblock"), 
  fillBlocks(volume, bloco, { blockFilter }) {
    if (descarregado) throw new falso.UnloadedChunksError();
    if (!volume.fatia) assert(volume.from.y >= -64 && volume.to.y >= volume.from.y);
    anotar("encher")(volume, bloco, blockFilter.includeTypes);
    return { fatia: true, getCapacity: () => 1 };
  },
};
jogador.dimension = dim;
globalThis.falso = {
  Player, LocationInUnloadedChunkError: class extends Error {}, UnloadedChunksError: class extends Error {},
  LocationOutOfWorldBoundariesError: class extends Error {},
  WeatherType: { Thunder: "Thunder" }, BlockVolume: class { constructor(from, to) { Object.assign(this, { from, to }); } },
  world: { getDimension: () => dim, gameRules: { mobGriefing: true } },
  system: {
    runInterval: (fn, n) => agendar(fn, n, n), runTimeout: (fn, n) => agendar(fn, n), clearRun: (id) => tarefas.delete(id),
    afterEvents: { scriptEventReceive: { subscribe: (fn) => (aoReceber = fn) } },
  },
};
const modulo = `export const { ${Object.keys(falso).join(", ")} } = globalThis.falso;`;
registerHooks({
  resolve: (nome, contexto, seguir) => nome === "@minecraft/server"
    ? { url: `data:text/javascript,${encodeURIComponent(modulo)}`, shortCircuit: true } : seguir(nome, contexto),
});
// Empurra o primeiro desastre automático para depois dos testes manuais.
const random = Math.random;
Math.random = () => 2;
await import("./desastres-naturais/behavior_packs/desastres_naturais_bp/scripts/main.js");
Math.random = random;

const contar = (tipo) => log.filter(([t]) => t === tipo).length;
const encheu = (bloco) => log.filter(([t, , b]) => t === "encher" && b === `minecraft:${bloco}`).length;
function rodar(message) {
  log = [];
  aoReceber({ id: "vamo:desastre", message, sourceEntity: jogador });
  avancar(199);
  assert(log.every(([t]) => t === "titulo"), "nada acontece durante o aviso");
  avancar(900);
  assert.equal(tarefas.size, 1, `${message}: sobrou tarefa além do próximo desastre`);
}

rodar("terremoto");
assert.equal(contar("comando"), 15);
assert.equal(encheu("air"), 200);
rodar("Tornado ");
assert(contar("particula") > 1000 && contar("impulso") && contar("empurrao"));
assert(contar("setblock") > 0);
assert(log.filter(([t]) => t === "setblock").every(([, c]) => Number(c.split(" ")[1]) % 2 === 0), "quebrou bedrock");
rodar("meteoros");
assert.equal(contar("explosao"), 27);
assert(log.filter(([t]) => t === "explosao").every(([, , , o]) => o.breaksBlocks));
rodar("tempestade");
assert.equal(contar("entidade"), 30);
rodar("vulcão");
assert(encheu("blackstone") + encheu("magma") > 100);
assert.equal(encheu("lava"), 1);
assert(log.filter(([t]) => t === "encher").every(([, , , so]) => so.includes("minecraft:air") && !so.includes("minecraft:chest")));
assert.equal(contar("explosao"), 34);
// Cada fatia de água colocada pelo tsunami tem que ser retirada.
const secou = () => {
  const postas = log.filter(([t, , b]) => t === "encher" && b === "minecraft:water").length;
  const tiradas = new Set(log.filter(([t, v, b]) => t === "encher" && v.fatia && b === "minecraft:air").map(([, v]) => v)).size;
  assert.equal(postas, tiradas);
  return postas;
};
rodar("tsunami");
assert.equal(secou(), 80);
assert(contar("empurrao") && contar("impulso") && contar("setblock"));

falso.world.gameRules.mobGriefing = false;
rodar("terremoto"); assert.equal(encheu("air"), 0);
rodar("tornado"); assert.equal(contar("setblock"), 0);
rodar("meteoros"); assert(log.filter(([t]) => t === "explosao").every(([, , , o]) => !o.breaksBlocks && !o.causesFire));
rodar("vulcao"); assert.equal(contar("encher"), 0); assert.equal(contar("explosao"), 34);
rodar("tsunami"); assert.equal(contar("encher") + contar("setblock"), 0); assert(contar("empurrao"));
falso.world.gameRules.mobGriefing = true;

// Jogador se afasta no meio da onda: a água sai quando o terreno voltar a carregar.
log = [];
aoReceber({ id: "vamo:desastre", message: "tsunami", sourceEntity: jogador });
avancar(350); descarregado = true; avancar(500); descarregado = false; avancar(150);
assert(secou() > 30);

descarregado = true;
rodar("tornado"); assert.equal(contar("particula"), 0);
descarregado = false;

log = [];
aoReceber({ id: "vamo:desastre", message: "furacao", sourceEntity: jogador });
assert.equal(contar("mensagem"), 1);
log = [];
avancar(24000);
assert(contar("titulo") >= 1, "o desastre automático não veio");
jogador.isValid = false;
aoReceber({ id: "vamo:desastre", message: "meteoros", sourceEntity: jogador });
log = []; avancar(300);
assert.equal(contar("explosao"), 0, "vítima saiu do jogo durante o aviso");
console.log("ok");
