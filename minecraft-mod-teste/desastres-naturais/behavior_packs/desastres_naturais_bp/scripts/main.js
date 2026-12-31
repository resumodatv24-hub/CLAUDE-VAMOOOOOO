import {
  BlockVolume, LocationInUnloadedChunkError, LocationOutOfWorldBoundariesError, Player, UnloadedChunksError, WeatherType,
  system, world,
} from "@minecraft/server";

// ===== AJUSTES (20 ticks = 1 segundo) =====
const ESPERA_MIN = 5 * 60 * 20;
const ESPERA_MAX = 10 * 60 * 20;
const AVISO = 10 * 20;
const TERREMOTO = { duracao: 15 * 20, raio: 24, rachaduras: 4, profundidade: 14, tremor: 0.6 };
const TORNADO = { duracao: 30 * 20, distancia: 36, altura: 28, alcance: 22, blocosPorVez: 2 };
const METEOROS = { duracao: 20 * 20, intervalo: 15, raio: 40, queda: 30, explosao: 3 };
const TEMPESTADE = { duracao: 30 * 20, intervalo: 20, raio: 30 };
const VULCAO = { distancia: 28, raio: 10, altura: 14, ticksPorCamada: 10, erupcao: 25 * 20, intervalo: 15, alcance: 30, queda: 40, explosao: 2 };
const TSUNAMI = { distancia: 40, largura: 32, altura: 6, espessura: 4, ticksPorBloco: 4, blocosPorVez: 3 };

// A rachadura só abre terreno natural: baús, minérios e construções ficam.
const TERRENO = [
  "grass_block", "dirt", "coarse_dirt", "dirt_with_roots", "podzol", "mycelium", "grass_path", "sand", "red_sand",
  "sandstone", "red_sandstone", "gravel", "clay", "stone", "andesite", "diorite", "granite", "tuff", "calcite",
  "deepslate", "snow", "snow_layer",
].map((id) => `minecraft:${id}`);
const INQUEBRAVEIS = [
  "bedrock", "barrier", "end_portal_frame", "command_block", "chain_command_block", "repeating_command_block",
  "structure_block", "jigsaw", "allow", "deny", "border_block",
].map((id) => `minecraft:${id}`);

// O vulcão só cresce no espaço vazio, sem engolir baús nem construções.
const VAZIO = ["air", "water", "flowing_water", "short_grass", "tall_grass", "snow_layer"].map((id) => `minecraft:${id}`);
const AGUA = ["minecraft:water", "minecraft:flowing_water"];

const overworld = () => world.getDimension("overworld");
// /gamerule mobgriefing false deixa os desastres sem quebrar blocos.
const podeQuebrar = () => world.gameRules.mobGriefing;
const entre = (min, max) => min + Math.random() * (max - min);
const pontoPerto = ({ x, z }, raio) => ({ x: Math.floor(x + entre(-raio, raio)), z: Math.floor(z + entre(-raio, raio)) });

// Longe dos jogadores o terreno não está carregado.
const foraDoMapa = (erro) => erro instanceof LocationInUnloadedChunkError || erro instanceof UnloadedChunksError
  || erro instanceof LocationOutOfWorldBoundariesError;

function durante(duracao, intervalo, passo) {
  let t = 0;
  const id = system.runInterval(() => {
    if (t >= duracao) return system.clearRun(id);
    const agora = t;
    t += intervalo;
    try {
      passo(agora);
    } catch (erro) {
      // Pula só este passo.
      if (!foraDoMapa(erro)) throw erro;
    }
  }, intervalo);
}

function tremer(dim, centro) {
  dim.playSound("random.explode", centro, { volume: 4, pitch: 0.4 });
  for (const jogador of dim.getPlayers({ location: centro, maxDistance: 64 }))
    jogador.runCommand(`camerashake add @s ${TERREMOTO.tremor} 1.2 rotational`);
}

function terremoto(centro) {
  const dim = overworld();
  durante(TERREMOTO.duracao, 20, () => tremer(dim, centro));
  for (let i = 0; i < TERREMOTO.rachaduras; i++) {
    let { x, z } = pontoPerto(centro, TERREMOTO.raio);
    let angulo = entre(0, Math.PI * 2);
    durante(TERREMOTO.duracao, 6, () => {
      if (!podeQuebrar()) return;
      angulo += entre(-0.5, 0.5);
      x += Math.cos(angulo);
      z += Math.sin(angulo);
      const topo = dim.getTopmostBlock({ x: Math.floor(x), z: Math.floor(z) });
      if (!topo) return;
      const fundo = Math.max(topo.y - TERREMOTO.profundidade, dim.heightRange.min);
      dim.fillBlocks(
        new BlockVolume({ x: topo.x, y: fundo, z: topo.z }, { x: topo.x + 1, y: topo.y, z: topo.z + 1 }),
        "minecraft:air",
        { blockFilter: { includeTypes: TERRENO }, ignoreChunkBoundErrors: true },
      );
    });
  }
}

