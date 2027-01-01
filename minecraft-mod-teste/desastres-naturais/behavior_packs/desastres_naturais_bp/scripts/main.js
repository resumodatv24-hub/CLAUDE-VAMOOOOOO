import {
  BlockVolume, LocationInUnloadedChunkError, LocationOutOfWorldBoundariesError, MolangVariableMap, Player,
  UnloadedChunksError, WeatherType, system, world,
} from "@minecraft/server";

// ===== AJUSTES (20 ticks = 1 segundo) =====
// Valores do nível 1. Cada desastre automático sobe um nível, até NIVEL_MAX.
const NIVEL_MAX = 10;
const FORCA_POR_NIVEL = 0.2;
const INTERVALO = 30 * 20;
const AVISO = 10 * 20;
const TERREMOTO = { duracao: 15 * 20, raio: 24, rachaduras: 4, profundidade: 14, tremor: 0.6 };
const TORNADO = { duracao: 30 * 20, distancia: 36, altura: 28, alcance: 22, blocosPorVez: 2, puxao: 0.35 };
const METEOROS = { duracao: 20 * 20, intervalo: 15, raio: 40, queda: 30, explosao: 3 };
const TEMPESTADE = { duracao: 30 * 20, intervalo: 20, raio: 30 };
const VULCAO = {
  folga: 18, raio: 11, altura: 16, boca: 2, rios: 4, ticksPorCamada: 10,
  erupcao: 25 * 20, intervalo: 15, alcance: 30, queda: 40, explosao: 2,
};
const GRANIZO = { duracao: 20 * 20, intervalo: 8, raio: 30, queda: 24, dano: 3 };
const NEVASCA = { duracao: 30 * 20, raio: 28, blocosPorVez: 12, dano: 1 };
const AREIA = { distancia: 40, largura: 32, espessura: 5, altura: 10, ticksPorBloco: 5, blocosPorVez: 3 };
const INCENDIO = { duracao: 25 * 20, focos: 3, raio: 20, velocidade: 0.12 };
const DESLIZAMENTO = { duracao: 15 * 20, pedras: 5, distancia: 30, largura: 12, descida: 80, dano: 6 };
const BURACO = { distancia: 14, raio: 7, profundidade: 20, ticksPorCamada: 8, desabar: 10 * 20 };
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
const AR = ids("air short_grass tall_grass snow_layer");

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

// O jogo ignora água, lava e algas ao procurar o bloco mais alto: sobe até a superfície.
function superficie(dim, ponto) {
  let bloco = dim.getTopmostBlock(ponto);
  for (let acima = bloco?.above(); acima && /water|lava|seagrass|kelp|bubble/.test(acima.typeId); acima = acima.above()) bloco = acima;
  return bloco;
}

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

