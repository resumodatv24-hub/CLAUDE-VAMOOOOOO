// Roda o script do mod num mundo de blocos falso: node desastres-naturais.test.mjs
import assert from "node:assert";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";

// O "mct export addon" troca esta versão pela mais nova e quebra o mod no Minecraft 1.21.90.
for (const pacote of ["cajado-do-raio/behavior_packs/cajado_do_raio", "desastres-naturais/behavior_packs/desastres_naturais_bp"]) {
  const { dependencies } = JSON.parse(readFileSync(new URL(`${pacote}/manifest.json`, import.meta.url), "utf8"));
  assert.equal(dependencies.find((d) => d.module_name).version, "2.0.0", pacote);
}

// ----- Relógio -----
const tarefas = new Map();
let proximoId = 0, tick = 0;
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

// ----- Mundo: terreno plano, só guarda os blocos mudados -----
let solo = 64, maisAlto = 64, blocos = new Map(), descarregado = false;
const semMc = (id) => id.replace("minecraft:", "");
const padrao = (y) => (y > solo ? "air" : y === -64 ? "bedrock" : y === solo ? "grass_block" : y > solo - 4 ? "dirt" : "stone");
const ler = (x, y, z) => blocos.get(`${x},${y},${z}`) ?? padrao(y);
function por(x, y, z, id) { blocos.set(`${x},${y},${z}`, id); maisAlto = Math.max(maisAlto, y); }
function limpar(altura = 64) { solo = maisAlto = altura; blocos = new Map(); }
const achar = (id) => [...blocos].filter(([, b]) => b === id).map(([k]) => k.split(",").map(Number));