function tornado(centro) {
  const dim = overworld();
  const rumo = entre(0, Math.PI * 2);
  let y = centro.y;
  durante(TORNADO.duracao, 2, (t) => {
    // Cruza o ponto onde o jogador estava e segue em frente.
    const avanco = TORNADO.distancia * ((2 * t) / TORNADO.duracao - 1);
    const x = centro.x + Math.cos(rumo) * avanco;
    const z = centro.z + Math.sin(rumo) * avanco;
    y += ((dim.getTopmostBlock({ x: Math.floor(x), z: Math.floor(z) })?.y ?? y) - y) * 0.1;

    for (let h = 0; h < TORNADO.altura; h += 2) {
      const raio = 1.5 + h * 0.35;
      for (const lado of [0, Math.PI]) {
        const a = t * 0.35 + h * 0.3 + lado;
        dim.spawnParticle("vamo:poeira", { x: x + Math.cos(a) * raio, y: y + h, z: z + Math.sin(a) * raio });
      }
    }

    if (t % 20 === 0) dim.playSound("elytra.loop", { x, y, z }, { volume: 4, pitch: 0.6 });
    if (t % 4 !== 0) return;
    puxar(dim, { x, y, z });
    if (podeQuebrar()) for (let i = 0; i < TORNADO.blocosPorVez; i++) arrancar(dim, pontoPerto({ x, z }, 6));
  });
}

function puxar(dim, { x, y, z }) {
  for (const entidade of dim.getEntities({ location: { x, y: y + 8, z }, maxDistance: TORNADO.alcance })) {
    const dx = x - entidade.location.x;
    const dz = z - entidade.location.z;
    const d = Math.max(Math.hypot(dx, dz), 1);
    // Puxa para o centro e gira em volta; só levanta quem está perto.
    const fx = (dx / d) * 0.35 - (dz / d) * 0.3;
    const fz = (dz / d) * 0.35 + (dx / d) * 0.3;
    const sobe = d < 8 ? 0.4 : 0;
    empurrar(entidade, fx, sobe, fz);
  }
}

function empurrar(entidade, x, y, z) {
  try {
    if (entidade instanceof Player) entidade.applyKnockback({ x, z }, y);
    else entidade.applyImpulse({ x, y, z });
  } catch {
    // Algumas entidades não aceitam empurrão; as outras continuam sendo empurradas.
  }
}

function arrancar(dim, ponto) {
  const bloco = dim.getTopmostBlock(ponto);
  if (!bloco || bloco.isLiquid || INQUEBRAVEIS.includes(bloco.typeId)) return;
  dim.runCommand(`setblock ${bloco.x} ${bloco.y} ${bloco.z} air destroy`);
}

function meteoros(centro) {
  const dim = overworld();
  durante(METEOROS.duracao, METEOROS.intervalo, () => {
    const chao = dim.getTopmostBlock(pontoPerto(centro, METEOROS.raio));
    if (!chao) return;
    lancar(dim, { x: chao.x + 20, y: chao.y + 50, z: chao.z }, chao, 0, METEOROS);
  });
}

// Bola de fogo que vai da origem ao chão, subindo "arco" blocos no meio do caminho, e explode.
function lancar(dim, origem, chao, arco, { queda, explosao }) {
  const alvo = { x: chao.x + 0.5, y: chao.y + 1, z: chao.z + 0.5 };
  durante(queda + 1, 1, (t) => {
    const f = t / queda;
    dim.spawnParticle("vamo:fogo", {
      x: origem.x + (alvo.x - origem.x) * f,
      y: origem.y + (alvo.y - origem.y) * f + arco * 4 * f * (1 - f),
      z: origem.z + (alvo.z - origem.z) * f,
    });
    if (t < queda) return;
    dim.createExplosion(alvo, explosao, { breaksBlocks: podeQuebrar(), causesFire: podeQuebrar() });
  });
}

function tempestade(centro) {
  const dim = overworld();
  dim.setWeather(WeatherType.Thunder, TEMPESTADE.duracao);
  durante(TEMPESTADE.duracao, TEMPESTADE.intervalo, () => {
    const chao = dim.getTopmostBlock(pontoPerto(centro, TEMPESTADE.raio));
    if (chao) dim.spawnEntity("minecraft:lightning_bolt", { x: chao.x + 0.5, y: chao.y + 1, z: chao.z + 0.5 });
  });
}

