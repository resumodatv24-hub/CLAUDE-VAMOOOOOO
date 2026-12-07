// "Nessa cidade, toda vez que alguém espirra, o tempo para por dez segundos" — short de 60 s em 3D (o Tito e o Rafa).
// Um lugar só: a rua das lojas (z > 16,5), a rua dos carros (10,5 < z < 16,5), a calçada da escola e o pátio (z < 8,6).
// Quando alguém espirra, o mundo inteiro congela (tw = o relógio do mundo para) menos quem espirrou: o Gelo.tsx pinta
// tudo de azul-gelo e sem cor, menos o boneco de `sneezer()` (máscara). Tempos de voz/gelo/words_guia.json.
import * as THREE from "three";
import { Char, toon, GRADMAP } from "./chars";
import { NOINK } from "../pisa/ink";

export const FPS = 30;
export const TOTAL = 60 * FPS;

// palavras (s) — voz/gelo/words_guia.json (a voz do ElevenLabs é encaixada nesses tempos pelo voz/encaixa.py)
export const T = {
  espirra: 2.03, tempo: 2.74, dez: 3.5, menos: 4.66, espirrou0: 5.27, proibido: 7.67,
  tito: 8.92, alergico: 9.38, tudo: 10.14, poeira: 10.54, gato: 10.94, perfume: 11.33, flor: 11.88,
  espirro: 12.83, congelava: 13.47, cidade: 14.1, ninguem: 15.4, gostava: 15.66,
  escola: 17.31, rafa: 17.96, valentao: 18.47, chamava: 18.98, gelo: 19.82, todo: 20.78, ria: 21.36,
  dia: 22.56, bola: 23.0, rua: 24.2, correu: 25.22, buscar: 25.67,
  hora: 27.12, espirrou: 27.87, parou: 29.15, viu: 30.31, caminhao: 31.2, metros: 32.1, rafa2: 32.59,
  correu2: 34.29, agarrou: 34.7, puxou: 35.83, calcada: 36.63,
  voltou: 38.72, passou: 39.65, entendeu: 41.52, aplaudiu: 43.27, tito2: 43.75,
  agora: 44.87, zoa: 45.99, espirra2: 47.67, volta: 48.75, saude: 50.02,
  flores: 51.79, brincadeira: 52.79, espirrou3: 54.43, comenta: 56.89,
};
/** o "TCHIM" de cada espirro (o homem no começo, depois o Tito quatro vezes) */
export const SNEEZES = [2.0, 12.75, 27.8, 47.6, 54.35];
/** o tempo parado: [começo, fim, some devagar?] */
export const FREEZES: [number, number, boolean][] = [[2.05, 6.55, false], [12.8, 14.95, false], [27.85, T.voltou, true], [47.65, T.volta, true], [54.4, 99, false]];
/** o relógio do mundo: para durante o gelo e continua de onde parou */
export const tw = (t: number) => t - FREEZES.reduce((a, [x, y]) => a + Math.max(0, Math.min(t, y) - x), 0);
/** quanto o mundo está congelado (0..1): entra em 0,22 s, sai em 0,35 s (só onde a volta aparece na tela) */
export const frozenK = (t: number) => FREEZES.reduce((a, [x, y, slow]) => {
  if (t < x) return a;
  const inn = Math.min(1, (t - x) / 0.22), out = t < y ? 1 : slow ? Math.max(0, 1 - (t - y) / 0.35) : 0;
  return Math.max(a, inn * out);
}, 0);
/** começo do gelo em que o tempo t está (ou null) */
const freezeOf = (t: number) => FREEZES.find(([x, y]) => t >= x && t < y) ?? null;

export type Light = "day";
export type Shot = { id: number; a: number; b: number; light: Light };
const S = (id: number, a: number, b: number): Shot => ({ id, a: Math.round(a * FPS), b: Math.round(b * FPS), light: "day" });
export const SHOTS: Shot[] = [
  S(1, 0, 2.55),        // a rua das lojas: um homem espirra
  S(2, 2.55, 4.6),      // tudo congela: menino no ar, sorvete, pombos, a moça no meio do passo
  S(3, 4.6, 6.55),      // menos ele: o homem abana a mão na frente da moça congelada
  S(4, 6.55, 8.55),     // a placa: espirrar é proibido (gente tapando o nariz)
  S(5, 8.55, 10.45),    // o Tito, nariz vermelho, alérgico a tudo
  S(6, 10.45, 12.5),    // poeira, gato, perfume, flor
  S(7, 12.5, 14.95),    // ele espirra e a cidade inteira congela (vista de cima, a onda de gelo)
  S(8, 14.95, 17.1),    // ninguém gostava dele (cara feia)
  S(9, 17.1, 20.6),     // o pátio: o Rafa chama ele de Gelo (e imita uma estátua)
  S(10, 20.6, 22.3),    // todo mundo ri
  S(11, 22.3, 24.85),   // a bola do Rafa vai pra rua
  S(12, 24.85, 26.8),   // o Rafa corre pra buscar
  S(13, 26.8, 28.75),   // o Tito no portão: o espirro
  S(14, 28.75, 30.95),  // tudo parou; ele olha e vê
  S(15, 30.95, 33.75),  // o caminhão, a dois metros do Rafa
  S(16, 33.75, 37.95),  // o Tito corre e puxa o Rafa (estátua) pra calçada
  S(17, 37.95, 40.85),  // o tempo volta: o caminhão passa direto
  S(18, 40.85, 42.4),   // todo mundo entendeu
  S(19, 42.4, 44.85),   // a escola inteira aplaude
  S(20, 44.85, 47.0),   // agora ninguém zoa ele
  S(21, 47.0, 50.85),   // ele espirra, o tempo volta: saúde!
  S(22, 50.85, 53.9),   // o Rafa dá flores (de brincadeira)
  S(23, 53.9, 55.3),    // e o Tito espirrou
  S(24, 55.3, 60.01),   // a cidade congelada; o Tito com as flores (Comenta SAÚDE)
];
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const sm = (x: number) => { const u = clamp01(x); return u * u * u * (u * (6 * u - 15) + 10); };
const eo = (x: number) => 1 - (1 - clamp01(x)) ** 3;
const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const hash = (i: number) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const back = (x: number) => { const u = clamp01(x), c1 = 1.9, c3 = c1 + 1; return 1 + c3 * (u - 1) ** 3 + c1 * (u - 1) ** 2; };

// ------------------------------------------------------------------ texturas pintadas
const canvasTex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, rep?: [number, number]) => {
  const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
  draw(cv.getContext("2d")!);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); }
  return t;
};
const toonMap = (map: THREE.Texture, color = "#ffffff") => new THREE.MeshToonMaterial({ map, color, gradientMap: GRADMAP });
const mesh = (g: THREE.BufferGeometry, m: THREE.Material, pos: THREE.Vector3, opts: { cast?: boolean; recv?: boolean; noink?: boolean } = {}) => {
  const x = new THREE.Mesh(g, m);
  x.position.copy(pos);
  x.castShadow = opts.cast ?? true; x.receiveShadow = opts.recv ?? true;
  if (opts.noink) x.layers.set(NOINK);
  return x;
};
const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const sprite = (tex: THREE.Texture, size: number) => {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }));
  s.scale.setScalar(size); s.layers.set(NOINK); return s;
};
function shade(hex: string, k: number) { const c = new THREE.Color(hex); c.multiplyScalar(k); return "#" + c.getHexString(); }

const windowTex = canvasTex(128, 176, (g) => {
  g.fillStyle = "#fbf6ea"; g.fillRect(0, 0, 128, 176);
  g.fillStyle = "#5a7fa8"; g.fillRect(12, 12, 104, 152);
  g.fillStyle = "#86a8cf"; g.fillRect(12, 12, 104, 56);
  g.fillStyle = "#fbf6ea"; g.fillRect(60, 12, 8, 152); g.fillRect(12, 84, 104, 8);
  g.strokeStyle = "#1a1418"; g.lineWidth = 6; g.strokeRect(3, 3, 122, 170);
});
/** vitrine: vidro azul-escuro com prateleiras de coisas coloridas e um reflexo */
const vitrineTex = (i: number) => canvasTex(256, 128, (g) => {
  g.fillStyle = "#3f5f86"; g.fillRect(0, 0, 256, 128);
  const cols = ["#e2453c", "#ffd23a", "#4fb06a", "#ff8ab8", "#fbfaf6", "#8a5ad8", "#e2853a"];
  for (const y of [44, 92]) { g.fillStyle = "#c8a07a"; g.fillRect(8, y, 240, 6);
    for (let k = 0; k < 9; k++) { g.fillStyle = cols[(k + i + y) % 7]; const h = 14 + ((k * 7 + i) % 3) * 8; if ((k + i) % 2) { g.beginPath(); g.arc(22 + k * 26, y - 10, 10, 0, Math.PI * 2); g.fill(); } else g.fillRect(14 + k * 26, y - h, 16, h); } }
  g.fillStyle = "rgba(255,255,255,.22)"; g.beginPath(); g.moveTo(40, 0); g.lineTo(90, 0); g.lineTo(30, 128); g.lineTo(-20, 128); g.fill();
  g.strokeStyle = "#241726"; g.lineWidth = 6; g.strokeRect(3, 3, 250, 122);
});
const winMat = new THREE.MeshBasicMaterial({ map: windowTex, color: new THREE.Color(0.9, 0.92, 0.96) });

// ------------------------------------------------------------------ prédios: cidade lilás/menta/creme com telhado de barro
const ROOFS = ["#d0643c", "#b8502f", "#e07a4a", "#8a5aa8", "#c0583a"];
const shutterCols = ["#ffffff", "#6a4a8a", "#2f8a7a", "#e2856a", "#3f6fb5"];
const HOUSE_COLS = ["#c9b3e6", "#a8e0c8", "#f7e3b5", "#f4a99a", "#a9d3f0", "#fbe08a", "#c4dca0", "#f6c2d4", "#b7e3e0"];
const AWN = ["#e2453c", "#3f8f6a", "#3f6fb5", "#e2853a", "#8a5ad8", "#d84a8a"];
const awningTex = (col: string) => canvasTex(128, 64, (g) => { g.fillStyle = "#fffaf0"; g.fillRect(0, 0, 128, 64); g.fillStyle = col; for (let x = 0; x < 128; x += 32) g.fillRect(x, 0, 16, 64); });
/** casa ou loja (frente em +z local). shop: vitrine larga e toldo listrado no térreo */
const house = (w: number, h: number, d: number, col: string, i: number, opts: { roof?: boolean; shop?: boolean; flat?: boolean } = {}) => {
  const g = new THREE.Group(); g.name = opts.shop ? "loja" : "prédio";
  g.add(mesh(box(w, h, d), toon(col), V(0, h / 2, 0)));
  g.add(mesh(box(w + 0.08, 0.6, d + 0.08), toon(shade(col, 0.78)), V(0, 0.3, 0)));
  g.add(mesh(box(w + 0.3, 0.28, d + 0.3), toon(shade(col, 0.85)), V(0, h - 0.14, 0)));
  if (opts.flat) {
    // prédio de laje: caixa d'água em cima
    g.add(mesh(new THREE.CylinderGeometry(0.7, 0.7, 1.1, 14), toon("#5a8fc4"), V(w * 0.2, h + 0.55, 0)));
    g.add(mesh(box(0.15, 1.2, 0.15), toon("#8a909b"), V(-w * 0.25, h + 0.6, 0)));
  } else if (opts.roof !== false) {
    const rh = Math.min(2.6, w * 0.32);
    const sh = new THREE.Shape([new THREE.Vector2(-w / 2 - 0.35, 0), new THREE.Vector2(w / 2 + 0.35, 0), new THREE.Vector2(0, rh)]);
    const geo = new THREE.ExtrudeGeometry(sh, { depth: d + 0.5, bevelEnabled: false }); geo.translate(0, 0, -(d + 0.5) / 2);
    g.add(mesh(geo, toon(ROOFS[i % ROOFS.length]), V(0, h, 0)));
  }
  const floors = Math.max(1, Math.round(h / 3.1));
  const n = Math.max(1, Math.floor(w / 2.3));
  const scol = shutterCols[i % shutterCols.length];
  for (let k = opts.shop ? 1 : 0; k < floors; k++) for (let c = 0; c < n; c++) {
    const x = -w / 2 + (w * (c + 0.5)) / n, y = 1.7 + k * 3.1;
    if (!opts.shop && k === 0 && c === Math.floor(n / 2)) {
      g.add(mesh(box(1.1, 2.1, 0.1), toon("#5a3424"), V(x, 1.05, d / 2 + 0.03)));
      continue;
    }
    g.add(mesh(new THREE.PlaneGeometry(0.95, 1.3), winMat, V(x, y, d / 2 + 0.02), { cast: false }));
    for (const s of [-1, 1]) g.add(mesh(box(0.42, 1.34, 0.06), toon(scol), V(x + s * 0.7, y, d / 2 + 0.04)));
    g.add(mesh(box(1.2, 0.1, 0.2), toon(shade(col, 0.8)), V(x, y - 0.72, d / 2 + 0.08)));
  }
  if (opts.shop) {
    // vitrine, porta e toldo
    const vit = new THREE.MeshBasicMaterial({ map: vitrineTex(i), color: new THREE.Color(0.95, 0.95, 0.98) });
    g.add(mesh(new THREE.PlaneGeometry(w * 0.42, 1.5), vit, V(-w * 0.22, 1.45, d / 2 + 0.02), { cast: false }));
    g.add(mesh(box(w * 0.46, 0.12, 0.14), toon(shade(col, 0.7)), V(-w * 0.22, 0.66, d / 2 + 0.06)));
    g.add(mesh(box(1.1, 2.2, 0.08), toon("#7a4a2a"), V(w * 0.22, 1.1, d / 2 + 0.03)));
    const aw = mesh(box(w - 0.4, 0.06, 1.1), toonMap(awningTex(AWN[i % AWN.length])), V(0, 2.75, d / 2 + 0.55), { cast: true });
    aw.rotation.x = 0.32; aw.name = "toldo"; g.add(aw);
  }
  return g;
};

