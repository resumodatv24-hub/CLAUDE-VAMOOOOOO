// Ajustes do mod: ritmo, textos e o que o Sherex não come.
/** Segundos de jogo até o ShareX começar a se instalar num mundo novo. */
export const ESPERA = 58;
export const INSTALACAO = 10;
export const RAM_TOTAL = 28;
/** Quanto cada Pente de RAM aumenta o total (GB). */
export const PENTE = 8;
/** Quanto de RAM (GB) cada coisa comida soma. */
export const GB = { bloco: 0.03, item: 0.2, bicho: 1 };
/** Com 28 GB livres ou mais, usa o valor calmo; sem nada livre, o furioso. */
export const PRINT_A_CADA = { calmo: 10, furioso: 3 };
export const MORDIDAS = { calmo: 1, furioso: 3 };
/** Vida que cada golpe do jogador tira do Sherex na luta, além do dano da arma. Ele tem 300. */
export const GOLPE = 6;
/** Com a RAM cheia, o mundo "trava" de tempos em tempos (segundos). */
export const TRAVA_A_CADA = 60;
export const TRAVADO = 3;
/** Mais longe que isso (blocos), voltam para perto do jogador. Na luta, o Sherex usa o limite das IAs. */
export const LONGE = { sherex: 100, ia: 32 };

export const BICHOS = ["cow", "pig", "sheep", "chicken", "rabbit"];
/** Além destes, ele nunca come baús nem qualquer bloco que guarde itens. */
export const NAO_COME = new Set(
  ["bedrock", "barrier", "obsidian", "crying_obsidian", "reinforced_deepslate", "portal", "end_portal", "end_portal_frame",
    "end_gateway", "mob_spawner", "trial_spawner", "vault", "command_block", "chain_command_block", "repeating_command_block",
    "structure_block", "jigsaw", "allow", "deny", "border_block", "light_block", "ender_chest"].map((b) => `minecraft:${b}`),
);

export const faseDe = (/** @type {number} */ ram) => (ram < RAM_TOTAL / 3 ? 1 : ram < (RAM_TOTAL * 2) / 3 ? 2 : 3);
/** De 0 (28 GB livres ou mais) a 1 (nada livre). */
export const apertoDe = (/** @type {number} */ livre) => 1 - Math.min(1, Math.max(0, livre / RAM_TOTAL));
export const conforme = (/** @type {{ calmo: number, furioso: number }} */ v, /** @type {number} */ aperto) =>
  Math.round(v.calmo + (v.furioso - v.calmo) * aperto);