function vulcao(centro) {
  const dim = overworld();
  const rumo = entre(0, Math.PI * 2);
  const topo = dim.getTopmostBlock({
    x: Math.floor(centro.x + Math.cos(rumo) * VULCAO.distancia),
    z: Math.floor(centro.z + Math.sin(rumo) * VULCAO.distancia),
  });
  if (!topo) return;
  const { x, y, z } = topo;
  const crescimento = VULCAO.altura * VULCAO.ticksPorCamada;
  const encher = (de, ate, bloco) => dim.fillBlocks(new BlockVolume(de, ate), bloco, {
    blockFilter: { includeTypes: VAZIO }, ignoreChunkBoundErrors: true,
  });

  durante(crescimento, VULCAO.ticksPorCamada, (t) => {
    if (t % 20 === 0) tremer(dim, { x, y, z });
    dim.spawnParticle("vamo:fogo", { x: x + 0.5, y: y + t / VULCAO.ticksPorCamada + 1, z: z + 0.5 });
    if (!podeQuebrar()) return;
    const camada = t / VULCAO.ticksPorCamada;
    const raio = VULCAO.raio * (1 - camada / VULCAO.altura) + 1.5;
    // A primeira camada desce até o chão, para o cone não flutuar em terreno inclinado.
    const fundo = camada ? y + camada : Math.max(y - 10, dim.heightRange.min);
    for (let dx = -Math.floor(raio); dx <= raio; dx++) {
      const meia = Math.floor(Math.sqrt(raio * raio - dx * dx));
      const rocha = Math.random() < 0.15 ? "minecraft:magma" : "minecraft:blackstone";
      encher({ x: x + dx, y: fundo, z: z - meia }, { x: x + dx, y: y + camada, z: z + meia }, rocha);
    }
  });

  system.runTimeout(() => {
    const cratera = { x: x + 0.5, y: y + VULCAO.altura, z: z + 0.5 };
    durante(VULCAO.erupcao, 5, (t) => {
      // Uma fonte de lava no topo escorre sozinha pelo cone.
      const boca = { x, y: cratera.y, z };
      if (t === 0 && podeQuebrar()) encher(boca, boca, "minecraft:lava");
      dim.spawnParticle("vamo:fogo", { ...cratera, y: cratera.y + entre(0, 5) });
      dim.spawnParticle("vamo:poeira", { ...cratera, y: cratera.y + entre(5, 25) });
      if (t % VULCAO.intervalo !== 0) return;
      dim.playSound("random.explode", cratera, { volume: 4, pitch: 0.7 });
      const chao = dim.getTopmostBlock(pontoPerto(cratera, VULCAO.alcance));
      if (chao) lancar(dim, cratera, chao, 15, VULCAO);
    });
  }, crescimento);
}

// Altura típica do terreno em volta: ignora uma árvore ou um buraco isolado.
function alturaDoChao(dim, centro) {
  const alturas = [];
  for (const dx of [-15, 0, 15]) for (const dz of [-15, 0, 15]) {
    const topo = dim.getTopmostBlock({ x: Math.floor(centro.x + dx), z: Math.floor(centro.z + dz) });
    if (topo) alturas.push(topo.y);
  }
  return alturas.sort((a, b) => a - b)[Math.floor(alturas.length / 2)] ?? Math.floor(centro.y);
}

