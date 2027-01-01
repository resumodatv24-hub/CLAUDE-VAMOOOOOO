// Transforma os desenhos .sculta em modelos de cubos do Minecraft: npm run modelos
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { evalPipe, exportMesh } from "sculta-3d";

const GRADE = 32; // o Sculta sempre divide o lado maior em 32 voxels
const LADRILHO = 32;
const COLUNAS = 4;
// pixels: tamanho do voxel (16 = 1 bloco). baixo: altura em que a grade começa. faixas: partes que se mexem separadas.
const MODELOS = {
  meteoro: { pecas: ["rocha", "brasa"], pixels: 4, baixo: -16, brilha: true, animacao: "rolar" },
  tornado: { pecas: ["miolo", "poeira"], pixels: 16, baixo: 0, faixas: 8, animacao: "girar" },
  onda: { pecas: ["agua", "espuma"], pixels: 8, baixo: 0, copias: 2, animacao: "balancar" },
  nuvem: { pecas: ["base", "topo"], pixels: 24, baixo: 0, animacao: "flutuar" },
  rocha: { pecas: ["terra", "pedra"], pixels: 4, baixo: -4, animacao: "brotar" },
};
const aqui = new URL(".", import.meta.url);
const RP = new URL("../desastres-naturais/resource_packs/desastres_naturais_rp/", aqui);
const BP = new URL("../desastres-naturais/behavior_packs/desastres_naturais_bp/", aqui);
const salvar = (url, dados) => { mkdirSync(new URL(".", url), { recursive: true }); writeFileSync(url, dados); };
const salvarJson = (url, dados) => salvar(url, `${JSON.stringify(dados, null, 2)}\n`);

// Sorteio fixo, para gerar sempre os mesmos arquivos.
let semente = 7;
const sorteio = () => (semente = (semente * 1103515245 + 12345) % 2147483648) / 2147483648;

const cores = []; // uma por peça, cada uma com seu ladrilho na textura

