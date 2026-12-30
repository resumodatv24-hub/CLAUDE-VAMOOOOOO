import { EquipmentSlot, InputPermissionCategory, ItemStack, Player, system, world } from "@minecraft/server";
import * as C from "./config.js";
import { FALAS } from "./falas.js";

const NS = "saga_sherex:";
const CHAVE = `${NS}estado`;
const TAG_TRAVADO = "saga_sherex_travado";
/** Sons oficiais do ShareX, no pacote de recursos. */
const SOM = { print: "saga_sherex.print", erro: "saga_sherex.erro", tarefa: "saga_sherex.tarefa" };
const NOMES = { claude: "§6Claude", grok: "§fGrok", sherex: "§5Sherex" };
/** @typedef {import("@minecraft/server").Entity} Entity */

/**
 * Salvo no mundo. `t` conta segundos dentro da fase; `ram` é a usada; `pos` é onde o Sherex foi visto por último.
 * @type {{ fase: "esperando" | "instalando" | "ativo" | "lutando" | "desinstalado", t: number, ram: number, total: number, prints: number, desdePrint: number, id?: string,
 *   pos?: import("@minecraft/server").Vector3 }}
 */
let s = { fase: "esperando", t: 0, ram: 0, total: C.RAM_TOTAL, prints: 0, desdePrint: 0 };
let pronto = false;

const salvar = () => world.setDynamicProperty(CHAVE, JSON.stringify(s));
let livreEm = 0;
/** Voz e legenda, para todos. Uma fala espera a outra acabar. */
function fala(/** @type {string} */ id) {
  const { texto, ticks } = FALAS[id];
  const inicio = Math.max(system.currentTick + 1, livreEm);
  livreEm = inicio + ticks;
  system.runTimeout(() => {
    world.sendMessage(`§l${id.startsWith("claude") ? NOMES.claude : NOMES.grok}:§r ${texto}`);
    for (const p of world.getAllPlayers()) p.playSound(`saga_sherex.${id}`);
  }, inicio - system.currentTick);
}
const aperto = () => C.apertoDe(s.total - s.ram);
const sortear = (/** @type {any[]} */ lista) => lista[Math.floor(Math.random() * lista.length)];
/** @typedef {{ location: import("@minecraft/server").Vector3 }} Lugar */
const distancia = (/** @type {Lugar} */ a, /** @type {Lugar} */ b) =>
  Math.hypot(a.location.x - b.location.x, a.location.y - b.location.y, a.location.z - b.location.z);

function titulo(/** @type {string} */ texto, /** @type {string} */ subtitle, /** @type {string} */ som) {
  for (const p of world.getAllPlayers()) {
    p.onScreenDisplay.setTitle(texto, { fadeInDuration: 5, stayDuration: 60, fadeOutDuration: 10, subtitle });
    p.playSound(som);
  }
}

/** Leva o mob para a frente do jogador; com parede no caminho, fica junto dele. */
function aproximar(/** @type {Entity} */ mob, /** @type {Player} */ p, /** @type {number} */ d) {
  const v = p.getViewDirection();
  const h = Math.hypot(v.x, v.z) || 1;
  const { x, y, z } = p.location;
  if (!mob.tryTeleport({ x: x + (v.x / h) * d, y, z: z + (v.z / h) * d }, { checkForBlocks: true })) mob.teleport(p.location);
}

function invocar(/** @type {keyof typeof NOMES} */ nome, /** @type {Player} */ p, /** @type {number} */ d) {
  const mob = p.dimension.spawnEntity(NS + nome, p.location);
  mob.nameTag = NOMES[nome];
  aproximar(mob, p, d);
  return mob;
}

function travar(/** @type {Player} */ p, /** @type {boolean} */ sim) {
  p.inputPermissions.setPermissionCategory(InputPermissionCategory.Movement, !sim);
  p.inputPermissions.setPermissionCategory(InputPermissionCategory.Camera, !sim);
  if (sim) {
    p.addTag(TAG_TRAVADO);
    p.addEffect("resistance", C.TRAVADO * 20, { amplifier: 4, showParticles: false }); // ninguém morre por causa da piada
  } else p.removeTag(TAG_TRAVADO);
}

function instalar() {
  desinstalar();
  for (const type of [`${NS}claude`, `${NS}grok`])
    for (const m of world.getDimension("overworld").getEntities({ type })) m.remove();
  s = { fase: "instalando", t: 0, ram: 0, total: C.RAM_TOTAL, prints: 0, desdePrint: 0 };
  salvar();
}

function desinstalar() {
  const velho = s.id && world.getEntity(s.id);
  s = { ...s, fase: "desinstalado", t: 0, id: undefined, pos: undefined };
  if (velho) velho.remove();
  salvar();
}