// ------------------------------------------------------------------ objetos
const tree = (s = 1) => {
  const g = new THREE.Group(); g.name = "árvore";
  g.add(mesh(new THREE.CylinderGeometry(0.16 * s, 0.24 * s, 2.2 * s, 8), toon("#6b4a32"), V(0, 1.1 * s, 0)));
  g.add(mesh(new THREE.SphereGeometry(1.3 * s, 16, 12), toon("#3f9a5a"), V(0, 2.9 * s, 0)));
  g.add(mesh(new THREE.SphereGeometry(0.9 * s, 14, 10), toon("#52b06a"), V(0.5 * s, 3.6 * s, 0.3 * s)));
  return g;
};
const lampPost = () => {
  const g = new THREE.Group(); g.name = "poste";
  g.add(mesh(new THREE.CylinderGeometry(0.07, 0.1, 3.4, 8), toon("#2f3a5a"), V(0, 1.7, 0)));
  g.add(mesh(new THREE.SphereGeometry(0.26, 14, 10), new THREE.MeshBasicMaterial({ color: "#fff1c8" }), V(0, 3.55, 0), { cast: false }));
  g.add(mesh(new THREE.ConeGeometry(0.34, 0.25, 8), toon("#2f3a5a"), V(0, 3.85, 0)));
  return g;
};
const bench = () => {
  const g = new THREE.Group(); g.name = "banco";
  g.add(mesh(box(1.8, 0.1, 0.5), toon("#c07a3a"), V(0, 0.45, 0)));
  g.add(mesh(box(1.8, 0.4, 0.08), toon("#c07a3a"), V(0, 0.8, -0.24)));
  for (const x of [-0.75, 0.75]) g.add(mesh(box(0.08, 0.45, 0.45), toon("#2f3a5a"), V(x, 0.22, 0)));
  return g;
};
const BALL_R = 0.11;
const ballTex = canvasTex(128, 64, (g) => {
  g.fillStyle = "#fbfaf6"; g.fillRect(0, 0, 128, 64);
  g.fillStyle = "#e2453c"; for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(16 + k * 32, k % 2 ? 18 : 46, 11, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = "#3f6fb5"; g.fillRect(0, 29, 128, 6);
});
const ball = (name: string) => { const b = mesh(new THREE.SphereGeometry(BALL_R, 20, 14), toonMap(ballTex), V(0, 0, 0)); b.name = name; return b; };
/** buquê de flores (pra mão): o papel em cone e as flores em cima */
const bouquet = () => {
  const g = new THREE.Group(); g.name = "buquê";
  const wm = new THREE.MeshToonMaterial({ color: "#f6f0ff", gradientMap: GRADMAP, side: THREE.DoubleSide });
  const wrap = mesh(new THREE.ConeGeometry(0.13, 0.34, 6, 1, true), wm, V(0, 0.02, 0)); wrap.rotation.x = Math.PI; g.add(wrap);
  g.add(mesh(new THREE.TorusGeometry(0.035, 0.012, 6, 12).rotateX(Math.PI / 2), toon("#e2453c"), V(0, -0.06, 0)));
  const cols = ["#e2453c", "#ffd23a", "#ff8ab8", "#e2453c", "#fbfaf6", "#8a5ad8", "#ffd23a"];
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2, r = k === 6 ? 0 : 0.08, top = V(Math.cos(a) * r, 0.3 + (k % 3) * 0.03, Math.sin(a) * r);
    const stem = mesh(new THREE.CylinderGeometry(0.006, 0.006, top.length(), 5).rotateX(Math.PI / 2), toon("#3f8f3a"), top.clone().multiplyScalar(0.5)); stem.lookAt(top); g.add(stem);
    const fl = new THREE.Group(); fl.position.copy(top); g.add(fl);
    for (let j = 0; j < 5; j++) { const pa = (j / 5) * Math.PI * 2; const pt = mesh(new THREE.SphereGeometry(0.03, 8, 6), toon(cols[k]), V(Math.cos(pa) * 0.03, 0, Math.sin(pa) * 0.03)); pt.scale.set(1, 0.45, 1); fl.add(pt); }
    fl.add(mesh(new THREE.SphereGeometry(0.018, 8, 6), toon(k % 2 ? "#e2853a" : "#ffd23a"), V(0, 0.01, 0)));
  }
  for (const a of [0.5, 2.6, 4.4]) { const lf = mesh(new THREE.SphereGeometry(0.05, 8, 6), toon("#4f9a3c"), V(Math.cos(a) * 0.1, 0.2, Math.sin(a) * 0.1)); lf.scale.set(0.5, 1.4, 0.2); lf.rotation.set(0, -a, 0.5); g.add(lf); }
  return g;
};
/** casquinha de sorvete (pra mão); a bola de sorvete é separada (pode pular) */
const cone = () => { const g = new THREE.Group(); g.name = "casquinha"; const c = mesh(new THREE.ConeGeometry(0.05, 0.15, 10), toon("#d89a4a"), V(0, -0.02, 0)); c.rotation.x = Math.PI; g.add(c); return g; };
const broom = () => {
  const g = new THREE.Group(); g.name = "vassoura";
  g.add(mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.15, 6), toon("#b07a4a"), V(0, -0.45, 0)));
  g.add(mesh(box(0.34, 0.12, 0.08), toon("#e2b13a"), V(0, -1.05, 0)));
  return g;
};
const spray = () => { const g = new THREE.Group(); g.name = "perfume"; g.add(mesh(box(0.06, 0.09, 0.04), toon("#ff8ab8"), V(0, 0.02, 0)), mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.03, 6), toon("#d8dde4"), V(0, 0.08, 0))); return g; };
/** gato sentado (frente em +z) */
const cat = () => {
  const g = new THREE.Group(); g.name = "gato";
  const c = "#e2853a";
  const b = mesh(new THREE.SphereGeometry(0.13, 14, 10), toon(c), V(0, 0.13, 0)); b.scale.set(0.9, 1.1, 1.2); g.add(b);
  const h = new THREE.Group(); h.position.set(0, 0.31, 0.06); h.name = "cabeça do gato"; g.add(h);
  h.add(mesh(new THREE.SphereGeometry(0.09, 14, 10), toon(c), V(0, 0, 0)));
  for (const s of [-1, 1]) { const e = mesh(new THREE.ConeGeometry(0.035, 0.07, 4), toon(c), V(0.05 * s, 0.08, 0)); e.rotation.z = -0.3 * s; h.add(e); }
  for (const s of [-1, 1]) h.add(mesh(new THREE.SphereGeometry(0.014, 8, 6), toon("#241726"), V(0.035 * s, 0.015, 0.082)));
  const tail = mesh(new THREE.CapsuleGeometry(0.02, 0.22, 4, 8), toon(c), V(0, 0.1, -0.18)); tail.rotation.x = -0.8; tail.name = "rabo"; g.add(tail);
  return g;
};
/** pombo (asas batendo; frente em +z) */
const pigeon = () => {
  const g = new THREE.Group(); g.name = "pombo";
  const b = mesh(new THREE.SphereGeometry(0.09, 12, 8), toon("#9aa3b5"), V(0, 0, 0)); b.scale.set(0.85, 0.8, 1.35); g.add(b);
  g.add(mesh(new THREE.SphereGeometry(0.055, 10, 8), toon("#6f7a96"), V(0, 0.05, 0.12)));
  const bk = mesh(new THREE.ConeGeometry(0.015, 0.04, 6), toon("#e2b13a"), V(0, 0.045, 0.18)); bk.rotation.x = Math.PI / 2; g.add(bk);
  const wings: THREE.Group[] = [];
  for (const s of [-1, 1]) { const w = new THREE.Group(); w.position.set(0.06 * s, 0.03, 0); const m = mesh(box(0.2, 0.015, 0.11), toon("#b8bfcf"), V(0.1 * s, 0, 0)); w.add(m); g.add(w); wings.push(w); }
  g.userData.wings = wings;
  return g;
};
/** carro (frente em +x) */
const car = (col: string) => {
  const g = new THREE.Group(); g.name = "carro";
  g.add(mesh(box(3.6, 0.7, 1.7), toon(col), V(0, 0.65, 0)));
  g.add(mesh(box(1.9, 0.6, 1.5), toon(shade(col, 1.08)), V(-0.2, 1.28, 0)));
  for (const s of [-1, 1]) g.add(mesh(new THREE.PlaneGeometry(1.6, 0.42), winMat, V(-0.2, 1.3, s * 0.76), { cast: false }).rotateY(s > 0 ? 0 : Math.PI));
  for (const [x, z] of [[-1.15, -0.8], [-1.15, 0.8], [1.15, -0.8], [1.15, 0.8]]) { const w = mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.24, 14), toon("#2a2730"), V(x, 0.34, z)); w.rotation.x = Math.PI / 2; g.add(w); }
  for (const s of [-1, 1]) g.add(mesh(new THREE.SphereGeometry(0.11, 10, 8), new THREE.MeshBasicMaterial({ color: "#fff3c8" }), V(1.8, 0.75, s * 0.55), { cast: false }));
  return g;
};
/** o caminhão (frente em -x: o para-choque fica em x = 0 do grupo, a carroceria vai pra +x) */
const TRUCK_L = 7.0;
const truck = () => {
  const g = new THREE.Group(); g.name = "caminhão";
  const cab = "#e2853a", W = 2.4;
  const lower = mesh(box(2.2, 1.0, W), toon(cab), V(1.1, 0.95, 0)); lower.name = "painel do caminhão"; g.add(lower);
  g.add(mesh(box(2.0, 0.14, W), toon(shade(cab, 0.9)), V(1.2, 2.62, 0)));                          // teto
  g.add(mesh(box(0.12, 1.12, W), toon(shade(cab, 0.85)), V(2.15, 2.0, 0)));                         // fundo da cabine
  for (const s of [-1, 1]) {
    g.add(mesh(box(0.12, 1.12, 0.12), toon(cab), V(0.26, 2.0, s * (W / 2 - 0.06))));                // colunas da frente
    g.add(mesh(box(1.9, 0.5, 0.06), toon(cab), V(1.2, 1.7, s * (W / 2 - 0.03))));                    // porta (embaixo da janela)
  }
  const glass = new THREE.MeshBasicMaterial({ color: "#cfe6f2", transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide });
  const ws = mesh(new THREE.PlaneGeometry(W - 0.2, 1.0), glass, V(0.24, 2.0, 0), { cast: false, noink: true }); ws.rotation.y = Math.PI / 2; ws.name = "para-brisa"; g.add(ws);
  g.add(mesh(box(0.3, 0.7, W - 0.3), toon("#3a3a44"), V(-0.05, 0.85, 0)));                       // grade
  for (let k = 0; k < 4; k++) g.add(mesh(box(0.32, 0.05, W - 0.4), toon("#8a909b"), V(-0.06, 0.62 + k * 0.15, 0), { cast: false }));
  g.add(mesh(box(0.25, 0.25, W + 0.1), toon("#b8bcc4"), V(-0.1, 0.42, 0)));                      // para-choque
  for (const s of [-1, 1]) { const l = mesh(new THREE.SphereGeometry(0.15, 14, 10), new THREE.MeshBasicMaterial({ color: "#fff6cf" }), V(-0.08, 1.05, s * 0.92), { cast: false }); l.name = "farol"; g.add(l); }
  // a carroceria (baú branco com faixa)
  const bauT = canvasTex(256, 128, (q) => { q.fillStyle = "#f6f3ea"; q.fillRect(0, 0, 256, 128); q.fillStyle = "#3f8fd2"; q.fillRect(0, 70, 256, 18); q.fillStyle = "#e2853a"; q.fillRect(0, 92, 256, 8); });
  g.add(mesh(box(4.7, 2.9, W + 0.1), toonMap(bauT), V(2.35 + 2.3, 1.95, 0)));
  for (const x of [0.95, 4.9, 6.1]) for (const s of [-1, 1]) { const w = mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.36, 18), toon("#2a2730"), V(x, 0.48, s * (W / 2 - 0.15))); w.rotation.x = Math.PI / 2; g.add(w); g.add(mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.38, 12).rotateX(Math.PI / 2), toon("#b8bcc4"), V(x, 0.48, s * (W / 2 - 0.15)), { cast: false })); }
  return g;
};
/** placa redonda: um rosto espirrando, cortado com a faixa vermelha (sem letras) */
const signTex = canvasTex(256, 256, (g) => {
  g.fillStyle = "#ffffff"; g.beginPath(); g.arc(128, 128, 120, 0, Math.PI * 2); g.fill();
  g.strokeStyle = "#e2453c"; g.lineWidth = 22; g.beginPath(); g.arc(128, 128, 108, 0, Math.PI * 2); g.stroke();
  g.fillStyle = "#241726"; g.beginPath(); g.arc(112, 124, 46, 0, Math.PI * 2); g.fill();
  g.strokeStyle = "#ffffff"; g.lineWidth = 7; g.lineCap = "round";
  for (const [x, d] of [[96, 1], [128, -1]] as [number, number][]) { g.beginPath(); g.moveTo(x - 9 * d, 108); g.lineTo(x + 7 * d, 116); g.lineTo(x - 9 * d, 124); g.stroke(); }
  g.fillStyle = "#ffffff"; g.beginPath(); g.ellipse(116, 146, 13, 9, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#3f8fd2"; for (const [x, y, r] of [[172, 110, 9], [186, 132, 7], [176, 152, 8], [198, 116, 6], [200, 148, 6]]) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
  g.strokeStyle = "#e2453c"; g.lineWidth = 22; g.beginPath(); g.moveTo(52, 52); g.lineTo(204, 204); g.stroke();
});

// ------------------------------------------------------------------ céu
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: new THREE.Color("#3f86d8") }, hor: { value: new THREE.Color("#c4dcf2") } },
  vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);} ",
  fragmentShader: `uniform vec3 top; uniform vec3 hor; varying vec3 vP;
  void main(){ float u = clamp(vP.y*1.6,0.0,1.0); gl_FragColor = vec4(mix(hor, top, pow(u,0.7)),1.0);} `,
});

// ------------------------------------------------------------------ lugares
const FENCE_Z = 8.6, CURB_N = 10.5, CURB_S = 16.5, SHOP_Z = 19.2;
const LANE = 12.0;                                    // faixa do caminhão (vai pra -x)
const TITO_GATE = V(-0.75, 0, 8.85);                  // o Tito no portão
const RAFA_ST = V(0.6, 0, 11.55);                     // o Rafa na rua, pegando a bola
const RAFA_SAFE = V(0.6, 0, 9.75);                    // o Rafa puxado pra calçada
const TITO_SAFE = V(0.0, 0, 9.15);
const BALL_ST = V(0.62, BALL_R, 12.02);
const TRUCK_STOP = 2.9;                               // o para-choque, a dois metros do Rafa, no gelo
const SC_T = 0.78, SC_R = 0.88, SC_K = 0.78;          // Tito, Rafa, crianças
const KICK = 22.65;
/** onde está o para-choque do caminhão (x) no tempo t */
export const truckX = (t: number) => {
  if (t < 27.85) return TRUCK_STOP + 8.5 * (27.85 - t);
  if (t < T.voltou) return TRUCK_STOP;
  return TRUCK_STOP - 9 * (t - T.voltou) - 2 * (t - T.voltou) ** 2;
};
/** a bola do Rafa (chute no pátio -> portão -> rua) */
const ballAt = (t: number): THREE.Vector3 => {
  const p0 = V(2.05, BALL_R, 4.75), p1 = V(1.0, BALL_R, 8.2), p2 = V(0.8, BALL_R, 10.2);
  if (t < KICK) return p0;
  if (t < 23.4) { const u = (t - KICK) / (23.4 - KICK); return p0.clone().lerp(p1, u).setY(BALL_R + 1.25 * 4 * u * (1 - u)); }
  if (t < 23.85) { const u = (t - 23.4) / 0.45; return p1.clone().lerp(p2, u).setY(BALL_R + 0.35 * 4 * u * (1 - u)); }
  const u = eo((t - 23.85) / 1.4); return p2.clone().lerp(BALL_ST, u);
};

