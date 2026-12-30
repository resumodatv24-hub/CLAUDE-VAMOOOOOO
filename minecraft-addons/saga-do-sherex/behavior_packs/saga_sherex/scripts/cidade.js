import { BlockVolume, system, world } from "@minecraft/server";
import { CIDADE, JANELA, LADO_PREDIO, PREDIOS } from "./config.js";

const CHAVE = "saga_sherex:cidade";
let ocupado = false;

const avisar = (/** @type {import("@minecraft/server").Player} */ p, /** @type {string} */ t) => p.sendMessage(`§e[Saga do Sherex] ${t}`);
const somar = (/** @type {import("@minecraft/server").Vector3} */ a, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ z) =>
  ({ x: a.x + x, y: a.y + y, z: a.z + z });
const caixa = (/** @type {import("@minecraft/server").Vector3} */ o, /** @type {typeof PREDIOS[number]} */ b) =>
  new BlockVolume(somar(o, b.x, 0, b.z), somar(o, b.x + LADO_PREDIO - 1, b.altura - 1, b.z + LADO_PREDIO - 1));

/** Chama `fn` uma vez por prédio, com intervalo, e para se der erro (ex.: lugar descarregado). */
function porPredio(/** @type {number} */ ticks, /** @type {(b: typeof PREDIOS[number], i: number) => void} */ fn, /** @type {(erro?: unknown) => void} */ fim) {
  ocupado = true;
  let i = 0;
  const id = system.runInterval(() => {
    let erro;
    try {
      fn(PREDIOS[i], i);
    } catch (e) {
      erro = e;
    }
    if (!erro && ++i < PREDIOS.length) return;
    system.clearRun(id);
    ocupado = false;
    fim(erro);
  }, ticks);
}

/** @returns {{ dim: string, o: import("@minecraft/server").Vector3 } | undefined} */
function salva() {
  const s = world.getDynamicProperty(CHAVE);
  return typeof s === "string" ? JSON.parse(s) : undefined;
}

export function criarCidade(/** @type {import("@minecraft/server").Player} */ p) {
  if (ocupado) return avisar(p, "Calma, a obra ainda não terminou.");
  if (salva()) return avisar(p, "Já existe uma cidade. Peça para o Claude otimizar o mapa antes de fazer outra.");
  const v = p.getViewDirection();
  const emX = Math.abs(v.x) > Math.abs(v.z);
  const base = { x: Math.floor(p.location.x), y: Math.floor(p.location.y), z: Math.floor(p.location.z) };
  // A cidade fica centralizada a 8 blocos de distância, para onde o jogador olha.
  const longe = (/** @type {number} */ sinal, /** @type {number} */ tam) => (sinal > 0 ? 8 : -8 - tam + 1);
  const o = emX
    ? somar(base, longe(v.x, CIDADE.x), 0, -Math.floor(CIDADE.z / 2))
    : somar(base, -Math.floor(CIDADE.x / 2), 0, longe(v.z, CIDADE.z));
  const dim = p.dimension;
  try {
    const area = new BlockVolume(o, somar(o, CIDADE.x - 1, CIDADE.y - 1, CIDADE.z - 1));
    // Só constrói onde não há nada, então apagar a cidade nunca apaga construção do jogador.
    if (dim.containsBlock(area, { excludeTypes: ["minecraft:air"] }))
      return avisar(p, "Precisa de um lugar vazio e plano de 29x21 na sua frente (um mundo Plano é o ideal).");
  } catch {
    return avisar(p, "Aqui não dá: a área está fora do mundo ou ainda não carregou.");
  }
  world.setDynamicProperty(CHAVE, JSON.stringify({ dim: dim.id, o }));
  porPredio(5, (b) => {
    dim.fillBlocks(caixa(o, b), b.bloco);
    for (let y = 1; y < b.altura - 1; y += 2)
      dim.fillBlocks(new BlockVolume(somar(o, b.x, y, b.z), somar(o, b.x + LADO_PREDIO - 1, y, b.z + LADO_PREDIO - 1)), JANELA);
    dim.playSound("random.anvil_land", somar(o, b.x, 0, b.z), { volume: 0.4 });
  }, (erro) => avisar(p, erro ? "A obra parou: fique perto. Peça para otimizar o mapa e construa de novo." : "Cidade pronta! Agora peça para o Claude otimizar o mapa."));
}

export function apagarCidade(
  /** @type {import("@minecraft/server").Player} */ p,
  /** @type {(t: string) => void} */ claude,
  /** @type {(t: string) => void} */ jogador,
) {
  if (ocupado) return avisar(p, "Calma, a obra ainda não terminou.");
  const cidade = salva();
  if (!cidade) return avisar(p, "Ainda não há cidade. Use \"Construir a cidade\" primeiro.");
  const dim = world.getDimension(cidade.dim);
  jogador("Claude, remove só os 10 itens mais pesados do mapa.");
  claude("Pode deixar! Removendo os 10 itens mais pesados.");
  porPredio(15, (b, i) => {
    dim.fillBlocks(caixa(cidade.o, b), "minecraft:air", { blockFilter: { includeTypes: [b.bloco, JANELA] } });
    const meio = somar(cidade.o, b.x + 2, 2, b.z + 2);
    dim.spawnParticle("minecraft:huge_explosion_emitter", meio);
    dim.playSound("random.explode", meio, { volume: 0.6 });
    claude(`Item ${i + 1} de 10 removido.${i >= 10 ? " Já que eu estava aqui..." : ""}`);
  }, (erro) => {
    if (erro) return avisar(p, "Não terminei: chegue perto da cidade e peça de novo.");
    world.setDynamicProperty(CHAVE, undefined);
    claude("Pronto! O mapa ficou 100% mais leve.");
    system.runTimeout(() => jogador("CADÊ A MINHA CIDADE?!"), 40);
  });
}
