import { CommandPermissionLevel, CustomCommandStatus, Difficulty, GameMode, Player, TimeOfDay, WeatherType, system, world } from "@minecraft/server";
import { FormCancelationReason, ModalFormData } from "@minecraft/server-ui";

const MODES = [[GameMode.Survival, "Sobrevivência"], [GameMode.Creative, "Criativo"], [GameMode.Adventure, "Aventura"], [GameMode.Spectator, "Espectador"]];
const DIFFICULTIES = [[Difficulty.Peaceful, "Pacífico"], [Difficulty.Easy, "Fácil"], [Difficulty.Normal, "Normal"], [Difficulty.Hard, "Difícil"]];
const TIMES = [[undefined, "Não mudar"], [TimeOfDay.Day, "Dia"], [TimeOfDay.Noon, "Meio-dia"], [TimeOfDay.Sunset, "Pôr do sol"], [TimeOfDay.Night, "Noite"], [TimeOfDay.Midnight, "Meia-noite"]];
const WEATHERS = [[undefined, "Não mudar"], [WeatherType.Clear, "Limpo"], [WeatherType.Rain, "Chuva"], [WeatherType.Thunder, "Tempestade"]];

/** @type {[string, [keyof import("@minecraft/server").GameRules, string][]][]} */
const RULES = [
  ["Mundo", [
    ["showCoordinates", "Mostrar coordenadas"],
    ["showDaysPlayed", "Mostrar dias jogados"],
    ["doDayLightCycle", "Ciclo de dia e noite"],
    ["doWeatherCycle", "Ciclo do clima"],
    ["doFireTick", "Fogo se espalha"],
    ["tntExplodes", "TNT explode"],
    ["respawnBlocksExplode", "Camas e âncoras explodem"],
  ]],
  ["Jogadores", [
    ["keepInventory", "Manter inventário ao morrer"],
    ["naturalRegeneration", "Regeneração natural"],
    ["doImmediateRespawn", "Renascer na hora"],
    ["pvp", "Fogo amigo (PvP)"],
    ["fallDamage", "Dano de queda"],
    ["fireDamage", "Dano de fogo"],
    ["drowningDamage", "Dano de afogamento"],
    ["freezeDamage", "Dano de congelamento"],
    ["showDeathMessages", "Mensagens de morte"],
  ]],
  ["Criaturas e itens", [
    ["doMobSpawning", "Gerar criaturas"],
    ["mobGriefing", "Criaturas quebram blocos"],
    ["doInsomnia", "Phantoms (insônia)"],
    ["doMobLoot", "Criaturas soltam itens"],
    ["doTileDrops", "Blocos soltam itens"],
    ["doEntityDrops", "Entidades soltam itens"],
  ]],
];

const isOperator = (player) => player.commandPermissionLevel >= CommandPermissionLevel.GameDirectors;

async function openMenu(player) {
  const form = new ModalFormData().title("Configurações do mundo").submitButton("Aplicar");
  const fields = [];
  const dropdown = (label, options, current, apply) => {
    const index = Math.max(0, options.findIndex(([value]) => value === current));
    form.dropdown(label, options.map(([, name]) => name), { defaultValueIndex: index });
    fields.push({ shown: index, apply: (i) => apply(options[i][0]) });
  };

  form.header("Geral");
  dropdown("Seu modo de jogo", MODES, player.getGameMode(), (mode) => player.setGameMode(mode));
  dropdown("Dificuldade", DIFFICULTIES, world.getDifficulty(), (difficulty) => world.setDifficulty(difficulty));
  dropdown("Horário", TIMES, undefined, (time) => world.setTimeOfDay(time));
  dropdown("Clima", WEATHERS, undefined, (weather) => world.getDimension("overworld").setWeather(weather));
  for (const [section, rules] of RULES) {
    form.header(section);
    for (const [rule, label] of rules) {
      const shown = world.gameRules[rule];
      form.toggle(label, { defaultValue: shown });
      fields.push({ shown, apply: (value) => { world.gameRules[rule] = value; } });
    }
  }

  let response = await form.show(player);
  // O chat ainda está fechando logo depois do comando; tenta de novo por até 5 s.
  for (let i = 0; i < 20 && response.cancelationReason === FormCancelationReason.UserBusy; i++) {
    await system.waitTicks(5);
    response = await form.show(player);
  }
  if (response.canceled || !isOperator(player)) return;

  // Os títulos podem ocupar posição (vazia) em formValues, dependendo da versão do jogo.
  const values = response.formValues.filter((value) => value !== undefined && value !== null);
  let changed = 0;
  fields.forEach(({ shown, apply }, i) => {
    if (values[i] === shown) return;
    apply(values[i]);
    changed++;
  });
  player.sendMessage(changed ? `§aConfigurações alteradas: ${changed}` : "§7Nada foi alterado.");
}

system.beforeEvents.startup.subscribe(({ customCommandRegistry }) => {
  customCommandRegistry.registerCommand({
    name: "orelite:menu",
    description: "Abre as configurações do mundo (Ore UI Lite)",
    permissionLevel: CommandPermissionLevel.GameDirectors,
    cheatsRequired: false,
  }, ({ sourceEntity }) => {
    if (!(sourceEntity instanceof Player)) return { status: CustomCommandStatus.Failure, message: "Só jogadores podem abrir o menu." };
    system.run(() => openMenu(sourceEntity).catch((error) => console.warn(`[Ore UI Lite] ${error}`)));
    return { status: CustomCommandStatus.Success };
  });
});
