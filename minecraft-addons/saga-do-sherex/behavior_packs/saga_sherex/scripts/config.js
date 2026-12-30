// Ajustes do mod: ritmo, textos e o que o Sherex não come.
/** Segundos de jogo até o ShareX começar a se instalar num mundo novo. */
export const ESPERA = 60;
export const INSTALACAO = 10;
export const RAM_TOTAL = 28;
/** Quanto de RAM (GB) cada coisa comida soma. */
export const GB = { bloco: 0.05, item: 0.2, bicho: 1 };
export const PRINT_A_CADA = 10;
/** Com a RAM cheia, o mundo "trava" de tempos em tempos (segundos). */
export const TRAVA_A_CADA = 60;
export const TRAVADO = 3;
/** Mais longe que isso, o Sherex e as IAs voltam para perto do jogador. */
export const LONGE = 32;

export const BICHOS = ["cow", "pig", "sheep", "chicken", "rabbit"];
/** Além destes, ele nunca come baús nem qualquer bloco que guarde itens. */
export const NAO_COME = new Set(
  ["bedrock", "barrier", "obsidian", "crying_obsidian", "reinforced_deepslate", "portal", "end_portal", "end_portal_frame",
    "end_gateway", "mob_spawner", "trial_spawner", "vault", "command_block", "chain_command_block", "repeating_command_block",
    "structure_block", "jigsaw", "allow", "deny", "border_block", "light_block", "ender_chest"].map((b) => `minecraft:${b}`),
);

// Paródia: as falas foram inventadas para o addon, não são citações.
export const FALAS = {
  claude: ["Você tem toda razão!", "Agora sim está 100% corrigido. Igual às outras 7 vezes.", "Não fui eu que instalei. Eu acho."],
  grok: ["Eu avisei, chefe.", "Olhei os registros. A culpa é do Claude.", "28 GB. VINTE E OITO."],
};
export const faseDe = (/** @type {number} */ ram) => (ram < RAM_TOTAL / 3 ? 1 : ram < (RAM_TOTAL * 2) / 3 ? 2 : 3);
