// Transforma os desenhos .sculta em modelos de cubos do Minecraft: npm run modelos
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { evalPipe, exportMesh } from "sculta-3d";
import { TEXTURAS } from "./texturas.mjs";

const GRADE = 32; // o Sculta sempre divide o lado maior em 32 voxels
const PIXELS = 16; // cada voxel é um bloco, com a textura inteira em cada face
const JUNTAR = 4; // até 4 blocos iguais viram um cubo só: menos peso no celular
const COLUNAS = 8;
const GRAMA = { up: "gramaTopo", down: "terra", lado: "gramaLado" };
// pecas: peça do desenho -> textura. Peça em "pinta" só troca a textura de blocos que já existem.
// bloco: tamanho do voxel em blocos do jogo. baixo: altura em que a grade começa. andares: quantos giram juntos.
const MODELOS = {
  meteoro: { pecas: { pedra: "pedraEscura", magma: "magma" }, pinta: ["magma"], baixo: -16, brilha: true, animacao: "rolar" },
  tornado: { pecas: { escura: "ventoEscuro", clara: "ventoClaro", terra: "terra", tabua: "tabua", folha: "folha" }, bloco: 2, andares: 2, animacao: "girar" },
  onda: { pecas: { agua: "agua", clara: "aguaClara", crista: "espuma", pe: "espuma" }, pinta: ["clara"], animacao: "balancar" },
  nuvem: { pecas: { escura: "nuvemEscura", media: "nuvemMedia", clara: "nuvemClara", faisca: "faisca" }, pinta: ["faisca"], bloco: 2, animacao: "flutuar" },
  rocha: { pecas: { terra: "terra", grama: GRAMA, pedra: "pedra", cascalho: "cascalho" }, pinta: ["cascalho"], baixo: -2, animacao: "brotar" },
  gelo: { pecas: { gelo: "gelo", azul: "geloAzul" }, pinta: ["azul"], baixo: -16, animacao: "rolar" },
  nevasca: { pecas: { neve: "neve", sombra: "neveSombra", gelo: "gelo" }, pinta: ["sombra"], bloco: 2, baixo: -4, animacao: "flutuar" },
  areia: { pecas: { areia: "areia", escura: "areiaEscura", solta: "areia" }, pinta: ["escura"], baixo: -1, animacao: "balancar" },
  fogo: { pecas: { vermelho: "fogoVermelho", laranja: "fogoLaranja", amarelo: "fogoAmarelo" }, andares: 2, brilha: true, animacao: "girar" },
  pedregulho: { pecas: { cascalho: "cascalho", pedra: "pedra", terra: "terra", musgo: "musgo" }, pinta: ["pedra", "terra", "musgo"], baixo: -16, animacao: "descer" },
  torrao: { pecas: { terra: "terra", grama: GRAMA, pedra: "pedra" }, baixo: -16, animacao: "tombar" },
};
const aqui = new URL(".", import.meta.url);
const RP = new URL("../desastres-naturais/resource_packs/desastres_naturais_rp/", aqui);
const BP = new URL("../desastres-naturais/behavior_packs/desastres_naturais_bp/", aqui);
const salvar = (url, dados) => { mkdirSync(new URL(".", url), { recursive: true }); writeFileSync(url, dados); };
const salvarJson = (url, dados) => salvar(url, `${JSON.stringify(dados, null, 2)}\n`);

// Cada peça sai sozinha: onde duas se sobrepõem, o voxelizador do Sculta abriria um buraco.
// Os dois cubinhos nos cantos fixam a grade, para as peças ficarem alinhadas.
async function lerPeca(codigo, peca, baixo) {
  const cantos = `[(-15.99,-15.99,${baixo + 0.01}),(15.99,15.99,${baixo + 31.99})]`;
  const vox = Buffer.from(await exportMesh(`${codigo}\n_g = ${peca} | add(box(0.02,0.02,0.02), at=${cantos})\ngrade = _g\n`, "vox", { part: "grade" }));
  const bloco = (nome) => vox.indexOf(nome) + 12;
  const tamanho = [0, 4, 8].map((i) => vox.readUInt32LE(bloco("SIZE") + i));
  if (tamanho.some((n) => n !== GRADE)) throw new Error(`${peca} passou da grade de ${GRADE}: ${tamanho}`);
  const inicio = bloco("XYZI");
  return Array.from({ length: vox.readUInt32LE(inicio) }, (_, i) => [...vox.subarray(inicio + 4 + i * 4, inicio + 8 + i * 4)]);
}