// Cada peça sai sozinha: onde duas se sobrepõem, o voxelizador do Sculta abriria um buraco.
// Os dois cubinhos nos cantos fixam a grade, para as peças ficarem alinhadas.
async function lerPeca(codigo, peca, baixo) {
  const cantos = `[(-15.99,-15.99,${baixo + 0.01}),(15.99,15.99,${baixo + 31.99})]`;
  const vox = Buffer.from(await exportMesh(`${codigo}\n_g = ${peca} | add(box(0.02,0.02,0.02), at=${cantos})\ngrade = _g\n`, "vox", { part: "grade" }));
  const bloco = (nome) => vox.indexOf(nome) + 12;
  const tamanho = [0, 4, 8].map((i) => vox.readUInt32LE(bloco("SIZE") + i));
  if (tamanho.some((n) => n !== GRADE)) throw new Error(`${peca} passou da grade de ${GRADE}: ${tamanho}`);
  const inicio = bloco("XYZI");
  const voxels = Array.from({ length: vox.readUInt32LE(inicio) }, (_, i) => [...vox.subarray(inicio + 4 + i * 4, inicio + 8 + i * 4)]);
  const indice = voxels[0][3];
  return { voxels, cor: [...vox.subarray(bloco("RGBA") + (indice - 1) * 4, bloco("RGBA") + (indice - 1) * 4 + 3)] };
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
    for (const eixo of [0, 2, 1]) for (;;) {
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

// Lados no formato do Bedrock. [eixo, sentido]
const LADOS = { north: [2, -1], south: [2, 1], east: [0, 1], west: [0, -1], up: [1, 1], down: [1, -1] };

function cubo({ de, ate, tipo }, mapa, px, deslocaX) {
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
    const canto = [tipo % COLUNAS, Math.floor(tipo / COLUNAS)].map((c, i) => c * LADRILHO + Math.floor(sorteio() * (LADRILHO - medida[i] + 1)));
    uv[nome] = { uv: canto, uv_size: medida };
  }
  if (!Object.keys(uv).length) return;
  return { origin: [de[0] * px + deslocaX, de[1] * px, de[2] * px], size: tamanho.map((n) => n * px), uv };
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

const TEXTURA = COLUNAS * LADRILHO;
for (const [nome, m] of Object.entries(MODELOS)) {
  const codigo = readFileSync(new URL(`${nome}.sculta`, aqui), "utf8");
  const { ok, error } = await evalPipe(codigo);
  if (ok === false) throw new Error(`${nome}: ${error}`);
  const mapa = new Map();
  for (const peca of m.pecas) {
    const { voxels, cor } = await lerPeca(codigo, peca, m.baixo);
    // No Sculta z é a altura; no Minecraft é y, e a frente do modelo é -z.
    for (const [x, y, z] of voxels) mapa.set([x - 16, z + m.baixo, 15 - y].join(), cores.length);
    cores.push(cor);
  }
  const faixas = m.faixas ?? 1;
  const ossos = [{ name: "raiz", pivot: [0, 0, 0] }];
  for (let f = 0; f < faixas; f++) {
    const altura = GRADE / faixas;
    const doOsso = new Map([...mapa].filter(([k]) => Math.floor((k.split(",")[1] - m.baixo) / altura) === f));
    const caixas = juntar(doOsso);
    const cubes = [];
    for (let c = 0; c < (m.copias ?? 1); c++) {
      const deslocaX = (c - ((m.copias ?? 1) - 1) / 2) * GRADE * m.pixels;
      cubes.push(...caixas.map((caixa) => cubo(caixa, doOsso, m.pixels, deslocaX)).filter(Boolean));
    }
    ossos.push({ name: `faixa${f}`, parent: "raiz", pivot: [0, 0, 0], cubes });
  }
  console.log(nome, mapa.size, "voxels ->", ossos.reduce((n, o) => n + (o.cubes?.length ?? 0), 0), "cubos");
  const limite = Math.ceil((GRADE * m.pixels * (m.copias ?? 1)) / 16) * 2;

  salvar(new URL(`models/entity/${nome}.geo.json`, RP), JSON.stringify({
    format_version: "1.12.0",
    "minecraft:geometry": [{
      description: {
        identifier: `geometry.vamo.${nome}`, texture_width: TEXTURA, texture_height: TEXTURA,
        visible_bounds_width: limite, visible_bounds_height: limite, visible_bounds_offset: [0, 0, 0],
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
        scripts: { scale: "query.property('vamo:escala')", animate: ["mexer"] },
        render_controllers: [`controller.render.vamo.${m.brilha ? "brilhante" : "normal"}`],
      },
    },
  });
  // Só um enfeite: não colide, não se machuca e some sozinho se o mundo fechar no meio do desastre.
  salvarJson(new URL(`entities/${nome}.json`, BP), {
    format_version: "1.21.70",
    "minecraft:entity": {
      description: {
        identifier: `vamo:${nome}`, is_spawnable: false, is_summonable: true, is_experimental: false,
        properties: { "vamo:escala": { type: "float", range: [0.1, 4], default: 1, client_sync: true } },
      },
      component_groups: { "vamo:sumindo": { "minecraft:instant_despawn": {} } },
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
      events: { "vamo:sumir": { add: { component_groups: ["vamo:sumindo"] } } },
    },
  });
}

// Textura: um ladrilho com granulado para cada cor.
const pixels = Buffer.alloc(TEXTURA * TEXTURA * 4);
cores.forEach((cor, i) => {
  for (let y = 0; y < LADRILHO; y++) for (let x = 0; x < LADRILHO; x++) {
    const tom = 0.84 + sorteio() * 0.3;
    const p = ((Math.floor(i / COLUNAS) * LADRILHO + y) * TEXTURA + (i % COLUNAS) * LADRILHO + x) * 4;
    pixels.set([...cor.map((c) => Math.min(255, Math.round(c * tom))), 255], p);
  }
});
salvar(new URL("textures/entity/desastres.png", RP), png(TEXTURA, TEXTURA, pixels));