/** Mordidas de um segundo: bichos e itens do chão primeiro; o que sobrar vai em blocos. */
function comer(/** @type {Entity} */ sherex) {
  const dim = sherex.dimension;
  const perto = { location: sherex.location, maxDistance: 2 + C.faseDe(s.ram) };
  const engolir = (/** @type {number} */ gb) => {
    const antes = C.faseDe(s.ram);
    s.ram = Math.min(s.total, s.ram + gb);
    dim.playSound("random.eat", sherex.location);
    if (C.faseDe(s.ram) === antes) return;
    sherex.triggerEvent(`${NS}fase${C.faseDe(s.ram)}`);
    dim.playSound("random.burp", sherex.location);
    world.sendMessage(`§l${NOMES.sherex}:§r BURP! Quero mais RAM!`);
  };

  const mordidas = C.conforme(C.MORDIDAS, aperto());
  // Bicho com nome é de estimação: fica de fora. Os itens do mod são do jogador.
  const bichos = C.BICHOS.flatMap((type) => dim.getEntities({ ...perto, type })).filter((e) => !e.nameTag).slice(0, mordidas);
  const itens = dim.getEntities({ ...perto, type: "item" })
    .filter((e) => !e.getComponent("minecraft:item")?.itemStack.typeId.startsWith(NS)).slice(0, mordidas - bichos.length);
  for (const e of bichos) e.remove(), engolir(C.GB.bicho);
  for (const e of itens) e.remove(), engolir(C.GB.item);

  const faltam = mordidas - bichos.length - itens.length;
  if (!faltam || !world.gameRules.mobGriefing) return;
  const { x, y, z } = sherex.location;
  const r = perto.maxDistance;
  const achados = [];
  for (let dx = -r; dx <= r; dx++)
    for (let dz = -r; dz <= r; dz++)
      for (let dy = -1; dy <= r; dy++) {
        if (y + dy < dim.heightRange.min || y + dy >= dim.heightRange.max) continue;
        const b = dim.getBlock({ x: x + dx, y: y + dy, z: z + dz });
        if (!b || b.isAir || b.isLiquid || C.NAO_COME.has(b.typeId) || b.getComponent("minecraft:inventory")) continue;
        achados.push({ b, chao: dy < 0 });
      }
  // Prefere o que está em pé (casa, árvore, plantação). Só come o chão quando não sobra mais nada.
  const emPe = achados.filter((a) => !a.chao);
  const alvos = emPe.length ? emPe : achados;
  for (let i = 0; i < faltam && alvos.length; i++) {
    const [{ b }] = alvos.splice(Math.floor(Math.random() * alvos.length), 1);
    dim.spawnParticle("minecraft:basic_smoke_particle", b.center());
    b.setType("minecraft:air");
    engolir(C.GB.bloco);
  }
}

function tirarPrint(/** @type {Entity} */ sherex, /** @type {Player} */ p) {
  s.prints++;
  s.desdePrint = 0;
  // O print sai da cabeça: ela avança, dá o clarão e volta.
  sherex.lookAt(p.getHeadLocation());
  sherex.playAnimation("animation.saga_sherex.print");
  sherex.dimension.playSound(SOM.print, sherex.location);
  sherex.dimension.spawnParticle("minecraft:camera_shoot_explosion", sherex.getHeadLocation());
  if (distancia(sherex, p) > 20) return; // de longe, o print não pega o jogador
  p.addEffect("slowness", 40, { amplifier: 1 });
  if (s.prints === 1) p.sendMessage("§5*PRINT!*§r O Sherex tirou print de você. Cada print deixa você lento!");
}

function cenaDaTrava() {
  titulo("§cO MUNDO TRAVOU", `§fO Sherex está comendo ${s.total} GB`, SOM.erro);
  for (const p of world.getAllPlayers()) travar(p, true);
  system.runTimeout(() => {
    for (const p of world.getAllPlayers()) if (p.hasTag(TAG_TRAVADO)) travar(p, false);
  }, C.TRAVADO * 20);
}

