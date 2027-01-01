import {
  BlockVolume, LocationInUnloadedChunkError, LocationOutOfWorldBoundariesError, MolangVariableMap, Player,
  UnloadedChunksError, WeatherType, system, world,
} from "@minecraft/server";

// ===== AJUSTES (20 ticks = 1 segundo) =====
// Valores do nível 1. Cada desastre automático sobe um nível, até NIVEL_MAX.
const NIVEL_MAX = 10;
const FORCA_POR_NIVEL = 0.2;
const PRIMEIRO = 60 * 20;
const ESPERA_MIN = 4 * 60 * 20;
const ESPERA_MAX = 6 * 60 * 20;
const AVISO = 10 * 20;
const TERREMOTO = { duracao: 15 * 20, raio: 24, rachaduras: 4, profundidade: 14, tremor: 0.6 };
const TORNADO = { duracao: 30 * 20, distancia: 36, altura: 28, alcance: 22, blocosPorVez: 2, puxao: 0.35 };
const METEOROS = { duracao: 20 * 20, intervalo: 15, raio: 40, queda: 30, explosao: 3 };
const TEMPESTADE = { duracao: 30 * 20, intervalo: 20, raio: 30 };
const VULCAO = {
  folga: 18, raio: 11, altura: 16, boca: 2, rios: 4, ticksPorCamada: 10,
  erupcao: 25 * 20, intervalo: 15, alcance: 30, queda: 40, explosao: 2,
};
const TSUNAMI = { distancia: 40, largura: 28, altura: 6, espessura: 3, ticksPorBloco: 4, blocosPorVez: 3 };
const MAX_ENTIDADES = 40;
// Os modelos 3D saem da pasta modelos/ e somem sozinhos depois de 45 s: nenhum desastre com modelo pode durar mais que isso.
const ROCHAS_NO_CHAO = 3 * 20;
const ALTURA_DA_NUVEM = 35;

const ids = (nomes) => nomes.split(" ").map((nome) => `minecraft:${nome}`);
// Só terreno natural racha ou vira lava: baús, minérios e construções ficam.
const TERRENO = ids(
  "grass_block dirt coarse_dirt dirt_with_roots podzol mycelium grass_path sand red_sand sandstone red_sandstone"
  + " gravel clay stone andesite diorite granite tuff calcite deepslate snow snow_layer",
);
const INQUEBRAVEIS = ids(
  "bedrock barrier end_portal_frame command_block chain_command_block repeating_command_block structure_block jigsaw"
  + " allow deny border_block",
);
// O vulcão só cresce no espaço vazio, sem engolir baús nem construções.
const VAZIO = ids("air water flowing_water lava flowing_lava short_grass tall_grass snow_layer");
const ROCHAS = ids("blackstone basalt smooth_basalt tuff magma");
const AGUA = ids("water flowing_water");

const overworld = () => world.getDimension("overworld");
// /gamerule mobgriefing false deixa os desastres sem quebrar blocos.
const podeQuebrar = () => world.gameRules.mobGriefing;
const entre = (min, max) => min + Math.random() * (max - min);
const sortear = (lista) => lista[Math.floor(Math.random() * lista.length)];
const pontoPerto = ({ x, z }, raio) => ({ x: Math.floor(x + entre(-raio, raio)), z: Math.floor(z + entre(-raio, raio)) });
// O tamanho cresce na metade do ritmo da força, para não pesar no celular.
const tamanho = (forca) => 1 + (forca - 1) / 2;

// Longe dos jogadores o terreno não está carregado.
const foraDoMapa = (erro) => erro instanceof LocationInUnloadedChunkError || erro instanceof UnloadedChunksError
  || erro instanceof LocationOutOfWorldBoundariesError;

