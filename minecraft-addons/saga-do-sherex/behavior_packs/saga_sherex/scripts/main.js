import { EquipmentSlot, InputPermissionCategory, ItemStack, Player, system, world } from "@minecraft/server";
import * as C from "./config.js";

const NS = "saga_sherex:";
const CHAVE = `${NS}estado`;
const TAG_TRAVADO = "saga_sherex_travado";
const NOMES = { claude: "§6Claude", grok: "§fGrok", sherex: "§5Sherex" };
/** @typedef {import("@minecraft/server").Entity} Entity */

/**
 * Salvo no mundo. `t` conta segundos dentro da fase.
 * @type {{ fase: "esperando" | "instalando" | "ativo" | "lutando" | "desinstalado", t: number, ram: number, prints: number, id?: string }}
 */
let s = { fase: "esperando", t: 0, ram: 0, prints: 0 };
let pronto = false;

const salvar = () => world.setDynamicProperty(CHAVE, JSON.stringify(s));
const fala = (/** @type {keyof typeof NOMES} */ quem, /** @type {string} */ texto) => world.sendMessage(`§l${NOMES[quem]}:§r ${texto}`);
const sortear = (/** @type {any[]} */ lista) => lista[Math.floor(Math.random() * lista.length)];
const distancia = (/** @type {Entity} */ a, /** @type {Entity} */ b) =>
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
  s = { fase: "instalando", t: 0, ram: 0, prints: 0 };
  salvar();
}

function desinstalar() {
  const velho = s.id && world.getEntity(s.id);
  s = { fase: "desinstalado", t: 0, ram: s.ram, prints: s.prints };
  if (velho) velho.remove();
  salvar();
}

/** Uma mordida por segundo: um bicho ou item do chão; se não houver, um bloco. */
function comer(/** @type {Entity} */ sherex) {
  const dim = sherex.dimension;
  const perto = { location: sherex.location, maxDistance: 2 + C.faseDe(s.ram) };
  const engolir = (/** @type {number} */ gb) => {
    const antes = C.faseDe(s.ram);
    s.ram = Math.min(C.RAM_TOTAL, s.ram + gb);
    dim.playSound("random.eat", sherex.location);
    if (C.faseDe(s.ram) === antes) return;
    sherex.triggerEvent(`${NS}fase${C.faseDe(s.ram)}`);
    dim.playSound("random.burp", sherex.location);
    fala("sherex", "BURP! Quero mais RAM!");
  };

  // Bicho com nome é de estimação: fica de fora.
  const bicho = C.BICHOS.flatMap((type) => dim.getEntities({ ...perto, type })).find((e) => !e.nameTag);
  if (bicho) return bicho.remove(), engolir(C.GB.bicho);
  const item = dim.getEntities({ ...perto, type: "item" })
    .find((e) => !e.getComponent("minecraft:item")?.itemStack.typeId.startsWith(NS)); // os Prints e Chips são do jogador
  if (item) return item.remove(), engolir(C.GB.item);

  if (!world.gameRules.mobGriefing) return;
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
  const alvo = sortear(emPe.length ? emPe : achados)?.b;
  if (!alvo) return;
  dim.spawnParticle("minecraft:basic_smoke_particle", alvo.center());
  alvo.setType("minecraft:air");
  engolir(C.GB.bloco);
}

function tirarPrint(/** @type {Entity} */ sherex, /** @type {Player} */ p) {
  if (distancia(sherex, p) > 20) return;
  const { x, y, z } = sherex.location;
  s.prints++;
  sherex.dimension.playSound("camera.take_picture", sherex.location);
  sherex.dimension.spawnParticle("minecraft:camera_shoot_explosion", { x, y: y + 1.5, z });
  sherex.dimension.spawnItem(new ItemStack(`${NS}print`), { x, y: y + 1, z });
  p.addEffect("slowness", 40, { amplifier: 1 });
  if (s.prints === 1) p.sendMessage("§5*PRINT!*§r Ele tirou print de você e deixou cair. Pegue: serve para fazer as IAs.");
}

function cenaDaTrava() {
  titulo("§cO MUNDO TRAVOU", "§fO Sherex está comendo 28 GB", "beacon.deactivate");
  for (const p of world.getAllPlayers()) travar(p, true);
  system.runTimeout(() => {
    for (const p of world.getAllPlayers()) if (p.hasTag(TAG_TRAVADO)) travar(p, false);
  }, C.TRAVADO * 20);
}