// ----- Minecraft falso -----
const avisosDoScript = [];
console.warn = (texto) => avisosDoScript.push(texto);
let log = [], automatico = false, aoReceber, aoNascer;
const anotar = (tipo) => (...args) => { log.push([tipo, ...args]); };
const contar = (tipo) => log.filter(([t]) => t === tipo).length;
const exigirCarregado = () => { if (descarregado) throw new falso.LocationInUnloadedChunkError(); };
class Entidade { location = { x: 5, y: 65, z: 5 }; applyImpulse = anotar("impulso"); applyDamage = anotar("dano"); addEffect = anotar("efeito"); setOnFire = anotar("queimou"); }
// Modelos 3D: só existem os que têm os arquivos nos dois pacotes.
const PACOTES = "desastres-naturais/behavior_packs/desastres_naturais_bp/entities/ desastres-naturais/resource_packs/desastres_naturais_rp/entity/".split(" ");
const modelos = new Set(), vistos = new Map();
class Modelo {
  isValid = true;
  constructor(nome) { this.nome = nome; modelos.add(this); vistos.set(nome, []); }
  teleport(local, { rotation }) {
    exigirCarregado();
    assert(this.isValid && [...Object.values(local), rotation.y].every(Number.isFinite));
    vistos.get(this.nome).push({ ...local, rumo: rotation.y });
  }
  remove() { assert(this.isValid); this.isValid = false; modelos.delete(this); }
}
function nascer(id, _local, opcoes) {
  exigirCarregado();
  if (!id.startsWith("vamo:")) return void log.push(["entidade", id]);
  const nome = id.slice(5);
  const [bp, rp] = [`${nome}.json`, `${nome}.entity.json`].map((arquivo, i) => JSON.parse(readFileSync(new URL(PACOTES[i] + arquivo, import.meta.url), "utf8")));
  const { description, events, component_groups: grupos } = bp["minecraft:entity"];
  assert.equal(description.identifier, id);
  // O jogo recusa a entidade se o padrão de uma propriedade float vier sem ponto (1 em vez de 1.0), e o JSON.stringify tira o ponto.
  assert(!description.properties, "use minecraft:scale, não uma propriedade");
  for (const grupo of events[opcoes.spawnEvent].add.component_groups) assert(grupos[grupo]["minecraft:scale"].value > 0);
  assert.equal(rp["minecraft:client_entity"].description.identifier, id);
  return new Modelo(nome);
}
class Player extends Entidade {
  isValid = true;
  onScreenDisplay = { setTitle: (titulo, { subtitle }) => log.push(["titulo", titulo, tick, subtitle]) };
  applyImpulse() { throw new Error("applyImpulse não funciona em jogador"); }
  applyKnockback = anotar("empurrao");
  playSound() {}
  sendMessage = anotar("mensagem");
  runCommand = anotar("comando");
}
const bloco = (x, y, z) => ({
  x, y, z, location: { x, y, z }, typeId: `minecraft:${ler(x, y, z)}`, isLiquid: /water|lava/.test(ler(x, y, z)), above: () => bloco(x, y + 1, z),
});
const jogador = new Player();
const dim = {
  id: "minecraft:overworld", heightRange: { min: -64, max: 320 }, playSound() {},
  getPlayers: (filtro) => (filtro || automatico ? [jogador] : []),
  getEntities: () => [jogador, new Entidade()],
  getTopmostBlock({ x, z }) {
    exigirCarregado();
    assert(Number.isInteger(x) && Number.isInteger(z));
    for (let y = maisAlto; y >= -64; y--) if (!/air|water|lava|kelp/.test(ler(x, y, z))) return bloco(x, y, z);
  },
  fillBlocks(volume, bloco, { blockFilter }) {
    exigirCarregado();
    const permitidos = blockFilter.includeTypes.map(semMc);
    let lista = volume.lista;
    if (!lista) {
      const [a, b] = [volume.from, volume.to];
      for (const v of [a, b]) assert([v.x, v.y, v.z].every(Number.isInteger) && v.y >= -64, JSON.stringify(v));
      assert(a.y <= b.y);
      lista = [];
      for (let x = Math.min(a.x, b.x); x <= Math.max(a.x, b.x); x++) for (let y = a.y; y <= b.y; y++)
        for (let z = Math.min(a.z, b.z); z <= Math.max(a.z, b.z); z++) lista.push([x, y, z]);
    }
    const trocados = lista.filter((p) => permitidos.includes(ler(...p)));
    for (const p of trocados) por(...p, semMc(bloco));
    return { lista: trocados, getCapacity: () => trocados.length };
  },
  runCommand(comando) {
    const [, x, y, z, , modo] = comando.split(" ");
    log.push(["setblock", ler(+x, +y, +z), modo]);
    por(+x, +y, +z, "air");
  },
  spawnParticle(nome) { exigirCarregado(); log.push(["particula", nome]); },
  createExplosion: anotar("explosao"), setWeather: anotar("clima"), spawnEntity: nascer,
};
jogador.dimension = dim;
const salvo = new Map();
const erroFalso = () => class extends Error {};
globalThis.falso = {
  Player, WeatherType: { Thunder: "Thunder" }, MolangVariableMap: class { setFloat(nome, valor) { assert(Number.isFinite(valor), nome); } },
  LocationInUnloadedChunkError: erroFalso(), UnloadedChunksError: erroFalso(), LocationOutOfWorldBoundariesError: erroFalso(),
  BlockVolume: class { constructor(from, to) { Object.assign(this, { from, to }); } },
  world: {
    getDimension: () => dim, gameRules: { mobGriefing: true },
    getDynamicProperty: (chave) => salvo.get(chave), setDynamicProperty: (chave, valor) => salvo.set(chave, valor),
    afterEvents: { playerSpawn: { subscribe: (fn) => (aoNascer = fn) } },
  },
  system: {
    runInterval: (fn, n) => { assert(Number.isInteger(n) && n > 0); return agendar(fn, n, n); },
    runTimeout: (fn, n) => agendar(fn, n), clearRun: (id) => tarefas.delete(id),
    runJob: (gerador) => { for (const _ of gerador); },
    afterEvents: { scriptEventReceive: { subscribe: (fn) => (aoReceber = fn) } },
  },
};
const modulo = `export const { ${Object.keys(falso).join(", ")} } = globalThis.falso;`;
registerHooks({
  resolve: (nome, contexto, seguir) => nome === "@minecraft/server"
    ? { url: `data:text/javascript,${encodeURIComponent(modulo)}`, shortCircuit: true } : seguir(nome, contexto),
});
await import("./desastres-naturais/behavior_packs/desastres_naturais_bp/scripts/main.js");

const comando = (id, message) => aoReceber({ id: `vamo:${id}`, message, sourceEntity: jogador });
const nivel = (n) => comando("nivel", String(n));
function rodar(nome, ticks = 1000) {
  log = [];
  comando("desastre", nome);
  avancar(199);
  assert(log.every(([t]) => t === "titulo"), "nada acontece durante o aviso");
  avancar(ticks);
  assert.equal(tarefas.size, 1, `${nome}: sobrou tarefa além do próximo desastre`);
  assert.equal(modelos.size, 0, `${nome}: modelo 3D ficou no mundo`);
  assert.deepEqual(avisosDoScript, []);
}
// --- fim da preparação ---