// Modelo 3D que acompanha o desastre. É só enfeite: se ele falhar, o desastre continua.
function modelo(dim, nome, escala) {
  const spawnEvent = `vamo:tamanho_${Math.min(Math.max(Math.round(escala * 4), 1), 16)}`;
  let entidade, quebrado = false;
  return {
    mover(local, rumo = 0) {
      if (quebrado) return;
      try {
        if (!entidade?.isValid) entidade = dim.spawnEntity(`vamo:${nome}`, local, { spawnEvent });
        entidade.teleport(local, { rotation: { x: 0, y: rumo } });
      } catch (erro) {
        if (foraDoMapa(erro)) return;
        quebrado = true;
        console.warn(`Modelo ${nome} falhou: ${erro}`);
      }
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

function ferir(entidade, dano) {
  try {
    entidade.applyDamage(Math.round(dano));
  } catch {
    // Entidade sem vida, como um item no chão.
  }
}

function atrapalhar(entidade, efeito, ticks) {
  try {
    entidade.addEffect(efeito, ticks, { showParticles: false });
  } catch {
    // Itens e barcos não recebem efeito.
  }
}

const vitimas = (dim, filtro) => dim.getEntities({ ...filtro, excludeFamilies: ["vamo_modelo"] }).slice(0, MAX_ENTIDADES);

// Caminho reto que passa pela vítima, vindo de um dos quatro lados.
function travessia(centro) {
  const noEixoX = Math.random() < 0.5;
  const sentido = Math.random() < 0.5 ? 1 : -1;
  return {
    noEixoX,
    rumo: noEixoX ? -90 * sentido : 90 - 90 * sentido,
    ponto: (avanco, lado, y) => noEixoX
      ? { x: Math.floor(centro.x) + sentido * avanco, y, z: Math.floor(centro.z) + lado }
      : { x: Math.floor(centro.x) + lado, y, z: Math.floor(centro.z) + sentido * avanco },
    levar: (entidade, forca, subida) => empurrar(entidade, noEixoX ? sentido * forca : 0, subida, noEixoX ? 0 : sentido * forca),
  };
}

// Entidades dentro da caixa entre dois cantos.
function naCaixa(dim, a, b) {
  return vitimas(dim, {
    location: { x: Math.min(a.x, b.x), y: a.y, z: Math.min(a.z, b.z) },
    volume: { x: Math.abs(a.x - b.x), y: b.y - a.y, z: Math.abs(a.z - b.z) },
  });
}

// Troca o espaço vazio em cima do chão por um bloco.
function cobrir(dim, chao, bloco) {
  const acima = { x: chao.x, y: chao.y + 1, z: chao.z };
  if (!chao.isLiquid) trocar(dim, acima, acima, bloco, AR);
}

function arrancar(dim, ponto) {
  const bloco = superficie(dim, ponto);
  if (!bloco || bloco.isLiquid || INQUEBRAVEIS.includes(bloco.typeId)) return;
  // Terreno e folhas somem sem soltar item, para não encher o chão; construções soltam tudo.
  const natural = TERRENO.includes(bloco.typeId) || /_leaves$|grass|fern/.test(bloco.typeId);
  dim.runCommand(`setblock ${bloco.x} ${bloco.y} ${bloco.z} air ${natural ? "replace" : "destroy"}`);
}

// Modelo que vai da origem ao chão, subindo "arco" blocos no meio do caminho.
function lancar(dim, nome, origem, chao, { escala, queda, arco = 0, rastro = "", aoCair = (_alvo) => {} }) {
  const alvo = { x: chao.x + 0.5, y: chao.y + 1, z: chao.z + 0.5 };
  const pedra = modelo(dim, nome, escala);
  durante(queda + 1, 1, (t) => {
    const f = t / queda;
    const local = {
      x: origem.x + (alvo.x - origem.x) * f,
      y: origem.y + (alvo.y - origem.y) * f + arco * 4 * f * (1 - f),
      z: origem.z + (alvo.z - origem.z) * f,
    };
    pedra.mover(local);
    if (rastro && t % 2 === 0) dim.spawnParticle(rastro, local);
    if (t === queda) aoCair(alvo);
  }, pedra.tirar);
}

const explodir = (dim, local, tamanho) => dim.createExplosion(local, tamanho, { breaksBlocks: podeQuebrar(), causesFire: podeQuebrar() });

function terremoto(centro, forca) {
  const dim = overworld();
  durante(TERREMOTO.duracao, 20, () => {
    tremer(dim, centro, forca);
    const chao = superficie(dim, pontoPerto(centro, TERREMOTO.raio));
    if (!chao) return;
    const rocha = modelo(dim, "rocha", entre(0.5, 1) * tamanho(forca));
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
      const topo = superficie(dim, { x: Math.floor(x), z: Math.floor(z) });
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
  const funil = modelo(dim, "tornado", altura / 28);
  let y = centro.y;
  durante(TORNADO.duracao, 1, (t) => {
    // Cruza o ponto onde o jogador estava e segue em frente.
    const avanco = TORNADO.distancia * ((2 * t) / TORNADO.duracao - 1);
    const x = centro.x + Math.cos(rumo) * avanco;
    const z = centro.z + Math.sin(rumo) * avanco;
    if (t % 10 === 0) {
      y += ((superficie(dim, { x: Math.floor(x), z: Math.floor(z) })?.y ?? y) - y) * 0.4;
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
  const perto = vitimas(dim, { location: { x, y: y + 8, z }, maxDistance: TORNADO.alcance * escala, closest: MAX_ENTIDADES });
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
    const chao = superficie(dim, pontoPerto(centro, METEOROS.raio));
    if (!chao) return;
    const origem = { x: chao.x + 20, y: chao.y + 50, z: chao.z };
    lancar(dim, "meteoro", origem, chao, {
      escala: 0.6 * tamanho(forca), queda: METEOROS.queda, rastro: "vamo:fogo",
      aoCair(alvo) {
        explodir(dim, alvo, METEOROS.explosao * tamanho(forca));
        if (podeQuebrar()) system.runTimeout(() => cravarMeteoro(dim, chao.x, chao.z), 2);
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
    const chao = superficie(dim, pontoPerto(centro, TEMPESTADE.raio));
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
  // No mar, nasce do fundo.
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
      const chao = superficie(dim, pontoPerto(cratera, VULCAO.alcance * tamanho(forca)));
      if (chao) lancar(dim, "meteoro", cratera, chao, {
        escala: 0.3 * tamanho(forca), queda: VULCAO.queda, arco: 15, rastro: "vamo:fogo",
        aoCair: (alvo) => explodir(dim, alvo, VULCAO.explosao * tamanho(forca)),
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
      const chao = superficie(dim, { x: x + Math.round(Math.cos(angulo) * r), z: z + Math.round(Math.sin(angulo) * r) });
      if (chao && !chao.isLiquid)
        trocar(dim, chao.location, chao.location, "minecraft:lava", [...ROCHAS, ...TERRENO, ...VAZIO]);
    });
  }
}

// Altura típica do terreno em volta: ignora uma árvore ou um buraco isolado.
function alturaDoChao(dim, centro) {
  const alturas = [];
  for (const dx of [-15, 0, 15]) for (const dz of [-15, 0, 15]) {
    const topo = superficie(dim, { x: Math.floor(centro.x + dx), z: Math.floor(centro.z + dz) });
    if (topo) alturas.push(topo.y);
  }
  return alturas.sort((a, b) => a - b)[Math.floor(alturas.length / 2)] ?? Math.floor(centro.y);
}

function tsunami(centro, forca) {
  const dim = overworld();
  const altura = Math.round(TSUNAMI.altura * tamanho(forca));
  const meia = Math.round((TSUNAMI.largura * tamanho(forca)) / 2);
  const { noEixoX, rumo, ponto, levar } = travessia(centro);
  const chao = alturaDoChao(dim, centro);
  const agua = (avanco, de, ate) => trocar(
    dim, ponto(avanco, -meia, Math.max(de, dim.heightRange.min)), ponto(avanco, meia, ate),
    "minecraft:water", ids("air flowing_water"),
  );
  const duracao = TSUNAMI.distancia * 2 * TSUNAMI.ticksPorBloco;
  const fatias = [];

  // O modelo tem 32 blocos de largura. Anda um pouco a cada tick, cobrindo a água de verdade que avança bloco a bloco.
  const escala = (meia * 2) / 32;
  const onda = modelo(dim, "onda", escala);
  durante(duracao, 1, (t) => onda.mover(
    ponto(t / TSUNAMI.ticksPorBloco - TSUNAMI.distancia - 3 * escala, 0.5, chao + 1), rumo,
  ), onda.tirar);

  durante(duracao, TSUNAMI.ticksPorBloco, (t) => {
    const frente = t / TSUNAMI.ticksPorBloco - TSUNAMI.distancia;
    particula(dim, "vamo:espuma", ponto(frente, 0, chao + altura / 2 + 1), {
      lx: noEixoX ? 1 : meia, ly: altura / 2, lz: noEixoX ? meia : 1,
    });
    if (t % 20 === 0) dim.playSound("liquid.water", ponto(frente, 0, chao), { volume: 4, pitch: 0.5 });

    for (const entidade of naCaixa(dim, ponto(frente - TSUNAMI.espessura, -meia, chao - 3), ponto(frente + 1, meia, chao + altura)))
      levar(entidade, 0.5, 0.15);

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

function granizo(centro, forca) {
  const dim = overworld();
  durante(GRANIZO.duracao, Math.max(Math.round(GRANIZO.intervalo / forca), 2), () => {
    const chao = superficie(dim, pontoPerto(centro, GRANIZO.raio));
    if (!chao) return;
    lancar(dim, "gelo", { x: chao.x + 5, y: chao.y + 35, z: chao.z }, chao, {
      escala: entre(0.25, 0.5) * tamanho(forca), queda: GRANIZO.queda,
      aoCair(alvo) {
        dim.playSound("random.glass", alvo, { volume: 1.5, pitch: 1.3 });
        for (const entidade of vitimas(dim, { location: alvo, maxDistance: 2.5 })) ferir(entidade, GRANIZO.dano * tamanho(forca));
        if (podeQuebrar() && /glass|leaves/.test(chao.typeId)) arrancar(dim, { x: chao.x, z: chao.z });
      },
    });
  });
}

function nevasca(centro, forca) {
  const dim = overworld();
  dim.setWeather(WeatherType.Rain, NEVASCA.duracao);
  const nuvem = modelo(dim, "nevasca", tamanho(forca));
  durante(NEVASCA.duracao, 20, () => nuvem.mover({ ...centro, y: centro.y + ALTURA_DA_NUVEM }), nuvem.tirar);
  durante(NEVASCA.duracao, 2, (t) => {
    for (const { location: { x, y, z } } of dim.getPlayers({ location: centro, maxDistance: 64 }))
      for (let i = 0; i < 4; i++)
        dim.spawnParticle("minecraft:snowflake_particle", { x: x + entre(-8, 8), y: y + entre(1, 7), z: z + entre(-8, 8) });
    if (t % 100 === 0) for (const entidade of vitimas(dim, { location: centro, maxDistance: NEVASCA.raio * tamanho(forca) })) congelar(dim, entidade, forca);
    if (t % 10 !== 0 || !podeQuebrar()) return;
    for (let i = 0; i < Math.round(NEVASCA.blocosPorVez * forca); i++) {
      const chao = superficie(dim, pontoPerto(centro, NEVASCA.raio * tamanho(forca)));
      if (!chao) continue;
      if (AGUA.includes(chao.typeId)) trocar(dim, chao.location, chao.location, "minecraft:ice", AGUA);
      else if (chao.typeId !== "minecraft:snow_layer" && (TERRENO.includes(chao.typeId) || /leaves/.test(chao.typeId))) cobrir(dim, chao, "minecraft:snow_layer");
    }
  });
}

// Só sente frio quem está a céu aberto.
function congelar(dim, entidade, forca) {
  const { x, y, z } = entidade.location;
  const teto = superficie(dim, { x: Math.floor(x), z: Math.floor(z) });
  if (teto && teto.y > y + 1) return;
  atrapalhar(entidade, "slowness", 110);
  ferir(entidade, NEVASCA.dano * tamanho(forca));
}

function areia(centro, forca) {
  const dim = overworld();
  const { rumo, ponto, levar } = travessia(centro);
  const escala = (AREIA.largura * tamanho(forca)) / 32;
  const meia = Math.round((AREIA.largura * tamanho(forca)) / 2);
  const chao = alturaDoChao(dim, centro);
  const duracao = AREIA.distancia * 2 * AREIA.ticksPorBloco;
  const muralha = modelo(dim, "areia", escala);
  durante(duracao, 1, (t) => {
    const frente = t / AREIA.ticksPorBloco - AREIA.distancia;
    muralha.mover(ponto(frente, 0.5, chao + 1), rumo);
    if (t % 20 === 0) dim.playSound("elytra.loop", ponto(frente, 0, chao), { volume: 4, pitch: 0.5 });
    if (t % AREIA.ticksPorBloco !== 0) return;
    const largura = AREIA.espessura * escala;
    for (const entidade of naCaixa(dim, ponto(frente - largura, -meia, chao - 3), ponto(frente + largura, meia, chao + AREIA.altura * escala))) {
      levar(entidade, 0.35, 0.1);
      atrapalhar(entidade, "blindness", 60);
    }
    if (!podeQuebrar()) return;
    for (let i = 0; i < Math.round(AREIA.blocosPorVez * forca); i++) {
      const { x, z } = ponto(frente - 2, Math.floor(entre(-meia, meia)), 0);
      const topo = superficie(dim, { x, z });
      if (topo && TERRENO.includes(topo.typeId)) cobrir(dim, topo, "minecraft:sand");
    }
  }, muralha.tirar);
}

function incendio(centro, forca) {
  const dim = overworld();
  for (let i = 0; i < Math.round(INCENDIO.focos * forca); i++) {
    let { x, z } = pontoPerto(centro, INCENDIO.raio);
    let y = centro.y;
    let angulo = entre(0, Math.PI * 2);
    const chama = modelo(dim, "fogo", entre(0.5, 0.8) * tamanho(forca));
    durante(INCENDIO.duracao, 1, (t) => {
      angulo += entre(-0.1, 0.1);
      x += Math.cos(angulo) * INCENDIO.velocidade;
      z += Math.sin(angulo) * INCENDIO.velocidade;
      if (t % 5 === 0) {
        const topo = superficie(dim, { x: Math.floor(x), z: Math.floor(z) });
        if (topo) y += (topo.y + 1 - y) * (t ? 0.5 : 1);
      }
      const local = { x, y, z };
      chama.mover(local);
      if (t % 10 === 0) dim.spawnParticle("vamo:fogo", { x, y: y + 2, z });
      if (t % 20 === 0) dim.playSound("fire.fire", local, { volume: 2 });
      if (t % 10 !== 0) return;
      for (const entidade of vitimas(dim, { location: local, maxDistance: 2.5 * tamanho(forca) })) entidade.setOnFire(4, true);
      if (!podeQuebrar()) return;
      const chao = superficie(dim, pontoPerto(local, 3 * tamanho(forca)));
      if (chao && chao.typeId !== "minecraft:fire") cobrir(dim, chao, "minecraft:fire");
    }, chama.tirar);
  }
}

function deslizamento(centro, forca) {
  const dim = overworld();
  const { rumo, ponto, levar } = travessia(centro);
  const pedras = Math.round(DESLIZAMENTO.pedras * forca);
  durante(DESLIZAMENTO.duracao, 20, () => tremer(dim, centro, forca));
  for (let i = 0; i < pedras; i++) system.runTimeout(rolarPedra, Math.round((i * DESLIZAMENTO.duracao) / pedras) + 1);

  function rolarPedra() {
    const { distancia, largura, descida, dano } = DESLIZAMENTO;
    const escala = entre(0.4, 0.7) * tamanho(forca);
    const raio = 3 * escala;
    const lado = Math.floor(entre(-largura, largura));
    const pedra = modelo(dim, "pedregulho", escala);
    let y = centro.y + 4;
    let chao;
    durante(descida, 1, (t) => {
      const local = ponto(((2 * t) / descida - 1) * distancia, lado, 0);
      const [x, z] = [Math.floor(local.x), Math.floor(local.z)];
      if (t % 3 === 0) chao = superficie(dim, { x, z }) ?? chao;
      if (!chao) return;
      y = t ? y + (chao.y + 1 + raio - y) * 0.3 : chao.y + 1 + raio;
      pedra.mover({ x: local.x, y, z: local.z }, rumo);
      if (t % 3 !== 0) return;
      for (const entidade of vitimas(dim, { location: { x: local.x, y, z: local.z }, maxDistance: raio + 1 })) {
        levar(entidade, 0.7, 0.3);
        ferir(entidade, dano * tamanho(forca));
      }
      if (!podeQuebrar()) return;
      if (!TERRENO.includes(chao.typeId)) arrancar(dim, { x, z });
      else trocar(dim, { x: x - 1, y: chao.y, z: z - 1 }, { x: x + 1, y: chao.y, z: z + 1 }, sortear(ids("coarse_dirt gravel")), TERRENO);
    }, () => {
      pedra.tirar();
      // A pedra se despedaça onde parou.
      if (chao && podeQuebrar()) aosPoucos((function* () {
        for (let n = 0; n < 6; n++) {
          const topo = superficie(dim, pontoPerto(chao, 2));
          if (topo) cobrir(dim, topo, sortear(ids("cobblestone mossy_cobblestone")));
          yield;
        }
      })());
    });
  }
}

function buraco(centro, forca) {
  const dim = overworld();
  const rumo = entre(0, Math.PI * 2);
  const raio = BURACO.raio * tamanho(forca);
  // Abre ao lado da vítima e chega perto dos pés dela, sem derrubar na hora.
  const distancia = BURACO.distancia * tamanho(forca);
  const topo = superficie(dim, {
    x: Math.floor(centro.x + Math.cos(rumo) * distancia), z: Math.floor(centro.z + Math.sin(rumo) * distancia),
  });
  if (!topo) return;
  const { x, y, z } = topo;
  const camadas = Math.min(Math.round(BURACO.profundidade * tamanho(forca)), y - dim.heightRange.min - 2);
  const onda = entre(0, 6);

  function* cavar(camada) {
    // Estreita no fundo, com a borda irregular. A primeira camada também tira o morrinho que houver em cima.
    const r = raio * (1 - (0.45 * camada) / camadas);
    for (let dx = -Math.ceil(r * 1.1); dx <= r * 1.1; dx++) {
      const meia = Math.floor(Math.sqrt(Math.max(r * r - dx * dx, 0)) * (1 + 0.1 * Math.sin(dx + onda)));
      if (Math.abs(dx) > r) continue;
      trocar(
        dim, { x: x + dx, y: y - camada, z: z - meia }, { x: x + dx, y: camada ? y - camada : y + 6, z: z + meia },
        "minecraft:air", [...TERRENO, ...AR],
      );
      yield;
    }
  }

  durante(Math.max(camadas, 1) * BURACO.ticksPorCamada, BURACO.ticksPorCamada, (t) => {
    if (podeQuebrar()) aosPoucos(cavar(t / BURACO.ticksPorCamada));
  });
  durante(BURACO.desabar, 10, (t) => {
    if (t % 20 === 0) tremer(dim, topo.location, forca);
    const angulo = entre(0, Math.PI * 2);
    const r = entre(0.5, 0.9) * raio;
    const borda = { x: x + Math.cos(angulo) * r, y: y + 1, z: z + Math.sin(angulo) * r };
    lancar(dim, "torrao", borda, { x: borda.x, y: y - Math.max(camadas, 1), z: borda.z }, { escala: entre(0.4, 0.8) * tamanho(forca), queda: 30 });
  });
}

const DESASTRES = {
  terremoto: { iniciar: terremoto, titulo: "TERREMOTO", dica: "O chão vai rachar: olhe onde pisa!" },
  tornado: { iniciar: tornado, titulo: "TORNADO", dica: "Corra para longe do funil!" },
  meteoros: { iniciar: meteoros, titulo: "CHUVA DE METEOROS", dica: "Proteja-se debaixo da terra!" },
  tempestade: { iniciar: tempestade, titulo: "TEMPESTADE DE RAIOS", dica: "Procure um abrigo!" },
  vulcao: { iniciar: vulcao, titulo: "VULCÃO", dica: "Fuja da lava e das pedras de fogo!" },
  tsunami: { iniciar: tsunami, titulo: "TSUNAMI", dica: "Suba para um lugar alto!" },
  granizo: { iniciar: granizo, titulo: "CHUVA DE GRANIZO", dica: "Entre debaixo de um teto!" },
  nevasca: { iniciar: nevasca, titulo: "NEVASCA", dica: "Saia do céu aberto!" },
  areia: { iniciar: areia, titulo: "TEMPESTADE DE AREIA", dica: "Saia da frente da muralha!" },
  incendio: { iniciar: incendio, titulo: "INCÊNDIO", dica: "Corra para perto da água!" },
  deslizamento: { iniciar: deslizamento, titulo: "DESLIZAMENTO", dica: "Desvie das pedras!" },
  buraco: { iniciar: buraco, titulo: "BURACO GIGANTE", dica: "O chão vai afundar: afaste-se!" },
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
    if (!vitima.isValid || vitima.dimension.id !== overworld().id) return;
    try {
      iniciar(vitima.location, forca);
    } catch (erro) {
      // A vítima está na beira do terreno carregado: este desastre não acontece.
      if (!foraDoMapa(erro)) throw erro;
    }
  }, AVISO);
}

// Fila embaralhada e salva no mundo: todos os desastres acontecem uma vez antes de algum repetir.
function proximoDaFila() {
  const ultimo = world.getDynamicProperty("vamo:ultimo");
  let fila = String(world.getDynamicProperty("vamo:fila") ?? "").split(" ").filter((nome) => nomes.includes(nome));
  if (!fila.length) {
    const resto = [...nomes];
    while (resto.length) fila.push(...resto.splice(Math.floor(Math.random() * resto.length), 1));
    if (fila[0] === ultimo) fila.push(...fila.splice(0, 1));
  }
  const [nome, ...resto] = fila;
  world.setDynamicProperty("vamo:fila", resto.join(" "));
  world.setDynamicProperty("vamo:ultimo", nome);
  return nome;
}

system.runInterval(() => {
  const vitima = sortear(overworld().getPlayers());
  if (!vitima) return;
  avisarEIniciar(proximoDaFila(), vitima);
  world.setDynamicProperty("vamo:nivel", Math.min(nivelAtual() + 1, NIVEL_MAX));
}, INTERVALO);

world.afterEvents.playerSpawn.subscribe(({ player, initialSpawn }) => {
  if (!initialSpawn) return;
  player.sendMessage(`§6Desastres Naturais ligado! §fNível ${nivelAtual()} de ${NIVEL_MAX}. Prepare-se...`);
  // O texto mora no pacote de recursos: se aparecer o código em vez da frase, o pacote dos modelos está velho ou faltando.
  player.sendMessage({ translate: "vamo.PACOTE_DE_MODELOS_FALTANDO_1.5.0" });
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
  const nome = message.trim().toLowerCase().replace("ã", "a").replace("ê", "e") || sortear(nomes);
  if (!nomes.includes(nome)) return sourceEntity.sendMessage(`§cDesastres: ${nomes.join(", ")}`);
  if (sourceEntity.dimension.id !== overworld().id) return sourceEntity.sendMessage("§cSó funciona na Superfície.");
  avisarEIniciar(nome, sourceEntity);
}, { namespaces: ["vamo"] });
