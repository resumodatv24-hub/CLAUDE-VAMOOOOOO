import { system } from "@minecraft/server";

const ALCANCE = 64;

system.beforeEvents.startup.subscribe(({ itemComponentRegistry }) => {
  itemComponentRegistry.registerCustomComponent("vamo:invocar_raio", {
    onUse: ({ source }) => {
      const alvo = source.getBlockFromViewDirection({ maxDistance: ALCANCE });
      if (!alvo) {
        source.onScreenDisplay.setActionBar(`Mire em um bloco a até ${ALCANCE} blocos`);
        return;
      }
      const { x, y, z } = alvo.block.location;
      source.dimension.spawnEntity("minecraft:lightning_bolt", { x: x + 0.5, y: y + 1, z: z + 0.5 });
    },
  });
});
