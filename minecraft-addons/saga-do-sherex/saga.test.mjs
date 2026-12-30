// Roda a história inteira contra um Minecraft de mentira. Uso: node --test saga.test.mjs
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { test } from "node:test";

let agora = 0, seq = 0, tarefas = [], mobs = [], blocos = new Map(), props = new Map(), chat = [], grief = true, descarregado = () => false;
const eventos = {};
const evento = (n) => ({ subscribe: (f) => (eventos[n] = f) });
const agendar = (fn, t, cada) => (tarefas.push({ id: ++seq, em: agora + Math.max(1, t), cada, fn }), seq);
const chave = (x, y, z) => `${x},${y},${z}`;

class Entity {
  constructor(typeId, location) { Object.assign(this, { typeId, location: { ...location }, id: String(++seq), tags: new Set(), eventos: [], isValid: true, dimension: dim, vida: 300, nameTag: "" }); }
  addTag(t) { this.tags.add(t); } removeTag(t) { this.tags.delete(t); } hasTag(t) { return this.tags.has(t); }
  teleport(l) { this.location = { ...l }; } tryTeleport(l) { this.teleport(l); return true; }
  playAnimation(e) { this.eventos.push(e); } lookAt() {} getHeadLocation() { return this.location; }
  triggerEvent(e) { this.eventos.push(e); }
  getComponent(c) {
    if (c === "minecraft:item") return { itemStack: { typeId: this.item } };
    if (c === "minecraft:equippable") return { setEquipment: () => (this.mao = undefined) };
    return { currentValue: this.vida, effectiveMax: 300, resetToMaxValue: () => (this.vida = 300), setCurrentValue: (v) => (this.vida = v) };
  }
  remove() { this.isValid = false; mobs = mobs.filter((m) => m !== this); }
}
class Player extends Entity {
  constructor() { super("minecraft:player", { x: 0.5, y: 0, z: 0.5 }); Object.assign(this, { name: "Jogador", permissoes: {}, titulos: [], barra: "", sons: [], efeitos: 0, avisos: [] }); }
  inputPermissions = { setPermissionCategory: (c, v) => (this.permissoes[c] = v) };
  onScreenDisplay = { setTitle: (t) => this.titulos.push(t), setActionBar: (t) => (this.barra = t) };
  getViewDirection() { return { x: 0, y: 0, z: 1 }; } playSound(id) { this.sons.push([agora, id]); } addEffect() { this.efeitos++; } sendMessage(t) { this.avisos.push(t); } getGameMode() { return "Survival"; }
}
const bloco = (l) => {
  if (descarregado(l)) return undefined;
  const c = chave(Math.floor(l.x), Math.floor(l.y), Math.floor(l.z)), typeId = blocos.get(c) ?? "minecraft:air";
  return { typeId, isAir: typeId === "minecraft:air", isLiquid: false, center: () => l, setType: () => blocos.delete(c),
    getComponent: () => (typeId === "minecraft:chest" ? {} : undefined) };
};
const sonsDoMundo = new Set();
const dim = {
  id: "minecraft:overworld", heightRange: { min: -64, max: 320 }, playSound: (id) => sonsDoMundo.add(id), spawnParticle() {}, getBlock: bloco,
  spawnEntity: (t, l) => { const e = new Entity(t, l); mobs.push(e); return e; },
  spawnItem: (i, l) => { const e = new Entity("item", l); e.item = i.typeId; e.n = i.amount; mobs.push(e); },
  getEntities: ({ type }) => mobs.filter((m) => m.typeId === type || m.typeId === `minecraft:${type}`),
};
const jogador = new Player();
let jogadores = [jogador];
globalThis.__mc = {
  "@minecraft/server": {
    Player, EquipmentSlot: { Mainhand: "Mainhand" }, InputPermissionCategory: { Camera: 1, Movement: 2 },
    ItemStack: class { constructor(t, n) { Object.assign(this, { typeId: t, amount: n ?? 1 }); } },
    system: {
      get currentTick() { return agora; },
      afterEvents: { scriptEventReceive: evento("scriptEvent") },
      runTimeout: (f, t) => agendar(f, t), runInterval: (f, t) => agendar(f, t, t),
    },
    world: {
      afterEvents: Object.fromEntries(["worldLoad", "entityDie", "itemUse", "entityHitEntity", "playerSpawn", "entityLoad"].map((n) => [n, evento(n)])),
      sendMessage: (t) => chat.push(t), getAllPlayers: () => jogadores, gameRules: { get mobGriefing() { return grief; } }, getEntity: (id) => mobs.find((m) => m.id === id), getDimension: () => dim,
      getDynamicProperty: (k) => props.get(k), setDynamicProperty: (k, v) => (v === undefined ? props.delete(k) : props.set(k, v)),
    },
  },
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
const C = await import("./behavior_packs/saga_sherex/scripts/config.js");
await import("./behavior_packs/saga_sherex/scripts/main.js");
eventos.worldLoad();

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
const mob = (n) => mobs.find((m) => m.typeId === `saga_sherex:${n}`);
const disse = (t) => chat.some((c) => c.includes(t));
const estado = () => JSON.parse(props.get("saga_sherex:estado"));
const usarChip = (n) => ((jogador.mao = "chip"), eventos.itemUse({ source: jogador, itemStack: { typeId: `saga_sherex:chip_${n}` } }));
const matar = (m) => (m.remove(), eventos.entityDie({ deadEntity: m }));

test("instala sozinho, come o mundo e tira prints com a cabeça", () => {
  passar(C.ESPERA - 1);
  assert.ok(!mob("sherex"));
  for (let x = -4; x <= 4; x++) for (let y = 0; y <= 3; y++) for (let z = 5; z <= 12; z++) blocos.set(chave(x, y, z), "minecraft:planks");
  blocos.set(chave(0, 0, 8), "minecraft:chest");
  blocos.set(chave(1, 0, 8), "minecraft:bedrock");
  const vaca = dim.spawnEntity("minecraft:cow", { x: 0, y: 0, z: 8 });
  const mimosa = dim.spawnEntity("minecraft:cow", { x: 0, y: 0, z: 8 });
  mimosa.nameTag = "Mimosa";
  const antes = blocos.size;
  passar(C.INSTALACAO + 32);
  assert.ok(mob("sherex") && disse("Objetivo"));
  assert.ok(!vaca.isValid && mimosa.isValid, "poupa bicho com nome");
  assert.ok(blocos.size < antes - 20, "comeu blocos");
  assert.ok(estado().ram > 1.5 && estado().prints >= 3);
  assert.equal(mob("sherex").eventos.filter((e) => e === "animation.saga_sherex.print").length, estado().prints);
  assert.ok(!mobs.some((m) => m.typeId === "item"), "não larga nada");
});

test("com mobGriefing desligado não quebra nada, e nunca leva baú", () => {
  grief = false;
  const antes = blocos.size;
  passar(20);
  assert.equal(blocos.size, antes);
  grief = true;
  // Anda pela casa toda: o alcance dele é curto quando está pequeno.
  for (const x of [-3, 0, 3, -3, 0, 3]) for (const z of [6, 9, 12]) mob("sherex").teleport({ x, y: 0, z }), passar(60);
  assert.deepEqual([...new Set(blocos.values())].sort(), ["minecraft:bedrock", "minecraft:chest"]);
});

test("com 28 GB o mundo trava e destrava", () => {
  for (let i = 0; i < 40; i++) dim.spawnEntity("minecraft:pig", { x: 0, y: 0, z: 8 });
  passar(41);
  assert.equal(estado().ram, 28);
  assert.equal(mob("sherex").eventos.filter((e) => e.startsWith("saga_sherex:")).at(-1), "saga_sherex:fase3");
  passar(C.TRAVA_A_CADA + C.TRAVADO);
  assert.ok(jogador.titulos.some((t) => t.includes("TRAVOU")));
  assert.equal(jogador.permissoes[2], true);
});

test("fica para trás: volta um só, com a mesma RAM", () => {
  const velho = mob("sherex");
  mobs = mobs.filter((m) => m !== velho); // lugar descarregado
  passar(1);
  assert.notEqual(mob("sherex").id, velho.id);
  mobs.push(velho);
  eventos.entityLoad({ entity: velho });
  assert.equal(mobs.filter((m) => m.typeId === "saga_sherex:sherex").length, 1);
  assert.equal(estado().ram, 28);
});

test("menos RAM livre, mais prints e mordidas; o Pente de RAM acalma", () => {
  const medir = () => {
    for (let i = 0; i < 400; i++) blocos.set(chave((i % 5) - 2, Math.floor(i / 25), 6 + (Math.floor(i / 5) % 5)), "minecraft:planks");
    mob("sherex").teleport({ x: 0, y: 0, z: 8 });
    const [b, p] = [blocos.size, estado().prints];
    passar(30);
    return { comeu: b - blocos.size, prints: estado().prints - p };
  };
  const cheia = medir();
  for (let i = 0; i < 4; i++) (jogador.mao = "pente"), eventos.itemUse({ source: jogador, itemStack: { typeId: "saga_sherex:pente_ram" } });
  assert.equal(jogador.mao, undefined, "gasta o pente");
  assert.equal(estado().total, 28 + 4 * C.PENTE);
  const folgada = medir();
  assert.ok(cheia.comeu >= 2 * folgada.comeu && folgada.comeu > 0, JSON.stringify({ cheia, folgada }));
  assert.ok(cheia.prints >= 2 * folgada.prints && folgada.prints > 0, JSON.stringify({ cheia, folgada }));
  assert.match(jogador.barra, /RAM livre/);
});

test("passeia até 100 blocos, mesmo em lugar não carregado; além disso volta", () => {
  const m = mob("sherex");
  m.teleport({ x: 0, y: 0, z: 90 });
  passar(2);
  assert.equal(m.location.z, 90);
  mobs = mobs.filter((x) => x !== m); // o jogo descarregou o lugar
  descarregado = (l) => l.z > 60;
  passar(5);
  assert.ok(!mob("sherex"), "não cria outro enquanto ele está só longe");
  descarregado = () => false;
  mobs.push(m);
  passar(1);
  assert.equal(mob("sherex"), m);
  m.teleport({ x: 0, y: 0, z: 120 });
  passar(1);
  assert.ok(m.location.z < 20);
  m.teleport({ x: 0, y: 0, z: 90 }); // a luta começa com ele longe: vem para perto
});

test("nomes: todo item e mob tem tradução nos dois idiomas", () => {
  const ler = (f) => readFileSync(new URL(f, import.meta.url), "utf8");
  for (const l of ["pt_BR", "en_US"]) {
    const lang = ler(`./resource_packs/saga_sherex/texts/${l}.lang`);
    for (const i of ["chip_claude", "chip_grok", "pente_ram"]) {
      const nome = JSON.parse(ler(`./behavior_packs/saga_sherex/items/${i}.json`))["minecraft:item"].components["minecraft:display_name"].value;
      assert.match(lang, new RegExp(`^${nome}=\\S`, "m"));
    }
    for (const e of ["claude", "grok", "sherex"]) assert.match(lang, new RegExp(`^entity\\.saga_sherex:${e}\\.name=\\S`, "m"));
  }
});

test("um sozinho não basta; se um cair, a desinstalação para e o chip volta", () => {
  eventos.entityHitEntity({ damagingEntity: jogador, hitEntity: mob("sherex") });
  assert.equal(mob("sherex").vida, 300);
  assert.match(jogador.barra, /Acesso negado/);
  usarChip("claude");
  assert.equal(jogador.mao, undefined, "gasta o chip");
  passar(3);
  assert.equal(estado().fase, "ativo");
  assert.ok(!mob("sherex").eventos.includes("saga_sherex:lutando"));
  usarChip("grok");
  passar(1);
  assert.equal(mob("sherex").eventos.filter((e) => e.startsWith("saga_sherex:")).at(-1), "saga_sherex:lutando");
  assert.ok(mob("sherex").location.z < 32);
  mob("sherex").vida = 100;
  passar(1);
  assert.match(jogador.barra, /66%/);
  assert.ok(disse("Acesso liberado"));
  eventos.entityHitEntity({ damagingEntity: jogador, hitEntity: mob("sherex") });
  assert.equal(mob("sherex").vida, 100 - C.GOLPE, "na luta o golpe do jogador conta");
  matar(mob("grok"));
  assert.ok(mobs.some((m) => m.item === "saga_sherex:chip_grok"));
  passar(1);
  assert.equal(mob("sherex").eventos.filter((e) => e.startsWith("saga_sherex:")).at(-1), "saga_sherex:protegido");
  assert.equal(mob("sherex").vida, 300);
});

test("os dois juntos vencem, acaba de verdade e dá para reinstalar", () => {
  usarChip("grok");
  passar(1);
  matar(mob("sherex"));
  assert.equal(estado().fase, "desinstalado");
  passar(120);
  assert.ok(!mob("sherex") && disse("divórcio"));
  eventos.scriptEvent({ id: "saga_sherex:instalar" });
  assert.ok(!mob("claude") && !mob("grok"));
  passar(C.INSTALACAO + 2);
  assert.ok(mob("sherex") && estado().ram < 1);
  eventos.scriptEvent({ id: "saga_sherex:desinstalar" });
  assert.ok(!mob("sherex"));
});

test("sons: todo som próprio existe e as falas não se atropelam", async () => {
  const rp = new URL("./resource_packs/saga_sherex/", import.meta.url);
  const defs = JSON.parse(readFileSync(new URL("sounds/sound_definitions.json", rp))).sound_definitions;
  for (const d of Object.values(defs)) for (const x of d.sounds) assert.ok(existsSync(new URL(`${x.name ?? x}.ogg`, rp)));
  const { FALAS } = await import("./behavior_packs/saga_sherex/scripts/falas.js");
  for (const id of Object.keys(FALAS)) assert.ok(defs[`saga_sherex.${id}`], id);
  const tocados = [...jogador.sons.map(([, id]) => id), ...sonsDoMundo].filter((id) => id.startsWith("saga_sherex."));
  for (const id of tocados) assert.ok(defs[id], id);
  for (const id of ["print", "erro", "tarefa", "claude_chegou", "claude_luta", "claude_fim", "grok_luta", "grok_caiu", "grok_fim"])
    assert.ok(tocados.includes(`saga_sherex.${id}`), `faltou tocar ${id}`);
  const falas = jogador.sons.map(([em, id]) => [em, FALAS[id.replace("saga_sherex.", "")]]).filter(([, f]) => f);
  falas.forEach(([em, f], i) => i + 1 < falas.length && assert.ok(falas[i + 1][0] >= em + f.ticks, f.texto));
  // Bater dez vezes seguidas no Claude rende uma fala só.
  passar(30);
  const antes = jogador.sons.length;
  for (let i = 0; i < 10; i++) eventos.entityHitEntity({ damagingEntity: jogador, hitEntity: new Entity("saga_sherex:claude", jogador.location) });
  passar(30);
  assert.equal(jogador.sons.length, antes + 1);
});
