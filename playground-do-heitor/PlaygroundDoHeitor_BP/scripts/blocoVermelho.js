// Bloco de Comando Vermelho.
//
// - Clique com o botão direito (no criativo) para dar um NOME e até 5 comandos.
// - No chat, digite /ativar <nome> e todos os blocos com esse nome rodam
//   seus comandos, a partir da posição do bloco (como um bloco de comando).
// - /blocos lista todos os Blocos de Comando Vermelhos do mundo.
import {
  world,
  system,
  GameMode,
  Player,
  CommandPermissionLevel,
  CustomCommandParamType,
  CustomCommandStatus,
} from "@minecraft/server";
import { ModalFormData } from "@minecraft/server-ui";

const BLOCO_ID = "phd:bloco_comando_vermelho";
const PREFIXO = "phd:bv|";
const MAX_COMANDOS = 5;

// ---------- dados salvos no mundo (um registro por bloco) ----------

function chave(dimensaoId, { x, y, z }) {
  return `${PREFIXO}${dimensaoId}|${x}|${y}|${z}`;
}

function ler(k) {
  const bruto = world.getDynamicProperty(k);
  if (typeof bruto !== "string") return undefined;
  try {
    return JSON.parse(bruto);
  } catch {
    return undefined;
  }
}

function todosOsBlocos() {
  return world
    .getDynamicPropertyIds()
    .filter((id) => id.startsWith(PREFIXO))
    .map((id) => ({ chave: id, dados: ler(id) }))
    .filter((e) => e.dados);
}

function apagar(dimensaoId, local) {
  const k = chave(dimensaoId, local);
  const dados = ler(k);
  world.setDynamicProperty(k, undefined);
  return dados;
}

// ---------- tela de configuração ----------

