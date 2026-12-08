// A CIDADE PRONTA: o mesmo mundo pra todos os vídeos da série "Nessa cidade" (pedido do usuário pra economizar
// créditos: só se faz cidade nova quando ele mandar). Grande (290 x 290 m), com 9 quarteirões e 4 ruas:
//
//            x=-40                x=+40
//   NO: bombeiros   | N: ESCOLA + sala de aula | NE: prédios altos
//   ----------------+--------------------------+---------------- z=-40
//   O: BAIRRO + a   | CENTRO: PRAÇA + fonte,   | L: RUA DAS LOJAS (padaria, café, sorveteria, farmácia,
//   CASA (sala,     |   coreto, prefeitura,    |   floricultura, livraria, brinquedos, mercado)
//   cozinha, quarto)|   ponto de ônibus        |
//   ----------------+--------------------------+---------------- z=+40
//   SO: casas +     | S: PARQUE + lago,        | SE: hospital
//   campo de futebol|   parquinho, piquenique  |
//
// x = leste, z = sul (norte = -z). Asfalto de 10 m nos eixos x = ±40 e z = ±40, calçada de 3 m dos dois lados.
// Fora da cidade: campo verde, prédios ao longe e morros (o fundo nunca fica vazio).
// Lugares com interior de verdade (porta, janelas com vidro, teto, móveis): a CASA e a SALA DE AULA.
// Use: `const c = new Cidade()`, `R.add(c.root)`, e a cada quadro `c.luz(foco, raio)` + `c.ceu(cam)`.
// Os pontos de cada lugar (onde pôr boneco e câmera) estão em LUGARES. Objetos soltos (carro, ônibus, árvore, banco,
// bola...) são exportados pra cada vídeo usar.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { toon, GRADMAP } from "./chars";
import { NOINK } from "../pisa/ink";

export const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const hash = (i: number) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

// ------------------------------------------------------------------ medidas
export const RUA = 40;        // eixos das ruas: x = ±40 e z = ±40
export const RUA_L = 10;      // largura do asfalto
export const CALCADA = 3;     // calçada: de 5 a 8 m do eixo
export const BORDA = 145;     // fim da cidade (depois é campo)

// ------------------------------------------------------------------ texturas pintadas
export const canvasTex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, rep?: [number, number]) => {
  const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
  draw(cv.getContext("2d")!);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); }
  return t;
};
export const toonMap = (map: THREE.Texture, color = "#ffffff") => new THREE.MeshToonMaterial({ map, color, gradientMap: GRADMAP });
export const mesh = (g: THREE.BufferGeometry, m: THREE.Material, pos: THREE.Vector3, opts: { cast?: boolean; recv?: boolean; noink?: boolean } = {}) => {
  const x = new THREE.Mesh(g, m);
  x.position.copy(pos);
  x.castShadow = opts.cast ?? true; x.receiveShadow = opts.recv ?? true;
  if (opts.noink) x.layers.set(NOINK);
  return x;
};
export const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
export function shade(hex: string, k: number) { const c = new THREE.Color(hex); c.multiplyScalar(k); return "#" + c.getHexString(); }
/** material de chão em camadas (asfalto em cima da pedra, grama em cima da pedra...): sem briga de profundidade no plano aéreo */
const chaoMat = (c: string | THREE.Texture, camada: number) => new THREE.MeshToonMaterial({
  ...(typeof c === "string" ? { color: c } : { map: c }), gradientMap: GRADMAP,
  polygonOffset: true, polygonOffsetFactor: -camada, polygonOffsetUnits: -camada * 4,
});
const plano = (w: number, d: number, m: THREE.Material, x: number, z: number, y = 0.004, nome = "chão") => {
  const p = mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), m, V(x, y, z), { cast: false }); p.name = nome; return p;
};

/** junta as peças de um prédio (janelas, venezianas, telhado...) numa malha por material: a cidade fica leve.
 *  Não use em interior (a revisão precisa de cada parede separada). */
export const assar = (g: THREE.Object3D) => {
  g.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(g.matrixWorld).invert();
  const by = new Map<string, { mat: THREE.Material; cast: boolean; geos: THREE.BufferGeometry[] }>();
  const old: THREE.Mesh[] = [];
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || Array.isArray(m.material) || m.layers.mask !== 1 || m.userData.solto) return;
    const geo = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    for (const k of Object.keys(geo.attributes)) if (!["position", "normal", "uv"].includes(k)) geo.deleteAttribute(k);
    if (!geo.attributes.uv) geo.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
    geo.clearGroups();
    geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld));
    const key = (m.material as THREE.Material).uuid + (m.castShadow ? "c" : "n");
    let e = by.get(key); if (!e) { e = { mat: m.material as THREE.Material, cast: m.castShadow, geos: [] }; by.set(key, e); }
    e.geos.push(geo); old.push(m);
  });
  for (const m of old) m.parent!.remove(m);
  for (const e of by.values()) { const x = new THREE.Mesh(mergeGeometries(e.geos, false), e.mat); x.castShadow = e.cast; x.receiveShadow = true; x.name = g.name; g.add(x); }
  return g;
};

const windowTex = canvasTex(128, 176, (g) => {
  g.fillStyle = "#fbf6ea"; g.fillRect(0, 0, 128, 176);
  g.fillStyle = "#5a7fa8"; g.fillRect(12, 12, 104, 152);
  g.fillStyle = "#86a8cf"; g.fillRect(12, 12, 104, 56);
  g.fillStyle = "#fbf6ea"; g.fillRect(60, 12, 8, 152); g.fillRect(12, 84, 104, 8);
  g.strokeStyle = "#1a1418"; g.lineWidth = 6; g.strokeRect(3, 3, 122, 170);
});
const winMat = new THREE.MeshBasicMaterial({ map: windowTex, color: new THREE.Color(0.9, 0.92, 0.96) });
const vitrineTex = (i: number) => canvasTex(256, 128, (g) => {
  g.fillStyle = "#3f5f86"; g.fillRect(0, 0, 256, 128);
  const cols = ["#e2453c", "#ffd23a", "#4fb06a", "#ff8ab8", "#fbfaf6", "#8a5ad8", "#e2853a"];
  for (const y of [44, 92]) { g.fillStyle = "#c8a07a"; g.fillRect(8, y, 240, 6);
    for (let k = 0; k < 9; k++) { g.fillStyle = cols[(k + i + y) % 7]; const h = 14 + ((k * 7 + i) % 3) * 8; if ((k + i) % 2) { g.beginPath(); g.arc(22 + k * 26, y - 10, 10, 0, Math.PI * 2); g.fill(); } else g.fillRect(14 + k * 26, y - h, 16, h); } }
  g.fillStyle = "rgba(255,255,255,.22)"; g.beginPath(); g.moveTo(40, 0); g.lineTo(90, 0); g.lineTo(30, 128); g.lineTo(-20, 128); g.fill();
  g.strokeStyle = "#241726"; g.lineWidth = 6; g.strokeRect(3, 3, 250, 122);
});
const awningTex = (col: string) => canvasTex(128, 64, (g) => { g.fillStyle = "#fffaf0"; g.fillRect(0, 0, 128, 64); g.fillStyle = col; for (let x = 0; x < 128; x += 32) g.fillRect(x, 0, 16, 64); });

// placas das lojas: só desenho, sem letra (a história dá o nome)
type Icone = "pao" | "sorvete" | "maca" | "cruzVerde" | "cafe" | "flor" | "livro" | "brinquedo" | "cruzVermelha" | "fogo";
const iconTex = (ic: Icone, borda: string) => canvasTex(256, 128, (g) => {
  g.fillStyle = "#fffaf0"; g.fillRect(0, 0, 256, 128);
  g.strokeStyle = borda; g.lineWidth = 14; g.strokeRect(7, 7, 242, 114);
  g.save(); g.translate(128, 64);
  const circ = (x: number, y: number, r: number, c: string) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); };
  const cruz = (c: string) => { g.fillStyle = c; g.fillRect(-12, -40, 24, 80); g.fillRect(-40, -12, 80, 24); };
  switch (ic) {
    case "pao": g.fillStyle = "#d8913a"; g.beginPath(); g.ellipse(0, 4, 58, 30, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = "#f6d28a"; g.lineWidth = 7; for (const x of [-26, 0, 26]) { g.beginPath(); g.moveTo(x - 9, -10); g.lineTo(x + 9, 16); g.stroke(); } break;
    case "sorvete": g.fillStyle = "#d89a4a"; g.beginPath(); g.moveTo(-22, -2); g.lineTo(22, -2); g.lineTo(0, 48); g.fill(); circ(0, -16, 26, "#ff8ab8"); circ(8, -40, 8, "#e2453c"); break;
    case "maca": circ(0, 8, 36, "#e2453c"); g.fillStyle = "#4fb06a"; g.beginPath(); g.ellipse(14, -34, 16, 8, -0.5, 0, Math.PI * 2); g.fill(); g.fillStyle = "#6b4a32"; g.fillRect(-3, -40, 6, 16); break;
    case "cruzVerde": cruz("#2fa05a"); break;
    case "cruzVermelha": cruz("#e2453c"); break;
    case "cafe": g.fillStyle = "#fbfaf6"; g.strokeStyle = "#6b4a32"; g.lineWidth = 8; g.beginPath(); g.rect(-34, -10, 56, 46); g.fill(); g.stroke();
      g.beginPath(); g.arc(28, 12, 14, -1.4, 1.4); g.stroke(); g.fillStyle = "#6b4a32"; g.fillRect(-34, -10, 56, 10);
      g.strokeStyle = "#b8a89a"; g.lineWidth = 6; for (const x of [-20, -2]) { g.beginPath(); g.moveTo(x, -18); g.quadraticCurveTo(x + 10, -32, x, -46); g.stroke(); } break;
    case "flor": for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; circ(Math.cos(a) * 22, Math.sin(a) * 22, 16, "#ff8ab8"); } circ(0, 0, 15, "#ffd23a"); break;
    case "livro": ["#3f6fb5", "#e2853a", "#4fb06a"].forEach((c, k) => { g.fillStyle = c; g.fillRect(-50, 20 - k * 22, 100, 18); g.fillStyle = "#fbfaf6"; g.fillRect(36, 23 - k * 22, 10, 12); }); break;
    case "brinquedo": circ(-26, 4, 30, "#3f8fd2"); g.fillStyle = "#ffd23a"; g.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k / 10) * Math.PI * 2, r = k % 2 ? 13 : 30; g.lineTo(34 + Math.cos(a) * r, 4 + Math.sin(a) * r); } g.fill(); break;
    case "fogo": g.fillStyle = "#e2453c"; g.beginPath(); g.moveTo(0, -48); g.bezierCurveTo(40, -10, 34, 40, 0, 44); g.bezierCurveTo(-34, 40, -40, -10, 0, -48); g.fill();
      g.fillStyle = "#ffd23a"; g.beginPath(); g.moveTo(0, -6); g.bezierCurveTo(18, 12, 16, 36, 0, 38); g.bezierCurveTo(-16, 36, -18, 12, 0, -6); g.fill(); break;
  }
  g.restore();
});

// ------------------------------------------------------------------ prédios
const ROOFS = ["#d0643c", "#b8502f", "#e07a4a", "#8a5aa8", "#c0583a"];
const shutterCols = ["#ffffff", "#6a4a8a", "#2f8a7a", "#e2856a", "#3f6fb5"];
export const HOUSE_COLS = ["#c9b3e6", "#a8e0c8", "#f7e3b5", "#f4a99a", "#a9d3f0", "#fbe08a", "#c4dca0", "#f6c2d4", "#b7e3e0"];
const AWN = ["#e2453c", "#3f8f6a", "#3f6fb5", "#e2853a", "#8a5ad8", "#d84a8a"];
type HouseOpts = { roof?: boolean; shop?: boolean; flat?: boolean; porta?: boolean; lados?: boolean; placa?: Icone; nome?: string };
/** casa, loja ou prédio (frente em +z local). shop: vitrine larga, toldo listrado e placa com desenho.
 *  Janelas na frente e atrás (e dos lados com `lados`). Já sai "assado" (leve). */