// ------------------------------------------------------------------ sprites
const puffTex = canvasTex(128, 128, (g) => {
  g.fillStyle = "rgba(255,255,255,.92)"; g.strokeStyle = "#5a4a6a"; g.lineWidth = 5;
  for (const [x, y, r] of [[44, 70, 26], [70, 52, 28], [88, 76, 24], [62, 84, 24]] as [number, number, number][]) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.stroke(); }
  for (const [x, y, r] of [[44, 70, 26], [70, 52, 28], [88, 76, 24], [62, 84, 24]] as [number, number, number][]) { g.beginPath(); g.arc(x, y, r - 2.5, 0, Math.PI * 2); g.fill(); }
});
const dropTex = canvasTex(64, 64, (g) => {
  g.fillStyle = "#bfe8ff"; g.strokeStyle = "#2a5a8a"; g.lineWidth = 6; g.beginPath(); g.arc(32, 32, 22, 0, Math.PI * 2); g.fill(); g.stroke();
  g.fillStyle = "#ffffff"; g.beginPath(); g.arc(25, 24, 7, 0, Math.PI * 2); g.fill();
});
const dotTex = canvasTex(64, 64, (g) => { g.fillStyle = "#fff2a0"; g.beginPath(); g.arc(32, 32, 20, 0, Math.PI * 2); g.fill(); g.strokeStyle = "#8a6a1a"; g.lineWidth = 5; g.stroke(); });
const laughTex = canvasTex(128, 128, (g) => {
  g.strokeStyle = "#241726"; g.lineWidth = 10; g.lineCap = "round";
  for (const a of [-0.55, 0, 0.55]) { g.beginPath(); g.moveTo(64 + Math.sin(a) * 26, 100 - Math.cos(a) * 26); g.lineTo(64 + Math.sin(a) * 58, 100 - Math.cos(a) * 58); g.stroke(); }
});
const heartTex = canvasTex(128, 128, (g) => {
  g.fillStyle = "#ff5a7a"; g.strokeStyle = "#241726"; g.lineWidth = 7; g.beginPath();
  g.moveTo(64, 108); g.bezierCurveTo(10, 70, 18, 22, 52, 26); g.bezierCurveTo(60, 28, 64, 36, 64, 42); g.bezierCurveTo(64, 36, 68, 28, 76, 26); g.bezierCurveTo(110, 22, 118, 70, 64, 108); g.closePath(); g.fill(); g.stroke();
});
const frostTex = canvasTex(128, 128, (g) => {
  g.strokeStyle = "#e8f8ff"; g.lineWidth = 7; g.lineCap = "round";
  for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; g.beginPath(); g.moveTo(64, 64); g.lineTo(64 + Math.cos(a) * 54, 64 + Math.sin(a) * 54); g.stroke();
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(64 + Math.cos(a) * 32, 64 + Math.sin(a) * 32); g.lineTo(64 + Math.cos(a) * 32 + Math.cos(a + s * 0.8) * 14, 64 + Math.sin(a) * 32 + Math.sin(a + s * 0.8) * 14); g.stroke(); } }
});

export class GeloWorld {
  root = new THREE.Group();
  sky: THREE.Mesh;
  hemi = new THREE.HemisphereLight("#dcecff", "#b49a78", 1.05);
  sun = new THREE.DirectionalLight("#fff3e0", 2.3);
  fog = new THREE.Fog("#c4dcf2", 50, 300);
  tito: Char; rafa: Char; man: Char; woman: Char; iceKid: Char; sweeper: Char; lady: Char; florist: Char; driver: Char; teacher: Char;
  walkers: Char[] = []; kids: Char[] = [];
  truck: THREE.Group; cars: THREE.Group[] = []; pigeons: THREE.Group[] = [];
  ball: THREE.Mesh; ball2: THREE.Mesh; scoop: THREE.Mesh; catG: THREE.Group;
  bouqR: THREE.Group; bouqT: THREE.Group; broomG: THREE.Group; sprayG: THREE.Group; coneG: THREE.Group;
  secHand = new THREE.Group(); minHand = new THREE.Group();
  wave: THREE.Mesh; waveBand: THREE.Mesh; rays: THREE.Mesh;
  drops: THREE.Sprite[] = []; puffs: THREE.Sprite[] = []; dots: THREE.Sprite[] = []; laughs: THREE.Sprite[] = []; hearts: THREE.Sprite[] = []; frost: THREE.Sprite[] = [];

  constructor() {
    const R = this.root;
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(700, 32, 16), skyMat);
    this.sky.layers.set(NOINK); this.sky.frustumCulled = false;
    R.add(this.sky, this.hemi, this.sun, this.sun.target);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.03;