const vizinhos = ([x, y, z]) => [[x + 1, y, z], [x - 1, y, z], [x, y, z + 1], [x, y, z - 1], [x, y - 1, z]];
const medidas = {};
for (const n of [1, 10]) {
  nivel(n);
  const medida = (medidas[n] = {});

  for (const altura of [64, -61]) {
    limpar(altura);
    rodar("terremoto");
    assert(contar("comando") === 15 && achar("air").length > 100);
    assert(achar("air").every(([, y]) => y > -64), "rachou a bedrock");
    medida.terremoto = achar("air").length;
  }

  limpar();
  rodar("Tornado ");
  assert(contar("impulso") && contar("empurrao"));
  medida.tornado = contar("setblock");
  assert(log.filter(([t]) => t === "setblock").every(([, , modo]) => modo === "replace"));
  assert(contar("particula") <= 60, "tornado voltou a gastar partícula demais");
  limpar(-64);
  rodar("tornado");
  assert.equal(contar("setblock"), 0, "arrancou a bedrock");

  limpar();
  rodar("meteoros");
  medida.meteoros = contar("explosao");
  assert(achar("magma").length > 0 && achar("obsidian").length > 0);

  rodar("tempestade");
  medida.tempestade = contar("entidade");

  // Vulcão com baús espalhados no caminho: nenhum pode sumir.
  limpar();
  for (let x = -70; x <= 70; x += 7) for (let z = -70; z <= 70; z += 7) por(x, 65, z, "chest");
  const baus = achar("chest").length;
  log = [];
  comando("desastre", "vulcão");
  const camadas = n === 1 ? 16 : 30;
  avancar(200 + camadas * 10 + 10);
  const canal = achar("lava");
  assert(canal.length >= camadas * 12, "cratera sem lava");
  assert(canal.every((p) => vizinhos(p).every((v) => ler(...v) !== "air")), "lava vazando antes dos rios");
  avancar(900);
  assert.equal(tarefas.size, 1);
  assert.equal(achar("chest").length, baus);
  const aVista = achar("lava").filter(([x, y, z]) => ler(x, y + 1, z) === "air");
  const topo = Math.max(...aVista.map(([, y]) => y));
  assert(topo >= 64 + camadas - 1);
  for (let y = 66; y < topo; y += 4)
    assert(aVista.some(([, ly]) => ly >= y && ly < y + 4), `rio de lava interrompido na altura ${y}`);
  medida.vulcao = achar("blackstone").length;
  assert(contar("explosao") > 30);

  // Tsunami: o lago continua, e toda a água da onda sai.
  limpar();
  for (let x = 10; x < 14; x++) por(x, 64, 5, "water");
  rodar("tsunami");
  const agua = achar("water").filter(([x, y, z]) => !(y === 64 && z === 5 && x >= 10 && x < 14));
  assert.equal(agua.length, 0, "sobrou água da onda");
  assert(contar("empurrao") && contar("impulso") && contar("setblock"));
  // Em cima de um mar de 20 blocos, a onda e o tornado passam pela superfície, não pelo fundo.
  const passosEmTerra = vistos.get("onda");
  limpar();
  for (let x = -70; x <= 70; x++) for (let z = -70; z <= 70; z++) for (let y = 65; y <= 84; y++) por(x, y, z, y < 75 ? "kelp" : "water");
  for (const nome of ["tsunami", "tornado"]) rodar(nome);
  for (const nome of ["onda", "tornado"]) assert(vistos.get(nome).at(-60).y > 80, `${nome} debaixo da água`);
  vistos.set("onda", passosEmTerra);

  // A onda anda sem parar para o lado em que está virada (0 = sul, 90 = oeste).
  const passos = vistos.get("onda"), [inicio, fim] = [passos[0], passos.at(-1)];
  const virada = (inicio.rumo * Math.PI) / 180;
  assert((fim.x - inicio.x) * -Math.sin(virada) + (fim.z - inicio.z) * Math.cos(virada) > 75, "onda virada para o lado errado");

  // Cada um destes muda o mundo do seu jeito e machuca ou atrapalha.
  const novos = {
    granizo: [null, "dano"], nevasca: ["snow_layer", "efeito"], areia: ["sand", "efeito"],
    incendio: ["fire", "queimou"], deslizamento: ["cobblestone", "dano"], buraco: ["air", null],
  };
  for (const [nome, [bloco, efeito]] of Object.entries(novos)) {
    limpar();
    rodar(nome);
    if (bloco) assert(achar(bloco).length > 0, `${nome} sem ${bloco}`);
    if (efeito) assert(contar(efeito) > 0, `${nome} sem ${efeito}`);
    if (bloco) medida[nome] = nome === "deslizamento" ? blocos.size : achar(bloco).length;
  }
  assert(Math.min(...achar("air").map(([, y]) => y)) <= 64 - 19, "buraco raso");
  limpar(-61);
  rodar("buraco");
  assert(achar("air").every(([, y]) => y > -64), "buraco furou a bedrock");

  assert.deepEqual([...vistos.keys()].sort(), ["areia", "fogo", "gelo", "meteoro", "nevasca", "nuvem", "onda", "pedregulho", "rocha", "tornado", "torrao"]);
  vistos.clear();
}
for (const nome of Object.keys(medidas[1])) assert(medidas[10][nome] > medidas[1][nome] * 1.3, `${nome} não ficou mais forte`);