export const house = (w: number, h: number, d: number, col: string, i: number, opts: HouseOpts = {}) => {
  const g = new THREE.Group(); g.name = opts.nome ?? (opts.shop ? "loja" : "prédio");
  g.add(mesh(box(w, h, d), toon(col), V(0, h / 2, 0)));
  g.add(mesh(box(w + 0.08, 0.6, d + 0.08), toon(shade(col, 0.78)), V(0, 0.3, 0)));
  g.add(mesh(box(w + 0.3, 0.28, d + 0.3), toon(shade(col, 0.85)), V(0, h - 0.14, 0)));
  if (opts.flat) {
    g.add(mesh(new THREE.CylinderGeometry(0.7, 0.7, 1.1, 14), toon("#5a8fc4"), V(w * 0.2, h + 0.55, 0)));
    g.add(mesh(box(0.15, 1.2, 0.15), toon("#8a909b"), V(-w * 0.25, h + 0.6, 0)));
  } else if (opts.roof !== false) {
    const rh = Math.min(2.6, w * 0.32);
    const sh = new THREE.Shape([new THREE.Vector2(-w / 2 - 0.35, 0), new THREE.Vector2(w / 2 + 0.35, 0), new THREE.Vector2(0, rh)]);
    const geo = new THREE.ExtrudeGeometry(sh, { depth: d + 0.5, bevelEnabled: false }); geo.translate(0, 0, -(d + 0.5) / 2);
    g.add(mesh(geo, toon(ROOFS[i % ROOFS.length]), V(0, h, 0)));
  }
  const floors = Math.max(1, Math.round(h / 3.1));
  const scol = shutterCols[i % shutterCols.length];
  // uma fachada: janelas montadas em +z e giradas pro lado certo
  const faces: [number, number, number][] = [[0, w, d], [Math.PI, w, d]];
  if (opts.lados) faces.push([Math.PI / 2, d, w], [-Math.PI / 2, d, w]);
  faces.forEach(([ry, W, D], fi) => {
    const fg = new THREE.Group(); fg.rotation.y = ry; g.add(fg);
    const n = Math.max(1, Math.floor(W / 2.3));
    for (let k = opts.shop ? 1 : 0; k < floors; k++) for (let c = 0; c < n; c++) {
      const x = -W / 2 + (W * (c + 0.5)) / n, y = 1.7 + k * 3.1;
      if (fi === 0 && !opts.shop && k === 0 && c === Math.floor(n / 2) && opts.porta !== false) {
        fg.add(mesh(box(1.1, 2.1, 0.1), toon("#5a3424"), V(x, 1.05, D / 2 + 0.03)));
        fg.add(mesh(new THREE.SphereGeometry(0.05, 8, 6), toon("#e2b13a"), V(x + 0.38, 1.05, D / 2 + 0.1), { cast: false }));
        continue;
      }
      fg.add(mesh(new THREE.PlaneGeometry(0.95, 1.3), winMat, V(x, y, D / 2 + 0.02), { cast: false }));
      for (const s of [-1, 1]) fg.add(mesh(box(0.42, 1.34, 0.06), toon(scol), V(x + s * 0.7, y, D / 2 + 0.04)));
      fg.add(mesh(box(1.2, 0.1, 0.2), toon(shade(col, 0.8)), V(x, y - 0.72, D / 2 + 0.08)));
    }
  });
  if (opts.shop) {
    const vit = new THREE.MeshBasicMaterial({ map: vitrineTex(i), color: new THREE.Color(0.95, 0.95, 0.98) });
    g.add(mesh(new THREE.PlaneGeometry(w * 0.42, 1.5), vit, V(-w * 0.22, 1.45, d / 2 + 0.02), { cast: false }));
    g.add(mesh(box(w * 0.46, 0.12, 0.14), toon(shade(col, 0.7)), V(-w * 0.22, 0.66, d / 2 + 0.06)));
    g.add(mesh(box(1.1, 2.2, 0.08), toon("#7a4a2a"), V(w * 0.22, 1.1, d / 2 + 0.03)));
    const aw = mesh(box(w - 0.4, 0.06, 1.1), toonMap(awningTex(AWN[i % AWN.length])), V(0, 2.75, d / 2 + 0.55)); aw.rotation.x = 0.32; g.add(aw);
  }
  if (opts.placa) {
    const y = opts.shop ? 3.55 : h - 1.4;
    g.add(mesh(box(2.3, 1.15, 0.1), toon("#2f3a5a"), V(0, y, d / 2 + 0.06)));
    g.add(mesh(new THREE.PlaneGeometry(2.1, 1.0), new THREE.MeshBasicMaterial({ map: iconTex(opts.placa, AWN[i % AWN.length]) }), V(0, y, d / 2 + 0.12), { cast: false }));
  }
  return assar(g);
};

// ------------------------------------------------------------------ objetos soltos (cada vídeo pode usar)
export const tree = (s = 1, tipo = 0) => {
  const g = new THREE.Group(); g.name = "árvore";
  g.add(mesh(new THREE.CylinderGeometry(0.16 * s, 0.24 * s, 2.2 * s, 8), toon("#6b4a32"), V(0, 1.1 * s, 0)));
  if (tipo === 1) { // pinheiro
    g.add(mesh(new THREE.ConeGeometry(1.4 * s, 2.4 * s, 10), toon("#2f7a4a"), V(0, 2.6 * s, 0)), mesh(new THREE.ConeGeometry(1.0 * s, 1.9 * s, 10), toon("#3f8f5a"), V(0, 3.6 * s, 0)));
  } else {
    g.add(mesh(new THREE.SphereGeometry(1.3 * s, 16, 12), toon(tipo === 2 ? "#5aa83f" : "#3f9a5a"), V(0, 2.9 * s, 0)));
    g.add(mesh(new THREE.SphereGeometry(0.9 * s, 14, 10), toon(tipo === 2 ? "#7ac04f" : "#52b06a"), V(0.5 * s, 3.6 * s, 0.3 * s)));
    if (tipo === 2) for (let k = 0; k < 7; k++) g.add(mesh(new THREE.SphereGeometry(0.12 * s, 8, 6), toon("#ff8ab8"), V(Math.cos(k * 2.3) * 1.2 * s, 2.7 * s + (k % 3) * 0.4 * s, Math.sin(k * 2.3) * 1.2 * s), { cast: false }));
  }
  return g;
};
export const lampPost = () => {
  const g = new THREE.Group(); g.name = "poste";
  g.add(mesh(new THREE.CylinderGeometry(0.07, 0.1, 3.4, 8), toon("#2f3a5a"), V(0, 1.7, 0)));
  g.add(mesh(new THREE.SphereGeometry(0.26, 14, 10), new THREE.MeshBasicMaterial({ color: "#fff1c8" }), V(0, 3.55, 0), { cast: false }));
  g.add(mesh(new THREE.ConeGeometry(0.34, 0.25, 8), toon("#2f3a5a"), V(0, 3.85, 0)));
  return g;
};
/** banco (de frente pra +z) */
export const bench = () => {
  const g = new THREE.Group(); g.name = "banco";
  g.add(mesh(box(1.8, 0.1, 0.5), toon("#c07a3a"), V(0, 0.45, 0)));
  g.add(mesh(box(1.8, 0.4, 0.08), toon("#c07a3a"), V(0, 0.8, -0.24)));
  for (const x of [-0.75, 0.75]) g.add(mesh(box(0.08, 0.45, 0.45), toon("#2f3a5a"), V(x, 0.22, 0)));
  return g;
};
export const BALL_R = 0.11;
const ballTex = canvasTex(128, 64, (g) => {
  g.fillStyle = "#fbfaf6"; g.fillRect(0, 0, 128, 64);
  g.fillStyle = "#e2453c"; for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(16 + k * 32, k % 2 ? 18 : 46, 11, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = "#3f6fb5"; g.fillRect(0, 29, 128, 6);
});
export const ball = (name = "bola") => { const b = mesh(new THREE.SphereGeometry(BALL_R, 20, 14), toonMap(ballTex), V(0, BALL_R, 0)); b.name = name; return b; };
/** carro (frente em +x) */
export const car = (col: string) => {
  const g = new THREE.Group(); g.name = "carro";
  g.add(mesh(box(3.6, 0.7, 1.7), toon(col), V(0, 0.65, 0)));
  g.add(mesh(box(1.9, 0.6, 1.5), toon(shade(col, 1.08)), V(-0.2, 1.28, 0)));
  for (const s of [-1, 1]) { const w = mesh(new THREE.PlaneGeometry(1.6, 0.42), winMat, V(-0.2, 1.3, s * 0.76), { cast: false }); w.rotation.y = s > 0 ? 0 : Math.PI; g.add(w); }
  for (const [x, z] of [[-1.15, -0.8], [-1.15, 0.8], [1.15, -0.8], [1.15, 0.8]]) { const w = mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.24, 14), toon("#2a2730"), V(x, 0.34, z)); w.rotation.x = Math.PI / 2; g.add(w); }
  for (const s of [-1, 1]) g.add(mesh(new THREE.SphereGeometry(0.11, 10, 8), new THREE.MeshBasicMaterial({ color: "#fff3c8" }), V(1.8, 0.75, s * 0.55), { cast: false }));
  return g;
};
/** van (ambulância com faixa vermelha e cruz; frente em +x) */
export const van = (col = "#f4f4f0", faixa = "#e2453c") => {
  const g = new THREE.Group(); g.name = "ambulância";
  g.add(mesh(box(5.0, 2.1, 2.0), toon(col), V(0, 1.4, 0)));
  g.add(mesh(box(5.02, 0.3, 2.02), toon(faixa), V(0, 1.3, 0)));
  g.add(mesh(box(0.8, 1.0, 1.9), toon(col), V(2.8, 0.95, 0)));
  for (const s of [-1, 1]) { const w = mesh(new THREE.PlaneGeometry(1.0, 0.6), winMat, V(1.9, 1.95, s * 1.01), { cast: false }); w.rotation.y = s > 0 ? 0 : Math.PI; g.add(w);
    const c = mesh(new THREE.PlaneGeometry(0.9, 0.9), new THREE.MeshBasicMaterial({ map: iconTex("cruzVermelha", "#e2453c") }), V(-0.8, 1.9, s * 1.01), { cast: false }); c.rotation.y = s > 0 ? 0 : Math.PI; g.add(c); }
  g.add(mesh(box(0.4, 0.2, 0.9), new THREE.MeshBasicMaterial({ color: "#3f8fd2" }), V(1.2, 2.55, 0), { cast: false }));
  for (const [x, z] of [[-1.6, -0.9], [-1.6, 0.9], [1.9, -0.9], [1.9, 0.9]]) { const w = mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.26, 14), toon("#2a2730"), V(x, 0.38, z)); w.rotation.x = Math.PI / 2; g.add(w); }
  return g;
};
/** ônibus (frente em +x) */
export const bus = (col = "#ffd23a") => {
  const g = new THREE.Group(); g.name = "ônibus";
  g.add(mesh(box(10, 2.6, 2.5), toon(col), V(0, 1.75, 0)));
  g.add(mesh(box(10.05, 0.35, 2.55), toon("#3f6fb5"), V(0, 0.75, 0)));
  for (const s of [-1, 1]) for (let k = 0; k < 6; k++) { const w = mesh(new THREE.PlaneGeometry(1.2, 0.9), winMat, V(-3.9 + k * 1.5, 2.25, s * 1.26), { cast: false }); w.rotation.y = s > 0 ? 0 : Math.PI; g.add(w); }
  const ws = mesh(new THREE.PlaneGeometry(2.2, 1.2), winMat, V(5.01, 2.2, 0), { cast: false }); ws.rotation.y = Math.PI / 2; g.add(ws);
  for (const [x, z] of [[-3.2, -1.1], [-3.2, 1.1], [3.4, -1.1], [3.4, 1.1]]) { const w = mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.3, 16), toon("#2a2730"), V(x, 0.5, z)); w.rotation.x = Math.PI / 2; g.add(w); }
  return g;
};
/** caminhão de bombeiro (frente em +x, com escada em cima) */
export const fireTruck = () => {
  const g = new THREE.Group(); g.name = "caminhão de bombeiro";
  g.add(mesh(box(2.2, 2.2, 2.4), toon("#e2453c"), V(3.1, 1.5, 0)));
  g.add(mesh(box(5.2, 1.6, 2.4), toon("#d03a32"), V(-0.6, 1.2, 0)));
  const ws = mesh(new THREE.PlaneGeometry(2.0, 0.9), winMat, V(4.21, 2.0, 0), { cast: false }); ws.rotation.y = Math.PI / 2; g.add(ws);
  for (const s of [-1, 1]) { const w = mesh(new THREE.PlaneGeometry(1.4, 0.8), winMat, V(3.1, 2.0, s * 1.21), { cast: false }); w.rotation.y = s > 0 ? 0 : Math.PI; g.add(w); }
  g.add(mesh(box(5.4, 0.12, 0.12), toon("#d8dde4"), V(-0.4, 2.2, -0.45)), mesh(box(5.4, 0.12, 0.12), toon("#d8dde4"), V(-0.4, 2.2, 0.45)));
  for (let k = 0; k < 10; k++) g.add(mesh(box(0.08, 0.08, 0.9), toon("#d8dde4"), V(-3 + k * 0.55, 2.2, 0)));
  g.add(mesh(box(0.4, 0.2, 1.2), new THREE.MeshBasicMaterial({ color: "#ff6a5a" }), V(3.4, 2.7, 0), { cast: false }));
  for (const [x, z] of [[-2.2, -1.1], [-2.2, 1.1], [3.0, -1.1], [3.0, 1.1]]) { const w = mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.3, 16), toon("#2a2730"), V(x, 0.5, z)); w.rotation.x = Math.PI / 2; g.add(w); }
  return g;
};
export const trafficLight = () => {
  const g = new THREE.Group(); g.name = "semáforo";
  g.add(mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.2, 8), toon("#2f3a5a"), V(0, 1.6, 0)));
  g.add(mesh(box(0.42, 1.15, 0.34), toon("#2a2730"), V(0, 3.6, 0)));
  ["#ff4a3a", "#ffd23a", "#4fd07a"].forEach((c, k) => g.add(mesh(new THREE.SphereGeometry(0.12, 12, 8), new THREE.MeshBasicMaterial({ color: k === 2 ? c : shade(c, 0.35) }), V(0, 3.95 - k * 0.34, 0.16), { cast: false })));
  return g;
};
export const trashBin = () => { const g = new THREE.Group(); g.name = "lixeira"; g.add(mesh(new THREE.CylinderGeometry(0.28, 0.24, 0.8, 12), toon("#3f8f6a"), V(0, 0.4, 0)), mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.06, 12), toon("#2f6f52"), V(0, 0.82, 0))); return g; };
export const hydrant = () => { const g = new THREE.Group(); g.name = "hidrante"; g.add(mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.6, 10), toon("#e2453c"), V(0, 0.3, 0)), mesh(new THREE.SphereGeometry(0.15, 10, 8), toon("#e2453c"), V(0, 0.62, 0)), mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.44, 8).rotateZ(Math.PI / 2), toon("#c8352c"), V(0, 0.4, 0))); return g; };
/** mesa redonda com duas cadeiras (café) */
export const cafeTable = () => {
  const g = new THREE.Group(); g.name = "mesa do café";
  g.add(mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.05, 16), toon("#fbfaf6"), V(0, 0.74, 0)), mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.72, 8), toon("#2f3a5a"), V(0, 0.36, 0)));
  for (const s of [-1, 1]) { const c = chair("#e2453c"); c.position.set(s * 0.75, 0, 0); c.rotation.y = -s * Math.PI / 2; g.add(c); }
  return g;
};
/** cadeira (de frente pra +z) */
export const chair = (col = "#c07a3a") => {
  const g = new THREE.Group(); g.name = "cadeira";
  g.add(mesh(box(0.44, 0.06, 0.44), toon(col), V(0, 0.45, 0)), mesh(box(0.44, 0.5, 0.06), toon(col), V(0, 0.72, -0.2)));
  for (const [x, z] of [[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.19], [0.19, 0.19]]) g.add(mesh(box(0.05, 0.45, 0.05), toon("#2f3a5a"), V(x, 0.22, z)));
  return g;
};
export const duck = () => { const g = new THREE.Group(); g.name = "pato"; const b = mesh(new THREE.SphereGeometry(0.22, 12, 8), toon("#fbfaf6"), V(0, 0.1, 0)); b.scale.set(1.3, 0.8, 1); g.add(b, mesh(new THREE.SphereGeometry(0.12, 10, 8), toon("#fbfaf6"), V(0.22, 0.32, 0))); const bk = mesh(new THREE.ConeGeometry(0.05, 0.14, 6), toon("#f2a33a"), V(0.38, 0.3, 0)); bk.rotation.z = -Math.PI / 2; g.add(bk); return g; };