function ativo(/** @type {Player} */ p) {
  let sherex = s.id ? world.getEntity(s.id) : undefined;
  if (!sherex || sherex.dimension.id !== p.dimension.id) {
    // Ficou para trás: volta perto do jogador com a mesma RAM. O antigo é removido em entityLoad.
    sherex?.remove();
    sherex = invocar("sherex", p, 8);
    sherex.triggerEvent(`${NS}fase${C.faseDe(s.ram)}`);
    s.id = sherex.id;
    s.fase = "ativo";
    salvar();
  }
  const ias = { claude: p.dimension.getEntities({ type: `${NS}claude` }), grok: p.dimension.getEntities({ type: `${NS}grok` }) };
  for (const m of [sherex, ...ias.claude, ...ias.grok]) if (distancia(m, p) > C.LONGE) aproximar(m, p, 6);

  const juntas = ias.claude.length > 0 && ias.grok.length > 0;
  if (juntas !== (s.fase === "lutando")) {
    s.fase = juntas ? "lutando" : "ativo";
    sherex.triggerEvent(NS + (juntas ? "lutando" : "protegido"));
    if (juntas) {
      fala("grok", "Achei o processo escondido. É o Sherex!");
      fala("claude", "Permissão concedida. Desinstalando!");
      titulo("§5SHEREX", "§fClaude e Grok contra os 28 GB", "mob.warden.roar");
    } else {
      sherex.getComponent("minecraft:health")?.resetToMaxValue();
      world.sendMessage("§cA desinstalação parou! O Sherex precisa do Claude e do Grok juntos para ser removido.");
    }
  }

  if (s.fase === "ativo") comer(sherex);
  if (s.t % C.PRINT_A_CADA === 0) tirarPrint(sherex, p);
  if (s.fase === "ativo" && s.ram >= C.RAM_TOTAL && s.t % C.TRAVA_A_CADA === 0) cenaDaTrava();

  const vida = sherex.getComponent("minecraft:health");
  const cor = s.ram > 20 ? "§c" : s.ram > 10 ? "§e" : "§a";
  barra(s.fase === "lutando" && vida
    ? `§dDesinstalando o Sherex: ${Math.floor((1 - vida.currentValue / vida.effectiveMax) * 100)}%`
    : `§5Sherex§f  RAM: ${cor}${s.ram.toFixed(1)}§f/28 GB  Prints: §b${s.prints}`);
}

const barra = (/** @type {string} */ texto) => {
  for (const p of world.getAllPlayers()) p.onScreenDisplay.setActionBar(texto);
};

function carregado(/** @type {Player} */ p) {
  try {
    return p.dimension.getBlock(p.location) !== undefined;
  } catch {
    return false; // acima ou abaixo do limite do mundo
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
    if (s.t >= C.INSTALACAO) {
      Object.assign(s, { fase: "ativo", t: 0 });
      titulo("§5SHAREX INSTALADO", "§fEspera... QUEM INSTALOU?!", "mob.warden.roar");
      world.sendMessage("§e[Objetivo]§r O Sherex está comendo o seu mundo! Junte os §bPrints§r que ele deixa cair e faça o §6Chip do Claude§r e o §fChip do Grok§r na bancada.");
      world.sendMessage("§e[Receita]§r Prints nos 4 cantos, redstone no meio e, nos outros 4 espaços, cobre (Claude) ou ferro (Grok).");
    }
  } else if (s.fase !== "esperando") ativo(p);
  if (s.t % 5 === 0) salvar();
}, 20);

world.afterEvents.worldLoad.subscribe(() => {
  const salvo = world.getDynamicProperty(CHAVE);
  if (typeof salvo === "string") s = JSON.parse(salvo);
  pronto = true;
});

// Fabricou, usou: a IA aparece.
world.afterEvents.itemUse.subscribe(({ source, itemStack }) => {
  const nome = itemStack.typeId === `${NS}chip_claude` ? "claude" : itemStack.typeId === `${NS}chip_grok` ? "grok" : undefined;
  if (!nome) return;
  if (source.dimension.id !== "minecraft:overworld") return source.sendMessage("§cUse o chip no mundo normal: é lá que o Sherex está.");
  if (source.getGameMode() !== "Creative")
    source.getComponent("minecraft:equippable")?.setEquipment(EquipmentSlot.Mainhand, undefined);
  invocar(nome, source, 3);
  const outra = nome === "claude" ? "grok" : "claude";
  if (source.dimension.getEntities({ type: NS + outra }).length) return; // as falas da luta vêm em seguida
  fala(nome, nome === "claude"
    ? "Cheguei! Só que ele diz que é \"processo do sistema\". Preciso do Grok para achar onde ele se esconde."
    : "Cheguei, chefe. Já sei quem é o culpado, mas quem tem permissão para apagar é o Claude. Faz ele aí.");
});

world.afterEvents.entityHitEntity.subscribe(({ damagingEntity, hitEntity }) => {
  if (!(damagingEntity instanceof Player) || !hitEntity.isValid) return;
  if (hitEntity.typeId === `${NS}claude`) fala("claude", sortear(C.FALAS.claude));
  else if (hitEntity.typeId === `${NS}grok`) fala("grok", sortear(C.FALAS.grok));
  else if (hitEntity.typeId === `${NS}sherex` && s.fase === "ativo")
    damagingEntity.onScreenDisplay.setActionBar("§cAcesso negado! Só o Claude e o Grok juntos conseguem desinstalar.");
});

world.afterEvents.entityDie.subscribe(({ deadEntity }) => {
  const { typeId, id, dimension, location } = deadEntity;
  // A IA derrubada devolve o chip, para ninguém ficar sem como terminar.
  if (typeId === `${NS}claude` || typeId === `${NS}grok`) {
    const nome = typeId === `${NS}claude` ? "claude" : "grok";
    dimension.spawnItem(new ItemStack(`${NS}chip_${nome}`), location);
    fala(nome, "Limite do plano atingido... pega o meu chip e me liga de novo!");
  }
  if (id !== s.id) return;
  s = { fase: "desinstalado", t: 0, ram: s.ram, prints: s.prints };
  salvar();
  titulo("§aSHEREX DESINSTALADO", `§f${s.ram.toFixed(1)} GB liberados`, "random.levelup");
  dimension.spawnItem(new ItemStack(`${NS}print`, 16), location);
  system.runTimeout(() => fala("claude", "Pronto! Para não acontecer de novo, instalei o Sherex 2."), 100);
  system.runTimeout(() => fala("grok", "..."), 140);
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