const todos = [
  "terremoto", "tornado", "meteoros", "tempestade", "vulcao", "tsunami",
  "granizo", "nevasca", "areia", "incendio", "deslizamento", "buraco",
];

// Jogador se afasta no meio da onda: a água sai quando o terreno voltar a carregar.
limpar();
comando("desastre", "tsunami");
avancar(350); assert(achar("water").length > 100);
descarregado = true; avancar(500); descarregado = false; avancar(150);
assert.equal(achar("water").length, 0);

descarregado = true;
for (const nome of todos) rodar(nome);
descarregado = false;

// Construção arrancada solta os itens.
limpar();
for (let x = -60; x <= 60; x++) for (let z = -60; z <= 60; z++) por(x, 65, z, "oak_planks");
rodar("tornado");
assert(log.some(([t, id, modo]) => t === "setblock" && id === "oak_planks" && modo === "destroy"));
assert(!log.some(([t, id, modo]) => t === "setblock" && id === "oak_planks" && modo !== "destroy"));

// mobGriefing desligado: nenhum bloco muda.
falso.world.gameRules.mobGriefing = false;
for (const nome of todos) {
  limpar();
  rodar(nome);
  assert.equal(blocos.size + contar("setblock"), 0, nome);
  assert(log.filter(([t]) => t === "explosao").every(([, , , o]) => !o.breaksBlocks && !o.causesFire));
}
falso.world.gameRules.mobGriefing = true;

log = [];
comando("desastre", "furacao"); nivel(11); nivel("abc");
assert.equal(contar("mensagem"), 3);
assert.equal(salvo.get("vamo:nivel"), 10);
aoNascer({ player: jogador, initialSpawn: true }); aoNascer({ player: jogador, initialSpawn: false });
assert.equal(contar("mensagem"), 5);
// A frase que confirma os modelos tem que existir no pacote de recursos.
const { translate } = log.at(-1)[1];
for (const lingua of ["en_US", "pt_BR"])
  assert(readFileSync(new URL(`desastres-naturais/resource_packs/desastres_naturais_rp/texts/${lingua}.lang`, import.meta.url), "utf8").includes(`${translate}=`));

// Automático: vem sozinho a cada 30 segundos, passa por todos antes de repetir e sobe de nível até o máximo.
nivel(1); limpar(); log = []; automatico = true;
avancar(12 * 60 * 20);
const avisos = log.filter(([t]) => t === "titulo");
assert.equal(avisos.length, 24, "desastres em 12 min");
for (const volta of [avisos.slice(0, 12), avisos.slice(12)])
  assert.equal(new Set(volta.map(([, titulo]) => titulo)).size, 12, "repetiu antes de passar por todos");
avisos.forEach(([, titulo, , dica], i) => {
  assert(dica.endsWith(`Nível ${Math.min(i + 1, 10)}`), dica);
  if (i) assert(titulo !== avisos[i - 1][1] && avisos[i][2] - avisos[i - 1][2] === 600);
});

log = []; automatico = false;
avancar(1500); log = [];
assert.equal(modelos.size, 0, "modelo 3D ficou no mundo");
comando("desastre", "meteoros"); jogador.isValid = false; avancar(300);
assert.equal(contar("explosao"), 0, "vítima saiu do jogo durante o aviso");
console.log("ok", JSON.stringify(medidas));