// Junta voxels vizinhos iguais em caixas grandes: menos cubos para o celular desenhar.
function juntar(mapa) {
  const livre = new Map(mapa);
  const caixas = [];
  const chave = (p) => p.join();
  for (const inicio of [...mapa.keys()].map((k) => k.split(",").map(Number)).sort((a, b) => a[1] - b[1] || a[2] - b[2] || a[0] - b[0])) {
    const tipo = livre.get(chave(inicio));
    if (tipo === undefined) continue;
    const fim = [...inicio];
    const celulas = function* (de, ate) {
      for (let x = de[0]; x <= ate[0]; x++) for (let y = de[1]; y <= ate[1]; y++) for (let z = de[2]; z <= ate[2]; z++) yield chave([x, y, z]);
    };
    for (const eixo of [0, 2, 1]) while (fim[eixo] - inicio[eixo] + 1 < JUNTAR) {
      const de = [...inicio], ate = [...fim];
      de[eixo] = ate[eixo] = fim[eixo] + 1;
      if (![...celulas(de, ate)].every((c) => livre.get(c) === tipo)) break;
      fim[eixo]++;
    }
    for (const c of celulas(inicio, fim)) livre.delete(c);
    caixas.push({ de: inicio, ate: fim, tipo });
  }
  return caixas;
}

const nomesTextura = Object.keys(TEXTURAS);

// Lados no formato do Bedrock. [eixo, sentido]
const LADOS = { north: [2, -1], south: [2, 1], east: [0, 1], west: [0, -1], up: [1, 1], down: [1, -1] };

function cubo({ de, ate, tipo }, mapa) {
  const tamanho = de.map((v, i) => ate[i] - v + 1);
  const exposto = ([eixo, sentido]) => {
    const [a, b] = [1, 2].map((n) => (eixo + n) % 3);
    for (let i = de[a]; i <= ate[a]; i++) for (let j = de[b]; j <= ate[b]; j++) {
      const p = [];
      p[eixo] = (sentido > 0 ? ate : de)[eixo] + sentido; p[a] = i; p[b] = j;
      if (!mapa.has(p.join())) return true;
    }
    return false;
  };
  const uv = {};
  for (const [nome, lado] of Object.entries(LADOS)) {
    // Leste e oeste trocam de lado entre programas: se um aparece, desenha os dois.
    if (!(lado[0] === 0 ? exposto([0, 1]) || exposto([0, -1]) : exposto(lado))) continue;
    const medida = lado[0] === 0 ? [tamanho[2], tamanho[1]] : lado[0] === 1 ? [tamanho[0], tamanho[2]] : [tamanho[0], tamanho[1]];
    const n = nomesTextura.indexOf(typeof tipo === "string" ? tipo : tipo[nome] ?? tipo.lado);
    uv[nome] = { uv: [n % COLUNAS, Math.floor(n / COLUNAS)].map((c) => c * JUNTAR * 16), uv_size: medida.map((m) => m * 16) };
  }
  if (!Object.keys(uv).length) return;
  return { origin: de.map((n) => n * PIXELS), size: tamanho.map((n) => n * PIXELS), uv };
}

function png(largura, altura, rgba) {
  const tabela = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  const crc = (b) => { let c = ~0; for (const v of b) c = tabela[(c ^ v) & 255] ^ (c >>> 8); return ~c >>> 0; };
  const parte = (nome, dados) => {
    const corpo = Buffer.concat([Buffer.from(nome), dados]);
    const saida = Buffer.alloc(corpo.length + 8);
    saida.writeUInt32BE(dados.length); corpo.copy(saida, 4); saida.writeUInt32BE(crc(corpo), corpo.length + 4);
    return saida;
  };
  const cabeca = Buffer.alloc(13);
  cabeca.writeUInt32BE(largura); cabeca.writeUInt32BE(altura, 4); cabeca.set([8, 6], 8);
  const linhas = Buffer.concat(Array.from({ length: altura }, (_, y) => Buffer.concat([Buffer.from([0]), rgba.subarray(y * largura * 4, (y + 1) * largura * 4)])));
  return Buffer.concat([Buffer.from("89504e470d0a1a0a", "hex"), parte("IHDR", cabeca), parte("IDAT", deflateSync(linhas)), parte("IEND", Buffer.alloc(0))]);
}

