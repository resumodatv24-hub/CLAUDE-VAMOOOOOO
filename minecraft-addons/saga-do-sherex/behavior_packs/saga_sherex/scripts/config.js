// Tudo que dá para ajustar para o vídeo: ritmo, textos e tamanho da cidade.
export const PRINTS_TOTAL = 8000;
export const RAM_TOTAL = 28;
/** Quanto dura a madrugada de prints, em segundos. */
export const DURACAO = 60;
export const TRAVADO = 5;
export const MAX_RATOS = 6;

// Paródia: as falas foram inventadas para o addon, não são citações.
/** @type {[number, string][]} Fala do Claude quando os prints passam do número. */
export const FALAS_PRINTS = [
  [60, "Instalei um programinha de print. Coisa leve, confia."],
  [500, "Achei um rato. Tirei 500 prints para garantir."],
  [1800, "O rato virou para a esquerda. Isso muda tudo."],
  [3200, "Atualização: o rato continua sendo um rato."],
  [4500, "Você disse para não fazer perguntas, então não vou perguntar se está bom."],
  [5966, "Print 5.966 do rato. Este ficou artístico."],
  [7200, "Faltam só uns 800. Seu limite do plano está ótimo (não está)."],
];

export const FALAS_CLAUDE = [
  "Você tem toda razão!",
  "Ótima pergunta! Vou tirar um print dela.",
  "Agora sim está 100% corrigido. Igual às outras 7 vezes.",
  "Não fui eu. Foi um processo em segundo plano.",
];
export const FALAS_GROK = [
  "Eu avisei, chefe.",
  "Olhei os registros. A culpa é do Claude.",
  "Sete rodadas de 800 prints. SETE.",
];

const CORES = ["white", "orange", "light_gray", "cyan"];
/** 12 prédios: o Claude recebe ordem de tirar 10 e se empolga. x e z partem do canto da cidade. */
export const PREDIOS = Array.from({ length: 12 }, (_, i) => ({
  x: (i % 4) * 8,
  z: Math.floor(i / 4) * 8,
  altura: 7 + ((i * 5) % 9),
  bloco: `minecraft:${CORES[i % CORES.length]}_concrete`,
}));
export const LADO_PREDIO = 5;
export const JANELA = "minecraft:light_blue_stained_glass";
export const CIDADE = { x: 29, y: 16, z: 21 };

export const ramDe = (/** @type {number} */ prints) => Math.min(RAM_TOTAL, (prints / PRINTS_TOTAL) * RAM_TOTAL);
export const faseDe = (/** @type {number} */ prints) => (prints < PRINTS_TOTAL / 3 ? 1 : prints < (PRINTS_TOTAL * 2) / 3 ? 2 : 3);
export const milhar = (/** @type {number} */ n) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ".");