// ------------------------------------------------------------------ interiores (paredes com vão de verdade)
/** vão numa parede: de a até b ao longo da parede, de y0 até y1. vidro: janela (com vidro e moldura); senão porta */
export type Furo = { a: number; b: number; y0: number; y1: number; porta?: boolean };
const vidroMat = new THREE.MeshBasicMaterial({ color: "#cfe6f2", transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide });
/** parede reta ao longo de x (eixo "x", em z = fixo) ou de z (eixo "z", em x = fixo), com vãos */
export const parede = (P: THREE.Object3D, eixo: "x" | "z", fixo: number, de: number, ate: number, h: number, cor: string, furos: Furo[] = [], esp = 0.16) => {
  const cortes = [de, ...furos.flatMap((f) => [f.a, f.b]), ate].sort((a, b) => a - b);
  const peca = (a: number, b: number, y0: number, y1: number, m = toon(cor), nome = "parede", e = esp) => {
    if (b - a < 0.005 || y1 - y0 < 0.005) return;
    const len = b - a, mid = (a + b) / 2, ym = (y0 + y1) / 2;
    const x = mesh(eixo === "x" ? box(len, y1 - y0, e) : box(e, y1 - y0, len), m, eixo === "x" ? V(mid, ym, fixo) : V(fixo, ym, mid), { cast: false });
    x.name = nome; P.add(x); return x;
  };
  for (let i = 0; i < cortes.length - 1; i++) {
    const a = cortes[i], b = cortes[i + 1];
    const f = furos.find((q) => Math.abs(q.a - a) < 1e-6 && Math.abs(q.b - b) < 1e-6);
    if (!f) { peca(a, b, 0, h); continue; }
    peca(a, b, 0, f.y0); peca(a, b, f.y1, h);
    // moldura branca (nas portas, só em cima e dos lados)
    const fr = toon("#fbf6ea"), t = 0.08;
    peca(a - t, a, f.y0, f.y1, fr, "batente", esp + 0.04); peca(b, b + t, f.y0, f.y1, fr, "batente", esp + 0.04); peca(a - t, b + t, f.y1, f.y1 + t, fr, "batente", esp + 0.04);
    if (!f.porta) {
      peca(a - t, b + t, f.y0 - t, f.y0, fr, "peitoril", esp + 0.12);
      const len = b - a, mid = (a + b) / 2;
      const g = mesh(new THREE.PlaneGeometry(len, f.y1 - f.y0), vidroMat, eixo === "x" ? V(mid, (f.y0 + f.y1) / 2, fixo) : V(fixo, (f.y0 + f.y1) / 2, mid), { cast: false, recv: false, noink: true });
      if (eixo === "z") g.rotation.y = Math.PI / 2; g.name = "vidro"; P.add(g);
      peca(mid - 0.03, mid + 0.03, f.y0, f.y1, fr, "batente", 0.06);
    }
  }
};
/** cômodo retangular (x0..x1, z0..x1): chão, 4 paredes com vãos, teto com lâmpada e telhado em cima */
export const comodo = (P: THREE.Object3D, x0: number, z0: number, x1: number, z1: number, h: number, o: {
  cor: string; chao: THREE.Material; furos?: { n?: Furo[]; s?: Furo[]; l?: Furo[]; o?: Furo[] }; telhado?: string; teto?: string }) => {
  const fu = o.furos ?? {};
  const f = mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2), o.chao, V((x0 + x1) / 2, 0.02, (z0 + z1) / 2), { cast: false }); f.name = "piso"; P.add(f);
  parede(P, "x", z0, x0, x1, h, o.cor, fu.n); parede(P, "x", z1, x0, x1, h, o.cor, fu.s);
  parede(P, "z", x1, z0, z1, h, o.cor, fu.l); parede(P, "z", x0, z0, z1, h, o.cor, fu.o);
  const teto = mesh(box(x1 - x0 + 0.3, 0.16, z1 - z0 + 0.3), toon(o.teto ?? "#fbf6ea"), V((x0 + x1) / 2, h + 0.08, (z0 + z1) / 2), { cast: false }); teto.name = "teto"; P.add(teto);
  if (o.telhado) {
    const w = z1 - z0, rh = Math.min(2.2, w * 0.28);
    const sh = new THREE.Shape([new THREE.Vector2(-w / 2 - 0.5, 0), new THREE.Vector2(w / 2 + 0.5, 0), new THREE.Vector2(0, rh)]);
    const geo = new THREE.ExtrudeGeometry(sh, { depth: x1 - x0 + 0.8, bevelEnabled: false }); geo.translate(0, 0, -(x1 - x0 + 0.8) / 2); geo.rotateY(Math.PI / 2);
    const r = mesh(geo, toon(o.telhado), V((x0 + x1) / 2, h + 0.16, (z0 + z1) / 2), { cast: false }); r.name = "telhado"; P.add(r);
  }
};
const lampada = (P: THREE.Object3D, x: number, z: number, h: number) => {
  P.add(mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.4, 4), toon("#2a2730"), V(x, h - 0.2, z), { cast: false }));
  const l = mesh(new THREE.SphereGeometry(0.16, 12, 8), new THREE.MeshBasicMaterial({ color: "#fff4d0" }), V(x, h - 0.45, z), { cast: false }); l.name = "lâmpada"; P.add(l);
  P.add(mesh(new THREE.ConeGeometry(0.3, 0.2, 14, 1, true), toon("#e2853a"), V(x, h - 0.32, z), { cast: false }));
};
const woodTex = canvasTex(256, 256, (g) => {
  g.fillStyle = "#c8945a"; g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) { g.fillStyle = ["#c08a52", "#d09c62", "#b9834c"][(y / 32) % 3]; g.fillRect(0, y + 2, 256, 28); g.fillStyle = "#8a5a32"; g.fillRect(((y * 7) % 200), y, 4, 32); }
}, [4, 4]);
const tileTex = canvasTex(256, 256, (g) => {
  g.fillStyle = "#e9e2d2"; g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 64) for (let x = 0; x < 256; x += 64) { g.fillStyle = (x + y) % 128 ? "#d8cdb8" : "#f1ebde"; g.fillRect(x + 2, y + 2, 60, 60); }
}, [6, 6]);
const rugTex = (a: string, b: string) => canvasTex(256, 160, (g) => { g.fillStyle = a; g.fillRect(0, 0, 256, 160); g.strokeStyle = b; g.lineWidth = 12; g.strokeRect(14, 14, 228, 132); g.fillStyle = b; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(48 + k * 40, 80, 10, 0, Math.PI * 2); g.fill(); } });
const tapete = (P: THREE.Object3D, w: number, d: number, x: number, z: number, a: string, b: string) => { const t = mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), chaoMat(rugTex(a, b), 3), V(x, 0.03, z), { cast: false }); t.name = "tapete"; P.add(t); };
const caixa = (P: THREE.Object3D, w: number, h: number, d: number, x: number, y: number, z: number, cor: string, nome: string) => { const m = mesh(box(w, h, d), toon(cor), V(x, y, z)); m.name = nome; P.add(m); return m; };
const quadro = (P: THREE.Object3D, tex: THREE.Texture, w: number, h: number, pos: THREE.Vector3, ry: number) => { const m = mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex }), pos, { cast: false }); m.rotation.y = ry; m.name = "quadro"; P.add(m); };
const desenhoTex = (i: number) => canvasTex(128, 128, (g) => {
  g.fillStyle = "#fbfaf6"; g.fillRect(0, 0, 128, 128); g.strokeStyle = "#241726"; g.lineWidth = 6; g.strokeRect(3, 3, 122, 122);
  g.fillStyle = ["#3f8fd2", "#4fb06a", "#e2853a", "#8a5ad8"][i % 4]; g.fillRect(8, 90, 112, 30);
  g.fillStyle = "#ffd23a"; g.beginPath(); g.arc(96, 32, 16, 0, Math.PI * 2); g.fill();
  g.fillStyle = ["#e2453c", "#ff8ab8", "#3f6fb5", "#fbe08a"][i % 4]; g.fillRect(30, 58, 36, 32); g.beginPath(); g.moveTo(24, 58); g.lineTo(48, 36); g.lineTo(72, 58); g.fill();
});