const LARGURA = COLUNAS * JUNTAR * 16;
const ALTURA = Math.ceil(nomesTextura.length / COLUNAS) * JUNTAR * 16;
for (const [nome, m] of Object.entries(MODELOS)) {
  const codigo = readFileSync(new URL(`${nome}.sculta`, aqui), "utf8");
  const { ok, error } = await evalPipe(codigo);
  if (ok === false) throw new Error(`${nome}: ${error}`);
  const { baixo = 0, bloco = 1, pinta = [] } = m;
  const mapa = new Map();
  for (const [peca, textura] of Object.entries(m.pecas)) {
    for (const [x, y, z] of await lerPeca(codigo, peca, baixo)) {
      // Os cubinhos que fixam a grade às vezes viram voxel; nenhum desenho chega nesses cantos.
      if ((x === 0 && y === 0 && z === 0) || (x === 31 && y === 31 && z === 31)) continue;
      // No Sculta z é a altura; no Minecraft é y, e a frente do modelo é -z.
      const lugar = [x - 16, z + baixo, 15 - y].join();
      if (!pinta.includes(peca) || mapa.has(lugar)) mapa.set(lugar, textura);
    }
  }
  const andar = (chave) => Math.floor((chave.split(",")[1] - baixo) / (m.andares ?? GRADE));
  const ossos = [{ name: "raiz", pivot: [0, 0, 0] }];
  for (const f of new Set([...mapa.keys()].map(andar).sort((a, b) => a - b))) {
    const doOsso = new Map([...mapa].filter(([chave]) => andar(chave) === f));
    ossos.push({ name: `faixa${f}`, parent: "raiz", pivot: [0, 0, 0], cubes: juntar(doOsso).map((caixa) => cubo(caixa, doOsso)).filter(Boolean) });
  }
  console.log(nome, mapa.size, "blocos ->", ossos.reduce((n, o) => n + (o.cubes?.length ?? 0), 0), "cubos");

  salvar(new URL(`models/entity/${nome}.geo.json`, RP), JSON.stringify({
    format_version: "1.12.0",
    "minecraft:geometry": [{
      description: {
        identifier: `geometry.vamo.${nome}`, texture_width: LARGURA, texture_height: ALTURA,
        visible_bounds_width: GRADE * 2, visible_bounds_height: GRADE * 2, visible_bounds_offset: [0, 0, 0],
      },
      bones: ossos,
    }],
  }));
  salvarJson(new URL(`entity/${nome}.entity.json`, RP), {
    format_version: "1.10.0",
    "minecraft:client_entity": {
      description: {
        identifier: `vamo:${nome}`,
        materials: { default: "entity_alphatest" },
        textures: { default: "textures/entity/desastres" },
        geometry: { default: `geometry.vamo.${nome}` },
        animations: { mexer: `animation.vamo.${m.animacao}` },
        scripts: { animate: ["mexer"] },
        render_controllers: [`controller.render.vamo.${m.brilha ? "brilhante" : "normal"}`],
      },
    },
  });
  // O tamanho usa minecraft:scale, em passos de 0,25, escolhido pelo evento de nascimento.
  const tamanhos = Array.from({ length: 16 }, (_, i) => i + 1);
  // Só um enfeite: não colide, não se machuca e some sozinho se o mundo fechar no meio do desastre.
  salvarJson(new URL(`entities/${nome}.json`, BP), {
    format_version: "1.21.70",
    "minecraft:entity": {
      description: { identifier: `vamo:${nome}`, is_spawnable: false, is_summonable: true, is_experimental: false },
      component_groups: {
        "vamo:sumindo": { "minecraft:instant_despawn": {} },
        ...Object.fromEntries(tamanhos.map((n) => [`vamo:tamanho_${n}`, { "minecraft:scale": { value: (n / 4) * bloco } }])),
      },
      components: {
        "minecraft:type_family": { family: ["vamo_modelo"] },
        "minecraft:collision_box": { width: 0.1, height: 0.1 },
        "minecraft:health": { value: 1, max: 1 },
        "minecraft:physics": { has_gravity: false, has_collision: false },
        "minecraft:pushable": { is_pushable: false, is_pushable_by_piston: false },
        "minecraft:fire_immune": {},
        "minecraft:damage_sensor": { triggers: [{ cause: "all", deals_damage: "no" }] },
        "minecraft:timer": { looping: false, time: 45, time_down_event: { event: "vamo:sumir", target: "self" } },
      },
      events: {
        "vamo:sumir": { add: { component_groups: ["vamo:sumindo"] } },
        ...Object.fromEntries(tamanhos.map((n) => [`vamo:tamanho_${n}`, { add: { component_groups: [`vamo:tamanho_${n}`] } }])),
      },
    },
  });
}

// Atlas: cada textura repetida 4x4, para servir nos cubos juntados.
const pixels = Buffer.alloc(LARGURA * ALTURA * 4);
nomesTextura.forEach((nome, n) => {
  const lado = JUNTAR * 16;
  for (let y = 0; y < lado; y++) for (let x = 0; x < lado; x++) {
    const p = ((Math.floor(n / COLUNAS) * lado + y) * LARGURA + (n % COLUNAS) * lado + x) * 4;
    pixels.set([...TEXTURAS[nome][(y % 16) * 16 + (x % 16)], 255], p);
  }
});
salvar(new URL("textures/entity/desastres.png", RP), png(LARGURA, ALTURA, pixels));
