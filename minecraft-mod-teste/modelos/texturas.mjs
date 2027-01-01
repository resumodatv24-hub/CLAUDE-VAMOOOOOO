// Texturas de bloco 16x16 desenhadas por código, com poucas cores e manchas, no estilo do jogo.
const N = 16;
const hex = (cor) => [1, 3, 5].map((i) => parseInt(cor.slice(i, i + 2), 16));

// Sorteio fixo por textura, para gerar sempre a mesma imagem.
function sorteador(nome) {
  let s = [...nome].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
}
const pintar = (cor) => Array.from({ length: N * N }, (_, i) => hex(cor(i % N, Math.floor(i / N))));
// Distância dando a volta na borda: a textura emenda com ela mesma.
const volta = (a, b) => Math.min(Math.abs(a - b), N - Math.abs(a - b));

// Manchas de largura x altura misturadas com pontinhos.
function manchas(nome, cores, largura = 2, altura = 1, pontinhos = 0.35) {
  const r = sorteador(nome);
  const grade = Array.from({ length: N * N }, r), fino = Array.from({ length: N * N }, r);
  return pintar((x, y) => {
    const linha = Math.floor(y / altura);
    const coluna = Math.floor(((x + linha * 3) % N) / largura);
    const v = grade[linha * N + coluna] * (1 - pontinhos) + fino[y * N + x] * pontinhos;
    return cores[Math.max(0, Math.min(cores.length - 1, Math.floor(((v - 0.12) / 0.76) * cores.length)))];
  });
}

// Pedras encaixadas: cada uma com luz em cima e a fresta em volta.
function pedras(nome, cores, fresta, quantas = 9) {
  const r = sorteador(nome);
  const centros = Array.from({ length: quantas }, (_, i) => [((i % 3) * 5.3 + r() * 4) % N, (Math.floor(i / 3) * 5.3 + r() * 4) % N, Math.floor(r() * cores.length)]);
  return pintar((x, y) => {
    const perto = centros.map(([cx, cy, c]) => [Math.hypot(volta(x, cx), volta(y, cy) * 1.15), c, y - cy]).sort((a, b) => a[0] - b[0]);
    if (perto[1][0] - perto[0][0] < 1.05) return fresta[Math.floor(r() * fresta.length)];
    return cores[Math.min(cores.length - 1, Math.max(0, perto[0][1] + (perto[0][2] < -1 ? 1 : 0)))];
  });
}

const TERRA = ["#593d29", "#79553a", "#866043", "#966c4a", "#b9855c"];
const terra = manchas("terra", TERRA, 1, 1, 0.5);
const GRAMA = ["#4a7a2c", "#568c33", "#61993b", "#6fa845"];
const grama = manchas("grama", GRAMA, 1, 1, 0.5);

function gramaLado() {
  const r = sorteador("barra");
  const franja = Array.from({ length: N }, () => 2 + Math.floor(r() * 3));
  return terra.map((cor, i) => (Math.floor(i / N) < franja[i % N] ? grama[i] : cor));
}

function tabua() {
  const r = sorteador("tabua");
  const veio = Array.from({ length: N * N }, r);
  return pintar((x, y) => {
    if (y % 4 === 3) return "#67502c";
    if (x === (Math.floor(y / 4) % 2 ? 3 : 11)) return "#7e6237";
    return ["#9c7f4e", "#af8f55", "#b8945f", "#c29d62"][Math.floor(veio[y * N + Math.floor(x / 4)] * 4)];
  });
}

function agua(cores) {
  return pintar((x, y) => {
    const onda = Math.sin(((x + y * 2) * Math.PI) / 8) + Math.sin(((x * 2 - y * 3) * Math.PI) / 8);
    return cores[onda > 1.1 ? 3 : onda > 0.2 ? 2 : onda > -1 ? 1 : 0];
  });
}