function tsunami(centro) {
  const dim = overworld();
  const noEixoX = Math.random() < 0.5;
  const sentido = Math.random() < 0.5 ? 1 : -1;
  const chao = alturaDoChao(dim, centro);
  const meia = TSUNAMI.largura / 2;
  const ponto = (avanco, lado, y) => noEixoX
    ? { x: Math.floor(centro.x) + sentido * avanco, y, z: Math.floor(centro.z) + lado }
    : { x: Math.floor(centro.x) + lado, y, z: Math.floor(centro.z) + sentido * avanco };
  const duracao = TSUNAMI.distancia * 2 * TSUNAMI.ticksPorBloco;
  const fatias = [];

  durante(duracao, TSUNAMI.ticksPorBloco, (t) => {
    const frente = t / TSUNAMI.ticksPorBloco - TSUNAMI.distancia;
    for (let lado = -meia; lado <= meia; lado += 2)
      dim.spawnParticle("vamo:espuma", ponto(frente, lado, chao + entre(1, TSUNAMI.altura + 1)));
    if (t % 20 === 0) dim.playSound("liquid.water", ponto(frente, 0, chao), { volume: 4, pitch: 0.5 });

    const a = ponto(frente - TSUNAMI.espessura, -meia, chao - 3);
    const b = ponto(frente + 1, meia, chao + TSUNAMI.altura);
    const canto = { x: Math.min(a.x, b.x), y: a.y, z: Math.min(a.z, b.z) };
    const volume = { x: Math.abs(a.x - b.x), y: b.y - a.y, z: Math.abs(a.z - b.z) };
    for (const entidade of dim.getEntities({ location: canto, volume }))
      empurrar(entidade, noEixoX ? sentido * 0.5 : 0, 0.15, noEixoX ? 0 : sentido * 0.5);

    if (!podeQuebrar()) return;
    for (let i = 0; i < TSUNAMI.blocosPorVez; i++) arrancar(dim, ponto(frente + 3, Math.floor(entre(-meia, meia)), 0));
    fatias.push(dim.fillBlocks(
      new BlockVolume(ponto(frente, -meia, Math.max(chao - 3, dim.heightRange.min)), ponto(frente, meia, chao + TSUNAMI.altura)),
      "minecraft:water",
      { blockFilter: { includeTypes: ["minecraft:air", "minecraft:flowing_water"] }, ignoreChunkBoundErrors: true },
    ));
    if (fatias.length > TSUNAMI.espessura) secar(dim, fatias.shift());
  });
  system.runTimeout(() => fatias.forEach((fatia) => secar(dim, fatia)), duracao + TSUNAMI.ticksPorBloco);
}

// Tira só a água que a onda colocou; rios e mares ficam.
// shortcut: fechar o mundo no meio da onda deixa a água dela lá; salvar as fatias em dynamic property se incomodar.
function secar(dim, fatia) {
  if (!fatia.getCapacity()) return;
  try {
    dim.fillBlocks(fatia, "minecraft:air", { blockFilter: { includeTypes: AGUA } });
  } catch (erro) {
    if (!foraDoMapa(erro)) throw erro;
    system.runTimeout(() => secar(dim, fatia), 100);
  }
}

const DESASTRES = {
  terremoto: { iniciar: terremoto, titulo: "TERREMOTO", dica: "O chão vai rachar: olhe onde pisa!" },
  tornado: { iniciar: tornado, titulo: "TORNADO", dica: "Corra para longe do funil!" },
  meteoros: { iniciar: meteoros, titulo: "CHUVA DE METEOROS", dica: "Proteja-se debaixo da terra!" },
  tempestade: { iniciar: tempestade, titulo: "TEMPESTADE DE RAIOS", dica: "Procure um abrigo!" },
  vulcao: { iniciar: vulcao, titulo: "VULCÃO", dica: "Fuja da lava e das pedras de fogo!" },
  tsunami: { iniciar: tsunami, titulo: "TSUNAMI", dica: "Suba para um lugar alto!" },
};
const nomes = Object.keys(DESASTRES);
const sortear = (lista) => lista[Math.floor(Math.random() * lista.length)];

function avisarEIniciar(nome, vitima) {
  const { iniciar, titulo, dica } = DESASTRES[nome];
  for (const jogador of overworld().getPlayers({ location: vitima.location, maxDistance: 100 })) {
    jogador.playSound("raid.horn");
    jogador.onScreenDisplay.setTitle(`§c${titulo}`, {
      subtitle: `§e${dica}`, fadeInDuration: 10, stayDuration: 70, fadeOutDuration: 10,
    });
  }
  system.runTimeout(() => {
    if (vitima.isValid && vitima.dimension.id === overworld().id) iniciar(vitima.location);
  }, AVISO);
}

function agendar() {
  system.runTimeout(() => {
    agendar();
    const vitima = sortear(overworld().getPlayers());
    if (vitima) avisarEIniciar(sortear(nomes), vitima);
  }, Math.floor(entre(ESPERA_MIN, ESPERA_MAX)));
}
agendar();

// /scriptevent vamo:desastre [nome]
system.afterEvents.scriptEventReceive.subscribe(({ id, message, sourceEntity }) => {
  if (id !== "vamo:desastre" || !(sourceEntity instanceof Player)) return;
  const nome = message.trim().toLowerCase().replace("ã", "a") || sortear(nomes);
  if (!nomes.includes(nome)) return sourceEntity.sendMessage(`§cDesastres: ${nomes.join(", ")}`);
  if (sourceEntity.dimension.id !== overworld().id) return sourceEntity.sendMessage("§cSó funciona na Superfície.");
  avisarEIniciar(nome, sourceEntity);
}, { namespaces: ["vamo"] });