    // ================= chão: calçada de pedra, a rua, o pátio
    const stone = canvasTex(512, 512, (g) => {
      g.fillStyle = "#cfc6b8"; g.fillRect(0, 0, 512, 512);
      for (let y = 0; y < 512; y += 64) for (let x = 0; x < 512; x += 64) {
        g.fillStyle = ["#dcd3c4", "#c8bfb0", "#d6cdbd", "#bfb6a6"][(x / 64 + (y / 64) * 3) & 3]; g.fillRect(x + 3, y + 3, 58, 58);
      }
    }, [80, 80]);
    R.add(mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), toonMap(stone), V(0, 0, 0), { cast: false }));
    const road = canvasTex(256, 256, (g) => {
      g.fillStyle = "#8e8a96"; g.fillRect(0, 0, 256, 256);
      g.fillStyle = "#fbf4e4"; for (let x = 0; x < 256; x += 64) g.fillRect(x + 8, 124, 36, 8);
    }, [40, 1]);
    R.add(mesh(new THREE.PlaneGeometry(160, CURB_S - CURB_N).rotateX(-Math.PI / 2), toonMap(road), V(0, 0.01, (CURB_N + CURB_S) / 2), { cast: false }));
    // meio-fio pintado (rente ao chão: ninguém tropeça nem atravessa)
    for (const z of [CURB_N, CURB_S]) R.add(mesh(new THREE.PlaneGeometry(160, 0.24).rotateX(-Math.PI / 2), toon("#e9e2d2"), V(0, 0.014, z), { cast: false }));
    // faixa de pedestre longe do portão
    for (let k = 0; k < 7; k++) R.add(mesh(new THREE.PlaneGeometry(2.4, 0.45).rotateX(-Math.PI / 2), toon("#fbf4e4"), V(-10, 0.016, CURB_N + 0.5 + k * 0.82), { cast: false }));
    // o pátio: quadra roxa e amarela
    const court = canvasTex(512, 512, (g) => {
      g.fillStyle = "#e2b95a"; g.fillRect(0, 0, 512, 512);
      g.fillStyle = "#7a6ac8"; g.fillRect(56, 70, 400, 372);
      g.strokeStyle = "#fbf4e4"; g.lineWidth = 8; g.strokeRect(56, 70, 400, 372);
      g.beginPath(); g.moveTo(56, 256); g.lineTo(456, 256); g.stroke();
      g.beginPath(); g.arc(256, 256, 54, 0, Math.PI * 2); g.stroke();
    });
    R.add(mesh(new THREE.PlaneGeometry(27, 19.2).rotateX(-Math.PI / 2), toonMap(court), V(0, 0.012, -1.1), { cast: false }));
    // a escola (frente em z = -11): verde-água, laje, torre com relógio
    const school = house(26.4, 9.6, 10, "#8fd3c8", 1, { roof: false }); school.name = "escola"; school.position.set(0, 0, -16); R.add(school);
    R.add(mesh(box(27, 0.5, 10.6), toon("#e2853a"), V(0, 9.85, -16)));
    const tower = mesh(box(3.6, 5, 3.6), toon("#fbf4e4"), V(0, 12.4, -14.2)); tower.name = "torre"; R.add(tower);
    const tRoof = mesh(new THREE.ConeGeometry(3.0, 2.6, 4), toon("#d0643c"), V(0, 16.2, -14.2)); tRoof.rotation.y = Math.PI / 4; R.add(tRoof);
    const clockT = canvasTex(256, 256, (g) => {
      g.fillStyle = "#2f3a5a"; g.beginPath(); g.arc(128, 128, 126, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#fffaf0"; g.beginPath(); g.arc(128, 128, 110, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#2f3a5a"; for (let i = 0; i < 12; i++) { g.save(); g.translate(128, 128); g.rotate((i / 12) * Math.PI * 2); g.fillRect(-5, -100, 10, 20); g.restore(); }
    });
    const clockAt = V(0, 12.6, -12.38);
    R.add(mesh(new THREE.CircleGeometry(1.3, 40), new THREE.MeshBasicMaterial({ map: clockT }), clockAt, { cast: false }));
    this.minHand.add(mesh(box(0.1, 0.95, 0.02), toon("#241726"), V(0, 0.4, 0), { cast: false }));
    this.secHand.add(mesh(box(0.045, 1.05, 0.02), toon("#e2453c"), V(0, 0.42, 0), { cast: false }));
    this.minHand.position.copy(clockAt).add(V(0, 0, 0.02)); this.secHand.position.copy(clockAt).add(V(0, 0, 0.04));
    R.add(this.minHand, this.secHand);
    // entrada da escola
    R.add(mesh(box(4.4, 0.3, 1.4), toon("#e9dcc0"), V(0, 0.15, -10.3)));
    for (const x of [-1.8, 1.8]) R.add(mesh(new THREE.CylinderGeometry(0.2, 0.22, 3.0, 12), toon("#fbf4e4"), V(x, 1.5, -10.0)));
    R.add(mesh(box(4.6, 0.28, 1.6), toon("#e2853a"), V(0, 3.14, -10.3)));
    R.add(mesh(box(2.2, 2.6, 0.1), toon("#3f6fb5"), V(0, 1.3, -10.95)));
    // muro baixo e grade do pátio (cabeça das crianças passa por cima), portão aberto no meio
    for (const s of [-1, 1]) {
      const x0 = s * 1.8, x1 = s * 14, cx = (x0 + x1) / 2, w = Math.abs(x1 - x0);
      const wall = mesh(box(w, 0.42, 0.26), toon("#c9b3e6"), V(cx, 0.21, FENCE_Z)); wall.name = "muro"; R.add(wall);
      R.add(mesh(box(w, 0.06, 0.06), toon("#3f5a8a"), V(cx, 1.02, FENCE_Z)));
      for (let x = Math.min(x0, x1) + 0.2; x < Math.max(x0, x1); x += 0.4) R.add(mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.6, 6), toon("#3f5a8a"), V(x, 0.72, FENCE_Z)));
      const post = mesh(box(0.42, 1.6, 0.42), toon("#fbf4e4"), V(x0, 0.8, FENCE_Z)); post.name = "pilar do portão"; R.add(post);
      R.add(mesh(new THREE.SphereGeometry(0.2, 12, 10), toon("#e2853a"), V(x0, 1.75, FENCE_Z)));
      R.add(mesh(box(0.26, 1.1, 19.4), toon("#c9b3e6"), V(s * 14, 0.55, -1.0)));
      // o portão aberto, encostado no muro (do lado de dentro)
      const gate = new THREE.Group(); gate.name = "portão";
      for (let k = 0; k < 4; k++) gate.add(mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.0, 6), toon("#3f5a8a"), V(s * (0.25 + k * 0.4), 0.6, 0)));
      gate.add(mesh(box(1.5, 0.06, 0.06), toon("#3f5a8a"), V(s * 0.85, 1.08, 0)), mesh(box(1.5, 0.06, 0.06), toon("#3f5a8a"), V(s * 0.85, 0.16, 0)));
      gate.position.set(x0 + s * 0.2, 0, FENCE_Z - 0.3); R.add(gate);
    }
    // a moita florida do lado do portão (o pólen que faz o Tito espirrar)
    { const bush = new THREE.Group(); bush.name = "moita"; bush.position.set(-2.7, 0, 7.9);
      for (const [x, y, z, r] of [[0, 0.4, 0, 0.5], [0.4, 0.35, 0.1, 0.38], [-0.4, 0.33, 0.05, 0.36]] as [number, number, number, number][]) bush.add(mesh(new THREE.SphereGeometry(r, 14, 10), toon("#4f9a3c"), V(x, y, z)));
      for (let k = 0; k < 9; k++) bush.add(mesh(new THREE.SphereGeometry(0.06, 8, 6), toon(["#ffd23a", "#ff8ab8", "#fbfaf6"][k % 3]), V(Math.cos(k * 2.4) * 0.42, 0.55 + (k % 3) * 0.12, 0.2 + Math.sin(k * 2.4) * 0.2)));
      R.add(bush); }
    for (const [x, z, sc] of [[-9.5, 5, 1], [10, 5.4, 1.05], [-10.5, -6.5, 0.95], [10.5, -7, 1]] as [number, number, number][]) { const tr = tree(sc); tr.position.set(x, 0, z); R.add(tr); }
    for (const [x, z, ry] of [[-6, 7.6, Math.PI], [6.5, 7.6, Math.PI], [-12.9, 0, Math.PI / 2]] as [number, number, number][]) { const b = bench(); b.position.set(x, 0, z); b.rotation.y = ry; R.add(b); }
    // as traves do futebol
    for (const z of [-8.6, 6.4]) { const gl = new THREE.Group(); gl.name = "trave"; gl.position.set(-8.5, 0, z);
      for (const x of [-1, 1]) gl.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.6, 8), toon("#fbfaf6"), V(x, 0.8, 0)));
      gl.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.1, 8).rotateZ(Math.PI / 2), toon("#fbfaf6"), V(0, 1.6, 0))); R.add(gl); }
    // ================= a rua das lojas (frente pra rua, em z = SHOP_Z) e a cidade em volta
    let hi = 0;
    const put = (g: THREE.Group, x: number, z: number, ry: number) => { g.position.set(x, 0, z); g.rotation.y = ry; R.add(g); };
    for (let x = -62; x < 62;) {
      const w = 6 + (hi % 3) * 1.1, h = [7, 8.4, 9.8, 7.6, 12.4][hi % 5];
      const shop = house(w, h, 8, HOUSE_COLS[hi % 9], hi, { shop: true, flat: hi % 5 === 4 });
      if (Math.abs(x + w / 2 + 4.2) < 3.5) shop.name = "floricultura";
      put(shop, x + w / 2, SHOP_Z + 4, Math.PI); x += w + 0.15; hi++;
    }
    for (const s of [-1, 1]) for (let x = 15; x < 60;) { const w = 6 + (hi % 3) * 1.1; put(house(w, [8.4, 7, 9.8, 12][hi % 4], 8, HOUSE_COLS[hi % 9], hi, { flat: hi % 4 === 3 }), s * (x + w / 2), -10, 0); x += w + 0.15; hi++; }
    for (let i = 0; i < 16; i++) put(house(8, 10 + (i % 3) * 3, 8, HOUSE_COLS[(i * 5) % 9], i + 20, { flat: i % 3 === 2 }), -64 + i * 8.6, -32 - (i % 2) * 5, 0);
    for (let i = 0; i < 16; i++) put(house(8, 9 + (i % 3) * 3, 8, HOUSE_COLS[(i * 7) % 9], i + 40, { flat: i % 2 === 0 }), -64 + i * 8.6, 38 + (i % 2) * 4, Math.PI);
    for (const x of [-22, -14.6, 4, 16]) { const l = lampPost(); l.position.set(x, 0, 16.95); R.add(l); }
    for (const x of [-16, 9, 22]) { const l = lampPost(); l.position.set(x, 0, 10.15); R.add(l); }
    for (const [x, z, r] of [[-70, -90, 40], [10, -110, 55], [90, -95, 45], [-110, 70, 50], [120, 80, 48]] as [number, number, number][]) R.add(mesh(new THREE.SphereGeometry(r, 24, 12), toon(hash(x) > 0.5 ? "#7fb85a" : "#6aa84f"), V(x, -r * 0.55, z), { cast: false }));
    // a floricultura: baldes de flor na calçada
    for (let k = 0; k < 4; k++) {
      const bx = -5.4 + k * 0.62, b = new THREE.Group(); b.name = "balde de flores"; b.position.set(bx, 0, SHOP_Z - 0.4);
      b.add(mesh(new THREE.CylinderGeometry(0.2, 0.16, 0.42, 12), toon(["#3f6fb5", "#e2853a", "#3f8f6a", "#8a5ad8"][k]), V(0, 0.21, 0)));
      for (let j = 0; j < 6; j++) b.add(mesh(new THREE.SphereGeometry(0.07, 8, 6), toon(["#e2453c", "#ffd23a", "#ff8ab8", "#fbfaf6", "#c9b3e6"][(j + k) % 5]), V(Math.cos(j * 1.1) * 0.12, 0.52 + (j % 2) * 0.08, Math.sin(j * 1.1) * 0.12)));
      b.add(mesh(new THREE.SphereGeometry(0.17, 10, 8), toon("#4f9a3c"), V(0, 0.42, 0)));
      R.add(b);
    }
    // a mureta do gato
    { const m = mesh(box(1.3, 0.5, 0.5), toon("#c8a07a"), V(-6.0, 0.25, SHOP_Z - 0.4)); m.name = "mureta"; R.add(m); }
    // a placa "proibido espirrar"
    { const p = new THREE.Group(); p.name = "placa"; p.position.set(-13.0, 0, 17.05);
      p.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.6, 8), toon("#8a909b"), V(0, 1.3, 0)));
      const face = mesh(new THREE.CircleGeometry(0.42, 36), new THREE.MeshBasicMaterial({ map: signTex }), V(0, 2.45, -0.06), { cast: false }); face.rotation.y = Math.PI; p.add(face);
      p.add(mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.05, 36).rotateX(Math.PI / 2), toon("#d8dde4"), V(0, 2.45, -0.02)));
      R.add(p); }

    // ---- objetos que se mexem
    this.truck = truck(); R.add(this.truck);
    ["#3f6fb5", "#e2453c", "#ffd23a", "#3f8f6a"].forEach((c) => { const k = car(c); this.cars.push(k); R.add(k); });
    for (let i = 0; i < 9; i++) { const p = pigeon(); this.pigeons.push(p); R.add(p); }
    this.ball = ball("bola"); R.add(this.ball);
    this.ball2 = ball("bola do pátio"); R.add(this.ball2);
    this.scoop = mesh(new THREE.SphereGeometry(0.06, 12, 8), toon("#ff9ac0"), V(0, 0, 0)); this.scoop.name = "sorvete"; R.add(this.scoop);
    this.catG = cat(); R.add(this.catG);

    // ---- bonecos
    this.tito = new Char({ shirt: "#5bb6e8", skin: "#f6d2b0", hat: "curly", hair: "#3a2a1e", pants: "#3f4f7a", nose: "#e8504a", scale: SC_T });
    this.rafa = new Char({ shirt: "#e2453c", skin: "#c99067", hat: "cap", hatCol: "#1f3a6a", pants: "#2f2f3a" });
    this.man = new Char({ shirt: "#3f8f6a", skin: "#e9b98e", hat: "bowler", hatCol: "#3a2e2a", mustache: true, tie: "#ffd23a" });
    this.woman = new Char({ shirt: "#d84a8a", skin: "#8a5a3c", hat: "bun", hair: "#1d1612", skirt: true });
    this.iceKid = new Char({ shirt: "#ffd23a", skin: "#ffe0bf", hat: "hair", hair: "#c4622f", pants: "#3f6fb5" });
    this.sweeper = new Char({ shirt: "#e2853a", skin: "#c99067", hat: "cap", hatCol: "#e2853a", pants: "#3f4f7a" });
    this.lady = new Char({ shirt: "#c9b3e6", skin: "#ffe0bf", hat: "long", hair: "#e2b13a", skirt: true });
    this.florist = new Char({ shirt: "#3f8f6a", skin: "#f1c7a0", hat: "bun", hair: "#6a3a22", apron: "#fbfaf6", skirt: true });
    this.driver = new Char({ shirt: "#3f6fb5", skin: "#e9b98e", hat: "cap", hatCol: "#e2453c", mustache: true });
    this.teacher = new Char({ shirt: "#8a5ad8", skin: "#c99067", hat: "bun", hair: "#2a1a12", skirt: true, glasses: true });
    const wl = [{ shirt: "#3f6fb5", skin: "#f1c7a0", hat: "hair" as const, hair: "#5a3b2a" }, { shirt: "#e27aa0", skin: "#8a5a3c", hat: "curly" as const, hair: "#1d1612", skirt: true }, { shirt: "#4f9a3c", skin: "#ffe0bf", hat: "panama" as const, hatCol: "#f2e2b0" }];
    wl.forEach((l) => { const c = new Char(l); this.walkers.push(c); R.add(c.root); });
    const kLooks = [
      { shirt: "#f2c14e", skin: "#8a5a3c", hat: "curly" as const, hair: "#1d1612" }, { shirt: "#e27aa0", skin: "#ffe0bf", hat: "long" as const, hair: "#6a3a22", skirt: true },
      { shirt: "#2f9a8a", skin: "#f1c7a0", hat: "hair" as const, hair: "#5a3b2a" }, { shirt: "#8a5ad8", skin: "#c99067", hat: "bun" as const, hair: "#1d1612", skirt: true },
      { shirt: "#3f8fd2", skin: "#e9b98e", hat: "cap" as const, hatCol: "#f2c14e" }, { shirt: "#c46a2f", skin: "#ffe0bf", hat: "hair" as const, hair: "#e2b13a" },
      { shirt: "#4fb06a", skin: "#f6d2b0", hat: "long" as const, hair: "#2a1a12", skirt: true },
    ];
    kLooks.forEach((l, i) => { const c = new Char({ ...l, scale: SC_K + (i % 3) * 0.02 }); this.kids.push(c); R.add(c.root); });
    R.add(this.tito.root, this.rafa.root, this.man.root, this.woman.root, this.iceKid.root, this.sweeper.root, this.lady.root, this.florist.root, this.teacher.root);
    this.truck.add(this.driver.root); this.driver.root.position.set(1.3, 1.0, -0.45); this.driver.root.rotation.y = -Math.PI / 2; this.driver.root.scale.setScalar(0.95);
    // objetos nas mãos
    this.bouqR = bouquet(); this.rafa.hold.add(this.bouqR);
    this.bouqT = bouquet(); this.tito.hold.add(this.bouqT);
    this.broomG = broom(); this.sweeper.hold.add(this.broomG);
    this.sprayG = spray(); this.lady.hold.add(this.sprayG);
    this.coneG = cone(); this.iceKid.hold.add(this.coneG);
    // a onda de gelo (anel no chão + faixa) e efeitos
    const wm = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.2, 1.9, 2.4), transparent: true, opacity: 0.8, depthWrite: false, fog: false, side: THREE.DoubleSide });
    this.wave = mesh(new THREE.RingGeometry(0.9, 1, 96).rotateX(-Math.PI / 2), wm, V(0, 0.05, 0), { cast: false, recv: false, noink: true }); this.wave.name = "onda de gelo"; R.add(this.wave);
    const bm = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.8, 1.4, 2.0), transparent: true, opacity: 0.25, depthWrite: false, fog: false, side: THREE.DoubleSide });
    this.waveBand = mesh(new THREE.CylinderGeometry(1, 1, 1, 96, 1, true), bm, V(0, 0, 0), { cast: false, recv: false, noink: true }); this.waveBand.name = "onda de gelo"; R.add(this.waveBand);
    for (let i = 0; i < 26; i++) { const s = sprite(dropTex, 0.04); s.renderOrder = 7; this.drops.push(s); R.add(s); }
    for (let i = 0; i < 16; i++) { const s = sprite(puffTex, 0.3); s.renderOrder = 7; this.puffs.push(s); R.add(s); }
    for (let i = 0; i < 16; i++) { const s = sprite(dotTex, 0.03); s.renderOrder = 7; this.dots.push(s); R.add(s); }
    for (let i = 0; i < 16; i++) { const s = sprite(laughTex, 0.3); s.renderOrder = 7; this.laughs.push(s); R.add(s); }
    for (let i = 0; i < 6; i++) { const s = sprite(heartTex, 0.12); s.renderOrder = 7; this.hearts.push(s); R.add(s); }
    for (let i = 0; i < 40; i++) { const s = sprite(frostTex, 0.1); s.renderOrder = 7; (s.material as THREE.SpriteMaterial).opacity = 0.9; this.frost.push(s); R.add(s); }
    // fundo da capa da série "Nessa cidade": laranja forte com raios
    const raysTex = canvasTex(512, 512, (g) => {
      const gr2 = g.createRadialGradient(256, 300, 20, 256, 300, 380); gr2.addColorStop(0, "#ffb347"); gr2.addColorStop(1, "#ff6a00"); g.fillStyle = gr2; g.fillRect(0, 0, 512, 512);
      g.fillStyle = "rgba(255,230,150,.28)";
      for (let k = 0; k < 18; k++) { const a = (k / 18) * Math.PI * 2; g.beginPath(); g.moveTo(256, 300); g.lineTo(256 + Math.cos(a) * 800, 300 + Math.sin(a) * 800); g.lineTo(256 + Math.cos(a + 0.12) * 800, 300 + Math.sin(a + 0.12) * 800); g.closePath(); g.fill(); }
    });
    this.rays = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: raysTex, fog: false }));
    this.rays.layers.set(NOINK); this.rays.visible = false; R.add(this.rays);
  }

  /** quem não congela agora (o boneco que espirrou), pra máscara do Gelo.tsx */
  sneezer(t: number): Char | null {
    if (frozenK(t) <= 0.001) return null;
    return t < 7 ? this.man : this.tito;
  }

  /** o gancho (0-1,6 s): o rosto do Tito em choque em close, colado no Rafa congelado, com o caminhão parado atrás.
   *  Com capa, o fundo vira o laranja com raios da capa da série. */
  gancho(cam: THREE.PerspectiveCamera, scene: THREE.Scene, u: number, capa = false) {
    this.update(34.45 * FPS, cam, scene);
    const Tt = this.tito;
    this.drops.forEach((x) => (x.visible = false)); this.puffs.forEach((x) => (x.visible = false));
    const base = capa ? V(3000, 0, 0) : V(1.7, 0, 12.25);
    Tt.root.scale.setScalar(SC_T); Tt.root.position.copy(base); Tt.root.rotation.set(0, -Math.PI / 2 + 0.15, 0); Tt.root.visible = true;
    const st = sm(u / 0.3), hop = Math.max(0, Math.sin(clamp01(u / 0.35) * Math.PI));
    Tt.pose({ t: 34.45, face: "shock", blink: 0, nod: -0.1 - 0.06 * st, tilt: 0.05 + Math.sin(u * 9) * 0.06, yaw: -0.1 + Math.sin(u * 5) * 0.1, fwdL: 0.5 + 0.5 * st, fwdR: 0.5 + 0.5 * st, elbowL: 1.0 + 0.8 * st, elbowR: 1.0 + 0.8 * st,
      armL: 0.2 + 0.35 * st, armR: 0.2 + 0.35 * st, hop: hop * 0.05, squash: Math.sin(u * 40) * 0.015 });
    if (capa) { this.rafa.root.visible = false; this.kids.forEach((k) => (k.root.visible = false)); this.frost.forEach((x) => (x.visible = false)); }
    Tt.root.updateMatrixWorld(true);
    const h = Tt.head.getWorldPosition(V(0, 0, 0));
    const fw = V(-Math.cos(0.15), 0, Math.sin(0.15));     // pra onde o Tito olha
    const d = capa ? 0.95 : lerp(1.12, 1.0, sm(u));
    cam.position.copy(h).addScaledVector(fw, d).add(V(0, -0.03, 0)); cam.up.set(0, 1, 0);
    cam.lookAt(h.clone().add(V(0, capa ? 0.1 : 0.12, 0))); cam.fov = 48; cam.near = 0.05; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    if (capa) {
      this.sky.visible = false;
      const f = new THREE.Vector3(); cam.getWorldDirection(f);
      this.rays.visible = true; this.rays.position.copy(cam.position).addScaledVector(f, 6); this.rays.quaternion.copy(cam.quaternion);
      const hgt = 2 * 6 * Math.tan((cam.fov * Math.PI) / 360); this.rays.scale.set(hgt * 0.7, hgt * 1.05, 1);
      this.hemi.color.set("#fff4e6"); this.hemi.groundColor.set("#a08070"); this.hemi.intensity = 1.25;
      scene.fog = null; this.truck.visible = false;
    } else { this.sky.visible = true; this.rays.visible = false; }
    // sombra fina em volta da cabeça: no close o mapa de 12 m vira quadradinhos no rosto
    // e o sol pela frente, de cima: as mãos levantadas não jogam sombra no rosto
    this.sun.position.copy(h).addScaledVector(fw.clone().multiplyScalar(0.55).add(V(0, 0.8, 0)).add(V(-fw.z, 0, fw.x).multiplyScalar(0.3)).normalize(), 120); this.sun.target.position.copy(h);
    const sc = this.sun.shadow.camera; sc.left = -1.3; sc.right = 1.3; sc.top = 1.3; sc.bottom = -1.3; sc.updateProjectionMatrix();
    this.sun.shadow.normalBias = 0.006;
    const nz = Tt.head.getObjectByName("nariz"); if (nz) nz.castShadow = false;    // a sombra do nariz vira mancha no queixo
    return h;
  }

  /** pose de tudo no quadro f */
  update(f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = shotAt(f), id = s.id, w = tw(t), fz = frozenK(t);
    const c = camAt(f);
    cam.position.copy(c.pos); cam.up.set(0, 1, 0); cam.lookAt(c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = [5, 13, 23].includes(id) ? 0.05 : 0.1; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    cam.layers.enable(NOINK);

    // ---- luz
    this.sky.position.copy(cam.position); this.sky.visible = true; this.rays.visible = false;
    this.hemi.color.set("#dcecff"); this.hemi.groundColor.set("#b49a78"); this.hemi.intensity = 1.05;
    this.sun.color.set("#fff3e0"); this.sun.intensity = 2.3;
    const focus = c.look.clone();
    this.sun.position.copy(focus).addScaledVector(V(0.45, 0.8, 0.4).normalize(), 120); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera; const Rr = id === 7 || id === 24 ? 30 : [1, 2, 4, 11, 12, 14, 15, 16, 17, 18].includes(id) ? 12 : 8;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 260; sc.updateProjectionMatrix(); this.sun.shadow.normalBias = 0.03; { const nz = this.tito.head.getObjectByName("nariz"); if (nz) nz.castShadow = true; }
    scene.fog = this.fog; scene.background = null;
    // relógio da torre: o ponteiro dos segundos para no gelo
    this.secHand.rotation.z = -w * (Math.PI * 2) / 60; this.minHand.rotation.z = -2.2 - w * 0.002;

    // ---- todo mundo escondido; cada cena mostra quem precisa
    const all = [this.tito, this.rafa, this.man, this.woman, this.iceKid, this.sweeper, this.lady, this.florist, this.teacher, ...this.walkers, ...this.kids];
    all.forEach((ch) => { ch.root.visible = false; ch.root.position.set(0, -50, 0); });
    this.tito.root.scale.setScalar(SC_T); this.rafa.root.scale.setScalar(SC_R);
    this.kids.forEach((k, i) => k.root.scale.setScalar(SC_K + (i % 3) * 0.02));
    for (const g of [this.drops, this.puffs, this.dots, this.laughs, this.hearts, this.frost]) g.forEach((x) => (x.visible = false));
    this.bouqR.visible = this.bouqT.visible = this.broomG.visible = this.sprayG.visible = this.coneG.visible = false;
    this.scoop.visible = false; this.catG.visible = false; this.ball2.visible = false;
    this.wave.visible = this.waveBand.visible = false;
    const Tt = this.tito, Rf = this.rafa, K = this.kids;

    // ---- ajudas
    const blink = (i: number, tt = w) => { const k = (Math.round(tt * FPS) + i * 37) % 71; return k === 0 || k === 3 ? 0.5 : k === 1 || k === 2 ? 1 : 0; };
    const pop = (t0: number, d = 0.3) => (t < t0 ? 0 : back((t - t0) / d));
    const place = (ch: Char, p: THREE.Vector3, ry: number) => { ch.root.visible = true; ch.root.position.copy(p); ch.root.rotation.set(0, ry, 0); };
    const sway = (k: number, a = 1, tt = w) => ({ tilt: Math.sin(tt * 2.3 + k) * 0.08 * a, nod: Math.sin(tt * 1.9 + k * 2) * 0.06 * a, yaw: Math.sin(tt * 1.7 + k * 3) * 0.12 * a });
    const headOf = (ch: Char) => ch.head.getWorldPosition(V(0, 0, 0));
    const face = (ry: number) => V(Math.sin(ry), 0, Math.cos(ry));
    const yawTo = (from: THREE.Vector3, to: THREE.Vector3) => Math.atan2(to.x - from.x, to.z - from.z);
    /** espirro (o próprio boneco não congela): "ahh" antes, "TCHIM" no t0, volta depois */
    const sneezePose = (ch: Char, t0: number, extra: Parameters<Char["pose"]>[0] = {}) => {
      const pre = sm((t - (t0 - 0.55)) / 0.45), hit = t >= t0 ? 1 - sm((t - t0 - 0.12) / 0.45) : 0;
      const p = t < t0 ? pre : 0;
      const fc = t < t0 - 0.55 ? (extra.face ?? "neutral") : t < t0 ? "ahh" : t < t0 + 0.4 ? "sneeze" : (extra.face ?? "shock");
      ch.pose({ t, blink: 0, ...extra, face: fc, lean: (extra.lean ?? 0) + 0.18 * p - 0.22 * hit, nod: (extra.nod ?? 0) - 0.3 * p + 0.45 * hit,
        squash: 0.12 * hit * (1 - clamp01((t - t0) / 0.25)) - 0.06 * p, hop: 0.02 * hit,
        fwdL: (extra.fwdL ?? 0.2) + 0.5 * hit, fwdR: (extra.fwdR ?? 0.2) + 0.5 * hit, elbowL: (extra.elbowL ?? 0.3) + 1.2 * hit, elbowR: (extra.elbowR ?? 0.3) + 1.2 * hit });
    };
    /** as gotinhas do espirro: saem do nariz e ficam paradas no ar enquanto o tempo está parado */
    const spray = (ch: Char, t0: number, dir: THREE.Vector3, i0 = 0, n = 26) => {
      const fr = freezeOf(t); if (t < t0 || t > t0 + 0.6 && !fr) return;
      const tt = Math.min(t - t0, fr ? Math.max(0, fr[0] + 0.07 - t0) : 9);
      const h = headOf(ch), sc0 = ch.root.scale.x;
      for (let i = i0; i < i0 + n; i++) {
        const p = this.drops[i]; p.visible = true;
        const a = (hash(i + 3) - 0.5) * 1.1, b = (hash(i + 17) - 0.5) * 0.7, v = (2.2 + hash(i + 33) * 2.2) * sc0;
        const d = dir.clone().applyAxisAngle(V(0, 1, 0), a); d.y += b;
        const k = tt * (1 - Math.min(1, tt / 0.5) * 0.5);
        p.position.copy(h).add(V(0, -0.06 * sc0, 0)).addScaledVector(dir, 0.3 * sc0).addScaledVector(d, v * k);
        p.scale.setScalar((0.016 + hash(i + 9) * 0.018) * sc0);
      }
    };
    /** a onda de gelo saindo de quem espirrou */
    const wave = (at: THREE.Vector3, t0: number, maxR = 60, dur = 1.4) => {
      const u = (t - t0) / dur; if (u < 0 || u > 1) return;
      const r = 0.3 + maxR * eo(u);
      this.wave.visible = true; this.waveBand.visible = id === 7;
      this.wave.position.set(at.x, 0.05, at.z); this.wave.scale.setScalar(r);
      this.waveBand.position.set(at.x, 1.2, at.z); this.waveBand.scale.set(r, 2.4, r);
      (this.wave.material as THREE.MeshBasicMaterial).opacity = 0.85 * (1 - u);
      (this.waveBand.material as THREE.MeshBasicMaterial).opacity = 0.28 * (1 - u);
    };
    /** cristais de gelo parados no ar em volta do ponto (aparecem no gelo) */
    const frost = (at: THREE.Vector3, rad: number, n = 24, size = 0.09) => {
      if (fz < 0.05) return;
      for (let i = 0; i < n; i++) {
        const p = this.frost[i]; p.visible = true;
        p.position.set(at.x + (hash(i + 1) - 0.5) * 2 * rad, at.y + 0.2 + hash(i + 2) * 2.2, at.z + (hash(i + 3) - 0.5) * 2 * rad);
        p.scale.setScalar(size * (0.6 + hash(i + 4) * 0.8) * fz); (p.material as THREE.SpriteMaterial).opacity = 0.85 * fz; p.material.rotation = hash(i) * 3;
      }
    };
    const puff = (at: THREE.Vector3, t0: number, i: number, size: number, col: [number, number, number] = [1, 1, 1], life = 0.9) => {
      const tt = t - t0; if (tt < 0 || tt > life) return;
      const p = this.puffs[i]; p.visible = true; p.position.copy(at).add(V(0.15 * tt, tt * size * 0.5, 0));
      (p.material as THREE.SpriteMaterial).color.setRGB(...col);
      p.scale.setScalar(size * (0.5 + eo(tt / 0.4) * 0.8)); (p.material as THREE.SpriteMaterial).opacity = 1 - clamp01((tt - life * 0.6) / (life * 0.4));
    };
    const laughAt = (ch: Char, i: number, size: number, side = 1) => {
      const h = headOf(ch), r = 0.3 * ch.root.scale.x, p = this.laughs[i];
      p.visible = true; p.position.copy(h).add(V(side * r * 1.25, r * 0.9, 0)); p.scale.setScalar(size * (1 + 0.15 * Math.sin(w * 20 + i)));
      p.material.rotation = -side * 0.7 + Math.sin(w * 14 + i) * 0.1;
    };
    const laughPose = (ch: Char, k: number, point = 0, extra: Parameters<Char["pose"]>[0] = {}) => {
      const b = Math.abs(Math.sin(w * 13 + k));
      ch.pose({ t: w + k, face: "laugh", blink: 0, hop: b * 0.03, lean: 0.1 + 0.06 * b, squash: -0.03 + 0.05 * b,
        fwdR: point ? 1.25 + Math.sin(w * 13 + k) * 0.05 : 0.55, elbowR: point ? 0.15 : 1.7, armR: point ? 0.1 : 0.05,
        fwdL: 0.55, elbowL: 1.7, armL: 0.05, tilt: Math.sin(w * 6.5 + k) * 0.12, nod: -0.12, ...extra });
    };
    const clapPose = (ch: Char, k: number, face: "cheer" | "smile" | "laugh" = "cheer", tt = w) => {
      const b = Math.abs(Math.sin(tt * 11 + k));
      ch.pose({ t: tt + k, face, blink: 0, fwdL: 1.15, fwdR: 1.15, armL: -0.12 + 0.3 * b, armR: -0.12 + 0.3 * b, elbowL: 0.9, elbowR: 0.9, hop: Math.abs(Math.sin(tt * 5.5 + k)) * 0.03, ...sway(k, 0.6, tt) });
    };
    const noseCover = (ch: Char, i: number, tt = w) => ch.pose({ t: tt + i, walk: tt * 1.6 + i * 0.3, face: "worry", blink: blink(i, tt), fwdR: 1.25, elbowR: 2.25, armR: -0.05 });
    // pombos voando em círculo (param no gelo)
    const birds = (cx: number, cz: number, y0: number, n = 9, r0 = 2.5) => this.pigeons.forEach((p, i) => {
      p.visible = i < n; if (i >= n) return;
      const r = r0 + (i % 3) * 0.9, d = i % 2 ? 1 : -1, a = i * 0.7 + d * w * 1.6 / r * 2;
      p.position.set(cx + Math.cos(a) * r, y0 + (i % 4) * 0.45 + Math.sin(w * 2 + i) * 0.15, cz + Math.sin(a) * r * 0.6);
      p.rotation.set(0, Math.atan2(-Math.sin(a) * d, Math.cos(a) * d * 0.6), 0);
      const fl = Math.sin(w * 24 + i * 1.7) * 0.8;
      (p.userData.wings as THREE.Group[]).forEach((wg, k) => (wg.rotation.z = (k ? 1 : -1) * fl));
    });
    // carros da rua (só nas cenas da cidade)
    this.cars.forEach((k, i) => {
      k.visible = id <= 8;
      const dir = i % 2 ? -1 : 1, z = dir > 0 ? 14.6 : LANE, sp = 7 + i;
      const x = dir > 0 ? -60 + ((w * sp + i * 37) % 120) : 60 - ((w * sp + i * 29) % 120);
      k.position.set(x, 0, z); k.rotation.y = dir > 0 ? 0 : Math.PI;
    });
    this.pigeons.forEach((p) => (p.visible = false));
    // o caminhão
    const tx = truckX(t);
    this.truck.visible = id >= 12 && id <= 17;
    this.truck.position.set(tx, 0, LANE);
    // a bola
    this.ball.visible = id >= 11 && id <= 17 || id === 9 || id === 10;
    const bp = id <= 10 ? V(3.4, BALL_R, 3.9) : ballAt(t);
    this.ball.position.copy(bp); this.ball.rotation.set(-t * 6, 0, 0);
    // o motorista
    const drv = this.driver;
    drv.pose({ t: w, sit: 1, face: t > 27.6 && t < 40.2 ? "shock" : "neutral", blink: blink(5), fwdL: 1.1, fwdR: 1.1, elbowL: 0.6, elbowR: 0.6, nod: -0.05, ...(t > 27.6 && t < 38.72 ? { armL: 0.5, armR: 0.5, fwdL: 1.6, fwdR: 1.6 } : {}) });

    // ============================================================ cenas
    if (id <= 3) {
      // a rua das lojas: o homem, a moça, o menino do sorvete, pombos
      const mz = 17.35, mx0 = -21.3;
      const manX = t < SNEEZES[0] - 0.4 ? mx0 + 0.6 * t : mx0 + 0.6 * (SNEEZES[0] - 0.4);
      birds(-18.3, 18.0, 1.6, 7, 1.6);
      // a moça andando pra -x (congela no meio do passo)
      place(this.woman, V(-17.3 - 1.0 * w, 0, 17.95), -Math.PI / 2);
      this.woman.pose({ t: w, walk: w * 1.45, face: "smile", blink: blink(2), ...sway(1, 0.5) });
      // o menino pulando com o sorvete (congela no ar)
      const hopK = Math.abs(Math.sin(w * 4.2));
      place(this.iceKid, V(-18.6, 0, 18.55), Math.PI - 0.3); this.iceKid.root.scale.setScalar(0.74);
      this.iceKid.pose({ t: w, face: "cheer", blink: 0, hop: 0.28 * hopK, fwdR: 1.0, elbowR: 1.2, armL: 0.6 + 0.3 * hopK, elbowL: 0.4 });
      this.coneG.visible = true; this.iceKid.upright(this.coneG);
      this.iceKid.root.updateMatrixWorld(true);
      const cp = this.coneG.getWorldPosition(V(0, 0, 0));
      this.scoop.visible = true; this.scoop.position.copy(cp).add(V(0, 0.07 + 0.12 * hopK, 0));
      // outro pedestre lá longe
      place(this.walkers[0], V(-24 + 1.1 * w, 0, 18.5), Math.PI / 2); this.walkers[0].pose({ t: w, walk: w * 1.6, face: "smile", blink: blink(6) });
      if (id === 1) {
        place(this.man, V(manX, 0, mz), Math.PI / 2);
        if (t < SNEEZES[0] - 0.4) this.man.pose({ t, walk: t * 0.9, face: "neutral", blink: blink(1, t) });
        else sneezePose(this.man, SNEEZES[0], { face: "shock" });
        spray(this.man, SNEEZES[0], V(1, 0, 0.15).normalize());
        wave(V(manX, 0, mz), SNEEZES[0] + 0.05, 30, 1.6);
      } else if (id === 2) {
        place(this.man, V(manX, 0, mz), Math.PI / 2 + Math.sin(t * 1.3) * 0.3);
        this.man.pose({ t, face: "shock", blink: blink(1, t), yaw: Math.sin(t * 2.1) * 0.6, armL: 0.5, armR: 0.5, fwdL: 0.3, fwdR: 0.3, elbowL: 0.8, elbowR: 0.8 });
        spray(this.man, SNEEZES[0], V(1, 0, 0.15).normalize());
        frost(V(-18.5, 0, 18), 3.2, 30, 0.08);
      } else {
        // ele anda até a moça e abana a mão na frente do rosto dela; depois dá de ombros
        const u = sm((t - 4.6) / 0.6), mp = V(lerp(manX, -20.05, u), 0, lerp(mz, 17.85, u));
        const ry = t < 5.2 ? Math.PI / 2 : t < 6.0 ? Math.PI / 2 : lerp(Math.PI / 2, -0.4, sm((t - 6.0) / 0.3));
        place(this.man, mp, ry);
        const wave2 = t > 5.05 && t < 5.95, shrug = t > 6.0;
        this.man.pose({ t, walk: t < 5.2 ? t * 1.6 : undefined, face: shrug ? "grin" : wave2 ? "talk" : "shock", mouth: Math.abs(Math.sin(t * 9)), blink: blink(1, t),
          fwdR: wave2 ? 1.45 : shrug ? 0.4 : 0.2, elbowR: wave2 ? 0.5 : shrug ? 1.3 : 0.3, armR: wave2 ? -0.15 + Math.sin(t * 16) * 0.22 : shrug ? 0.9 : 0.18,
          armL: shrug ? 0.9 : 0.18, elbowL: shrug ? 1.3 : 0.3, nod: shrug ? -0.1 : 0.05, tilt: shrug ? 0.15 : 0, squash: shrug ? -0.04 * pop(6.0, 0.3) : 0 });
        spray(this.man, SNEEZES[0], V(1, 0, 0.15).normalize());
        frost(V(-19, 0, 18), 3.0, 24, 0.07);
      }
    } else if (id === 4) {
      // a placa; gente passando tapando o nariz
      place(this.walkers[1], V(-10.6 - 1.0 * (t - 6.55), 0, 17.55), -Math.PI / 2); noseCover(this.walkers[1], 1, t);
      place(this.walkers[2], V(-15.6 + 1.05 * (t - 6.55), 0, 18.3), Math.PI / 2); noseCover(this.walkers[2], 2, t);
      place(this.woman, V(-14.4 + 0.9 * (t - 6.55), 0, 17.65), Math.PI / 2); noseCover(this.woman, 3, t);
    } else if (id >= 5 && id <= 8) {
      // a rua das lojas: o Tito, o varredor, o gato, a moça do perfume, as flores
      const tz = 17.45;
      const titoX = id === 5 ? -7.25 : id === 6 ? lerp(-7.25, -4.25, sm((t - 10.45) / 1.75)) : -4.25;
      const swx = -6.85;
      place(this.sweeper, V(swx, 0, 18.4), -0.4 + Math.sin(w * 3) * 0.15);
      this.sweeper.pose({ t: w, ...sway(3, 0.4), face: "neutral", blink: blink(4), fwdR: 0.7, fwdL: 0.75, elbowR: 0.35, elbowL: 0.55, armL: -0.2, lean: -0.08, nod: 0.25 });
      this.broomG.visible = true; this.sweeper.upright(this.broomG, 0, 0.35 + Math.sin(w * 3) * 0.15);
      this.catG.visible = true; this.catG.position.set(-6.0, 0.5, SHOP_Z - 0.4); this.catG.rotation.y = id === 6 && t > T.gato - 0.3 ? -0.6 : 0.3;
      (this.catG.getObjectByName("rabo") as THREE.Object3D).rotation.z = Math.sin(w * 3) * 0.4;
      place(this.florist, V(-3.3, 0, 18.55), -0.4); this.florist.pose({ t: w, face: "smile", blink: blink(5), ...sway(5) });
      if (id === 5) {
        place(Tt, V(titoX, 0, tz), Math.PI - 0.25);
        const sn = Math.sin(t * 9) > 0.6 ? 1 : 0;
        Tt.pose({ t, ...sway(1, 0.6, t), face: t > T.alergico ? "worry" : "neutral", blink: blink(1, t), nod: -0.1 + 0.05 * sn, squash: -0.02 * sn, fwdR: t > T.tudo - 0.1 ? 1.15 : 0.2, elbowR: t > T.tudo - 0.1 ? 2.1 : 0.3, armR: -0.1 });
        place(this.lady, V(-1.0 - 1.1 * (t - 8.55), 0, 16.95), -Math.PI / 2); this.lady.pose({ t, walk: t * 1.5, face: "smile", blink: blink(7, t) });
      } else if (id === 6) {
        // cada coisa dá coceira no nariz: poeira, gato, perfume, flor
        const near = [T.poeira, T.gato, T.perfume, T.flor].reduce((a, x) => Math.max(a, Math.exp(-(((t - x - 0.1) / 0.18) ** 2))), 0);
        const walking = t < 12.2, ry = t < T.flor - 0.25 ? Math.PI / 2 : lerp(Math.PI / 2, 0.15, sm((t - T.flor + 0.25) / 0.35));
        place(Tt, V(titoX, 0, tz), ry);
        Tt.pose({ t, walk: walking ? t * 2.0 : undefined, face: near > 0.4 ? "ahh" : "worry", blink: blink(1, t), nod: -0.15 * near, lean: 0.1 * near, squash: -0.05 * near,
          fwdR: near > 0.3 ? 1.1 : 0.2, elbowR: near > 0.3 ? 2.1 : 0.3, yaw: t > T.gato - 0.2 && t < T.perfume - 0.2 ? 0.6 : t > T.perfume - 0.2 && t < T.flor - 0.3 ? -0.5 : 0 });
        puff(V(swx + 0.25, 0.3, 18.0), T.poeira - 0.35, 0, 0.6, [0.86, 0.76, 0.6], 1.2); puff(V(swx - 0.1, 0.5, 17.8), T.poeira - 0.25, 1, 0.5, [0.86, 0.76, 0.6], 1.2);
        // a moça do perfume passa borrifando
        const lx = -3.3 - 1.25 * (t - 10.6);
        place(this.lady, V(lx, 0, 16.9), -Math.PI / 2);
        const spr = t > T.perfume - 0.35 && t < T.perfume + 0.25;
        this.lady.pose({ t, walk: t * 1.6, face: "smile", blink: blink(7, t), fwdR: spr ? 1.7 : 0.25, elbowR: spr ? 1.6 : 0.3, armR: spr ? -0.2 : 0.18, yaw: spr ? 0.3 : 0 });
        this.sprayG.visible = true; this.lady.upright(this.sprayG, -Math.PI / 2);
        for (let k = 0; k < 3; k++) puff(V(lx, 1.55 - k * 0.1, 17.05 + k * 0.08), T.perfume - 0.3 + k * 0.1, 3 + k, 0.4, [1.0, 0.72, 0.86], 1.0);
      } else if (id === 7) {
        place(Tt, V(titoX, 0, tz), 0.15);
        sneezePose(Tt, SNEEZES[1], { face: "worry" });
        spray(Tt, SNEEZES[1], face(0.15));
        wave(V(titoX, 0, tz), SNEEZES[1] + 0.05, 85, 1.9);
        birds(-5, 13.5, 3.5, 9, 3.5);
        place(this.lady, V(-3.3 - 1.25 * (12.6 - 10.6) - 1.25 * (w - 12.6), 0, 16.9), -Math.PI / 2); this.lady.pose({ t: w, walk: w * 1.6, face: "smile", blink: blink(7) });
        K.slice(0, 3).forEach((k, i) => { place(k, V(-12 + i * 2.2 + 1.1 * w % 3, 0, 9.6 + i * 0.3), Math.PI / 2); k.pose({ t: w + i, walk: w * 1.8 + i * 0.4, face: "smile", blink: blink(i + 4) }); });
        frost(V(titoX, 0, tz), 4, 30, 0.1);
      } else {
        // ninguém gostava dele: cara feia, braço cruzado
        place(Tt, V(titoX, 0, tz), Math.PI - 0.1);
        const look = sm((t - 15.2) / 0.4);
        Tt.pose({ t, ...sway(1, 0.4, t), face: t > T.gostava ? "sad" : "worry", blink: blink(1, t), nod: 0.15 + 0.1 * look, squash: 0.03 * look, armL: 0.1, armR: 0.1, fwdL: 0.25, fwdR: 0.25, elbowL: 0.9, elbowR: 0.9 });
        const cross = (ch: Char, k: number) => ch.pose({ t: t + k, face: "angry", blink: blink(k, t), fwdL: 0.8, fwdR: 0.8, elbowL: 1.9, elbowR: 1.9, armL: -0.25, armR: -0.25, nod: 0.08, ...{ tilt: Math.sin(t * 1.8 + k) * 0.06 } });
        this.sweeper.root.rotation.y = yawTo(this.sweeper.root.position, Tt.root.position); cross(this.sweeper, 4);
        this.broomG.visible = false;
        place(this.lady, V(-5.1, 0, 16.95), yawTo(V(-5.1, 0, 16.95), Tt.root.position)); cross(this.lady, 7);
        this.florist.root.rotation.y = yawTo(this.florist.root.position, Tt.root.position); cross(this.florist, 5);
        place(this.walkers[1], V(-2.4, 0, 17.1), yawTo(V(-2.4, 0, 17.1), Tt.root.position)); cross(this.walkers[1], 2);
        this.catG.rotation.y = -0.9;
      }
    } else if (id === 9 || id === 10) {
      // o pátio: o Rafa chama o Tito de Gelo e imita uma estátua; todo mundo ri
      const tp = V(id === 9 ? 1.5 : 1.5, 0, 2.6), rp = V(2.6, 0, 2.6);
      place(Tt, tp, id === 9 ? Math.PI / 2 : 2.35);
      Tt.pose({ t, ...sway(1, 1.4, t), face: t > T.gelo ? "sad" : "worry", blink: blink(1, t), nod: (id === 10 ? 0.22 : 0.05) + Math.sin(t * 1.3) * 0.08, squash: 0.03 * Math.max(0, Math.sin(t * 0.9)), lean: -0.05 * Math.max(0, Math.sin(t * 0.7)), armL: 0.12, armR: 0.12, fwdL: 0.3, fwdR: 0.3, elbowL: 0.9, elbowR: 0.9 });
      place(Rf, rp, -Math.PI / 2);
      if (t < T.chamava - 0.1) {
        const cr = sm((t - T.rafa + 0.2) / 0.3);
        Rf.pose({ t, face: "grin", blink: blink(3, t), fwdL: 0.8 * cr, fwdR: 0.8 * cr, elbowL: 0.3 + 1.6 * cr, elbowR: 0.3 + 1.6 * cr, armL: -0.25 * cr, armR: -0.25 * cr, lean: 0.06 * cr + 0.05 * pop(T.valentao, 0.3), nod: 0.1, ...{ tilt: Math.sin(t * 1.9) * 0.08 } });
      } else if (t < T.gelo - 0.1) {
        Rf.pose({ t, face: "talk", mouth: Math.abs(Math.sin(t * 11)), blink: blink(3, t), fwdR: 1.3, elbowR: 0.15, armR: 0.05, fwdL: 0.2, elbowL: 0.6, lean: 0.05, nod: -0.05 });
      } else {
        // a estátua de deboche: braço duro pra frente, cara de susto; depois cai na risada
        const st = sm((t - T.gelo + 0.1) / 0.15), lg = t > 20.25;
        if (!lg) Rf.pose({ t: T.gelo, face: "shock", blink: 0, fwdL: 1.3 * st, fwdR: 0.6 * st, elbowL: 0.2, elbowR: 1.6, armL: 0.3, armR: 0.5, lean: -0.05, hop: 0.03 * Math.max(0, 1 - (t - T.gelo) / 0.2), squash: 0 });
        else { laughPose(Rf, 0, 1, { fwdR: 1.1, nod: 0.1 }); laughAt(Rf, 0, 0.32, 1); }
      }
      const kp: [number, number][] = id === 9 ? [[3.45, 1.85], [3.5, 3.6], [2.1, 4.0], [0.9, 3.9], [0.4, 2.0], [4.4, 2.8]] : [[-0.15, 1.6], [-0.05, 3.45], [0.7, 4.15], [2.9, 3.9], [3.05, 1.4], [1.9, 0.9]];
      kp.forEach(([x, z], i) => {
        const k = K[i]; place(k, V(x, 0, z), yawTo(V(x, 0, z), id === 9 ? rp.clone().lerp(tp, 0.5) : tp));
        if (t > T.todo - 0.5 || (id === 9 && t > T.gelo + 0.25)) { laughPose(k, i * 2, i % 3 === 0 ? 1 : 0); if (i < 4) laughAt(k, 1 + i, 0.24, i % 2 ? 1 : -1); }
        else k.pose({ t: t + i, face: "smile", blink: blink(i + 4, t), ...sway(i, 1, t) });
      });
    } else if (id === 11 || id === 12) {
      // a bola vai pra rua; o Rafa corre atrás
      const rp0 = V(2.25, 0, 4.25);
      if (id === 11) {
        place(Rf, rp0, yawTo(rp0, V(1.0, 0, 8.2)));
        const kk = sm((t - (KICK - 0.25)) / 0.25) * (1 - sm((t - KICK - 0.1) / 0.35));
        Rf.pose({ t, face: t > 23.3 ? "shock" : "grin", blink: blink(3, t), lean: -0.05 + 0.12 * kk, armL: 0.5 * kk, armR: 0.35 * kk, hop: 0.02 * kk, nod: 0.1, ...(t > 23.4 ? { fwdR: 0.6, elbowR: 0.5 } : {}) });
        Rf.legR.root.rotation.x -= 1.1 * kk; Rf.legR.mid.rotation.x += 0.4 * kk;
        // as crianças jogando
        [[0.3, 2.4], [3.9, 2.0], [-1.2, 4.6]].forEach(([x, z], i) => { const k = K[i]; place(k, V(x, 0, z), yawTo(V(x, 0, z), this.ball.position)); k.pose({ t: t + i, face: t > 23.3 ? "shock" : "smile", blink: blink(i + 4, t), fwdL: 0.3, fwdR: 0.3, ...sway(i, 1, t), hop: Math.abs(Math.sin(t * 6 + i)) * 0.02 }); });
        place(Tt, V(-0.9, 0, 6.6), 0.6); Tt.pose({ t, face: "neutral", blink: blink(1, t), ...sway(1, 0.6, t) });
      } else {
        // corre: pátio -> portão -> rua, e abaixa pra pegar a bola
        const pts = [V(2.25, 0, 4.25), V(0.85, 0, 8.6), RAFA_ST.clone()];
        const u1 = clamp01((t - 24.95) / 0.95), u2 = clamp01((t - 25.9) / 0.6);
        const p = t < 25.9 ? pts[0].clone().lerp(pts[1], sm(u1 * 0.5 + 0.5 * u1)) : pts[1].clone().lerp(pts[2], eo(u2));
        place(Rf, p, t < 25.9 ? yawTo(pts[0], pts[1]) : lerp(yawTo(pts[1], pts[2]), 0, sm((t - 26.2) / 0.3)));
        const bend = sm((t - 26.4) / 0.45);
        Rf.pose({ t, walk: t < 26.4 ? t * 2.6 : undefined, stride: 1.35, face: "neutral", blink: blink(3, t), lean: -0.18 - 0.5 * bend, nod: 0.35 * bend, fwdL: 0.3 + 1.0 * bend, fwdR: 0.3 + 1.1 * bend, elbowL: 1.3 - 1.0 * bend, elbowR: 1.3 - 1.0 * bend, armL: 0.1, armR: 0.1 });
        place(Tt, V(-0.95, 0, 8.2), 0.25); Tt.pose({ t, face: "worry", blink: blink(1, t), yaw: lerp(-0.2, 0.4, sm((t - 25.6) / 0.6)), ...{ tilt: Math.sin(t * 2) * 0.05 } });
        [[-2.6, 6.8], [2.8, 7.3], [-4.2, 6.2]].forEach(([x, z], i) => { const k = K[i]; place(k, V(x, 0, z), yawTo(V(x, 0, z), V(0.6, 0, 11.6))); k.pose({ t: t + i, face: "shock", blink: blink(i + 4, t), ...sway(i, 1, t) }); });
      }
    } else if (id >= 13 && id <= 18) {
      // o portão, a rua, o caminhão
      const frozen = t >= 27.85 && t < T.voltou;
      // o Rafa na rua, abaixado pegando a bola (congelado do 27,85 ao 38,72)
      const rw = Math.min(t, 27.85);
      const bendPose = { t: rw, face: "neutral" as const, blink: 0, lean: -0.68, nod: 0.35, fwdL: 1.3, fwdR: 1.4, elbowL: 0.3, elbowR: 0.3, armL: 0.1, armR: 0.1 };
      // as crianças olhando por cima do muro
      const fenceKids: [number, number][] = [[-4.3, 7.75], [-7.6, 7.8], [2.6, 7.7], [3.5, 7.75], [4.6, 7.7], [-8.5, 7.75]];
      const kidsAtFence = (react: number) => fenceKids.forEach(([x, z], i) => {
        const k = K[i]; place(k, V(x, 0, z), lerp(0, yawTo(V(x, 0, z), V(0.6, 0, 9.5)), react));
        const jump = i % 2 === 0 ? Math.abs(Math.sin(w * 5 + i)) * 0.18 : 0;
        k.pose({ t: w + i, face: t > 41.0 ? (t > T.entendeu ? "cheer" : "shock") : i % 2 ? "smile" : "laugh", blink: blink(i + 4), hop: t < 40 ? jump : 0, fwdL: 0.5, fwdR: 0.5, elbowL: 0.8, elbowR: 0.8, armR: i % 2 ? 2.0 : 0.3, ...sway(i, 0.6) });
      });
      if (id === 13) {
        place(Tt, TITO_GATE, 0);
        sneezePose(Tt, SNEEZES[2], { face: "worry" });
        spray(Tt, SNEEZES[2], face(0));
        // o pólen da moita voando pro nariz
        for (let i = 0; i < 10; i++) {
          const u = clamp01((t - 26.85 - i * 0.04) / 0.5), p = this.dots[i]; if (u <= 0 || t > 27.9) continue;
          p.visible = true; p.position.copy(V(-2.4, 0.75, 8.1)).lerp(headOf(Tt).add(V(0, -0.05, 0.12)), u).add(V(Math.sin(i * 3 + t * 6) * 0.05, Math.cos(i * 2 + t * 5) * 0.05, 0));
          p.scale.setScalar(0.035);
        }
        place(Rf, RAFA_ST, 0); Rf.pose(bendPose);
        kidsAtFence(0);
        wave(TITO_GATE, SNEEZES[2] + 0.05, 25, 1.2);
      } else if (id === 14) {
        place(Tt, TITO_GATE, 0);
        const look = t < 29.6 ? Math.sin((t - 28.75) * 3.2) * 0.5 : t < T.viu - 0.1 ? -0.4 : lerp(-0.4, 1.1, sm((t - T.viu + 0.1) / 0.2));
        Tt.pose({ t, face: t > T.viu ? "shock" : "worry", blink: blink(1, t), yaw: look, fwdL: 0.3, fwdR: 0.3, elbowL: 0.6, elbowR: 0.6, armL: 0.2 + 0.4 * pop(T.viu, 0.25), armR: 0.2 + 0.4 * pop(T.viu, 0.25), hop: 0.04 * Math.max(0, Math.sin(clamp01((t - T.viu) / 0.3) * Math.PI)) });
        spray(Tt, SNEEZES[2], face(0));
        place(Rf, RAFA_ST, 0); Rf.pose(bendPose);
        kidsAtFence(0);
        birds(-1, 7, 2.6, 6, 2.2);
        frost(V(-0.5, 0, 8.5), 3.5, 30, 0.08);
      } else if (id === 15) {
        place(Tt, TITO_GATE, 0.9); Tt.pose({ t, face: "shock", blink: blink(1, t), armL: 0.5, armR: 0.5, fwdL: 0.3, fwdR: 0.3, elbowL: 0.7, elbowR: 0.7 });
        place(Rf, RAFA_ST, 0); Rf.pose(bendPose);
        frost(V(1.8, 0, 12), 3.0, 30, 0.08);
        birds(3, 10, 3.2, 5, 2);
      } else if (id === 16) {
        // corre, agarra, puxa a estátua do Rafa pra calçada
        const a0 = TITO_GATE, grab = V(0.32, 0, 10.98);
        let tp: THREE.Vector3, ry: number, rp = RAFA_ST.clone();
        const pull = sm((t - T.puxou) / 1.15);
        if (t < 33.97) { tp = a0.clone(); ry = 0.5; }
        else if (t < 34.62) { tp = a0.clone().lerp(grab, sm((t - 33.97) / 0.65)); ry = yawTo(a0, grab); }
        else { tp = grab.clone().lerp(TITO_SAFE, pull); ry = yawTo(grab, RAFA_ST); rp = RAFA_ST.clone().lerp(RAFA_SAFE, pull); }
        place(Tt, tp, ry);
        place(Rf, rp, 0); Rf.pose(bendPose);
        Rf.hips.rotation.z += Math.sin(t * 30) * 0.02 * (t > T.agarrou && t < T.puxou ? 1 : 0);
        if (t < 33.97) Tt.pose({ t, face: "shock", blink: 0, lean: -0.1, fwdL: 0.4, fwdR: 0.4, elbowL: 1.2, elbowR: 1.2, hop: 0.02 });
        else if (t < 34.62) Tt.pose({ t, walk: t * 3.2, stride: 1.5, face: "shock", blink: 0, lean: -0.25, fwdL: 0.6, fwdR: 0.6, elbowL: 1.5, elbowR: 1.5 });
        else if (t < 37.0) {
          const tug = t < T.puxou ? Math.abs(Math.sin(t * 9)) : 1;
          Tt.pose({ t, walk: t > T.puxou && t < 36.9 ? -t * 1.8 : undefined, face: "puff", blink: 0, lean: 0.25 + 0.1 * tug, fwdL: 1.35, fwdR: 1.35, elbowL: 0.25, elbowR: 0.25, armL: -0.1, armR: -0.1, squash: 0.04 * tug, nod: 0.1 });
        } else Tt.pose({ t, face: "puff", blink: blink(1, t), lean: -0.35, nod: 0.25, fwdL: 0.9, fwdR: 0.9, elbowL: 0.4, elbowR: 0.4, squash: 0.04 * Math.sin(t * 8), hop: 0 });
        kidsAtFence(0);
        frost(V(0.8, 0, 10.5), 3.5, 30, 0.08);
      } else if (id === 17) {
        // o tempo volta: o Rafa termina de pegar a bola... no chão da calçada; o caminhão passa direto
        place(Tt, TITO_SAFE, 0.5);
        Tt.pose({ t, face: t > T.voltou + 0.2 ? "shock" : "puff", blink: blink(1, t), lean: t < T.voltou ? -0.3 : 0.05 + 0.04 * Math.sin(t * 5), nod: t < T.voltou ? 0.2 : -0.1 + 0.06 * Math.sin(t * 3.1), fwdL: 0.5 + 0.2 * Math.sin(t * 2.3), fwdR: 0.5, elbowL: 0.6, elbowR: 0.6 + 0.3 * Math.sin(t * 2.9), yaw: t > T.voltou + 0.3 ? 0.5 + 0.35 * Math.sin(t * 2.2) : 0, squash: 0.03 * Math.sin(t * 6) });
        if (t < T.voltou + 0.05) { place(Rf, RAFA_SAFE, 0); Rf.pose(bendPose); }
        else if (t > T.voltou + 0.5) { const k = sm((t - T.voltou - 0.5) / 0.3); place(Rf, RAFA_SAFE.clone().add(V(0, -0.5 * SC_R, -0.15)), 0.7); Rf.pose({ t, floor: 1, face: "shock", blink: blink(3, t), lean: 0.15 + 0.05 * Math.sin(t * 4), nod: -0.1, fwdL: 0.3, fwdR: 0.3 + 0.9 * k, elbowR: 0.4, armL: 0.5, armR: 0.5 - 0.3 * k, elbowL: 0.4, yaw: 0.4 + 0.3 * Math.sin(t * 2.5) }); }
        else {
          const fall = sm((t - T.voltou) / 0.45);
          place(Rf, RAFA_SAFE.clone().add(V(0, -0.5 * SC_R * fall, -0.15 * fall)), lerp(0, 0.7, fall));
          Rf.pose({ t, floor: fall, face: "shock", blink: 0, lean: lerp(-0.6, 0.15, fall), nod: lerp(0.35, -0.1, fall), fwdL: lerp(1.3, 0.3, fall), fwdR: lerp(1.4, 0.3, fall), armL: 0.5 * fall, armR: 0.5 * fall, elbowL: 0.4, elbowR: 0.4, yaw: 0.4 * fall });
        }
        kidsAtFence(0);
        if (t < T.voltou) frost(V(0.5, 0, 10.5), 3.0, 24, 0.08);
      } else {
        // todo mundo entendeu (as crianças no muro)
        place(Tt, TITO_SAFE, 0.2); Tt.pose({ t, face: "shock", blink: blink(1, t), ...sway(1, 0.5, t) });
        place(Rf, RAFA_SAFE.clone().add(V(0, -0.5 * SC_R, -0.15)), 0.7); Rf.pose({ t, floor: 1, face: "shock", blink: blink(3, t), lean: 0.15, nod: -0.1, fwdL: 0.3, fwdR: 0.3, armL: 0.5, armR: 0.5, elbowL: 0.4, elbowR: 0.4, yaw: 0.4 - 0.6 * sm((t - 41.3) / 0.4) });
        const gateKids: [number, number][] = [[-1.2, 8.2], [-0.45, 7.95], [1.05, 8.05], [1.2, 7.55], [-1.5, 7.6], [2.5, 7.6]];
        gateKids.forEach(([x, z], i) => {
          const k = K[i], p = V(x, 0, z);
          // olham um pro outro e depois pro Tito
          const ry = t < 41.4 ? yawTo(p, V(0.6, 0, 11.5)) + (i % 2 ? 0.7 : -0.7) * sm((t - 40.95) / 0.3) : yawTo(p, TITO_SAFE);
          place(k, p, ry);
          k.pose({ t: t + i, face: t > T.entendeu - 0.1 ? "cheer" : "shock", blink: blink(i + 4, t), fwdL: 0.5, fwdR: 0.5, elbowL: 0.8, elbowR: 0.8, armL: t > T.entendeu ? 0.4 : 0.2, armR: t > T.entendeu ? 0.4 : 0.2, hop: t > T.entendeu ? Math.abs(Math.sin(t * 7 + i)) * 0.04 : 0 });
        });
      }
    } else if (id === 19) {
      // a escola inteira aplaude
      const tp = V(0.4, 0, 5.4);
      place(Tt, tp, Math.PI - 0.15);
      Tt.pose({ t, ...sway(1, 1.3, t), face: t > T.tito2 ? "proud" : "shock", blink: blink(1, t), nod: -0.05, yaw: Math.sin(t * 1.6) * 0.45, armL: 0.25 + 0.25 * Math.max(0, Math.sin(t * 2)), elbowL: 0.6, squash: -0.04 * pop(T.tito2, 0.3), fwdR: 0.2, fwdL: 0.2 });
      const ring: [number, number][] = [[-0.85, 4.9], [-1.2, 6.0], [-0.5, 6.9], [1.6, 4.95], [1.9, 6.1], [1.3, 7.0], [0.45, 7.4]];
      ring.forEach(([x, z], i) => { const k = K[i]; place(k, V(x, 0, z), yawTo(V(x, 0, z), tp)); if (t > T.aplaudiu - 0.15 - i * 0.04) clapPose(k, i, i % 2 ? "cheer" : "smile", t); else k.pose({ t: t + i, face: "smile", blink: blink(i + 4, t), ...sway(i, 1, t) }); });
      place(this.teacher, V(-1.6, 0, 3.6), yawTo(V(-1.6, 0, 3.6), tp)); if (t > T.aplaudiu) clapPose(this.teacher, 9, "smile", t); else this.teacher.pose({ t, face: "smile", blink: blink(9, t) });
      place(Rf, V(2.05, 0, 3.9), yawTo(V(2.05, 0, 3.9), tp)); if (t > T.aplaudiu + 0.3) clapPose(Rf, 3, "smile", t); else Rf.pose({ t, face: "neutral", blink: blink(3, t), ...sway(3, 1, t) });
    } else if (id === 20) {
      // depois: o Tito anda no pátio e todo mundo cumprimenta
      const tx2 = lerp(-2.6, 0.2, sm((t - 44.85) / 2.1));
      place(Tt, V(tx2, 0, 1.0), Math.PI / 2 - 0.25);
      Tt.pose({ t, walk: t < 46.85 ? t * 2.0 : undefined, face: "smile", blink: blink(1, t), fwdR: t > 45.75 && t < 46.3 ? 1.6 : 0.2, elbowR: 0.4, armR: t > 45.75 && t < 46.3 ? 0.4 : 0.18 });
      [[-0.9, 2.2], [1.15, 1.9], [0.4, 2.9], [-1.9, 2.6], [1.9, 2.7]].forEach(([x, z], i) => {
        const k = K[i]; place(k, V(x, 0, z), yawTo(V(x, 0, z), Tt.root.position));
        const hi5 = i === 1 && t > 45.75 && t < 46.3;
        k.pose({ t: t + i, face: i % 2 ? "laugh" : "smile", blink: blink(i + 4, t), armR: hi5 ? 0.4 : 2.2 + Math.sin(t * 8 + i) * 0.35, fwdR: hi5 ? 1.6 : 0, elbowR: 0.4, armL: 0.25, hop: Math.abs(Math.sin(t * 4 + i)) * 0.03 });
      });
      place(this.teacher, V(-3.6, 0, 3.4), 1.0); this.teacher.pose({ t, face: "smile", blink: blink(9, t), ...sway(9, 1, t) });
    } else if (id === 21) {
      // ele espirra (gelo curto), o tempo volta e todo mundo diz "saúde"
      const tp = V(0.6, 0, 1.0);
      place(Tt, tp, Math.PI - 0.1);
      if (t < T.volta + 0.2) sneezePose(Tt, SNEEZES[3], { face: "smile" });
      else Tt.pose({ t, face: t > T.saude ? "laugh" : "smile", blink: blink(1, t), ...sway(1, 0.5, t), squash: -0.04 * pop(T.saude, 0.3) });
      spray(Tt, SNEEZES[3], face(Math.PI - 0.1));
      wave(tp, SNEEZES[3] + 0.05, 14, 0.9);
      const ring: [number, number][] = [[-0.6, 1.9], [-0.35, 3.0], [0.7, 3.5], [1.7, 2.9], [1.95, 1.8], [-1.2, 2.6], [2.5, 2.4]];
      ring.forEach(([x, z], i) => {
        const k = K[i], p = V(x, 0, z);
        const turn = sm((w - (T.volta - (T.volta - SNEEZES[3])) - 0.25 - i * 0.05) / 0.35);
        place(k, p, lerp(yawTo(p, V(0.8, 0, 6)) + (i - 3) * 0.4, yawTo(p, tp), t > T.volta ? turn : 0));
        const say = t > T.saude - 0.15 && t < T.saude + 0.55;
        const play = Math.abs(Math.sin(w * 4 + i));
        k.pose({ t: w + i, face: say ? "talk" : t > T.volta + 0.3 ? "smile" : "laugh", mouth: say ? Math.abs(Math.sin(t * 14 + i)) : 0, blink: blink(i + 4),
          hop: t < T.volta ? play * 0.12 * (i % 2) : 0, armR: say || t > T.saude ? 2.3 : 0.4 + 0.6 * play, elbowR: 0.3, fwdR: say ? 0.4 : 0.3, armL: 0.25 + 0.3 * play * (t < T.volta ? 1 : 0) });
      });
      // a bola passando de mão em mão (para no ar)
      this.ball2.visible = true;
      { const ph = (w * 0.9) % 1, a = V(-0.25, 0.95, 2.05), b = V(1.35, 0.95, 2.75); this.ball2.position.copy(a).lerp(b, ph).setY(0.9 + 1.4 * 4 * ph * (1 - ph)); }
      if (t > T.saude - 0.1) for (let i = 0; i < 5; i++) { const p = this.hearts[i], u = clamp01((t - T.saude - i * 0.08) / 0.9); if (u <= 0 || u >= 1) continue; p.visible = true; p.position.copy(headOf(Tt)).add(V((i - 2) * 0.2, 0.3 + u * 0.6, 0.1)); p.scale.setScalar(0.12 * Math.sin(u * Math.PI)); }
      if (t < T.volta) frost(V(0.6, 0, 1.5), 3.0, 26, 0.08);
    } else {
      // o Rafa dá flores; o Tito espirra; o mundo congela e fica assim
      const tp = V(0.6, 0, 1.0), rp = V(1.38, 0, 1.0);
      const rIn = id === 22 ? sm((t - 50.85) / 0.7) : 1;
      place(Rf, V(lerp(3.2, rp.x, rIn), 0, rp.z), -Math.PI / 2 - 0.5 * rIn);
      const give = id === 22 ? sm((t - T.flores + 0.25) / 0.3) : 1, handed = t > 52.25;
      const rt = Math.min(t, 54.4);
      Rf.pose({ t: rt, walk: rIn < 1 ? rt * 2 : undefined, face: rt > T.brincadeira - 0.1 ? "laugh" : "grin", blink: t > 54.4 ? 0 : blink(3, rt),
        fwdR: handed ? 0.3 : 0.25 + 1.05 * give, elbowR: handed ? 0.4 : 0.9 - 0.6 * give, armR: 0.12, fwdL: rt > T.brincadeira ? 0.55 : 0.2, elbowL: rt > T.brincadeira ? 1.7 : 0.3,
        hop: rt > T.brincadeira ? Math.abs(Math.sin(rt * 13)) * 0.025 : 0, lean: rt > T.brincadeira ? 0.1 : 0, tilt: rt > T.brincadeira ? Math.sin(rt * 6.5) * 0.12 : 0 });
      this.bouqR.visible = !handed; if (!handed) Rf.upright(this.bouqR, -Math.PI / 2 - 0.5, 0);
      this.bouqT.visible = handed;
      if (id === 22) {
        place(Tt, tp, Math.PI / 2 + 0.5);
        Tt.pose({ t, ...sway(1, 0.4, t), face: handed ? "love" : t > T.flores ? "shock" : "smile", blink: blink(1, t), fwdR: handed ? 0.9 : t > 51.95 ? 1.1 : 0.2, elbowR: handed ? 1.4 : 0.4, armR: 0.05, nod: handed ? -0.05 : 0 });
        if (handed) Tt.upright(this.bouqT, Math.PI / 2 + 0.5, 0);
        if (t > T.brincadeira) laughAt(Rf, 0, 0.3, 1);
      } else {
        // o espirro final (a cara de quem ia falar "obrigado")
        place(Tt, tp, id === 24 ? lerp(2.45, 0.35, sm((t - 55.6) / 0.6)) : 2.45);
        if (id === 23 || t < 55.6) sneezePose(Tt, SNEEZES[4], { face: "love", fwdR: 0.9, elbowR: 1.4 });
        else {
          const sh = sm((t - 56.0) / 0.35);
          const wv = t > 57.0 ? Math.sin((t - 57.0) * 9) : 0;
          Tt.pose({ t, face: t > 56.0 ? (t > 57.0 ? "laugh" : "grin") : "shock", blink: blink(1, t), fwdR: 0.9 - 0.4 * sh, elbowR: 1.4, armR: 0.1 + 0.6 * sh, armL: t > 57.0 ? 2.3 + 0.3 * wv : 0.18 + 0.75 * sh, elbowL: t > 57.0 ? 0.35 : 0.3 + 1.0 * sh,
            tilt: 0.15 * sh * Math.cos(t * 1.7), nod: -0.08 + 0.05 * Math.sin(t * 2.1), yaw: 0.2 * Math.sin(t * 1.4), squash: -0.04 * pop(56.0, 0.3), hop: t > 57.0 ? Math.abs(Math.sin(t * 4.5)) * 0.03 : 0 });
        }
        if (id === 23 || t < 56.0) { Tt.armR.root.rotation.set(-0.55, 0, 0.55); Tt.armR.mid.rotation.x = -0.8; }
        Tt.upright(this.bouqT, Tt.root.rotation.y, 0);
        spray(Tt, SNEEZES[4], face(2.45));
        wave(tp, SNEEZES[4] + 0.05, 60, 1.8);
        if (t > T.brincadeira && t < 54.4) laughAt(Rf, 0, 0.3, 1);
        // as crianças no pátio (congeladas brincando)
        const kp: [number, number][] = [[-2.3, 2.2], [-2.6, 0.2], [-2.8, 4.9], [3.6, 0.0], [0.2, 3.6], [-0.6, -1.6], [2.0, -1.4]];
        kp.forEach(([x, z], i) => { const k = K[i]; place(k, V(x, 0, z), i * 1.3); const pl = Math.abs(Math.sin(w * 4 + i)); k.pose({ t: w + i, face: i % 2 ? "laugh" : "cheer", blink: 0, hop: 0.22 * pl * (i % 2), armR: 1.2 + 1.0 * pl, armL: 0.3 + 0.6 * pl, elbowR: 0.4, fwdL: 0.2 }); });
        this.ball2.visible = true; this.ball2.position.set(2.3, 0.9 + 1.2 * Math.abs(Math.sin(w * 2)), 1.9);
        birds(1, 1, 3.0, 9, 3.5);
        if (id === 24) { place(this.teacher, V(-3.8, 0, 3.0), 0.9); this.teacher.pose({ t: w, face: "smile", blink: 0, armR: 2.2, elbowR: 0.4 }); }
        frost(V(0.8, 0, 1.0), id === 24 ? 6 : 3, 40, id === 24 ? 0.14 : 0.08);
      }
    }
    return focus;
  }
}