function gelo(cores) {
  return pintar((x, y) => {
    const risco = (x + y) % 16, outro = (x + y * 3) % 16;
    return cores[risco < 2 ? 3 : risco === 7 ? 2 : outro === 4 ? 0 : 1];
  });
}

// Labaredas: claro embaixo, escuro na ponta.
function fogo(nome, cores) {
  const r = sorteador(nome);
  const ponta = Array.from({ length: N }, () => r() * 5);
  return pintar((x, y) => cores[Math.min(cores.length - 1, Math.floor((((y + ponta[x]) % N) / N) * cores.length))]);
}

export const TEXTURAS = {
  terra, gramaTopo: grama, gramaLado: gramaLado(), tabua: tabua(),
  pedra: manchas("pedra", ["#686868", "#747474", "#7f7f7f", "#8f8f8f"], 4, 1, 0.25),
  cascalho: pedras("cascalho", ["#6e6d6d", "#888788", "#a6a6a6"], ["#525252", "#5c5c5c"]),
  musgo: pedras("cascalho", ["#5d6f3c", "#70824a", "#8a9a86"], ["#47552f", "#525252"]),
  pedraEscura: manchas("pedraEscura", ["#1d171b", "#2a2328", "#352c31", "#443a40"], 3, 2, 0.35),
  magma: pedras("magma", ["#3c1a12", "#5a2616", "#74301a"], ["#ff8a1f", "#f9601a", "#ffc23d"], 9),
  folha: manchas("folha", ["#274c14", "#376b1d", "#468526", "#5a9c34"], 1, 1, 0.6),
  ventoEscuro: manchas("ventoEscuro", ["#4d4a4a", "#5a5656", "#676262", "#757070"], 5, 1, 0.15),
  ventoClaro: manchas("ventoClaro", ["#a39e99", "#b3aea8", "#c4bfb9", "#d6d2cc"], 5, 1, 0.15),
  agua: agua(["#2450c4", "#2f60d6", "#3b70e2", "#5a8cf0"]),
  aguaClara: agua(["#3b70e2", "#4a80ea", "#6297f4", "#8fb8ff"]),
  espuma: manchas("espuma", ["#cfe2f7", "#e3effb", "#f4f9ff", "#ffffff"], 2, 1, 0.5),
  nuvemEscura: manchas("nuvemEscura", ["#33353c", "#3a3c44", "#42444d"], 4, 2, 0.2),
  nuvemMedia: manchas("nuvemMedia", ["#555862", "#5e616c", "#686b77"], 4, 2, 0.2),
  nuvemClara: manchas("nuvemClara", ["#7d818d", "#878b98", "#9296a3"], 4, 2, 0.2),
  faisca: manchas("faisca", ["#ffd84a", "#ffe98a", "#fff6c9", "#ffffff"], 2, 2, 0.4),
  neve: manchas("neve", ["#e4eef2", "#eff7f9", "#f8fdfd", "#ffffff"], 2, 1, 0.5),
  neveSombra: manchas("neveSombra", ["#b9cbdc", "#c6d6e4", "#d3e0eb"], 3, 1, 0.4),
  gelo: gelo(["#7ea9f2", "#90b6fa", "#a5c5fd", "#d2e3ff"]),
  geloAzul: gelo(["#5b93ee", "#6fa3f6", "#86b4fb", "#b4d2ff"]),
  areia: manchas("areia", ["#d1ba8a", "#dacb9b", "#e0d3a4", "#e9dfb6"], 1, 1, 0.5),
  areiaEscura: manchas("areiaEscura", ["#a98e5d", "#b89c69", "#c4aa77", "#d0b888"], 2, 1, 0.4),
  fogoVermelho: fogo("fogoVermelho", ["#a31f08", "#c9330c", "#e24a10", "#f2681a"]),
  fogoLaranja: fogo("fogoLaranja", ["#e8600f", "#f57a16", "#fd9624", "#ffb03a"]),
  fogoAmarelo: fogo("fogoAmarelo", ["#ffb52e", "#ffcf4d", "#ffe680", "#fff6c4"]),
};