function ativo(/** @type {Player} */ p) {
  const dim = p.dimension;
  const ias = { claude: dim.getEntities({ type: `${NS}claude` }), grok: dim.getEntities({ type: `${NS}grok` }) };
  const juntas = ias.claude.length > 0 && ias.grok.length > 0;
  let sherex = s.id ? world.getEntity(s.id) : undefined;
  if (!sherex && !juntas && s.fase === "ativo" && s.pos && distancia({ location: s.pos }, p) <= C.LONGE.sherex && !carregado({ dimension: dim, location: s.pos }))
    return mostrarRam(); // passeando num pedaço do mundo que o jogo ainda não carregou
  if (!sherex || sherex.dimension.id !== dim.id) {
    // Ficou para trás: volta perto do jogador com a mesma RAM. O antigo é removido em entityLoad.
    sherex?.remove();
    sherex = invocar("sherex", p, 8);
    sherex.triggerEvent(`${NS}fase${C.faseDe(s.ram)}`);
    s.id = sherex.id;
    s.fase = "ativo";
    salvar();
  }
  // Na luta ele fica perto, senão as IAs não o alcançam.
  if (distancia(sherex, p) > (juntas ? C.LONGE.ia : C.LONGE.sherex)) aproximar(sherex, p, 6);
  for (const m of [...ias.claude, ...ias.grok]) if (distancia(m, p) > C.LONGE.ia) aproximar(m, p, 6);
  s.pos = { ...sherex.location };

  if (juntas !== (s.fase === "lutando")) {
    s.fase = juntas ? "lutando" : "ativo";
    sherex.triggerEvent(NS + (juntas ? "lutando" : "protegido"));
    if (juntas) {
      fala("grok_luta");
      fala("claude_luta");
      titulo("§5SHEREX", "§fClaude e Grok contra os 28 GB", "mob.warden.roar");
      world.sendMessage("§a[Acesso liberado]§r Agora você também consegue bater no Sherex. Ajude os dois!");
    } else {
      sherex.getComponent("minecraft:health")?.resetToMaxValue();
      world.sendMessage("§cA desinstalação parou! O Sherex precisa do Claude e do Grok juntos para ser removido.");
    }
  }

  if (s.fase === "ativo") comer(sherex);
  if (++s.desdePrint >= C.conforme(C.PRINT_A_CADA, aperto())) tirarPrint(sherex, p);
  if (s.fase === "ativo" && s.ram >= s.total && s.t % C.TRAVA_A_CADA === 0) cenaDaTrava();

  const vida = sherex.getComponent("minecraft:health");
  if (s.fase === "lutando" && vida) barra(`§dDesinstalando o Sherex: ${Math.floor((1 - vida.currentValue / vida.effectiveMax) * 100)}%`);
  else mostrarRam();
}

function mostrarRam() {
  const livre = s.total - s.ram;
  barra(`§5Sherex§f  RAM livre: ${livre < 8 ? "§c" : livre < 18 ? "§e" : "§a"}${livre.toFixed(1)}§f/${s.total} GB  Prints: §b${s.prints}`);
}

const barra = (/** @type {string} */ texto) => {
  for (const p of world.getAllPlayers()) p.onScreenDisplay.setActionBar(texto);
};

function carregado(/** @type {Lugar & { dimension: import("@minecraft/server").Dimension }} */ p) {
  try {
    return p.dimension.getBlock(p.location) !== undefined;
  } catch {
    return false; // fora do limite do mundo ou lugar não carregado
  }
}

system.runInterval(() => {
  if (!pronto || s.fase === "desinstalado") return;
  // O Sherex só existe no mundo normal; no Nether ou no End tudo fica em pausa.
  const p = world.getAllPlayers().find((j) => j.dimension.id === "minecraft:overworld" && carregado(j));
  if (!p) return;
  s.t++;
  if (s.fase === "esperando" && s.t >= C.ESPERA) Object.assign(s, { fase: "instalando", t: 0 });
  else if (s.fase === "instalando") {
    barra(`§fInstalando ShareX... §a${Math.min(100, Math.round((s.t / C.INSTALACAO) * 100))}%`);
    for (const j of world.getAllPlayers()) j.playSound("random.click");
    if (s.t >= C.INSTALACAO) {
      Object.assign(s, { fase: "ativo", t: 0 });
      titulo("§5SHAREX INSTALADO", "§fEspera... QUEM INSTALOU?!", SOM.tarefa);
      world.sendMessage("§e[Objetivo]§r O Sherex está comendo o seu mundo! Minere e faça o §6Chip do Claude§r e o §fChip do Grok§r na bancada.");
      world.sendMessage("§e[Receita]§r 1 redstone no meio e 8 barras em volta: cobre (Claude) ou ferro (Grok).");
      world.sendMessage("§e[Dica]§r Quanto menos RAM livre, mais ele come e tira print. O §aPente de RAM§r dá mais espaço: 3 redstones em cima de 3 barras de ferro.");
    }
  } else if (s.fase !== "esperando") ativo(p);
  if (s.t % 5 === 0) salvar();
}, 20);