// ------------------------------------------------------------------ céu
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: new THREE.Color("#3f86d8") }, hor: { value: new THREE.Color("#c4dcf2") } },
  vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);} ",
  fragmentShader: `uniform vec3 top; uniform vec3 hor; varying vec3 vP;
  void main(){ float u = clamp(vP.y*1.6,0.0,1.0); gl_FragColor = vec4(mix(hor, top, pow(u,0.7)),1.0);} `,
});

// ------------------------------------------------------------------ os lugares (onde pôr boneco e câmera)
export type Lugar = { nome: string; centro: THREE.Vector3; descricao: string };
// casa e sala de aula: coordenadas do mundo (o grupo de cada uma é posto no lugar)
export const CASA = { x0: -64, x1: -52, z0: -7, z1: 7, h: 3.2 };        // frente (porta) em x = -52, virada pra rua x = -40
export const SALA = { x0: 14, x1: 30, z0: -92, z1: -72, h: 3.4 };      // anexo da escola; porta em x = 14 (pro pátio)
export const LUGARES: Record<string, Lugar> = {
  praca: { nome: "Praça central", centro: V(0, 0, 6), descricao: "fonte no meio (raio 4,2 m), bancos em volta, coreto em (-17, 21), ponto de ônibus em (33.6, -14) com o ônibus parado" },
  prefeitura: { nome: "Prefeitura", centro: V(0, 0, -18.5), descricao: "frente em z = -20 (escadaria até -18), torre com relógio" },
  escola: { nome: "Escola", centro: V(0, 0, -48), descricao: "portão em (0, -48.5), pátio de z -97 a -49 com quadra roxa em (-6, -75), prédio com relógio de frente em z = -98" },
  salaDeAula: { nome: "Sala de aula", centro: V(22, 0, -82), descricao: "interior: lousa na parede leste (x = 30), 12 carteiras viradas pra lousa, mesa da professora em (27.3, -82), porta em (14, -74.9)" },
  lojas: { nome: "Rua das lojas", centro: V(46.5, 0, 0), descricao: "calçada x 45-48; lojas de frente pra oeste: padaria z -28, café -20, sorveteria -12, farmácia -4, floricultura 4, livraria 12, brinquedos 20, mercado 28" },
  bairro: { nome: "Bairro das casas", centro: V(-46.5, 0, 0), descricao: "casas com quintal e cerquinha (x -52 a -48), viradas pra rua x = -40" },
  casa: { nome: "A casa (interior)", centro: V(-58, 0, 0), descricao: "sala + cozinha (z -7 a 0) e quarto (z 0 a 7); porta da rua em (-52, -3); porta do quarto em (-55.9, 0); cama em (-62.75, 3.6), escrivaninha embaixo da janela leste" },
  parque: { nome: "Parque", centro: V(0, 0, 80), descricao: "lago em (0, 95) (16 x 10 m, não dá pra andar), parquinho em (-18, 60), piquenique em (20, 62), carrinho de sorvete em (6, 52)" },
  campo: { nome: "Campo de futebol", centro: V(-85, 0, 90), descricao: "44 x 28 m ao longo de x, traves em x = -106 e -64, arquibancada em z = 73" },
  bombeiros: { nome: "Bombeiros", centro: V(-88, 0, -48), descricao: "quartel vermelho de frente pra rua z = -40, caminhão estacionado na rua" },
  hospital: { nome: "Hospital", centro: V(78, 0, 48), descricao: "frente em z = 48 virada pra rua z = 40, ambulância estacionada" },
  predios: { nome: "Prédios altos", centro: V(85, 0, -85), descricao: "torres de 18 a 36 m (o horizonte da cidade)" },
};

// ------------------------------------------------------------------ carros andando em volta da praça (mão direita)
// pistas de fora (a pista de dentro fica livre pro ônibus no ponto e pros carros parados)
const ROTA = [V(42.5, 0, -42.5), V(-42.5, 0, -42.5), V(-42.5, 0, 42.5), V(42.5, 0, 42.5)];
export const ROTA_LEN = 340;
/** posição e rumo de um carro a s metros do começo da volta (rua norte pro oeste, oeste pro sul, sul pro leste...) */
export const naRota = (s: number) => {
  const u = ((s % ROTA_LEN) + ROTA_LEN) % ROTA_LEN, k = Math.floor(u / 85), f = (u - k * 85) / 85;
  const a = ROTA[k], b = ROTA[(k + 1) % 4], pos = a.clone().lerp(b, f);
  return { pos, ry: Math.atan2(-(b.z - a.z), b.x - a.x) };
};

export class Cidade {
  root = new THREE.Group();
  sky: THREE.Mesh;
  hemi = new THREE.HemisphereLight("#dcecff", "#b49a78", 1.05);
  sun = new THREE.DirectionalLight("#fff3e0", 2.3);
  fog = new THREE.Fog("#c4dcf2", 80, 480);
  carros: THREE.Group[] = [];
  casa = new THREE.Group();
  sala = new THREE.Group();