function durante(duracao, intervalo, passo, aoFim) {
  let t = 0;
  const id = system.runInterval(() => {
    if (t >= duracao) {
      system.clearRun(id);
      return aoFim?.();
    }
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

// Divide um trabalho grande entre vários ticks, sem travar o jogo.
function aosPoucos(gerador) {
  system.runJob((function* () {
    try {
      yield* gerador;
    } catch (erro) {
      if (!foraDoMapa(erro)) throw erro;
    }
  })());
}

function trocar(dim, de, ate, bloco, somente) {
  return dim.fillBlocks(new BlockVolume(de, ate), bloco, {
    blockFilter: { includeTypes: somente }, ignoreChunkBoundErrors: true,
  });
}

function particula(dim, nome, local, valores) {
  const mapa = new MolangVariableMap();
  for (const [chave, valor] of Object.entries(valores)) mapa.setFloat(`variable.${chave}`, valor);
  dim.spawnParticle(nome, local, mapa);
}

// Modelo 3D que acompanha o desastre. É só enfeite: quem faz o estrago é o script.
function modelo(dim, nome, escala) {
  let entidade;
  return {
    mover(local, rumo = 0) {
      if (!entidade?.isValid) {
        entidade = dim.spawnEntity(`vamo:${nome}`, local);
        entidade.setProperty("vamo:escala", Math.min(escala, 4));
      }
      entidade.teleport(local, { rotation: { x: 0, y: rumo } });
    },
    tirar() {
      if (entidade?.isValid) entidade.remove();
    },
  };
}

function tremer(dim, centro, forca) {
  dim.playSound("random.explode", centro, { volume: 4, pitch: 0.4 });
  for (const jogador of dim.getPlayers({ location: centro, maxDistance: 64 }))
    jogador.runCommand(`camerashake add @s ${Math.min(TERREMOTO.tremor * forca, 1.2).toFixed(2)} 1.2 rotational`);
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
  // Terreno e folhas somem sem soltar item, para não encher o chão; construções soltam tudo.
  const natural = TERRENO.includes(bloco.typeId) || /_leaves$|grass|fern/.test(bloco.typeId);
  dim.runCommand(`setblock ${bloco.x} ${bloco.y} ${bloco.z} air ${natural ? "replace" : "destroy"}`);
}

// Pedra em chamas que vai da origem ao chão, subindo "arco" blocos no meio do caminho, e explode.
function lancar(dim, origem, chao, { escala, arco, queda, explosao, aoCair = (_chao) => {} }) {
  const alvo = { x: chao.x + 0.5, y: chao.y + 1, z: chao.z + 0.5 };
  const pedra = modelo(dim, "meteoro", escala);
  durante(queda + 1, 1, (t) => {
    const f = t / queda;
    const local = {
      x: origem.x + (alvo.x - origem.x) * f,
      y: origem.y + (alvo.y - origem.y) * f + arco * 4 * f * (1 - f),
      z: origem.z + (alvo.z - origem.z) * f,
    };
    pedra.mover(local);
    if (t % 2 === 0) dim.spawnParticle("vamo:fogo", local);
    if (t < queda) return;
    dim.createExplosion(alvo, explosao, { breaksBlocks: podeQuebrar(), causesFire: podeQuebrar() });
    aoCair(chao);
  }, pedra.tirar);
}

function terremoto(centro, forca) {
  const dim = overworld();
  durante(TERREMOTO.duracao, 20, () => {
    tremer(dim, centro, forca);
    const chao = dim.getTopmostBlock(pontoPerto(centro, TERREMOTO.raio));
    if (!chao) return;
    const rocha = modelo(dim, "rocha", entre(0.6, 1.2) * tamanho(forca));
    rocha.mover({ x: chao.x + 0.5, y: chao.y + 1, z: chao.z + 0.5 }, entre(-180, 180));
    system.runTimeout(rocha.tirar, ROCHAS_NO_CHAO);
  });
  for (let i = 0; i < Math.round(TERREMOTO.rachaduras * forca); i++) {
    let { x, z } = pontoPerto(centro, TERREMOTO.raio);
    let angulo = entre(0, Math.PI * 2);
    durante(TERREMOTO.duracao, 6, () => {
      if (!podeQuebrar()) return;
      angulo += entre(-0.5, 0.5);
      x += Math.cos(angulo);
      z += Math.sin(angulo);
      const topo = dim.getTopmostBlock({ x: Math.floor(x), z: Math.floor(z) });
      if (!topo) return;
      // Larga em cima e estreita no fundo.
      const ate = (y) => Math.max(topo.y - Math.round(y), dim.heightRange.min);
      trocar(dim, { x: topo.x - 1, y: ate(3), z: topo.z - 1 }, { x: topo.x + 1, y: topo.y, z: topo.z + 1 }, "minecraft:air", TERRENO);
      trocar(dim, { x: topo.x, y: ate(TERREMOTO.profundidade * forca), z: topo.z }, { x: topo.x + 1, y: topo.y, z: topo.z + 1 }, "minecraft:air", TERRENO);
    });
  }
}

function tornado(centro, forca) {
  const dim = overworld();
  const altura = TORNADO.altura * tamanho(forca);
  const rumo = entre(0, Math.PI * 2);
  const funil = modelo(dim, "tornado", altura / 32);
  let y = centro.y;
  durante(TORNADO.duracao, 1, (t) => {
    // Cruza o ponto onde o jogador estava e segue em frente.
    const avanco = TORNADO.distancia * ((2 * t) / TORNADO.duracao - 1);
    const x = centro.x + Math.cos(rumo) * avanco;
    const z = centro.z + Math.sin(rumo) * avanco;
    if (t % 10 === 0) {
      y += ((dim.getTopmostBlock({ x: Math.floor(x), z: Math.floor(z) })?.y ?? y) - y) * 0.4;
      particula(dim, "vamo:funil", { x, y, z }, { altura });
    }
    funil.mover({ x, y, z });
    if (t % 20 === 0) dim.playSound("elytra.loop", { x, y, z }, { volume: 4, pitch: 0.6 });
    if (t % 4 !== 0) return;
    puxar(dim, { x, y, z }, tamanho(forca));
    if (!podeQuebrar()) return;
    for (let i = 0; i < Math.round(TORNADO.blocosPorVez * forca); i++) arrancar(dim, pontoPerto({ x, z }, 6 * tamanho(forca)));
  }, funil.tirar);
}

function puxar(dim, { x, y, z }, escala) {
  const perto = dim.getEntities({
    location: { x, y: y + 8, z }, maxDistance: TORNADO.alcance * escala, closest: MAX_ENTIDADES,
    excludeFamilies: ["vamo_modelo"],
  });
  for (const entidade of perto) {
    const dx = x - entidade.location.x;
    const dz = z - entidade.location.z;
    const d = Math.max(Math.hypot(dx, dz), 1);
    // Puxa para o centro e gira em volta; só levanta quem está perto.
    const puxao = (TORNADO.puxao * escala) / d;
    empurrar(entidade, dx * puxao - dz * puxao, d < 8 * escala ? 0.4 : 0, dz * puxao + dx * puxao);
  }
}

function meteoros(centro, forca) {
  const dim = overworld();
  durante(METEOROS.duracao, Math.round(METEOROS.intervalo / forca), () => {
    const chao = dim.getTopmostBlock(pontoPerto(centro, METEOROS.raio));
    if (!chao) return;
    const origem = { x: chao.x + 20, y: chao.y + 50, z: chao.z };
    lancar(dim, origem, chao, {
      escala: tamanho(forca), arco: 0, queda: METEOROS.queda, explosao: METEOROS.explosao * tamanho(forca),
      aoCair({ x, z }) {
        if (podeQuebrar()) system.runTimeout(() => cravarMeteoro(dim, x, z), 2);
      },
    });
  });
}

// Deixa a pedra quente do meteoro no fundo da cratera.
function cravarMeteoro(dim, x, z) {
  const y = dim.getTopmostBlock({ x, z })?.y;
  if (y === undefined) return;
  trocar(dim, { x: x - 1, y: y + 1, z: z - 1 }, { x: x + 1, y: y + 1, z: z + 1 }, "minecraft:magma", VAZIO);
  trocar(dim, { x, y: y + 2, z }, { x, y: y + 2, z }, "minecraft:obsidian", VAZIO);
}

function tempestade(centro, forca) {
  const dim = overworld();
  dim.setWeather(WeatherType.Thunder, TEMPESTADE.duracao);
  const nuvem = modelo(dim, "nuvem", tamanho(forca));
  durante(TEMPESTADE.duracao, 20, () => nuvem.mover({ ...centro, y: centro.y + ALTURA_DA_NUVEM }), nuvem.tirar);
  durante(TEMPESTADE.duracao, Math.round(TEMPESTADE.intervalo / forca), () => {
    const chao = dim.getTopmostBlock(pontoPerto(centro, TEMPESTADE.raio));
    if (chao) dim.spawnEntity("minecraft:lightning_bolt", { x: chao.x + 0.5, y: chao.y + 1, z: chao.z + 0.5 });
  });
}

function vulcao(centro, forca) {
  const dim = overworld();
  const { boca } = VULCAO;
  const altura = Math.round(VULCAO.altura * tamanho(forca));
  const raio = VULCAO.raio * tamanho(forca);
  const rumo = entre(0, Math.PI * 2);
  const distancia = raio + VULCAO.folga;
  const topo = dim.getTopmostBlock({
    x: Math.floor(centro.x + Math.cos(rumo) * distancia), z: Math.floor(centro.z + Math.sin(rumo) * distancia),
  });
  if (!topo) return;
  const { x, y, z } = topo;
  const cratera = { x: x + 0.5, y: y + altura, z: z + 0.5 };

  // Encosta larga embaixo e íngreme em cima, com contorno irregular.
  const [onda1, onda2] = [entre(0, 6), entre(0, 6)];
  const raioMedio = (camada) => boca + 2 + raio * (1 - camada / altura) ** 1.6;
  const raioEm = (camada, angulo) => raioMedio(camada)
    * (1 + 0.1 * Math.sin(3 * angulo + onda1) + 0.05 * Math.sin(5 * angulo + onda2));

  function* erguer(camada) {
    const limite = Math.ceil(raioMedio(camada) * 1.15);
    // A primeira camada desce até o chão, para o cone não flutuar em terreno inclinado.
    const fundo = camada ? y + camada : Math.max(y - 10, dim.heightRange.min);
    for (let dx = -limite; dx <= limite; dx++) {
      const dentro = [];
      for (let dz = -limite; dz <= limite; dz++)
        if (Math.hypot(dx, dz) <= raioEm(camada, Math.atan2(dz, dx))) dentro.push(z + dz);
      if (!dentro.length) continue;
      trocar(dim, { x: x + dx, y: fundo, z: dentro[0] }, { x: x + dx, y: y + camada, z: dentro.at(-1) }, "minecraft:blackstone", VAZIO);
      yield;
    }
    // Outras rochas só na casca, que é a parte que aparece.
    for (let i = 0; i < raioMedio(camada) * 4; i++) {
      const angulo = entre(0, Math.PI * 2);
      const r = raioEm(camada, angulo) - entre(0, 2);
      const casca = { x: x + Math.round(Math.cos(angulo) * r), y: y + camada, z: z + Math.round(Math.sin(angulo) * r) };
      trocar(dim, casca, casca, sortear(ROCHAS), ["minecraft:blackstone"]);
      yield;
    }
    // Canal de lava no meio: a cratera já brilha enquanto o vulcão cresce.
    for (let dx = -boca; dx <= boca; dx++) {
      const meia = Math.floor(Math.sqrt(boca * boca - dx * dx));
      trocar(dim, { x: x + dx, y: y + camada, z: z - meia }, { x: x + dx, y: y + camada, z: z + meia }, "minecraft:lava", [...VAZIO, ...ROCHAS]);
    }
  }

  const crescimento = altura * VULCAO.ticksPorCamada;
  durante(crescimento, VULCAO.ticksPorCamada, (t) => {
    const camada = t / VULCAO.ticksPorCamada;
    if (t % 20 === 0) tremer(dim, cratera, forca);
    dim.spawnParticle("vamo:fogo", { ...cratera, y: y + camada + 2 });
    if (podeQuebrar()) aosPoucos(erguer(camada));
  });

  system.runTimeout(() => {
    durante(VULCAO.erupcao, 40, () => dim.spawnParticle("vamo:fumaca", cratera));
    durante(VULCAO.erupcao, 5, () => dim.spawnParticle("vamo:fogo", { ...cratera, y: cratera.y + entre(0, 5) }));
    durante(VULCAO.erupcao, Math.round(VULCAO.intervalo / forca), () => {
      dim.playSound("random.explode", cratera, { volume: 4, pitch: 0.7 });
      const chao = dim.getTopmostBlock(pontoPerto(cratera, VULCAO.alcance * tamanho(forca)));
      if (chao) lancar(dim, cratera, chao, {
        escala: 0.5 * tamanho(forca), arco: 15, queda: VULCAO.queda, explosao: VULCAO.explosao * tamanho(forca),
      });
    });
    const rios = Math.round(VULCAO.rios * tamanho(forca));
    for (let i = 0; i < rios; i++) escorrer((i / rios) * Math.PI * 2 + entre(-0.3, 0.3));
  }, crescimento + 20);

  // Rio de lava: abre um canal da borda da cratera até o pé do vulcão.
  function escorrer(angulo) {
    let r = boca;
    durante(Math.ceil(raioMedio(0) - boca) * 2 * 3, 3, () => {
      if (!podeQuebrar()) return;
      r += 0.5;
      angulo += entre(-0.06, 0.06);
      const chao = dim.getTopmostBlock({ x: x + Math.round(Math.cos(angulo) * r), z: z + Math.round(Math.sin(angulo) * r) });
      if (chao && !chao.isLiquid)
        trocar(dim, chao.location, chao.location, "minecraft:lava", [...ROCHAS, ...TERRENO, ...VAZIO]);
    });
  }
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

function tsunami(centro, forca) {
  const dim = overworld();
  const altura = Math.round(TSUNAMI.altura * tamanho(forca));
  const meia = Math.round((TSUNAMI.largura * tamanho(forca)) / 2);
  const noEixoX = Math.random() < 0.5;
  const sentido = Math.random() < 0.5 ? 1 : -1;
  const chao = alturaDoChao(dim, centro);
  const ponto = (avanco, lado, y) => noEixoX
    ? { x: Math.floor(centro.x) + sentido * avanco, y, z: Math.floor(centro.z) + lado }
    : { x: Math.floor(centro.x) + lado, y, z: Math.floor(centro.z) + sentido * avanco };
  const agua = (avanco, de, ate) => trocar(
    dim, ponto(avanco, -meia, Math.max(de, dim.heightRange.min)), ponto(avanco, meia, ate),
    "minecraft:water", ids("air flowing_water"),
  );
  const duracao = TSUNAMI.distancia * 2 * TSUNAMI.ticksPorBloco;
  const fatias = [];

  // O modelo tem 32 blocos de largura. Anda um pouco a cada tick, cobrindo a água de verdade que avança bloco a bloco.
  const escala = (meia * 2) / 32;
  const onda = modelo(dim, "onda", escala);
  const rumo = noEixoX ? -90 * sentido : 90 - 90 * sentido;
  durante(duracao, 1, (t) => onda.mover(
    ponto(t / TSUNAMI.ticksPorBloco - TSUNAMI.distancia - 3 * escala, 0.5, chao + 1), rumo,
  ), onda.tirar);

  durante(duracao, TSUNAMI.ticksPorBloco, (t) => {
    const frente = t / TSUNAMI.ticksPorBloco - TSUNAMI.distancia;
    particula(dim, "vamo:espuma", ponto(frente, 0, chao + altura / 2 + 1), {
      lx: noEixoX ? 1 : meia, ly: altura / 2, lz: noEixoX ? meia : 1,
    });
    if (t % 20 === 0) dim.playSound("liquid.water", ponto(frente, 0, chao), { volume: 4, pitch: 0.5 });

    const a = ponto(frente - TSUNAMI.espessura, -meia, chao - 3);
    const b = ponto(frente + 1, meia, chao + altura);
    const canto = { x: Math.min(a.x, b.x), y: a.y, z: Math.min(a.z, b.z) };
    const volume = { x: Math.abs(a.x - b.x), y: b.y - a.y, z: Math.abs(a.z - b.z) };
    for (const entidade of dim.getEntities({ location: canto, volume, excludeFamilies: ["vamo_modelo"] }).slice(0, MAX_ENTIDADES))
      empurrar(entidade, noEixoX ? sentido * 0.5 : 0, 0.15, noEixoX ? 0 : sentido * 0.5);

    if (!podeQuebrar()) return;
    for (let i = 0; i < Math.round(TSUNAMI.blocosPorVez * forca); i++)
      arrancar(dim, ponto(frente + 3, Math.floor(entre(-meia, meia)), 0));
    // A frente entra baixa e a crista vem um bloco atrás, em rampa.
    const meiaAltura = chao + Math.floor(altura / 2);
    fatias.push([agua(frente, chao - 3, meiaAltura), agua(frente - 1, meiaAltura + 1, chao + altura)]);
    if (fatias.length > TSUNAMI.espessura) fatias.shift().forEach((fatia) => secar(dim, fatia));
  });
  system.runTimeout(() => fatias.flat().forEach((fatia) => secar(dim, fatia)), duracao + TSUNAMI.ticksPorBloco);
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

// Fica salvo no mundo: sair e voltar não zera.
const nivelAtual = () => Number(world.getDynamicProperty("vamo:nivel") ?? 1);
const forcaAtual = () => 1 + (nivelAtual() - 1) * FORCA_POR_NIVEL;

function avisarEIniciar(nome, vitima) {
  const { iniciar, titulo, dica } = DESASTRES[nome];
  const forca = forcaAtual();
  for (const jogador of overworld().getPlayers({ location: vitima.location, maxDistance: 100 })) {
    jogador.playSound("raid.horn");
    jogador.onScreenDisplay.setTitle(`§c${titulo}`, {
      subtitle: `§e${dica} §7Nível ${nivelAtual()}`, fadeInDuration: 10, stayDuration: 70, fadeOutDuration: 10,
    });
  }
  system.runTimeout(() => {
    if (vitima.isValid && vitima.dimension.id === overworld().id) iniciar(vitima.location, forca);
  }, AVISO);
}

let ultimo;
function agendar(espera) {
  system.runTimeout(() => {
    const vitima = sortear(overworld().getPlayers());
    if (vitima) {
      ultimo = sortear(nomes.filter((nome) => nome !== ultimo));
      avisarEIniciar(ultimo, vitima);
      world.setDynamicProperty("vamo:nivel", Math.min(nivelAtual() + 1, NIVEL_MAX));
    }
    agendar(entre(ESPERA_MIN, ESPERA_MAX) / forcaAtual());
  }, Math.floor(espera));
}
agendar(PRIMEIRO);

world.afterEvents.playerSpawn.subscribe(({ player, initialSpawn }) => {
  if (initialSpawn) player.sendMessage(`§6Desastres Naturais ligado! §fNível ${nivelAtual()} de ${NIVEL_MAX}. Prepare-se...`);
});

// /scriptevent vamo:desastre [nome]   e   /scriptevent vamo:nivel <1 a 10>
system.afterEvents.scriptEventReceive.subscribe(({ id, message, sourceEntity }) => {
  if (!(sourceEntity instanceof Player)) return;
  if (id === "vamo:nivel") {
    const nivel = Number(message);
    if (!Number.isInteger(nivel) || nivel < 1 || nivel > NIVEL_MAX) return sourceEntity.sendMessage(`§cUse um nível de 1 a ${NIVEL_MAX}.`);
    world.setDynamicProperty("vamo:nivel", nivel);
    return sourceEntity.sendMessage(`§aNível dos desastres: ${nivel}`);
  }
  if (id !== "vamo:desastre") return;
  const nome = message.trim().toLowerCase().replace("ã", "a") || sortear(nomes);
  if (!nomes.includes(nome)) return sourceEntity.sendMessage(`§cDesastres: ${nomes.join(", ")}`);
  if (sourceEntity.dimension.id !== overworld().id) return sourceEntity.sendMessage("§cSó funciona na Superfície.");
  avisarEIniciar(nome, sourceEntity);
}, { namespaces: ["vamo"] });
