// Coloca os blocos de comando no inventário do criativo.
//
// O Bedrock não deixa um addon mudar a aba do criativo de um bloco vanilla,
// então o addon registra três itens "fantasma" (que aparecem no criativo) e,
// assim que um deles entra no inventário do jogador, troca pelo bloco de
// comando de verdade, com a mesma quantidade.
import { world, system, ItemStack } from "@minecraft/server";

const TROCAS = {
  "phd:bloco_comando": "minecraft:command_block",
  "phd:bloco_comando_cadeia": "minecraft:chain_command_block",
  "phd:bloco_comando_repeticao": "minecraft:repeating_command_block",
};

function trocarNoInventario(player) {
  const inventario = player.getComponent("minecraft:inventory")?.container;
  if (!inventario) return;

  for (let slot = 0; slot < inventario.size; slot++) {
    const item = inventario.getItem(slot);
    const real = item && TROCAS[item.typeId];
    if (!real) continue;

    try {
      inventario.setItem(slot, new ItemStack(real, item.amount));
    } catch {
      // Plano B: usa o /give se a versão do jogo não deixar criar o item.
      inventario.setItem(slot, undefined);
      player.runCommand(`give @s ${real.replace("minecraft:", "")} ${item.amount}`);
    }
  }
}

export function iniciarBlocosDeComando() {
  system.runInterval(() => {
    for (const player of world.getAllPlayers()) trocarNoInventario(player);
  }, 5);
}
