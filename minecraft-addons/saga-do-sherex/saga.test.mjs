// Roda o roteiro inteiro contra um Minecraft de mentira. Uso: node --test saga.test.mjs
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

let agora = 0, seq = 0, tarefas = [], mobs = [], blocos = new Map(), props = new Map(), chat = [], escolha, carregado = true;
const eventos = {};
const evento = (n) => ({ subscribe: (f) => (eventos[n] = f) });
const agendar = (fn, t, cada) => (tarefas.push({ id: ++seq, em: agora + Math.max(1, t), cada, fn }), seq);
const chave = (x, y, z) => `${x},${y},${z}`;

class BlockVolume {
  constructor(a, b) { Object.assign(this, { a, b }); }
  *pontos() { for (let x = this.a.x; x <= this.b.x; x++) for (let y = this.a.y; y <= this.b.y; y++) for (let z = this.a.z; z <= this.b.z; z++) yield chave(x, y, z); }
}
class Entity {
  constructor(typeId, location) { Object.assign(this, { typeId, location: { ...location }, id: String(++seq), tags: new Set(), eventos: [], isValid: true, dimension: dim, vida: 200 }); }
  addTag(t) { this.tags.add(t); } removeTag(t) { this.tags.delete(t); } hasTag(t) { return this.tags.has(t); }
  teleport(l) { this.location = { ...l }; } tryTeleport(l) { this.teleport(l); return true; }
  triggerEvent(e) { this.eventos.push(e); }
  getComponent() { return { currentValue: this.vida, effectiveMax: 200 }; }
  remove() { this.isValid = false; mobs = mobs.filter((m) => m !== this); }
}
class Player extends Entity {
  constructor() { super("minecraft:player", { x: 0.5, y: 0, z: 0.5 }); Object.assign(this, { name: "Jogador", permissoes: {}, titulos: [], barra: "", efeitos: 0, avisos: [] }); }
  inputPermissions = { setPermissionCategory: (c, v) => (this.permissoes[c] = v) };
  onScreenDisplay = { setTitle: (t) => this.titulos.push(t), setActionBar: (t) => (this.barra = t) };
  getViewDirection() { return { x: 0, y: 0, z: 1 }; } playSound() {} addEffect() { this.efeitos++; } sendMessage(t) { this.avisos.push(t); }
}
const itens = [];
const dim = {
  id: "minecraft:overworld", playSound() {}, spawnParticle() {},
  spawnEntity: (t, l, o) => { const e = new Entity(t, l); if (o?.spawnEvent) e.eventos.push(o.spawnEvent); mobs.push(e); return e; },
  spawnItem: (i) => itens.push(i), getPlayers: () => jogadores, getEntities: () => [...mobs],
  containsBlock: (v) => [...v.pontos()].some((p) => blocos.has(p)),
  fillBlocks: (v, tipo, o) => {
    if (!carregado) throw new Error("UnloadedChunksError");
    for (const p of v.pontos()) if (!o || o.blockFilter.includeTypes.includes(blocos.get(p))) tipo === "minecraft:air" ? blocos.delete(p) : blocos.set(p, tipo);
  },
};
const jogador = new Player();
let jogadores = [jogador];
globalThis.__mc = {
  "@minecraft/server": {
    BlockVolume, Player, InputPermissionCategory: { Camera: 1, Movement: 2 },
    ItemStack: class { constructor(t, n) { Object.assign(this, { t, n }); } },
    system: {
      runTimeout: (f, t) => agendar(f, t), runInterval: (f, t) => agendar(f, t, t),
      clearRun: (id) => (tarefas = tarefas.filter((t) => t.id !== id)),
    },
    world: {
      afterEvents: Object.fromEntries(["entityDie", "itemUse", "entityHitEntity", "playerSpawn", "entityLoad"].map((n) => [n, evento(n)])),
      sendMessage: (t) => chat.push(t), getAllPlayers: () => jogadores, setTimeOfDay() {}, getDimension: () => dim,
      getDynamicProperty: (k) => props.get(k), setDynamicProperty: (k, v) => (v === undefined ? props.delete(k) : props.set(k, v)),
    },
  },
  "@minecraft/server-ui": { ActionFormData: class { title() { return this; } body() { return this; } button() { return this; } async show() { return { selection: escolha }; } } },
};
registerHooks({
  resolve: (s, c, n) => (s in globalThis.__mc ? { url: `mc:${s}`, shortCircuit: true } : n(s, c)),
  load: (u, c, n) => {
    if (u.startsWith("mc:")) {
      const s = u.slice(3);
      return { format: "module", shortCircuit: true, source: Object.keys(globalThis.__mc[s]).map((k) => `export const ${k}=globalThis.__mc[${JSON.stringify(s)}].${k};`).join("") };
    }
    return n(u, u.endsWith(".js") ? { ...c, format: "module" } : c);
  },
});
const { DURACAO } = await import("./behavior_packs/saga_sherex/scripts/config.js");
await import("./behavior_packs/saga_sherex/scripts/main.js");