// ------------------------------------------------------------------ câmera
type Cam = { pos: THREE.Vector3; look: THREE.Vector3; fov: number; roll: number };
type V3 = [number, number, number];
type Key = { t: number; pos: V3; look: V3; fov: number; roll?: number };
const KEYS = (id: number): Key[] => {
  switch (id) {
    case 1: return [{ t: 0, pos: [-18.6, 1.55, 14.6], look: [-20.4, 1.0, 17.5], fov: 46 }, { t: 2.55, pos: [-18.9, 1.5, 14.95], look: [-20.6, 1.1, 17.5], fov: 42 }];
    case 2: return [{ t: 2.55, pos: [-16.2, 1.25, 15.0], look: [-18.6, 1.2, 18.2], fov: 50 }, { t: 4.6, pos: [-17.1, 1.4, 15.3], look: [-18.9, 1.25, 18.2], fov: 46 }];
    case 3: return [{ t: 4.6, pos: [-17.6, 1.5, 15.2], look: [-19.4, 1.25, 17.8], fov: 46 }, { t: 6.55, pos: [-17.9, 1.45, 15.55], look: [-19.4, 1.25, 17.8], fov: 42 }];
    case 4: return [{ t: 6.55, pos: [-12.0, 1.4, 13.6], look: [-13.0, 2.0, 17.1], fov: 46 }, { t: 8.55, pos: [-12.5, 1.9, 14.7], look: [-13.0, 2.25, 17.1], fov: 40 }];
    case 5: return [{ t: 8.55, pos: [-7.05, 1.0, 16.0], look: [-7.2, 0.95, 17.45], fov: 42 }, { t: 10.45, pos: [-7.1, 0.98, 16.25], look: [-7.22, 0.98, 17.45], fov: 38 }];
    case 6: return [{ t: 10.45, pos: [-6.6, 1.1, 15.75], look: [-7.0, 0.8, 17.6], fov: 50 }, { t: 12.5, pos: [-4.0, 1.15, 15.8], look: [-4.3, 0.85, 17.7], fov: 50 }];
    case 7: return [{ t: 12.5, pos: [-3.0, 1.1, 16.15], look: [-4.2, 0.9, 17.6], fov: 50 }, { t: 13.05, pos: [-2.95, 2.8, 16.0], look: [-4.2, 0.8, 17.4], fov: 50 }, { t: 14.95, pos: [-0.5, 30, -4], look: [-4.2, 0, 15], fov: 50 }];
    case 8: return [{ t: 14.95, pos: [-3.9, 1.25, 15.6], look: [-4.1, 0.9, 17.6], fov: 50 }, { t: 17.1, pos: [-4.0, 1.15, 15.8], look: [-4.15, 0.85, 17.6], fov: 46 }];
    case 9: return [{ t: 17.1, pos: [2.05, 1.2, -1.45], look: [2.05, 0.85, 2.7], fov: 50 }, { t: 20.6, pos: [2.05, 1.12, -0.95], look: [2.05, 0.85, 2.7], fov: 48 }];
    case 10: return [{ t: 20.6, pos: [2.75, 0.85, 1.05], look: [1.4, 0.88, 2.75], fov: 44 }, { t: 22.3, pos: [2.6, 0.86, 1.25], look: [1.4, 0.9, 2.75], fov: 40 }];
    case 11: return [{ t: 22.3, pos: [3.9, 1.35, 1.8], look: [1.6, 0.6, 6.0], fov: 50 }, { t: 23.5, pos: [3.6, 1.45, 1.95], look: [1.1, 0.6, 8.2], fov: 50 }, { t: 24.85, pos: [3.3, 1.6, 2.2], look: [0.8, 0.4, 11.0], fov: 46 }];
    case 12: return [{ t: 24.85, pos: [-1.6, 1.5, 17.3], look: [1.0, 0.8, 7.6], fov: 50 }, { t: 26.8, pos: [-1.4, 1.35, 16.6], look: [0.7, 0.6, 10.6], fov: 46 }];
    case 13: return [{ t: 26.8, pos: [-0.45, 0.98, 10.05], look: [-0.78, 0.97, 8.85], fov: 44 }, { t: 28.75, pos: [-0.5, 0.96, 9.9], look: [-0.78, 0.95, 8.85], fov: 40 }];
    case 14: return [{ t: 28.75, pos: [-2.9, 1.25, 11.7], look: [-0.8, 0.85, 8.6], fov: 48 }, { t: 30.95, pos: [-2.55, 1.15, 11.3], look: [-0.8, 0.9, 8.7], fov: 44 }];
    case 15: return [{ t: 30.95, pos: [-3.0, 0.75, 14.6], look: [1.3, 0.8, 11.8], fov: 50 }, { t: 33.75, pos: [-2.4, 1.5, 14.75], look: [3.3, 1.7, 12.0], fov: 46 }];
    case 16: return [{ t: 33.75, pos: [-3.4, 1.8, 15.8], look: [1.5, 0.85, 10.8], fov: 50 }, { t: 37.95, pos: [-3.0, 1.7, 15.3], look: [1.3, 0.8, 10.6], fov: 48 }];
    case 17: return [{ t: 37.95, pos: [0.9, 1.25, 17.6], look: [0.5, 0.75, 9.6], fov: 46 }, { t: 40.85, pos: [0.85, 1.15, 17.0], look: [0.45, 0.7, 9.6], fov: 42 }];
    case 18: return [{ t: 40.85, pos: [0.9, 1.5, 14.8], look: [0.3, 0.9, 8.6], fov: 50 }, { t: 42.4, pos: [0.85, 1.4, 14.3], look: [0.3, 0.9, 8.6], fov: 48 }];
    case 19: return [{ t: 42.4, pos: [0.75, 1.35, 1.7], look: [0.4, 0.9, 5.6], fov: 52 }, { t: 44.85, pos: [0.7, 1.2, 2.2], look: [0.4, 0.88, 5.6], fov: 50 }];
    case 20: return [{ t: 44.85, pos: [-2.3, 1.1, -2.0], look: [-1.9, 0.8, 1.6], fov: 50 }, { t: 47.0, pos: [0.4, 1.1, -2.0], look: [0.4, 0.8, 1.6], fov: 50 }];
    case 21: return [{ t: 47.0, pos: [0.85, 1.05, -1.25], look: [0.6, 0.85, 1.3], fov: 50 }, { t: 50.85, pos: [0.8, 1.15, -1.75], look: [0.6, 0.85, 1.4], fov: 52 }];
    case 22: return [{ t: 50.85, pos: [1.0, 1.1, -1.9], look: [0.99, 0.85, 1.0], fov: 46 }, { t: 53.9, pos: [0.98, 1.05, -1.55], look: [0.99, 0.88, 1.0], fov: 44 }];
    case 23: return [{ t: 53.9, pos: [1.25, 1.02, -0.25], look: [0.62, 0.95, 1.0], fov: 44 }, { t: 55.3, pos: [1.2, 1.0, -0.12], look: [0.62, 0.95, 1.0], fov: 42 }];
    default: return [{ t: 55.3, pos: [0.85, 1.15, -1.35], look: [0.65, 0.85, 1.0], fov: 46 }, { t: 56.6, pos: [-2.2, 2.2, 3.0], look: [0.6, 0.8, 1.0], fov: 46 }, { t: 60.0, pos: [1.2, 7.5, 10.8], look: [0.6, 0.7, 1.6], fov: 46 }];
  }
};
const KICKS = [...SNEEZES, T.voltou + 0.3, T.passou - 0.3];
export const camAt = (f: number): Cam => {
  const t = f / FPS, s = shotAt(f), ks = KEYS(s.id);
  let i = 0;
  while (i < ks.length - 1 && t >= ks[i + 1].t) i++;
  const a = ks[i], b = ks[Math.min(i + 1, ks.length - 1)];
  const u = b.t > a.t ? (t - a.t) / (b.t - a.t) : 0;
  const w = ks.length > 2 ? sm(u) : lerp(u, sm(u), 0.6);
  const L = (x: V3, y: V3) => V(lerp(x[0], y[0], w), lerp(x[1], y[1], w), lerp(x[2], y[2], w));
  const amp = [5, 13, 23].includes(s.id) ? 0.006 : 0.025;
  const kick = KICKS.reduce((acc, k) => { const d = t - k; return d >= 0 && d < 0.23 ? acc + (1 - d / 0.23) * amp * (Math.round(d * FPS) % 2 ? 1 : -1) : acc; }, 0);
  const pos = L(a.pos, b.pos); pos.x += kick; pos.y += kick * 0.5;
  return { pos, look: L(a.look, b.look), fov: lerp(a.fov, b.fov, w), roll: lerp(a.roll ?? 0, b.roll ?? 0, w) };
};
/** foco da lente por cena */
export const focusAt = (f: number, w: GeloWorld): THREE.Vector3 => {
  const id = shotAt(f).id;
  const head = (c: Char) => c.head.getWorldPosition(V(0, 0, 0));
  switch (id) {
    case 1: case 2: case 3: return head(w.man);
    case 4: return V(-13.0, 2.2, 17.1);
    case 9: return V(2.0, 0.9, 2.6);
    case 11: return w.rafa.root.position.clone().add(V(0, 0.8, 0));
    case 12: return w.rafa.root.position.clone().add(V(0, 0.8, 0));
    case 15: return V(1.8, 0.9, 11.9);
    case 16: return V(0.5, 0.7, 10.6);
    case 17: return V(0.45, 0.6, 9.6);
    case 18: case 19: return id === 18 ? V(-0.4, 1.0, 8.3) : head(w.tito);
    case 21: return head(w.tito);
    case 22: return V(0.99, 0.9, 1.0);
    case 24: return V(0.6, 0.9, 1.0);
    default: return head(w.tito);
  }
};
/** tamanho do desfoque (px a 1080). Regra da skill: desfoque LEVE, o fundo sempre legível.
 *  0 no gancho e nos planos abertos, 2-3 nos planos médios, no máximo 5 nos closes. */
export const lensAt = (f: number) => {
  const id = shotAt(f).id, t = f / FPS;
  if (t < 12 || [7, 12, 14, 15, 16, 24].includes(id)) return [5].includes(id) ? 2 : 0;
  if ([13, 23].includes(id)) return 4;
  return 3;
};
