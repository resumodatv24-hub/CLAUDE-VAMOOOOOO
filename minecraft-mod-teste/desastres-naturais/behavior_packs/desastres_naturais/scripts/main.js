import {
  BlockVolume, LocationInUnloadedChunkError, Player, UnloadedChunksError, WeatherType, system, world,
} from "@minecraft/server";

// ===== AJUSTES (20 ticks = 1 segundo) =====
const ESPERA_MIN = 5 * 60 * 20;
const ESPERA_MAX = 10 * 60 * 20;
const AVISO = 10 * 20;
const TERREMOTO = { duracao: 15 * 20, raio: 24, rachaduras: 4, profundidade: 14, tremor: 0.6 };
const TORNADO = { duracao: 30 * 20, distancia: 36, altura: 28, alcance: 22, blocosPorVez: 2 };
const METEOROS = { duracao: 20 * 20, intervalo: 15, raio: 40, queda: 30, explosao: 3 };
const TEMPESTADE = { duracao: 30 * 20, intervalo: 20, raio: 30 };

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

const overworld = () => world.getDimension("overworld");
// /gamerule mobgriefing false deixa os desastres sem quebrar blocos.
const podeQuebrar = () => world.gameRules.mobGriefing;
const entre = (min, max) => min + Math.random() * (max - min);
const pontoPerto = ({ x, z }, raio) => ({ x: Math.floor(x + entre(-raio, raio)), z: Math.floor(z + entre(-raio, raio)) });

function durante(duracao, intervalo, passo) {
  let t = 0;
  const id = system.runInterval(() => {
    if (t >= duracao) return system.clearRun(id);
    const agora = t;
    t += intervalo;
    try {
      passo(agora);
    } catch (erro) {
      // Longe dos jogadores o terreno não está carregado: pula só este passo.
      if (!(erro instanceof LocationInUnloadedChunkError || erro instanceof UnloadedChunksError)) throw erro;
    }
  }, intervalo);
}

function terremoto(centro) {
  const dim = overworld();
  durante(TERREMOTO.duracao, 20, () => {
    dim.playSound("random.explode", centro, { volume: 4, pitch: 0.4 });
    for (const jogador of dim.getPlayers({ location: centro, maxDistance: 64 }))
      jogador.runCommand(`camerashake add @s ${TERREMOTO.tremor} 1.2 rotational`);
  });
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
    try {
      if (entidade instanceof Player) entidade.applyKnockback({ x: fx, z: fz }, sobe);
      else entidade.applyImpulse({ x: fx, y: sobe, z: fz });
    } catch {
      // Algumas entidades não aceitam empurrão; as outras continuam sendo puxadas.
    }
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
    const alvo = { x: chao.x + 0.5, y: chao.y + 1, z: chao.z + 0.5 };
    durante(METEOROS.queda + 1, 1, (t) => {
      const falta = 1 - t / METEOROS.queda;
      dim.spawnParticle("vamo:fogo", { x: alvo.x + 20 * falta, y: alvo.y + 50 * falta, z: alvo.z });
      if (t < METEOROS.queda) return;
      dim.createExplosion(alvo, METEOROS.explosao, { breaksBlocks: podeQuebrar(), causesFire: podeQuebrar() });
    });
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

const DESASTRES = {
  terremoto: { iniciar: terremoto, titulo: "TERREMOTO", dica: "O chão vai rachar: olhe onde pisa!" },
  tornado: { iniciar: tornado, titulo: "TORNADO", dica: "Corra para longe do funil!" },
  meteoros: { iniciar: meteoros, titulo: "CHUVA DE METEOROS", dica: "Proteja-se debaixo da terra!" },
  tempestade: { iniciar: tempestade, titulo: "TEMPESTADE DE RAIOS", dica: "Procure um abrigo!" },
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
  const nome = message.trim().toLowerCase() || sortear(nomes);
  if (!nomes.includes(nome)) return sourceEntity.sendMessage(`§cDesastres: ${nomes.join(", ")}`);
  if (sourceEntity.dimension.id !== overworld().id) return sourceEntity.sendMessage("§cSó funciona na Superfície.");
  avisarEIniciar(nome, sourceEntity);
}, { namespaces: ["vamo"] });
