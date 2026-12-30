import { InputPermissionCategory, ItemStack, Player, system, world } from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";
import * as C from "./config.js";
import { apagarCidade, criarCidade } from "./cidade.js";

const NS = "saga_sherex:";
const TAG = "saga_sherex_cena";
const TAG_TRAVADO = "saga_sherex_travado";
const PASSO = 10; // ticks
const PASSOS_POR_S = 20 / PASSO;
const NOMES = { claude: "§6Claude", grok: "§fGrok", rato: "§7Rato", sherex: "§5Sherex" };

/**
 * @typedef {{ donoId: string, fase: "filmando" | "travado" | "chefe" | "fim", prints: number, passo: number,
 *   mobs: Record<string, import("@minecraft/server").Entity>, ratos: import("@minecraft/server").Entity[] }} Cena
 */
/** @type {Cena | undefined} Só uma cena por mundo. Não é salva: ao reabrir o mundo, os mobs da cena são removidos. */
let cena;

const fala = (/** @type {string} */ quem, /** @type {string} */ texto) => world.sendMessage(`§l${quem}:§r ${texto}`);
const sortear = (/** @type {string[]} */ lista) => lista[Math.floor(Math.random() * lista.length)];
const dono = (/** @type {Cena} */ c) => world.getAllPlayers().find((p) => p.id === c.donoId);

/** Executa depois de `s` segundos, só se a mesma cena ainda estiver rolando. */
function depois(/** @type {Cena} */ c, /** @type {number} */ s, /** @type {(p: Player) => void} */ fn) {
  system.runTimeout(() => {
    const p = cena === c ? dono(c) : undefined;
    if (p) fn(p);
  }, s * 20);
}

function titulo(/** @type {string} */ texto, /** @type {string} */ subtitle, segundos = 3) {
  for (const p of world.getAllPlayers())
    p.onScreenDisplay.setTitle(texto, { fadeInDuration: 2, stayDuration: segundos * 20, fadeOutDuration: 10, subtitle });
}

function invocar(/** @type {Player} */ p, /** @type {keyof typeof NOMES} */ nome, distancia = 4, evento = "") {
  const v = p.getViewDirection();
  const h = Math.hypot(v.x, v.z) || 1;
  // Um pouco para o lado, para os mobs não nascerem um dentro do outro.
  const lado = Math.random() * 3 - 1.5;
  const frente = {
    x: p.location.x + (v.x / h) * distancia - (v.z / h) * lado,
    y: p.location.y,
    z: p.location.z + (v.z / h) * distancia + (v.x / h) * lado,
  };
  const mob = p.dimension.spawnEntity(NS + nome, p.location, evento ? { spawnEvent: NS + evento } : undefined);
  mob.addTag(TAG);
  mob.nameTag = NOMES[nome];
  mob.tryTeleport(frente, { checkForBlocks: true }); // com parede na frente, fica ao lado do jogador
  return mob;
}

function travar(/** @type {Player} */ p, /** @type {boolean} */ sim) {
  p.inputPermissions.setPermissionCategory(InputPermissionCategory.Movement, !sim);
  p.inputPermissions.setPermissionCategory(InputPermissionCategory.Camera, !sim);
  if (sim) p.addTag(TAG_TRAVADO);
  else p.removeTag(TAG_TRAVADO);
}

function encerrar(aviso = "") {
  const c = cena;
  cena = undefined;
  for (const p of world.getAllPlayers()) if (p.hasTag(TAG_TRAVADO)) travar(p, false);
  if (c) for (const m of [...Object.values(c.mobs), ...c.ratos]) if (m.isValid) m.remove();
  if (aviso) world.sendMessage(`§e[Saga do Sherex] ${aviso}`);
}

function comecar(/** @type {Player} */ p) {
  encerrar();
  world.setTimeOfDay(13000);
  /** @type {Cena} */
  const c = { donoId: p.id, fase: "filmando", prints: 0, passo: 0, mobs: {}, ratos: [] };
  cena = c;
  c.mobs.claude = invocar(p, "claude");
  c.ratos.push(invocar(p, "rato", 7));
  fala(`§b${p.name}`, "Claude, acha os defeitos do jogo. Trabalha a madrugada inteira, sem parar e sem me fazer pergunta!");
  depois(c, 2, () => fala(NOMES.claude, "Pode deixar! Pode ir dormir tranquilo."));
}