  constructor() {
    const R = this.root;
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1200, 32, 16), skyMat);
    this.sky.layers.set(NOINK); this.sky.frustumCulled = false;
    R.add(this.sky, this.hemi, this.sun, this.sun.target);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.03;
    const put = (g: THREE.Object3D, x: number, z: number, ry = 0) => { g.position.set(x, 0, z); g.rotation.y = ry; R.add(g); return g; };
    // fachada pra rua: +z (ry 0), -z (π), +x (π/2), -x (-π/2)
    const S = 0, N = Math.PI, L = Math.PI / 2, O = -Math.PI / 2;

    // ================= chão
    const stone = canvasTex(512, 512, (g) => {
      g.fillStyle = "#cfc6b8"; g.fillRect(0, 0, 512, 512);
      for (let y = 0; y < 512; y += 64) for (let x = 0; x < 512; x += 64) { g.fillStyle = ["#dcd3c4", "#c8bfb0", "#d6cdbd", "#bfb6a6"][(x / 64 + (y / 64) * 3) & 3]; g.fillRect(x + 3, y + 3, 58, 58); }
    }, [72, 72]);
    R.add(mesh(new THREE.PlaneGeometry(4000, 4000).rotateX(-Math.PI / 2), toon("#86c060"), V(0, -0.03, 0), { cast: false }));
    R.add(plano(2 * BORDA, 2 * BORDA, chaoMat(stone, 1), 0, 0, 0));
    const grama = chaoMat("#7fbf5a", 2);
    const asf = canvasTex(256, 256, (g) => { g.fillStyle = "#8e8a96"; g.fillRect(0, 0, 256, 256); g.fillStyle = "#fbf4e4"; for (let x = 0; x < 256; x += 64) g.fillRect(x + 8, 124, 36, 8); }, [60, 1]);
    const asfM = chaoMat(asf, 3), asfLiso = chaoMat("#8e8a96", 4), faixa = chaoMat("#fbf4e4", 5);
    for (const c of [-RUA, RUA]) {
      R.add(plano(600, RUA_L, asfM, 0, c, 0, "rua"));
      const v = plano(600, RUA_L, asfM, c, 0, 0, "rua"); v.rotation.y = Math.PI / 2; R.add(v);
    }
    const segs: [number, number][] = [[-BORDA, -RUA - RUA_L / 2], [-RUA + RUA_L / 2, RUA - RUA_L / 2], [RUA + RUA_L / 2, BORDA]];
    for (const c of [-RUA, RUA]) for (const s of [-1, 1]) for (const [a, b] of segs) {
      R.add(plano(b - a, 0.25, faixa, (a + b) / 2, c + s * RUA_L / 2, 0, "meio-fio"));
      R.add(plano(0.25, b - a, faixa, c + s * RUA_L / 2, (a + b) / 2, 0, "meio-fio"));
    }
    for (const cx of [-RUA, RUA]) for (const cz of [-RUA, RUA]) {
      R.add(plano(RUA_L, RUA_L, asfLiso, cx, cz, 0, "cruzamento"));
      for (let k = 0; k < 9; k++) {
        const o = -4 + k;
        for (const s of [-1, 1]) { R.add(plano(0.5, 2.2, faixa, cx + o, cz + s * 7.2, 0, "faixa de pedestre")); R.add(plano(2.2, 0.5, faixa, cx + s * 7.2, cz + o, 0, "faixa de pedestre")); }
      }
      // semáforos nas esquinas opostas
      for (const s of [-1, 1]) { const t = trafficLight(); put(t, cx + s * 6.2, cz + s * 6.2, s > 0 ? S : N); }
    }
    // postes nas calçadas (longe das esquinas)
    for (const c of [-RUA, RUA]) for (const s of [-1, 1]) for (let u = -136; u <= 136; u += 16) {
      if (Math.abs(Math.abs(u) - RUA) < 10) continue;
      put(lampPost(), u, c + s * 5.6); put(lampPost(), c + s * 5.6, u + 8);
    }

    // ================= CENTRO: a praça e a prefeitura
    for (const [x0, x1, z0, z1] of [[-31, -2.5, -18.5, 3.5], [2.5, 31, -18.5, 3.5], [-31, -2.5, 8.5, 31], [2.5, 31, 8.5, 31]]) R.add(plano(x1 - x0, z1 - z0, grama, (x0 + x1) / 2, (z0 + z1) / 2, 0, "grama"));
    { const d = mesh(new THREE.CircleGeometry(8, 48).rotateX(-Math.PI / 2), chaoMat(stone, 3), V(0, 0, 6), { cast: false }); d.name = "chão"; R.add(d); }
    { // a fonte
      const f = new THREE.Group(); f.name = "fonte"; f.position.set(0, 0, 6);
      f.add(mesh(new THREE.CylinderGeometry(4.2, 4.4, 0.6, 40), toon("#e9dcc0"), V(0, 0.3, 0)));
      const agua = mesh(new THREE.CircleGeometry(3.85, 40).rotateX(-Math.PI / 2), new THREE.MeshToonMaterial({ color: "#5fb6e8", gradientMap: GRADMAP }), V(0, 0.52, 0), { cast: false }); agua.name = "água"; f.add(agua);
      f.add(mesh(new THREE.CylinderGeometry(0.4, 0.55, 2.0, 16), toon("#e9dcc0"), V(0, 1.0, 0)));
      f.add(mesh(new THREE.CylinderGeometry(1.4, 0.5, 0.45, 24), toon("#e9dcc0"), V(0, 2.1, 0)));
      f.add(mesh(new THREE.CircleGeometry(1.25, 24).rotateX(-Math.PI / 2), toon("#7fc8f0"), V(0, 2.33, 0), { cast: false }));
      f.add(mesh(new THREE.SphereGeometry(0.3, 14, 10), toon("#7fc8f0"), V(0, 2.6, 0)));
      R.add(f);
    }
    for (let k = 0; k < 4; k++) {
      const a = Math.PI / 4 + (k * Math.PI) / 2, b = bench();
      put(b, Math.cos(a) * 9.5, 6 + Math.sin(a) * 9.5, Math.atan2(-Math.cos(a), -Math.sin(a)));
      put(lampPost(), Math.cos(a) * 12, 6 + Math.sin(a) * 12);
    }
    { // o coreto
      const c = new THREE.Group(); c.name = "coreto";
      c.add(mesh(new THREE.CylinderGeometry(4.2, 4.4, 0.6, 8), toon("#f4a99a"), V(0, 0.3, 0)));
      for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2 + Math.PI / 8; if (k === 1) continue; c.add(mesh(new THREE.CylinderGeometry(0.12, 0.12, 3.0, 8), toon("#fbf6ea"), V(Math.cos(a) * 3.8, 2.1, Math.sin(a) * 3.8))); }
      c.add(mesh(new THREE.ConeGeometry(5.0, 2.2, 8), toon("#8a5aa8"), V(0, 4.7, 0)));
      c.add(mesh(new THREE.SphereGeometry(0.3, 10, 8), toon("#ffd23a"), V(0, 5.9, 0)));
      c.add(mesh(box(1.0, 0.3, 1.6), toon("#e9dcc0"), V(Math.cos(3 * Math.PI / 8) * 4.6, 0.15, Math.sin(3 * Math.PI / 8) * 4.6)).rotateY(-3 * Math.PI / 8));
      put(c, -17, 21);
    }
    for (const [x, z, t] of [[-24, -12, 0], [24, -12, 2], [-12, -14, 2], [12, -14, 0], [24, 22, 0], [16, 28, 2], [-26, 29, 1], [-6, 26, 2], [26, 10, 1], [-27, 2, 0]] as [number, number, number][]) put(tree(1, t), x, z);
    for (const [x, z, w, d, c] of [[-6, -4, 3, 1.2, "#ff8ab8"], [6, -4, 3, 1.2, "#ffd23a"], [-6, 16, 3, 1.2, "#e2453c"], [6, 16, 3, 1.2, "#8a5ad8"]] as [number, number, number, number, string][]) {
      const fl = new THREE.Group(); fl.name = "canteiro"; fl.add(mesh(box(w, 0.35, d), toon("#c8a07a"), V(0, 0.17, 0)), mesh(box(w - 0.2, 0.1, d - 0.2), toon("#4f9a3c"), V(0, 0.38, 0)));
      for (let k = 0; k < 8; k++) fl.add(mesh(new THREE.SphereGeometry(0.1, 8, 6), toon(c), V(-w / 2 + 0.3 + (k % 4) * (w - 0.6) / 3, 0.5, k < 4 ? -0.25 : 0.25), { cast: false }));
      put(assar(fl), x, z);
    }
    // árvores e lixeiras na calçada da praça
    for (const z of [2, 14, 26]) for (const s of [-1, 1]) put(tree(0.9), s * 33.5, z);
    for (const x of [-30, -16, 16, 30]) put(tree(0.9), x, 33.5);
    for (const [x, z] of [[33.4, 8], [-33.4, -12], [10, 33.4]]) put(trashBin(), x, z);
    { // ponto de ônibus (aberto pra rua x = +40)
      const p = new THREE.Group(); p.name = "ponto de ônibus";
      p.add(mesh(box(1.5, 0.1, 3.4), toon("#3f6fb5"), V(0, 2.5, 0)));
      for (const z of [-1.55, 1.55]) p.add(mesh(box(0.1, 2.5, 0.1), toon("#2f3a5a"), V(-0.6, 1.25, z)));
      const vb = mesh(new THREE.PlaneGeometry(3.2, 1.8), vidroMat, V(-0.62, 1.4, 0), { cast: false, recv: false, noink: true }); vb.rotation.y = Math.PI / 2; p.add(vb);
      p.add(mesh(box(0.45, 0.08, 2.6), toon("#c07a3a"), V(-0.3, 0.48, 0)), mesh(box(0.08, 0.45, 0.08), toon("#2f3a5a"), V(-0.3, 0.22, -1.1)), mesh(box(0.08, 0.45, 0.08), toon("#2f3a5a"), V(-0.3, 0.22, 1.1)));
      p.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.8, 8), toon("#8a909b"), V(0.6, 1.4, 1.9)), mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.05, 20).rotateZ(Math.PI / 2), toon("#3f6fb5"), V(0.6, 2.7, 1.9)));
      put(p, 33.6, -14);
    }
    { // a prefeitura (frente em z = -20)
      const p = house(28, 11, 12, "#f7e3b5", 3, { roof: false, porta: false, lados: true, nome: "prefeitura" }); put(p, 0, -26);
      const q = new THREE.Group(); q.name = "prefeitura";
      for (let k = 0; k < 3; k++) q.add(mesh(box(12 - k * 0.6, 0.18 * (k + 1), 0.5), toon("#e9dcc0"), V(0, 0.09 * (k + 1), -18.25 - k * 0.5)));
      for (let k = 0; k < 6; k++) q.add(mesh(new THREE.CylinderGeometry(0.32, 0.36, 6.2, 14), toon("#fbf6ea"), V(-6.25 + k * 2.5, 3.6, -19.0)));
      q.add(mesh(box(14, 0.5, 2.0), toon("#fbf6ea"), V(0, 6.95, -19.4)));
      const sh = new THREE.Shape([new THREE.Vector2(-7.4, 0), new THREE.Vector2(7.4, 0), new THREE.Vector2(0, 2.2)]);
      const pg = new THREE.ExtrudeGeometry(sh, { depth: 2.0, bevelEnabled: false }); pg.translate(0, 0, -1.0);
      q.add(mesh(pg, toon("#e2853a"), V(0, 7.2, -19.4)));
      q.add(mesh(box(2.6, 3.4, 0.12), toon("#5a3424"), V(0, 1.7, -19.97)), mesh(box(0.06, 3.4, 0.14), toon("#3a2418"), V(0, 1.7, -19.95)));
      // torre do relógio
      q.add(mesh(box(5, 6, 5), toon("#fbf6ea"), V(0, 14, -25)));
      const tr = mesh(new THREE.ConeGeometry(4.0, 3.2, 4), toon("#d0643c"), V(0, 18.6, -25)); tr.rotation.y = Math.PI / 4; q.add(tr);
      const clockT = canvasTex(256, 256, (g) => {
        g.fillStyle = "#2f3a5a"; g.beginPath(); g.arc(128, 128, 126, 0, Math.PI * 2); g.fill();
        g.fillStyle = "#fffaf0"; g.beginPath(); g.arc(128, 128, 110, 0, Math.PI * 2); g.fill();
        g.fillStyle = "#2f3a5a"; for (let i = 0; i < 12; i++) { g.save(); g.translate(128, 128); g.rotate((i / 12) * Math.PI * 2); g.fillRect(-5, -100, 10, 20); g.restore(); }
        g.lineCap = "round"; g.strokeStyle = "#241726"; g.lineWidth = 10; g.beginPath(); g.moveTo(128, 128); g.lineTo(128, 52); g.stroke(); g.beginPath(); g.moveTo(128, 128); g.lineTo(180, 128); g.stroke();
      });
      q.add(mesh(new THREE.CircleGeometry(1.8, 40), new THREE.MeshBasicMaterial({ map: clockT }), V(0, 14.4, -22.45), { cast: false }));
      R.add(assar(q));
    }

    // ================= NORTE: a escola
    {
      const sc = house(52, 9.6, 12, "#8fd3c8", 1, { roof: false, porta: false, nome: "escola" }); put(sc, 0, -104);
      const q = new THREE.Group(); q.name = "escola";
      q.add(mesh(box(52.6, 0.5, 12.6), toon("#e2853a"), V(0, 9.85, -104)));
      q.add(mesh(box(3.6, 5, 3.6), toon("#fbf4e4"), V(0, 12.4, -100.2)));
      const tRoof = mesh(new THREE.ConeGeometry(3.0, 2.6, 4), toon("#d0643c"), V(0, 16.2, -100.2)); tRoof.rotation.y = Math.PI / 4; q.add(tRoof);
      const clockT = canvasTex(256, 256, (g) => {
        g.fillStyle = "#2f3a5a"; g.beginPath(); g.arc(128, 128, 126, 0, Math.PI * 2); g.fill();
        g.fillStyle = "#fffaf0"; g.beginPath(); g.arc(128, 128, 110, 0, Math.PI * 2); g.fill();
        g.fillStyle = "#2f3a5a"; for (let i = 0; i < 12; i++) { g.save(); g.translate(128, 128); g.rotate((i / 12) * Math.PI * 2); g.fillRect(-5, -100, 10, 20); g.restore(); }
        g.lineCap = "round"; g.strokeStyle = "#241726"; g.lineWidth = 10; g.beginPath(); g.moveTo(128, 128); g.lineTo(150, 60); g.stroke(); g.beginPath(); g.moveTo(128, 128); g.lineTo(90, 150); g.stroke();
      });
      q.add(mesh(new THREE.CircleGeometry(1.3, 40), new THREE.MeshBasicMaterial({ map: clockT }), V(0, 12.6, -98.38), { cast: false }));
      q.add(mesh(box(4.4, 0.3, 1.4), toon("#e9dcc0"), V(0, 0.15, -97.3)));
      for (const x of [-1.8, 1.8]) q.add(mesh(new THREE.CylinderGeometry(0.2, 0.22, 3.0, 12), toon("#fbf4e4"), V(x, 1.5, -97.0)));
      q.add(mesh(box(4.6, 0.28, 1.6), toon("#e2853a"), V(0, 3.14, -97.3)));
      q.add(mesh(box(2.2, 2.6, 0.1), toon("#3f6fb5"), V(0, 1.3, -97.95)));
      R.add(assar(q));
      // o pátio: chão de cimento claro, quadra roxa e amarela
      R.add(plano(65, 48.5, chaoMat("#e3dccd", 2), 0, -73.25, 0, "pátio"));
      const court = canvasTex(512, 512, (g) => {
        g.fillStyle = "#e2b95a"; g.fillRect(0, 0, 512, 512); g.fillStyle = "#7a6ac8"; g.fillRect(56, 70, 400, 372);
        g.strokeStyle = "#fbf4e4"; g.lineWidth = 8; g.strokeRect(56, 70, 400, 372); g.beginPath(); g.moveTo(56, 256); g.lineTo(456, 256); g.stroke();
        g.beginPath(); g.arc(256, 256, 54, 0, Math.PI * 2); g.stroke();
      });
      const ct = plano(19, 27, chaoMat(court, 3), -6, -75, 0, "quadra"); R.add(ct);
      for (const z of [-88.2, -61.8]) { const gl = new THREE.Group(); gl.name = "trave"; for (const x of [-1, 1]) gl.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.6, 8), toon("#fbfaf6"), V(x, 0.8, 0))); gl.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.1, 8).rotateZ(Math.PI / 2), toon("#fbfaf6"), V(0, 1.6, 0))); put(gl, -6, z); }
      // muro baixo com grade, portão aberto no meio (de frente pra rua z = -40)
      const FZ = -48.5;
      for (const s of [-1, 1]) {
        const x0 = s * 2, x1 = s * 32.5, cx = (x0 + x1) / 2, w = Math.abs(x1 - x0);
        const wall = mesh(box(w, 0.42, 0.26), toon("#c9b3e6"), V(cx, 0.21, FZ)); wall.name = "muro"; R.add(wall);
        const gr = new THREE.Group(); gr.name = "grade"; gr.add(mesh(box(w, 0.06, 0.06), toon("#3f5a8a"), V(cx, 1.02, FZ)));
        for (let x = Math.min(x0, x1) + 0.2; x < Math.max(x0, x1); x += 0.4) gr.add(mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.6, 6), toon("#3f5a8a"), V(x, 0.72, FZ)));
        R.add(assar(gr));
        const post = mesh(box(0.42, 1.6, 0.42), toon("#fbf4e4"), V(x0, 0.8, FZ)); post.name = "pilar do portão"; R.add(post);
        R.add(mesh(new THREE.SphereGeometry(0.2, 12, 10), toon("#e2853a"), V(x0, 1.75, FZ)));
        const side = mesh(box(0.26, 1.1, 49.5), toon("#c9b3e6"), V(s * 32.5, 0.55, -73.25)); side.name = "muro"; R.add(side);
        const back = mesh(box(6.5, 1.1, 0.26), toon("#c9b3e6"), V(s * 29.25, 0.55, -98)); back.name = "muro"; R.add(back);
        const gate = new THREE.Group(); gate.name = "portão";
        for (let k = 0; k < 4; k++) gate.add(mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.0, 6), toon("#3f5a8a"), V(s * (0.25 + k * 0.4), 0.6, 0)));
        gate.add(mesh(box(1.5, 0.06, 0.06), toon("#3f5a8a"), V(s * 0.85, 1.08, 0)), mesh(box(1.5, 0.06, 0.06), toon("#3f5a8a"), V(s * 0.85, 0.16, 0)));
        gate.position.set(x0 + s * 0.2, 0, FZ - 0.3); R.add(gate);
      }
      for (const [x, z, t] of [[-26, -54, 2], [26, -54, 0], [-27, -92, 0], [8, -56, 1], [-24, -70, 0]] as [number, number, number][]) put(tree(1, t), x, z);
      for (const [x, z, ry] of [[-14, -52, N], [10, -52, N], [-29, -80, L], [-29, -64, L]] as [number, number, number][]) put(bench(), x, z, ry);
    }
    // a sala de aula (anexo do pátio; entra pela porta em x = 14)
    {
      const P = this.sala; P.name = "sala de aula"; const s = SALA;
      comodo(P, s.x0, s.z0, s.x1, s.z1, s.h, {
        cor: "#f7e3b5", chao: chaoMat(woodTex, 2), teto: "#fbf6ea",
        furos: {
          o: [{ a: -91, b: -88.6, y0: 0.9, y1: 2.4 }, { a: -86.4, b: -84, y0: 0.9, y1: 2.4 }, { a: -81.6, b: -79.2, y0: 0.9, y1: 2.4 }, { a: -75.5, b: -74.3, y0: 0, y1: 2.3, porta: true }],
          n: [{ a: 17, b: 19.4, y0: 0.9, y1: 2.4 }, { a: 22.5, b: 24.9, y0: 0.9, y1: 2.4 }],
          s: [{ a: 17, b: 19.4, y0: 0.9, y1: 2.4 }, { a: 22.5, b: 24.9, y0: 0.9, y1: 2.4 }],
        },
      });
      // por fora: faixa e telhado de laje
      P.add(mesh(box(16.5, 0.3, 20.5), toon("#e2853a"), V(22, s.h + 0.3, -82), { cast: false }));
      // a lousa na parede leste, por dentro
      const lousa = canvasTex(512, 160, (g) => { g.fillStyle = "#2f5a48"; g.fillRect(0, 0, 512, 160); g.strokeStyle = "rgba(240,240,230,.7)"; g.lineWidth = 5; g.beginPath(); g.moveTo(40, 110); g.quadraticCurveTo(120, 30, 200, 100); g.stroke(); g.beginPath(); g.arc(330, 80, 34, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.moveTo(400, 120); g.lineTo(470, 40); g.stroke(); });
      quadro(P, lousa, 5.4, 1.7, V(29.9, 1.75, -82), -Math.PI / 2);
      caixa(P, 0.08, 0.1, 5.8, 29.86, 0.85, -82, "#c8a07a", "moldura da lousa"); caixa(P, 0.08, 0.1, 5.8, 29.86, 2.65, -82, "#c8a07a", "moldura da lousa");
      // mesa da professora, globo
      caixa(P, 0.9, 0.08, 1.8, 27.3, 0.78, -82, "#a8703a", "mesa da professora"); caixa(P, 0.8, 0.72, 0.08, 27.3, 0.37, -82.85, "#8a5a32", "mesa da professora"); caixa(P, 0.8, 0.72, 0.08, 27.3, 0.37, -81.15, "#8a5a32", "mesa da professora");
      { const c = chair("#3f6fb5"); c.position.set(28.3, 0, -82); c.rotation.y = -Math.PI / 2; P.add(c); }
      P.add(mesh(new THREE.SphereGeometry(0.18, 16, 10), toon("#3f8fd2"), V(27.3, 1.1, -82.5)), mesh(new THREE.CylinderGeometry(0.03, 0.08, 0.16, 8), toon("#2f3a5a"), V(27.3, 0.9, -82.5)));
      // 12 carteiras viradas pra lousa
      for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) {
        const x = 17.4 + r * 2.4, z = -87 + c * 5;
        const d = new THREE.Group(); d.name = "carteira"; d.position.set(x, 0, z);
        d.add(mesh(box(0.55, 0.05, 1.0), toon("#e2b96a"), V(0, 0.72, 0)));
        for (const [a, b] of [[-0.22, -0.42], [0.22, -0.42], [-0.22, 0.42], [0.22, 0.42]]) d.add(mesh(box(0.05, 0.7, 0.05), toon("#2f3a5a"), V(a, 0.35, b)));
        P.add(d);
        const ch = chair(["#e2453c", "#3f8f6a", "#ffd23a"][(r + c) % 3]); ch.position.set(x - 0.65, 0, z); ch.rotation.y = Math.PI / 2; P.add(ch);
      }
      // desenhos das crianças na parede norte, relógio na parede sul, estante
      for (let k = 0; k < 4; k++) quadro(P, desenhoTex(k), 0.7, 0.7, V(20.8 + k * 0.9 + (k > 1 ? 4 : 0), 2.0, -91.9), 0);
      const rel = canvasTex(128, 128, (g) => { g.fillStyle = "#e2453c"; g.beginPath(); g.arc(64, 64, 62, 0, Math.PI * 2); g.fill(); g.fillStyle = "#fffaf0"; g.beginPath(); g.arc(64, 64, 52, 0, Math.PI * 2); g.fill(); g.strokeStyle = "#241726"; g.lineWidth = 6; g.lineCap = "round"; g.beginPath(); g.moveTo(64, 64); g.lineTo(64, 24); g.moveTo(64, 64); g.lineTo(90, 70); g.stroke(); });
      quadro(P, rel, 0.6, 0.6, V(21, 2.6, -72.1), Math.PI);
      caixa(P, 0.45, 1.6, 2.4, 29.6, 0.8, -76, "#a8703a", "estante");
      for (let k = 0; k < 8; k++) caixa(P, 0.3, 0.32, 0.12, 29.55, 0.5 + (k % 3) * 0.5, -77 + Math.floor(k / 3) * 0.6 + (k % 2) * 0.18, ["#e2453c", "#3f6fb5", "#ffd23a", "#4fb06a"][k % 4], "livro");
      lampada(P, 19, -82, s.h); lampada(P, 25, -82, s.h);
      R.add(P);
    }

    // ================= LESTE: a rua das lojas (de frente pra oeste, x = 48)
    const LOJAS: [Icone, string][] = [["pao", "padaria"], ["cafe", "café"], ["sorvete", "sorveteria"], ["cruzVerde", "farmácia"], ["flor", "floricultura"], ["livro", "livraria"], ["brinquedo", "loja de brinquedos"], ["maca", "mercado"]];
    LOJAS.forEach(([ic, nome], k) => {
      const z = -28 + k * 8, h = [7, 8.4, 9.8, 7.6, 8.4, 12.4, 7, 9.8][k];
      put(house(7.8, h, 10, HOUSE_COLS[(k * 4 + 1) % 9], k, { shop: true, flat: h > 12, placa: ic, nome }), 53, z, O);
    });
    for (const z of [-21, -19]) put(cafeTable(), 46.2, z);
    for (let k = 0; k < 4; k++) { // baldes de flor na floricultura
      const b = new THREE.Group(); b.name = "balde de flores"; b.position.set(47.4, 0, 2.2 + k * 0.62);
      b.add(mesh(new THREE.CylinderGeometry(0.2, 0.16, 0.42, 12), toon(["#3f6fb5", "#e2853a", "#3f8f6a", "#8a5ad8"][k]), V(0, 0.21, 0)));
      for (let j = 0; j < 6; j++) b.add(mesh(new THREE.SphereGeometry(0.07, 8, 6), toon(["#e2453c", "#ffd23a", "#ff8ab8", "#fbfaf6", "#c9b3e6"][(j + k) % 5]), V(Math.cos(j * 1.1) * 0.12, 0.52 + (j % 2) * 0.08, Math.sin(j * 1.1) * 0.12)));
      b.add(mesh(new THREE.SphereGeometry(0.17, 10, 8), toon("#4f9a3c"), V(0, 0.42, 0)));
      R.add(assar(b));
    }
    for (let k = 0; k < 3; k++) { // caixotes de fruta no mercado
      const c = new THREE.Group(); c.name = "caixote de frutas"; c.position.set(47.3, 0, 25.6 + k * 0.75);
      c.add(mesh(box(0.6, 0.4, 0.6), toon("#c8a07a"), V(0, 0.2, 0)));
      for (let j = 0; j < 4; j++) c.add(mesh(new THREE.SphereGeometry(0.11, 8, 6), toon(["#e2453c", "#ffd23a", "#4fb06a"][k]), V(-0.14 + (j % 2) * 0.28, 0.46, -0.14 + Math.floor(j / 2) * 0.28)));
      R.add(assar(c));
    }
    put(hydrant(), 45.6, 11); put(trashBin(), 45.6, -12);
    // atrás das lojas: prédios de frente pras ruas norte e sul
    for (let x = 62, k = 0; x < 126; k++) { const w = 9 + (k % 3) * 2; put(house(w, [9.3, 12.4, 15.5][k % 3], 10, HOUSE_COLS[(k * 2 + 3) % 9], k + 7, { flat: k % 2 === 0, lados: true }), x + w / 2, -27, N); put(house(w, [12.4, 9.3, 15.5][k % 3], 10, HOUSE_COLS[(k * 5 + 2) % 9], k + 11, { flat: k % 2 === 1, lados: true }), x + w / 2, 27, S); x += w + 1; }
    // o miolo do quarteirão das lojas: um bosque
    R.add(plano(60, 40, grama, 94, 0, 0, "grama"));
    for (const [x, z, t] of [[70, -10, 0], [86, 6, 2], [104, -8, 1], [118, 10, 0], [76, 14, 1], [96, -14, 2], [112, -2, 0], [68, 4, 2], [90, -4, 1], [120, -12, 2], [104, 12, 0]] as [number, number, number][]) put(tree(1.1, t), x, z);
    for (const [x, z, ry] of [[80, -2, 0], [98, 4, Math.PI]] as [number, number, number][]) put(bench(), x, z, ry);

    // ================= OESTE: o bairro das casas e a CASA
    R.add(plano(4, 70, grama, -50, 0, 0, "quintal"));
    for (const [z, w, k] of [[-30, 8, 0], [-20.5, 8, 1], [20.5, 8, 2], [30, 8, 3]] as [number, number, number][]) {
      put(house(w, 6.2, 8, HOUSE_COLS[(k * 3 + 4) % 9], k + 30, {}), -56, z, L);
    }
    // cerquinha branca na frente dos quintais (portãozinho aberto na frente de cada porta)
    { const fz = new THREE.Group(); fz.name = "cerca";
      const gaps = [-30, -20.5, -3, 20.5, 30];
      for (let z = -34.8; z < 35; z += 0.5) { if (gaps.some((g) => Math.abs(z - g) < 0.75)) continue; fz.add(mesh(box(0.08, 0.8, 0.12), toon("#fbfaf6"), V(-48.3, 0.4, z))); }
      for (const y of [0.3, 0.6]) for (let k = 0; k < gaps.length + 1; k++) { const a = k === 0 ? -35 : gaps[k - 1] + 0.75, b = k === gaps.length ? 35 : gaps[k] - 0.75; fz.add(mesh(box(0.05, 0.08, b - a), toon("#fbfaf6"), V(-48.3, y, (a + b) / 2))); }
      R.add(assar(fz)); }
    for (const z of [-30, -20.5, -3, 20.5, 30]) R.add(plano(4, 1.2, chaoMat(stone, 3), -50, z, 0, "caminho"));
    for (const [z, t] of [[-25, 2], [-12, 0], [12, 2], [25, 0]] as [number, number][]) put(tree(0.8, t), -50, z);
    { const cx = new THREE.Group(); cx.name = "caixa de correio"; cx.add(mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.0, 6), toon("#6b4a32"), V(0, 0.5, 0)), mesh(box(0.25, 0.25, 0.45), toon("#3f6fb5"), V(0, 1.1, 0))); put(cx, -48.6, -4.6); }
    // a CASA (interior de verdade)
    {
      const P = this.casa; P.name = "casa"; const c = CASA;
      comodo(P, c.x0, c.z0, c.x1, c.z1, c.h, {
        cor: "#f6c2d4", chao: chaoMat(woodTex, 2), telhado: "#d0643c",
        furos: {
          l: [{ a: -3.6, b: -2.4, y0: 0, y1: 2.2, porta: true }, { a: 2.5, b: 5, y0: 1.0, y1: 2.2 }],
          n: [{ a: -62, b: -60, y0: 1.1, y1: 2.2 }, { a: -57.5, b: -55.5, y0: 1.0, y1: 2.2 }],
          s: [{ a: -62, b: -60.5, y0: 1.0, y1: 2.2 }],
          o: [{ a: -5.6, b: -3.8, y0: 1.2, y1: 2.2 }],
        },
      });
      parede(P, "x", 0, c.x0, c.x1, c.h, "#fbe7b0", [{ a: -56.5, b: -55.3, y0: 0, y1: 2.2, porta: true }], 0.14);
      // ---- sala + cozinha (z -7 a 0)
      tapete(P, 2.6, 1.8, -54.4, -3.4, "#3f8fd2", "#ffd23a");
      const sofa = new THREE.Group(); sofa.name = "sofá"; sofa.position.set(-54.4, 0, -1.0);
      sofa.add(mesh(box(2.2, 0.42, 0.85), toon("#e2853a"), V(0, 0.32, 0)), mesh(box(2.2, 0.6, 0.22), toon("#d0753a"), V(0, 0.75, 0.32)));
      for (const s of [-1, 1]) sofa.add(mesh(box(0.22, 0.6, 0.85), toon("#d0753a"), V(s * 1.0, 0.4, 0)));
      for (const s of [-1, 1]) sofa.add(mesh(box(0.9, 0.12, 0.6), toon("#f2a35a"), V(s * 0.46, 0.58, -0.05)));
      P.add(sofa);
      caixa(P, 1.0, 0.06, 0.6, -54.4, 0.42, -3.4, "#a8703a", "mesinha"); caixa(P, 0.9, 0.4, 0.5, -54.4, 0.2, -3.4, "#8a5a32", "mesinha");
      caixa(P, 2.0, 0.5, 0.45, -54.4, 0.25, -6.6, "#8a5a32", "rack");
      caixa(P, 1.3, 0.75, 0.08, -54.4, 0.95, -6.55, "#2a2730", "televisão");
      quadro(P, canvasTex(128, 80, (g) => { g.fillStyle = "#5fb6e8"; g.fillRect(0, 0, 128, 80); g.fillStyle = "#4fb06a"; g.fillRect(0, 54, 128, 26); g.fillStyle = "#ffd23a"; g.beginPath(); g.arc(98, 22, 12, 0, Math.PI * 2); g.fill(); }), 1.18, 0.64, V(-54.4, 0.95, -6.5), 0);
      // cozinha: balcão com fogão na parede oeste, geladeira, mesa com 4 cadeiras
      caixa(P, 0.65, 0.9, 3.2, -63.55, 0.45, -5.2, "#fbf6ea", "balcão"); caixa(P, 0.7, 0.06, 3.25, -63.55, 0.93, -5.2, "#8a909b", "balcão");
      for (const z of [-6.0, -5.5]) P.add(mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.03, 14), toon("#2a2730"), V(-63.5, 0.97, z), { cast: false }));
      caixa(P, 0.75, 1.9, 0.75, -63.45, 0.95, -0.55, "#e9eef4", "geladeira"); caixa(P, 0.05, 0.5, 0.05, -63.05, 1.3, -0.85, "#8a909b", "geladeira");
      caixa(P, 1.2, 0.06, 1.0, -60.2, 0.76, -3.2, "#c07a3a", "mesa"); for (const [a, b] of [[-0.5, -0.4], [0.5, -0.4], [-0.5, 0.4], [0.5, 0.4]]) caixa(P, 0.06, 0.74, 0.06, -60.2 + a, 0.37, -3.2 + b, "#8a5a32", "mesa");
      for (const [dx, dz, ry] of [[0, -0.85, 0], [0, 0.85, Math.PI], [-0.95, 0, Math.PI / 2], [0.95, 0, -Math.PI / 2]] as [number, number, number][]) { const ch = chair("#3f8f6a"); ch.position.set(-60.2 + dx, 0, -3.2 + dz); ch.rotation.y = ry; P.add(ch); }
      P.add(mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.1, 16), toon("#e2453c"), V(-60.2, 0.84, -3.2)));
      lampada(P, -58, -3.5, c.h);
      // ---- quarto (z 0 a 7)
      tapete(P, 2.0, 1.4, -58.2, 3.6, "#c9b3e6", "#fbfaf6");
      const cama = new THREE.Group(); cama.name = "cama"; cama.position.set(-62.75, 0, 3.6);
      cama.add(mesh(box(2.1, 0.3, 1.2), toon("#a8703a"), V(0, 0.2, 0)), mesh(box(2.0, 0.22, 1.1), toon("#fbfaf6"), V(0, 0.46, 0)));
      cama.add(mesh(box(1.35, 0.1, 1.16), toon("#3f8fd2"), V(0.33, 0.6, 0)), mesh(box(0.42, 0.14, 0.75), toon("#fbf6ea"), V(-0.72, 0.62, 0)));
      cama.add(mesh(box(0.1, 1.0, 1.24), toon("#8a5a32"), V(-1.08, 0.5, 0)));
      P.add(cama);
      caixa(P, 0.5, 0.55, 0.45, -63.5, 0.28, 5.0, "#a8703a", "criado-mudo");
      P.add(mesh(new THREE.CylinderGeometry(0.12, 0.17, 0.24, 12), toon("#ffd23a"), V(-63.5, 0.72, 5.0)));
      caixa(P, 1.6, 2.1, 0.6, -57.6, 1.05, 6.6, "#c07a3a", "guarda-roupa"); caixa(P, 0.03, 1.9, 0.02, -57.6, 1.05, 6.29, "#8a5a32", "guarda-roupa");
      // escrivaninha embaixo da janela leste, com computador
      caixa(P, 0.6, 0.05, 1.4, -52.45, 0.74, 3.75, "#e2b96a", "escrivaninha"); for (const dz of [-0.62, 0.62]) caixa(P, 0.55, 0.72, 0.05, -52.45, 0.36, 3.75 + dz, "#c08a52", "escrivaninha");
      caixa(P, 0.06, 0.36, 0.55, -52.3, 1.0, 3.75, "#2a2730", "computador"); caixa(P, 0.15, 0.03, 0.4, -52.6, 0.78, 3.75, "#d8dde4", "teclado");
      { const ch = chair("#e2453c"); ch.position.set(-53.3, 0, 3.75); ch.rotation.y = Math.PI / 2; P.add(ch); }
      // estante de brinquedos na parede do meio, pôster em cima da cama
      caixa(P, 1.2, 1.1, 0.3, -60.0, 0.55, 0.28, "#fbf6ea", "estante");
      P.add(mesh(new THREE.SphereGeometry(0.13, 14, 10), toonMap(ballTex), V(-60.3, 1.24, 0.28)), mesh(box(0.2, 0.25, 0.2), toon("#e2453c"), V(-59.75, 1.23, 0.28)));
      quadro(P, canvasTex(128, 160, (g) => { g.fillStyle = "#2f3a5a"; g.fillRect(0, 0, 128, 160); g.fillStyle = "#ffd23a"; g.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k / 10) * Math.PI * 2, r = k % 2 ? 20 : 46; g.lineTo(64 + Math.cos(a) * r, 74 + Math.sin(a) * r); } g.fill(); g.fillStyle = "#fbfaf6"; for (const [x, y] of [[20, 20], [100, 30], [30, 130], [108, 120]]) { g.beginPath(); g.arc(x, y, 4, 0, Math.PI * 2); g.fill(); } }), 0.8, 1.0, V(-63.9, 1.75, 3.6), Math.PI / 2);
      lampada(P, -58, 3.5, c.h);
      R.add(P);
    }
    // casas de trás (fileiras viradas pra leste)
    for (const cx of [-82, -106]) for (let z = -30, k = 0; z <= 30; z += 10, k++) { put(house(8, k % 3 === 1 ? 6.2 : 9.3, 8, HOUSE_COLS[(k * 2 + (cx === -82 ? 5 : 1)) % 9], k + (cx === -82 ? 40 : 50), {}), cx, z, L); put(tree(0.8, k % 3), cx - 8, z + 5); }

    // ================= NORDESTE: prédios altos
    for (const [x, z, w, h, k] of [[56, -55, 14, 24, 0], [78, -55, 14, 30, 1], [100, -55, 14, 21, 2], [120, -56, 12, 27, 3], [60, -84, 16, 33, 4], [86, -84, 14, 36, 5], [112, -86, 16, 24, 6], [62, -112, 14, 27, 7], [90, -114, 16, 21, 8], [116, -112, 14, 30, 9]] as [number, number, number, number, number][]) {
      put(house(w, h, 14, HOUSE_COLS[(k * 4 + 2) % 9], k + 60, { flat: true, lados: true }), x, z, S);
    }
    // ================= NOROESTE: os bombeiros + casas
    {
      put(house(24, 9.3, 16, "#e2705a", 3, { roof: false, porta: false, lados: true, placa: "fogo", nome: "bombeiros" }), -88, -56, S);
      const q = new THREE.Group(); q.name = "bombeiros";
      const porta = canvasTex(128, 128, (g) => { g.fillStyle = "#b8352c"; g.fillRect(0, 0, 128, 128); g.fillStyle = "#d84a3c"; for (let y = 8; y < 128; y += 20) g.fillRect(4, y, 120, 12); g.fillStyle = "#cfe6f2"; for (let x = 10; x < 120; x += 30) g.fillRect(x, 30, 22, 14); });
      for (const x of [-94, -82]) { q.add(mesh(new THREE.PlaneGeometry(5, 4.2), toonMap(porta), V(x, 2.1, -47.97), { cast: false })); q.add(mesh(box(5.4, 0.2, 0.2), toon("#fbf6ea"), V(x, 4.3, -47.95))); }
      q.add(mesh(box(4, 4, 4), toon("#e2705a"), V(-79, 11.3, -60)), mesh(box(4.4, 0.4, 4.4), toon("#fbf6ea"), V(-79, 13.5, -60)));
      R.add(assar(q));
      R.add(plano(24, 2.5, chaoMat("#8e8a96", 3), -88, -46.6, 0, "entrada"));
      const ft = fireTruck(); put(ft, -84, -43.4, Math.PI);
    }
    for (let z = -60, k = 0; z >= -122; z -= 10, k++) put(house(8, k % 2 ? 9.3 : 6.2, 8, HOUSE_COLS[(k * 5 + 3) % 9], k + 70, {}), -52, z, L);
    for (const [x, z, w, h, k] of [[-90, -86, 14, 18, 0], [-112, -86, 14, 15, 1], [-90, -112, 16, 21, 2], [-114, -112, 14, 18, 3], [-112, -58, 12, 12, 4]] as [number, number, number, number, number][]) put(house(w, h, 12, HOUSE_COLS[(k * 3 + 6) % 9], k + 80, { flat: true, lados: true }), x, z, S);
    // ================= SUDESTE: o hospital + prédios
    {
      put(house(40, 12.4, 16, "#f4f4f0", 4, { roof: false, porta: false, lados: true, placa: "cruzVermelha", nome: "hospital" }), 78, 56, N);
      const q = new THREE.Group(); q.name = "hospital";
      q.add(mesh(box(8, 0.3, 3.2), toon("#3f8fd2"), V(78, 3.2, 46.6)));
      for (const x of [74.4, 81.6]) q.add(mesh(new THREE.CylinderGeometry(0.12, 0.12, 3.1, 10), toon("#fbf6ea"), V(x, 1.55, 45.4)));
      q.add(mesh(box(3.0, 2.6, 0.1), new THREE.MeshBasicMaterial({ color: "#cfe6f2" }), V(78, 1.3, 47.96), { cast: false }));
      R.add(assar(q));
      put(van(), 70, 43.4, Math.PI);
    }
    R.add(plano(75, 12, grama, 87.5, 72, 0, "grama"));
    for (const [x, z, t] of [[56, 72, 0], [70, 71, 2], [86, 73, 1], [100, 71, 0], [116, 72, 2]] as [number, number, number][]) put(tree(1, t), x, z);
    for (const [x, z, w, h, k] of [[64, 86, 14, 18, 0], [88, 88, 16, 24, 1], [114, 86, 14, 15, 2], [64, 114, 14, 21, 3], [90, 114, 16, 18, 4], [116, 114, 14, 27, 5], [116, 58, 12, 15, 6]] as [number, number, number, number, number][]) put(house(w, h, 12, HOUSE_COLS[(k * 5 + 1) % 9], k + 90, { flat: true, lados: true }), x, z, N);
    // ================= SUL: o parque com lago
    {
      R.add(plano(64, 74, grama, 0, 85, 0, "grama do parque"));
      const sand = mesh(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), chaoMat("#ead9a8", 3), V(0, 0, 95), { cast: false }); sand.scale.set(17.2, 1, 11.2); sand.name = "areia"; R.add(sand);
      const lago = mesh(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), chaoMat("#4fa8de", 4), V(0, 0, 95), { cast: false }); lago.scale.set(16, 1, 10); lago.name = "lago"; R.add(lago);
      const ring = mesh(new THREE.RingGeometry(0.86, 1, 64).rotateX(-Math.PI / 2), chaoMat(stone, 4), V(0, 0, 95), { cast: false }); ring.scale.set(26, 1, 20); ring.name = "caminho"; R.add(ring);
      for (const [x, z, r] of [[-5, 92, 0.4], [4, 97, -0.8], [8, 92, 2.5]] as [number, number, number][]) { const d = duck(); d.position.set(x, 0, z); d.rotation.y = r; R.add(d); }
      // parquinho: escorregador, balanço, gangorra, tanque de areia
      R.add(plano(14, 10, chaoMat("#ead9a8", 3), -18, 60, 0, "areia do parquinho"));
      const play = new THREE.Group(); play.name = "parquinho";
      // escorregador
      play.add(mesh(box(1.0, 0.1, 1.0), toon("#e2453c"), V(-22, 1.8, 58)));
      for (const [a, b] of [[-0.45, -0.45], [0.45, -0.45], [-0.45, 0.45], [0.45, 0.45]]) play.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.8, 6), toon("#3f6fb5"), V(-22 + a, 0.9, 58 + b)));
      for (let k = 0; k < 5; k++) play.add(mesh(box(0.8, 0.06, 0.12), toon("#3f6fb5"), V(-22, 0.35 * (k + 1), 57.3 - k * 0.05)));
      const esc = mesh(box(0.8, 0.06, 2.6), toon("#ffd23a"), V(-22, 0.95, 59.6)); esc.rotation.x = 0.62; play.add(esc);
      // balanço
      for (const x of [-16.5, -12.5]) for (const s of [-1, 1]) { const p = mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.6, 6), toon("#3f8f6a"), V(x, 1.25, 58 + s * 0.5)); p.rotation.x = s * 0.2; play.add(p); }
      play.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 4.2, 6).rotateZ(Math.PI / 2), toon("#3f8f6a"), V(-14.5, 2.5, 58)));
      for (const x of [-15.5, -13.5]) { for (const d of [-0.22, 0.22]) play.add(mesh(new THREE.CylinderGeometry(0.01, 0.01, 1.9, 4), toon("#2a2730"), V(x + d, 1.55, 58))); play.add(mesh(box(0.55, 0.05, 0.25), toon("#e2853a"), V(x, 0.6, 58))); }
      // gangorra
      play.add(mesh(box(0.3, 0.45, 0.3), toon("#8a5ad8"), V(-18, 0.22, 63)));
      const gg = mesh(box(3.2, 0.08, 0.3), toon("#e2853a"), V(-18, 0.5, 63)); gg.rotation.z = 0.18; play.add(gg);
      R.add(assar(play));
      // piquenique e carrinho de sorvete
      for (const [x, z] of [[20, 62], [24, 70]] as [number, number][]) {
        const t = new THREE.Group(); t.name = "mesa de piquenique"; t.add(mesh(box(1.8, 0.08, 0.9), toon("#c07a3a"), V(0, 0.75, 0)));
        for (const s of [-1, 1]) { t.add(mesh(box(1.8, 0.06, 0.3), toon("#c07a3a"), V(0, 0.45, s * 0.7))); t.add(mesh(box(0.08, 0.75, 1.6), toon("#8a5a32"), V(s * 0.7, 0.37, 0))); }
        put(assar(t), x, z);
      }
      { const ic = new THREE.Group(); ic.name = "carrinho de sorvete"; ic.add(mesh(box(1.6, 0.9, 0.8), toon("#fbfaf6"), V(0, 0.75, 0)), mesh(box(1.62, 0.25, 0.82), toon("#ff8ab8"), V(0, 1.0, 0)));
        for (const s of [-1, 1]) { const w = mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.1, 14).rotateX(Math.PI / 2), toon("#2a2730"), V(s * 0.5, 0.3, 0.42)); ic.add(w); }
        ic.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.4, 6), toon("#8a909b"), V(0, 1.9, 0)), mesh(new THREE.ConeGeometry(1.1, 0.5, 12), toon("#ffd23a"), V(0, 2.75, 0)));
        put(assar(ic), 6, 52); }
      for (const [x, z, t] of [[-26, 52, 0], [-28, 72, 1], [-27, 86, 2], [-27, 104, 0], [-20, 118, 1], [-6, 120, 2], [10, 119, 0], [24, 116, 1], [28, 100, 2], [28, 84, 0], [-8, 70, 2], [30, 52, 1], [18, 54, 0]] as [number, number, number][]) put(tree(1 + hash(x) * 0.3, t), x, z);
      for (const [x, z, ry] of [[-14, 76, Math.atan2(14, 19)], [14, 76, Math.atan2(-14, 19)], [0, 72, 0], [-20, 102, Math.PI / 2], [20, 102, -Math.PI / 2]] as [number, number, number][]) put(bench(), x, z, ry);
    }
    // ================= SUDOESTE: casas e o campo de futebol
    for (let x = -52, k = 0; x >= -122; x -= 10, k++) put(house(8, k % 3 === 0 ? 9.3 : 6.2, 8, HOUSE_COLS[(k * 7 + 2) % 9], k + 100, {}), x, 52, N);
    {
      const campo = canvasTex(512, 320, (g) => {
        for (let k = 0; k < 8; k++) { g.fillStyle = k % 2 ? "#5fae48" : "#6bbd52"; g.fillRect(k * 64, 0, 64, 320); }
        g.strokeStyle = "#fbfaf6"; g.lineWidth = 6; g.strokeRect(16, 16, 480, 288); g.beginPath(); g.moveTo(256, 16); g.lineTo(256, 304); g.stroke();
        g.beginPath(); g.arc(256, 160, 44, 0, Math.PI * 2); g.stroke(); g.strokeRect(16, 96, 60, 128); g.strokeRect(436, 96, 60, 128);
      });
      R.add(plano(75, 64, grama, -87.5, 93, 0.002, "grama")); R.add(plano(46, 30, chaoMat(campo, 3), -85, 90, 0.008, "campo"));
      for (const s of [-1, 1]) {
        const gl = new THREE.Group(); gl.name = "trave";
        for (const z of [-1.8, 1.8]) gl.add(mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.2, 8), toon("#fbfaf6"), V(0, 1.1, z)));
        gl.add(mesh(new THREE.CylinderGeometry(0.07, 0.07, 3.7, 8).rotateX(Math.PI / 2), toon("#fbfaf6"), V(0, 2.2, 0)));
        const net = mesh(new THREE.PlaneGeometry(3.6, 2.2), new THREE.MeshBasicMaterial({ color: "#fbfaf6", transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }), V(s * 0.8, 1.1, 0), { cast: false, noink: true });
        net.rotation.y = Math.PI / 2; gl.add(net);
        put(gl, -85 + s * 21, 90);
      }
      const arq = new THREE.Group(); arq.name = "arquibancada";
      for (let k = 0; k < 4; k++) arq.add(mesh(box(28, 0.5, 0.8), toon(k % 2 ? "#3f6fb5" : "#fbfaf6"), V(-85, 0.25 + k * 0.5, 73.4 - k * 0.8)), mesh(box(28, 0.25 + k * 0.5, 0.8), toon("#c8bfb0"), V(-85, (0.25 + k * 0.5) / 2, 73.4 - k * 0.8)));
      R.add(assar(arq));
      for (const [x, z, t] of [[-112, 80, 1], [-112, 100, 0], [-58, 80, 2], [-58, 102, 1], [-90, 116, 0], [-70, 118, 2]] as [number, number, number][]) put(tree(1.1, t), x, z);
    }

    // ================= longe: prédios no horizonte e morros
    for (let k = 0; k < 56; k++) {
      const a = (k / 56) * Math.PI * 2 + hash(k) * 0.05, r = 215 + hash(k + 3) * 45, w = 14 + hash(k + 5) * 10, h = 14 + hash(k + 7) * 30;
      const bx = Math.cos(a) * r, bz = Math.sin(a) * r;
      if (Math.abs(Math.abs(bx) - RUA) < 22 || Math.abs(Math.abs(bz) - RUA) < 22) continue;   // nada em cima das ruas que saem da cidade
      const col = HOUSE_COLS[k % 9];
      const wt = canvasTex(64, 64, (g) => { g.fillStyle = col; g.fillRect(0, 0, 64, 64); g.fillStyle = "#86a8cf"; g.fillRect(16, 18, 32, 30); }, [Math.round(w / 3), Math.round(h / 3)]);
      const b = mesh(box(w, h, w), toonMap(wt), V(Math.cos(a) * r, h / 2, Math.sin(a) * r), { cast: false }); b.rotation.y = -a; b.name = "prédio ao longe"; b.position.set(bx, h / 2, bz); R.add(b);
    }
    for (const [x, z, r] of [[-70, -330, 90], [80, -360, 120], [300, -120, 100], [330, 140, 110], [-320, 60, 100], [-300, -200, 90], [40, 340, 110], [-180, 320, 90], [220, 300, 80]] as [number, number, number][]) R.add(mesh(new THREE.SphereGeometry(r, 24, 12), toon(hash(x) > 0.5 ? "#7fb85a" : "#6aa84f"), V(x, -r * 0.45, z), { cast: false }));

    // ================= carros (a cada quadro: carrosEm(t)) e estacionados
    ["#3f6fb5", "#e2453c", "#ffd23a", "#3f8f6a", "#8a5ad8", "#fbfaf6"].forEach((c) => { const k = car(c); this.carros.push(k); R.add(k); });
    this.carrosEm(0);
    for (const [x, z, ry, c] of [[-20, -36.4, 0, "#e2853a"], [20, 36.4, Math.PI, "#3f8fd2"], [43.6, 62, Math.PI / 2, "#c9b3e6"]] as [number, number, number, string][]) { const k = car(c); put(k, x, z, ry); }
    { const b = bus(); put(b, 37.4, -11, -Math.PI / 2); }   // o ônibus parado no ponto
  }

  /** os carros dando a volta na praça (pista da direita), espaçados; v em m/s */
  carrosEm(t: number, v = 8) {
    this.carros.forEach((c, i) => { const p = naRota(t * v + (i * ROTA_LEN) / this.carros.length + 20); c.position.copy(p.pos); c.rotation.y = p.ry; });
  }
  /** sol e sombra em volta do foco. raio = meia-largura da caixa da sombra (8-12 m num plano normal, 150 na cidade inteira) */
  luz(foco: THREE.Vector3, raio = 12, dir = V(0.45, 0.8, 0.4)) {
    this.sun.position.copy(foco).addScaledVector(dir.clone().normalize(), 300); this.sun.target.position.copy(foco);
    const sc = this.sun.shadow.camera; sc.left = -raio; sc.right = raio; sc.top = raio; sc.bottom = -raio; sc.near = 50; sc.far = 600; sc.updateProjectionMatrix();
    const ms = raio > 40 ? 4096 : 2048;
    if (this.sun.shadow.mapSize.x !== ms) { this.sun.shadow.mapSize.set(ms, ms); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null as unknown as THREE.WebGLRenderTarget; }
  }
  /** céu atrás da câmera e neblina (perto/longe) */
  ceu(cam: THREE.Camera, scene: THREE.Scene, perto = 80, longe = 480) {
    this.sky.position.copy(cam.position); this.fog.near = perto; this.fog.far = longe; scene.fog = this.fog; scene.background = null;
  }
}