world.afterEvents.worldLoad.subscribe(() => {
  const salvo = world.getDynamicProperty(CHAVE);
  if (typeof salvo === "string") s = { ...s, ...JSON.parse(salvo) }; // mundo salvo antes da 3.3 não tem todos os campos
  pronto = true;
});

const gastar = (/** @type {Player} */ p) => {
  if (p.getGameMode() !== "Creative") p.getComponent("minecraft:equippable")?.setEquipment(EquipmentSlot.Mainhand, undefined);
};

// Fabricou, usou: a IA aparece, ou a RAM aumenta.
world.afterEvents.itemUse.subscribe(({ source, itemStack }) => {
  if (itemStack.typeId === `${NS}pente_ram`) {
    if (s.fase !== "ativo" && s.fase !== "lutando") return source.sendMessage("§cGuarde o Pente de RAM: o Sherex não está instalado.");
    gastar(source);
    s.total += C.PENTE;
    salvar();
    world.sendMessage(`§a+${C.PENTE} GB de RAM!§r Agora são ${s.total} GB, e o Sherex se acalma um pouco.`);
    source.playSound("random.levelup");
    return;
  }
  const nome = itemStack.typeId === `${NS}chip_claude` ? "claude" : itemStack.typeId === `${NS}chip_grok` ? "grok" : undefined;
  if (!nome) return;
  if (source.dimension.id !== "minecraft:overworld") return source.sendMessage("§cUse o chip no mundo normal: é lá que o Sherex está.");
  gastar(source);
  invocar(nome, source, 3);
  const outra = nome === "claude" ? "grok" : "claude";
  if (source.dimension.getEntities({ type: NS + outra }).length) return; // as falas da luta vêm em seguida
  fala(`${nome}_chegou`);
});

world.afterEvents.entityHitEntity.subscribe(({ damagingEntity, hitEntity }) => {
  if (!(damagingEntity instanceof Player) || !hitEntity.isValid) return;
  if (hitEntity.typeId === `${NS}sherex`) {
    if (s.fase === "lutando") {
      // Os golpes das IAs deixam o mob invulnerável por meio segundo e anulariam o do jogador; por isso tira a vida direto.
      const vida = hitEntity.getComponent("minecraft:health");
      if (vida && vida.currentValue > 1) vida.setCurrentValue(Math.max(1, vida.currentValue - C.GOLPE));
      damagingEntity.playSound("random.orb");
      return;
    }
    if (s.fase !== "ativo") return;
    damagingEntity.onScreenDisplay.setActionBar("§cAcesso negado! Só o Claude e o Grok juntos conseguem desinstalar.");
    damagingEntity.playSound(SOM.erro);
    return;
  }
  const nome = hitEntity.typeId === `${NS}claude` ? "claude" : hitEntity.typeId === `${NS}grok` ? "grok" : undefined;
  // Quem bate várias vezes seguidas não enche a fila de falas.
  if (nome && system.currentTick >= livreEm) fala(`${nome}_bateu_${sortear([1, 2, 3])}`);
});

world.afterEvents.entityDie.subscribe(({ deadEntity }) => {
  const { typeId, id, dimension, location } = deadEntity;
  // A IA derrubada devolve o chip, para ninguém ficar sem como terminar.
  if (typeId === `${NS}claude` || typeId === `${NS}grok`) {
    const nome = typeId === `${NS}claude` ? "claude" : "grok";
    dimension.spawnItem(new ItemStack(`${NS}chip_${nome}`), location);
    fala(`${nome}_caiu`);
  }
  if (id !== s.id) return;
  s = { ...s, fase: "desinstalado", t: 0, id: undefined, pos: undefined };
  salvar();
  titulo("§aSHEREX DESINSTALADO", `§f${s.ram.toFixed(1)} GB liberados`, SOM.tarefa);
  system.runTimeout(() => {
    fala("claude_fim");
    fala("grok_fim");
  }, 60);
});

// Só existe um Sherex: cópia que ficou para trás some quando o lugar carrega.
world.afterEvents.entityLoad.subscribe(({ entity }) => {
  if (entity.isValid && entity.typeId === `${NS}sherex` && entity.id !== s.id) entity.remove();
});

// Quem saiu com o mundo "travado" volta destravado.
world.afterEvents.playerSpawn.subscribe(({ player, initialSpawn }) => {
  if (initialSpawn && player.hasTag(TAG_TRAVADO)) travar(player, false);
});

// Para regravar: /scriptevent saga_sherex:instalar e /scriptevent saga_sherex:desinstalar
system.afterEvents.scriptEventReceive.subscribe(({ id }) => {
  if (id === `${NS}instalar`) instalar();
  else if (id === `${NS}desinstalar`) desinstalar();
}, { namespaces: ["saga_sherex"] });