function acordarChefe(/** @type {Cena} */ c, /** @type {Player} */ p) {
  if (c.fase !== "filmando") return;
  c.fase = "travado";
  c.prints = C.PRINTS_TOTAL;
  c.mobs.sherex ??= invocar(p, "sherex", 5, "fase3");
  travar(p, true);
  p.playSound("beacon.deactivate");
  titulo("§cO JOGO TRAVOU", "§f8.000 prints | RAM: 28 GB", C.TRAVADO - 1);
  depois(c, C.TRAVADO, (p) => {
    travar(p, false);
    c.mobs.grok = invocar(p, "grok", 3);
    fala(NOMES.grok, "Chefe, achei o culpado: o Sherex está comendo 28 GB!");
    p.playSound("mob.villager.no");
  });
  depois(c, C.TRAVADO + 3, () => titulo("§5QUEM INSTALOU\n§5O SHEREX?!", "", 3));
  depois(c, C.TRAVADO + 6, () => fala(NOMES.claude, "Eu posso explicar."));
  depois(c, C.TRAVADO + 8, (p) => {
    c.fase = "chefe";
    c.mobs.sherex.triggerEvent(`${NS}chefe`);
    p.dimension.playSound("mob.warden.roar", c.mobs.sherex.location);
    fala(NOMES.grok, "Desinstala ele! Na porrada!");
  });
}

function filmar(/** @type {Cena} */ c, /** @type {Player} */ p) {
  const antes = c.prints;
  c.prints = Math.min(C.PRINTS_TOTAL, Math.ceil((c.passo * C.PRINTS_TOTAL) / (C.DURACAO * PASSOS_POR_S)));
  for (const [n, texto] of C.FALAS_PRINTS) if (antes < n && c.prints >= n) fala(NOMES.claude, texto);
  if (antes < C.FALAS_PRINTS[0][0] && c.prints >= C.FALAS_PRINTS[0][0]) c.mobs.sherex = invocar(p, "sherex", 5, "fase1");
  else if (C.faseDe(antes) !== C.faseDe(c.prints)) {
    c.mobs.sherex.triggerEvent(`${NS}fase${C.faseDe(c.prints)}`);
    p.dimension.playSound("random.burp", c.mobs.sherex.location);
  }
  // Um clarão por segundo no máximo: pisca-pisca rápido faz mal a quem é sensível à luz.
  if (c.passo % PASSOS_POR_S === 0) flash(p, c.mobs.claude);
  if (c.prints >= C.PRINTS_TOTAL) acordarChefe(c, p);
}

function flash(/** @type {Player} */ p, /** @type {import("@minecraft/server").Entity} */ mob) {
  const { x, y, z } = mob.location;
  p.dimension.playSound("camera.take_picture", mob.location);
  p.dimension.spawnParticle("minecraft:camera_shoot_explosion", { x, y: y + 1.5, z });
}

function lutar(/** @type {Cena} */ c, /** @type {Player} */ p) {
  if (c.passo % (8 * PASSOS_POR_S) !== 0) return;
  const { sherex } = c.mobs;
  flash(p, sherex);
  for (const alvo of p.dimension.getPlayers({ location: sherex.location, maxDistance: 12 })) {
    alvo.addEffect("slowness", 40, { amplifier: 2 });
    alvo.sendMessage("§5*PRINT!*§r O Sherex tirou print de você. Lentidão!");
  }
  if (c.ratos.length < C.MAX_RATOS) c.ratos.push(invocar(p, "rato", 5));
}

function painel(/** @type {Cena} */ c) {
  const vida = c.fase === "chefe" ? c.mobs.sherex.getComponent("minecraft:health") : undefined;
  const ram = vida ? (vida.currentValue / vida.effectiveMax) * C.RAM_TOTAL : C.ramDe(c.prints);
  const cor = ram > 20 ? "§c" : ram > 10 ? "§e" : "§a";
  for (const p of world.getAllPlayers())
    p.onScreenDisplay.setActionBar(`§fPrints: §b${C.milhar(c.prints)}§f/8.000   RAM: ${cor}${ram.toFixed(1)}§f/28 GB`);
}