function passar(segundos) {
  for (const fim = agora + segundos * 20; agora < fim; ) {
    agora++;
    for (const t of tarefas.filter((t) => t.em <= agora)) {
      if (!tarefas.includes(t)) continue;
      if (t.cada) t.em = agora + t.cada;
      else tarefas = tarefas.filter((x) => x !== t);
      t.fn();
    }
  }
}
const menu = async (i) => ((escolha = i), eventos.itemUse({ source: jogador, itemStack: { typeId: "saga_sherex:notebook" } }));
const mob = (n) => mobs.find((m) => m.typeId === `saga_sherex:${n}`);
const disse = (t) => chat.some((c) => c.includes(t));

test("saga completa: prints, travada, chefe e fim", async () => {
  await menu(0);
  passar(DURACAO / 2);
  assert.ok(mob("claude") && mob("rato"));
  assert.deepEqual(mob("sherex").eventos, ["saga_sherex:fase1", "saga_sherex:fase2"]);
  assert.match(jogador.barra, /4\.000§f\/8\.000/);
  passar(DURACAO / 2 + 1);
  assert.equal(jogador.permissoes[2], false, "o jogador trava");
  passar(14);
  assert.equal(jogador.permissoes[2], true, "e destrava");
  assert.ok(mob("grok") && disse("28 GB"));
  assert.equal(mob("sherex").eventos.at(-1), "saga_sherex:chefe");
  passar(120);
  assert.ok(jogador.efeitos > 0);
  assert.ok(mobs.filter((m) => m.typeId.endsWith("rato")).length <= 6);
  const s = mob("sherex");
  s.remove();
  eventos.entityDie({ deadEntity: s });
  assert.equal(itens[0].n, 16);
  passar(20);
  assert.equal(mobs.length, 0, "a cena se limpa sozinha");
});

test("pular para 28 GB, sair travado e voltar", async () => {
  await menu(1);
  passar(1);
  assert.equal(jogador.permissoes[1], false);
  jogadores = [];
  passar(2);
  assert.equal(mobs.length, 0);
  jogadores = [jogador];
  eventos.playerSpawn({ player: jogador, initialSpawn: true });
  assert.equal(jogador.permissoes[1], true);
});

test("recomeçar no meio não duplica personagens; sobras antigas somem", async () => {
  await menu(0);
  passar(20);
  await menu(1);
  passar(20);
  for (const n of ["claude", "grok", "sherex"]) assert.equal(mobs.filter((m) => m.typeId.endsWith(n)).length, 1, n);
  const sobra = dim.spawnEntity("saga_sherex:rato", jogador.location);
  sobra.addTag("saga_sherex_cena");
  eventos.entityLoad({ entity: sobra });
  eventos.entityLoad({ entity: mob("claude") });
  assert.ok(!sobra.isValid && mob("claude"));
  await menu(4);
  assert.equal(mobs.length, 0);
});

test("cidade: só em lugar vazio, some inteira e não leva o que é do jogador", async () => {
  blocos.set(chave(0, 3, 12), "minecraft:dirt");
  await menu(2);
  passar(10);
  assert.equal(blocos.size, 1, "não constrói por cima de nada");
  blocos.clear();
  await menu(2);
  passar(10);
  assert.ok(blocos.size > 1000);
  blocos.set(chave(-14, 3, 8), "minecraft:chest"); // baú colocado dentro de um prédio
  carregado = false;
  await menu(3);
  passar(20);
  assert.ok(props.size === 1, "longe demais: guarda o lugar para tentar de novo");
  carregado = true;
  await menu(3);
  passar(20);
  assert.deepEqual([...blocos.values()], ["minecraft:chest"]);
  assert.equal(props.size, 0);
  assert.ok(disse("CADÊ A MINHA CIDADE"));
});