async function abrirConfiguracao(player, block) {
  if (player.getGameMode() !== GameMode.Creative) {
    player.sendMessage("§cSó dá para configurar o Bloco de Comando Vermelho no modo criativo.");
    return;
  }

  const dimensao = block.dimension;
  const local = { x: block.location.x, y: block.location.y, z: block.location.z };
  const k = chave(dimensao.id, local);
  const atual = ler(k) ?? { nome: "", comandos: [] };

  const form = new ModalFormData()
    .title("§4Bloco de Comando Vermelho")
    .textField("§lNome do bloco§r\n§7Depois é só digitar no chat: §e/ativar <nome>", "ex: porta1", {
      defaultValue: atual.nome,
    });
  for (let i = 0; i < MAX_COMANDOS; i++) {
    form.textField(`Comando ${i + 1}`, i === 0 ? "ex: say Olá, playground!" : "(opcional)", {
      defaultValue: atual.comandos[i] ?? "",
    });
  }
  form.submitButton("Salvar");

  const resposta = await form.show(player);
  if (resposta.canceled || !resposta.formValues) return;

  const [nomeBruto, ...comandosBrutos] = resposta.formValues;
  const nome = String(nomeBruto).trim();
  const comandos = comandosBrutos.map((c) => String(c).trim().replace(/^\//, "")).filter(Boolean);

  if (!nome) {
    player.sendMessage("§cO bloco precisa de um nome.");
    return;
  }
  if (/\s/.test(nome)) {
    player.sendMessage("§cO nome não pode ter espaços. Use, por exemplo, §eporta_secreta§c.");
    return;
  }

  // O bloco pode ter sido quebrado enquanto a tela estava aberta.
  if (dimensao.getBlock(local)?.typeId !== BLOCO_ID) return;

  world.setDynamicProperty(k, JSON.stringify({ nome, comandos, dim: dimensao.id, ...local }));
  player.sendMessage(
    `§aBloco §f"${nome}"§a salvo com ${comandos.length} comando(s). Para ativar, digite §e/ativar ${nome}`
  );
}

// ---------- ativação ----------

function ativarPorNome(nome) {
  const alvo = nome.trim().toLowerCase();
  const resultado = { blocos: 0, comandos: 0, erros: [] };

  for (const { chave: k, dados } of todosOsBlocos()) {
    if (dados.nome.toLowerCase() !== alvo) continue;

    const dimensao = world.getDimension(dados.dim);
    let bloco;
    try {
      bloco = dimensao.getBlock(dados); // undefined se o chunk não estiver carregado
    } catch {
      bloco = undefined;
    }

    // Bloco foi removido sem a gente ver (ex.: /fill): apaga o registro.
    if (bloco && bloco.typeId !== BLOCO_ID) {
      world.setDynamicProperty(k, undefined);
      continue;
    }

    resultado.blocos++;
    const centro = `${dados.x + 0.5} ${dados.y + 0.5} ${dados.z + 0.5}`;
    for (const cmd of dados.comandos) {
      try {
        dimensao.runCommand(`execute positioned ${centro} run ${cmd}`);
        resultado.comandos++;
      } catch (e) {
        resultado.erros.push(`/${cmd} → ${e?.message ?? e}`);
      }
    }

    if (bloco) {
      try {
        dimensao.spawnParticle("minecraft:villager_happy", { x: dados.x + 0.5, y: dados.y + 1.2, z: dados.z + 0.5 });
        dimensao.playSound("random.click", bloco.center());
      } catch {
        // efeito é só enfeite
      }
    }
  }

  return resultado;
}

// ---------- registro de eventos e comandos ----------

export function iniciarBlocoVermelho() {
  // O bloco e os comandos são registrados separadamente: se um falhar, o outro continua.
  system.beforeEvents.startup.subscribe(({ blockComponentRegistry }) => {
    blockComponentRegistry.registerCustomComponent("phd:bloco_vermelho", {
      onPlayerInteract({ player, block }) {
        if (player) system.run(() => abrirConfiguracao(player, block));
      },
    });
  });

  system.beforeEvents.startup.subscribe(({ customCommandRegistry }) => {
    customCommandRegistry.registerCommand(
      {
        name: "phd:ativar",
        description: "Ativa os Blocos de Comando Vermelhos com esse nome",
        permissionLevel: CommandPermissionLevel.GameDirectors,
        mandatoryParameters: [{ name: "nome", type: CustomCommandParamType.String }],
      },
      (origem, nome) => {
        // Comandos personalizados rodam em modo "só leitura"; a ação vai para o próximo tick.
        system.run(() => {
          const r = ativarPorNome(nome);
          const quem = origem.sourceEntity;
          if (!(quem instanceof Player)) return;

          if (r.blocos === 0) {
            quem.sendMessage(`§cNenhum Bloco de Comando Vermelho se chama §f"${nome}"§c. Use §e/blocos§c para ver a lista.`);
          } else {
            quem.sendMessage(`§a"${nome}" ativado: ${r.blocos} bloco(s), ${r.comandos} comando(s).`);
          }
          for (const erro of r.erros) quem.sendMessage(`§cErro: ${erro}`);
        });
        return { status: CustomCommandStatus.Success };
      }
    );

    customCommandRegistry.registerCommand(
      {
        name: "phd:blocos",
        description: "Lista os Blocos de Comando Vermelhos do mundo",
        permissionLevel: CommandPermissionLevel.GameDirectors,
      },
      (origem) => {
        system.run(() => {
          const quem = origem.sourceEntity;
          if (!(quem instanceof Player)) return;
          const lista = todosOsBlocos();
          if (lista.length === 0) {
            quem.sendMessage("§7Nenhum Bloco de Comando Vermelho configurado ainda.");
            return;
          }
          quem.sendMessage(`§4Blocos de Comando Vermelhos (${lista.length}):`);
          for (const { dados: d } of lista) {
            const dim = d.dim.replace("minecraft:", "");
            quem.sendMessage(`§e${d.nome}§7 — ${d.comandos.length} comando(s) em ${d.x} ${d.y} ${d.z} (${dim})`);
          }
        });
        return { status: CustomCommandStatus.Success };
      }
    );
  });

  world.afterEvents.playerPlaceBlock.subscribe(
    ({ player }) => {
      player.onScreenDisplay.setActionBar("§cClique com o botão direito no bloco para dar um nome e comandos");
    },
    { blockTypes: [BLOCO_ID] }
  );

  world.afterEvents.playerBreakBlock.subscribe(
    ({ player, block, dimension }) => {
      const dados = apagar(dimension.id, block.location);
      if (dados) player.sendMessage(`§7Bloco §f"${dados.nome}"§7 removido.`);
    },
    { blockTypes: [BLOCO_ID] }
  );
}