system.runInterval(() => {
  const c = cena;
  if (!c || c.fase === "fim") return;
  const p = dono(c);
  if (!p) return encerrar("A cena parou: quem estava gravando saiu do mundo.");
  const mobs = [...Object.values(c.mobs), ...c.ratos];
  if (mobs.some((m) => !m.isValid || m.dimension.id !== p.dimension.id))
    return encerrar("A cena parou: os personagens ficaram para trás. Comece de novo pelo Notebook.");
  c.passo++;
  for (const m of mobs) {
    const d = Math.hypot(m.location.x - p.location.x, m.location.y - p.location.y, m.location.z - p.location.z);
    if (d > 24) m.teleport(p.location);
  }
  if (c.fase === "filmando") filmar(c, p);
  else if (c.fase === "chefe") lutar(c, p);
  painel(c);
}, PASSO);

world.afterEvents.entityDie.subscribe(({ deadEntity }) => {
  const c = cena;
  if (!c || c.fase !== "chefe" || deadEntity.id !== c.mobs.sherex.id) return;
  c.fase = "fim";
  const { dimension, location } = deadEntity;
  dimension.playSound("random.levelup", location);
  dimension.spawnItem(new ItemStack(`${NS}print_do_rato`, 16), location);
  world.setTimeOfDay(1000);
  titulo("§aSHEREX DESINSTALADO", "§f28 GB liberados", 4);
  depois(c, 5, () => fala(NOMES.claude, "Você tem toda razão! Desculpa pela confusão."));
  depois(c, 9, () => fala(NOMES.claude, "Para não acontecer de novo, instalei o Sherex 2."));
  depois(c, 11, () => fala(NOMES.grok, "..."));
  depois(c, 16, () => encerrar("Fim da cena. Use o Notebook para gravar de novo."));
});

function limpar() {
  encerrar();
  for (const d of ["overworld", "nether", "the_end"])
    for (const m of world.getDimension(d).getEntities({ families: ["saga_sherex"] })) m.remove();
  world.sendMessage("§e[Saga do Sherex] Personagens removidos.");
}

/** @type {[string, (p: Player) => void][]} */
const MENU = [
  ["Começar a madrugada de prints", comecar],
  ["Pular para os 28 GB", (p) => {
    if (cena?.fase !== "filmando") comecar(p);
    if (cena) acordarChefe(cena, dono(cena) ?? p);
  }],
  ["Construir a cidade", criarCidade],
  ["\"Claude, otimiza o mapa\"", (p) => apagarCidade(p, (t) => fala(NOMES.claude, t), (t) => fala(`§b${p.name}`, t))],
  ["Remover os personagens", limpar],
];

world.afterEvents.itemUse.subscribe(async ({ source, itemStack }) => {
  if (itemStack.typeId !== `${NS}notebook`) return;
  const menu = new ActionFormData().title("Notebook da Saga").body("Escolha a cena para gravar:");
  for (const [texto] of MENU) menu.button(texto);
  const { selection } = await menu.show(source);
  if (selection !== undefined && source.isValid) MENU[selection][1](source);
});

world.afterEvents.entityHitEntity.subscribe(({ damagingEntity, hitEntity }) => {
  if (!(damagingEntity instanceof Player) || !hitEntity.isValid) return;
  if (hitEntity.typeId === `${NS}claude`) fala(NOMES.claude, sortear(C.FALAS_CLAUDE));
  else if (hitEntity.typeId === `${NS}grok`) fala(NOMES.grok, sortear(C.FALAS_GROK));
});

// Quem saiu do mundo com o jogo "travado" volta destravado.
world.afterEvents.playerSpawn.subscribe(({ player, initialSpawn }) => {
  if (initialSpawn && player.hasTag(TAG_TRAVADO)) travar(player, false);
});

// Sobras de uma cena interrompida somem quando o lugar carrega de novo.
world.afterEvents.entityLoad.subscribe(({ entity }) => {
  if (!entity.isValid || !entity.hasTag(TAG)) return;
  const daCena = cena && [...Object.values(cena.mobs), ...cena.ratos].some((m) => m.id === entity.id);
  if (!daCena) entity.remove();
});
