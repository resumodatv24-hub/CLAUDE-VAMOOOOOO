// "Nessa cidade, toda vez que alguém ri de você, você fica um centímetro menor" — short de 60 s em 3D (o Léo e o Bruno).
// Três lugares num mundo só: a cidade com a escola na origem (rua, pátio), o corredor e o laboratório da escola em
// x = 1000 e o cano de ventilação em x = 2000. Tempos de voz/encolhe/words.json (a voz do ElevenLabs já encaixada).
import * as THREE from "three";
import { Char, toon, GRADMAP } from "./chars";
import { NOINK } from "../pisa/ink";

export const FPS = 30;
export const TOTAL = 60 * FPS;

// palavras (s) — voz/encolhe/words.json
export const T = {
  ri: 2.34, centimetro: 3.99, menor: 4.72,
  porisso: 5.16, leo: 5.85, trinta: 6.54,
  culpa: 7.65, bruno: 8.12, valentao: 8.6, sempre: 9.86, motivo: 10.81, rir: 11.45,
  ate: 12.0, teste: 12.83, incendio: 13.32,
  alarme: 14.18, tocou: 14.61, porta: 15.11, emperrou: 16.19, bruno2: 16.97, preso: 17.57,
  sala: 18.84, esquentando: 19.53,
  ninguem: 20.72, canos: 21.8, so: 22.32, leo2: 22.71,
  entrou: 23.49, ventilacao: 24.09, caiu: 24.84, bruno3: 25.58,
  mas: 26.24, trinta2: 26.6, movia: 28.2, porta2: 29.09,
  lembrou: 30.84, detalhe: 31.43,
  regra: 32.45, riemDe: 33.75, nao: 34.57, riemCom: 35.7, com: 35.89,
  contou: 37.28, piada: 37.84, boba: 38.4,
  bruno4: 39.77, leo3: 40.53, junto: 40.89, cresceu: 41.51, centimetro2: 42.07,
  cento: 43.19, tamanho: 45.49,
  juntos: 47.3, empurraram: 47.65, porta3: 48.54,
  depois: 49.45, ninguem2: 50.53, escola: 52.32,
  so2: 53.13, com2: 53.39,
  virou: 54.58, amigo: 55.32, leo4: 55.91,
};
export type Light = "day" | "in" | "duct";
export type Shot = { id: number; a: number; b: number; light: Light };
const S = (id: number, a: number, b: number, light: Light): Shot => ({ id, a: Math.round(a * FPS), b: Math.round(b * FPS), light });
export const SHOTS: Shot[] = [
  S(1, 0, 2.2, "day"),          // a cidade vista de cima
  S(2, 2.2, 5.1, "day"),        // o homem escorrega, as crianças riem, ele encolhe
  S(3, 5.1, 7.5, "day"),        // o Léo, 30 cm, do lado da mochila
  S(4, 7.5, 9.75, "day"),       // o Bruno chega (visto de baixo, do tamanho do Léo)
  S(5, 9.75, 12.0, "day"),      // o Bruno aponta e ri; o Léo encolhe
  S(6, 12.0, 14.05, "day"),     // a escola: o dia do teste de incêndio
  S(7, 14.05, 15.0, "in"),      // o alarme toca
  S(8, 15.0, 16.6, "in"),       // todo mundo corre; a porta do laboratório bate e emperra
  S(9, 16.6, 18.5, "in"),       // o Bruno preso, empurrando a porta
  S(10, 18.5, 20.6, "in"),      // a sala esquentando
  S(11, 20.6, 22.2, "in"),      // ninguém cabe no cano
  S(12, 22.2, 23.2, "in"),      // só o Léo
  S(13, 23.2, 24.75, "duct"),   // o Léo dentro do cano
  S(14, 24.75, 26.2, "in"),     // ele cai do teto do lado do Bruno
  S(15, 26.2, 30.0, "in"),      // o Léo empurra a porta e não move nada
  S(16, 30.0, 32.2, "in"),      // a ideia
  S(17, 32.2, 36.45, "in"),     // as duas bolhas: rir DE você x rir COM você
  S(18, 36.45, 39.55, "in"),    // a piada boba
  S(19, 39.55, 41.25, "in"),    // o Bruno ri, o Léo ri junto
  S(20, 41.25, 43.1, "in"),     // e cresce um centímetro
  S(21, 43.1, 46.7, "in"),      // cento e vinte piadas depois
  S(22, 46.7, 48.4, "in"),      // os dois empurram a porta
  S(23, 48.4, 49.4, "in"),      // a porta abre no corredor
  S(24, 49.4, 53.05, "day"),    // no pátio, ninguém ri de ninguém
  S(25, 53.05, 53.95, "day"),   // só com
  S(26, 53.95, 60.01, "day"),   // o Bruno e o Léo, melhores amigos; a câmera sobe pra cidade
];
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const FLASHES = [12.0, 49.4].map((x) => Math.round(x * FPS));
/** cenas dentro do laboratório (luz quente do calor) */
export const LAB_SHOTS = [9, 10, 14, 15, 16, 17, 18, 19, 20, 21, 22];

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
  g.fillStyle = "#f3efe4"; g.fillRect(0, 0, 128, 176);
  g.fillStyle = "#4d6f9a"; g.fillRect(12, 12, 104, 152);
  g.fillStyle = "#6f92bd"; g.fillRect(12, 12, 104, 56);
  g.fillStyle = "#f3efe4"; g.fillRect(60, 12, 8, 152); g.fillRect(12, 84, 104, 8);
  g.strokeStyle = "#1a1418"; g.lineWidth = 6; g.strokeRect(3, 3, 122, 170);
});
const winMat = new THREE.MeshBasicMaterial({ map: windowTex, color: new THREE.Color(0.88, 0.9, 0.96) });
const darkMat = new THREE.MeshBasicMaterial({ color: "#4a3f62" });   // buraco escuro: roxo, nunca preto

// ------------------------------------------------------------------ casa (frente em +z local) — cidade de casas pastel e telhado azul
const ROOFS = ["#3f6f9a", "#2f5f86", "#4a7fa8", "#5a6f8f", "#c0583a"];
const shutterCols = ["#ffffff", "#2f8a7a", "#e2856a", "#f2c14e", "#6a4a8a"];
const HOUSE_COLS = ["#9fd6cf", "#f4b8c4", "#fbe3a0", "#b9d48a", "#c6b6ea", "#f6c79a", "#a9cde8", "#f2d6e6", "#d8ecb0"];
const house = (w: number, h: number, d: number, col: string, i: number, opts: { roof?: boolean } = {}) => {
  const g = new THREE.Group(); g.name = "casa";
  g.add(mesh(box(w, h, d), toon(col), V(0, h / 2, 0)));
  g.add(mesh(box(w + 0.08, 0.7, d + 0.08), toon(shade(col, 0.78)), V(0, 0.35, 0)));
  g.add(mesh(box(w + 0.3, 0.28, d + 0.3), toon(shade(col, 0.85)), V(0, h - 0.14, 0)));
  if (opts.roof !== false) {
    const rh = Math.min(2.6, w * 0.32);
    const sh = new THREE.Shape([new THREE.Vector2(-w / 2 - 0.35, 0), new THREE.Vector2(w / 2 + 0.35, 0), new THREE.Vector2(0, rh)]);
    const geo = new THREE.ExtrudeGeometry(sh, { depth: d + 0.5, bevelEnabled: false }); geo.translate(0, 0, -(d + 0.5) / 2);
    g.add(mesh(geo, toon(ROOFS[i % ROOFS.length]), V(0, h, 0)));
  }
  const floors = Math.max(1, Math.round(h / 3.2));
  const n = Math.max(1, Math.floor(w / 2.4));
  const scol = shutterCols[i % shutterCols.length];
  for (let k = 0; k < floors; k++) for (let c = 0; c < n; c++) {
    const x = -w / 2 + (w * (c + 0.5)) / n, y = 1.7 + k * 3.1;
    if (k === 0 && c === Math.floor(n / 2)) {
      g.add(mesh(box(1.1, 2.1, 0.1), toon("#5a3424"), V(x, 1.05, d / 2 + 0.03)));
      g.add(mesh(box(1.4, 0.16, 0.25), toon(shade(col, 0.75)), V(x, 2.2, d / 2 + 0.1)));
      continue;
    }
    g.add(mesh(new THREE.PlaneGeometry(0.95, 1.3), winMat, V(x, y, d / 2 + 0.02), { cast: false }));
    for (const s of [-1, 1]) g.add(mesh(box(0.42, 1.34, 0.06), toon(scol), V(x + s * 0.7, y, d / 2 + 0.04)));
    g.add(mesh(box(1.2, 0.1, 0.2), toon(shade(col, 0.8)), V(x, y - 0.72, d / 2 + 0.08)));
    if ((k + c + i) % 4 === 1) g.add(mesh(box(0.9, 0.22, 0.25), toon("#c2553a"), V(x, y - 0.55, d / 2 + 0.15)), mesh(new THREE.SphereGeometry(0.2, 10, 8), toon(i % 2 ? "#e2453c" : "#e27aa0"), V(x - 0.2, y - 0.38, d / 2 + 0.18)), mesh(new THREE.SphereGeometry(0.2, 10, 8), toon("#4f9a3c"), V(x + 0.2, y - 0.38, d / 2 + 0.18)));
  }
  return g;
};

// ------------------------------------------------------------------ objetos
const tree = (s = 1) => {
  const g = new THREE.Group(); g.name = "árvore";
  g.add(mesh(new THREE.CylinderGeometry(0.16 * s, 0.24 * s, 2.2 * s, 8), toon("#6b4a32"), V(0, 1.1 * s, 0)));
  g.add(mesh(new THREE.SphereGeometry(1.3 * s, 16, 12), toon("#4f9a3c"), V(0, 2.9 * s, 0)));
  g.add(mesh(new THREE.SphereGeometry(0.9 * s, 14, 10), toon("#5fae44"), V(0.5 * s, 3.6 * s, 0.3 * s)));
  return g;
};
const lampPost = () => {
  const g = new THREE.Group(); g.name = "poste";
  g.add(mesh(new THREE.CylinderGeometry(0.07, 0.1, 3.4, 8), toon("#2a2f3a"), V(0, 1.7, 0)));
  g.add(mesh(new THREE.SphereGeometry(0.26, 14, 10), new THREE.MeshBasicMaterial({ color: "#fff1c8" }), V(0, 3.55, 0), { cast: false }));
  g.add(mesh(new THREE.ConeGeometry(0.34, 0.25, 8), toon("#2a2f3a"), V(0, 3.85, 0)));
  return g;
};
const bench = () => {
  const g = new THREE.Group(); g.name = "banco";
  g.add(mesh(box(1.8, 0.1, 0.5), toon("#b0703a"), V(0, 0.45, 0)));
  g.add(mesh(box(1.8, 0.4, 0.08), toon("#b0703a"), V(0, 0.8, -0.24)));
  for (const x of [-0.75, 0.75]) g.add(mesh(box(0.08, 0.45, 0.45), toon("#2a2f3a"), V(x, 0.22, 0)));
  return g;
};
/** mochila de escola (maior que o Léo) */
const backpack = () => {
  const g = new THREE.Group(); g.name = "mochila";
  const b = mesh(new THREE.CapsuleGeometry(0.17, 0.2, 6, 14), toon("#e2853a"), V(0, 0.27, 0)); b.scale.set(1.05, 1, 0.62); g.add(b);
  const p = mesh(new THREE.CapsuleGeometry(0.11, 0.06, 6, 12), toon("#3f6fb5"), V(0, 0.2, 0.1)); p.scale.set(1.15, 1, 0.5); g.add(p);
  for (const x of [-0.09, 0.09]) { const s = mesh(new THREE.TorusGeometry(0.12, 0.02, 6, 14, Math.PI), toon("#2a2f3a"), V(x, 0.3, -0.11)); s.rotation.set(0, Math.PI / 2, Math.PI / 2); g.add(s); }
  return g;
};
/** bandeja do lanche com comida */
const tray = () => {
  const g = new THREE.Group(); g.name = "bandeja";
  g.add(mesh(box(0.42, 0.025, 0.3), toon("#3f8fd2"), V(0, 0, 0)));
  g.add(mesh(new THREE.SphereGeometry(0.06, 10, 8), toon("#f2c14e"), V(-0.1, 0.04, 0)));
  g.add(mesh(new THREE.SphereGeometry(0.05, 10, 8), toon("#e2453c"), V(0.05, 0.035, 0.05)));
  g.add(mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.1, 10), toon("#fbfaf6"), V(0.12, 0.06, -0.06)));
  return g;
};
/** grade do cano de ventilação */
const grate = (w: number, h: number) => {
  const g = new THREE.Group(); g.name = "grade";
  const m = toon("#b8bcc4");
  g.add(mesh(box(w, 0.03, 0.02), m, V(0, h / 2, 0)), mesh(box(w, 0.03, 0.02), m, V(0, -h / 2, 0)));
  g.add(mesh(box(0.03, h, 0.02), m, V(-w / 2, 0, 0)), mesh(box(0.03, h, 0.02), m, V(w / 2, 0, 0)));
  for (let k = 1; k < 6; k++) { const s = mesh(box(w, 0.018, 0.025), m, V(0, -h / 2 + (h * k) / 6, 0)); s.rotation.x = 0.5; g.add(s); }
  return g;
};

// ------------------------------------------------------------------ céu e luz
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: new THREE.Color("#3e7fd2") }, hor: { value: new THREE.Color("#b8d0ec") } },
  vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);} ",
  fragmentShader: `uniform vec3 top; uniform vec3 hor; varying vec3 vP;
  void main(){ float u = clamp(vP.y*1.6,0.0,1.0); gl_FragColor = vec4(mix(hor, top, pow(u,0.7)),1.0);} `,
});

// ------------------------------------------------------------------ lugares
const X0 = 1000, X1 = 2000;
const B_ = (x: number, y: number, z: number) => V(X0 + x, y, z);   // corredor + laboratório
const D_ = (x: number, y: number, z: number) => V(X1 + x, y, z);   // cano de ventilação
const CEIL = 3.2;
const VX = 2.6, VY = 0.98, VW = 0.4, VH = 0.34;   // boca do cano no corredor (embaixo em VY)
const CVENT = B_(-0.8, CEIL, -1.1);                // grade do teto do laboratório
const LEO_Y = V(0.4, 0, 2.2);                      // o Léo no pátio
const FENCE_Z = 8.6;
const BRUNO_SIT = B_(1.25, 0, -0.58);              // o Bruno sentado encostado na parede do laboratório
const LEO_LAB = B_(0.05, 0, -0.85);                // o Léo na frente dele
const LEO_JOKE = B_(0.5, 0, -1.0);                 // o Léo contando a piada
const SC_B = 0.85;                                  // tamanho do Bruno (1,50 m)
const SC_L = 0.17;                                  // 30 cm

/** o tamanho do Léo no tempo t (o encolher e o crescer têm um pulinho de mola) */
const leoScale = (t: number) => {
  const step = (t0: number, d = 0.28) => (t < t0 ? 0 : back((t - t0) / d));
  if (t >= 9.75 && t < 12) return 0.19 - 0.01 * step(10.05) - 0.01 * step(11.5);
  if (t < 41.4) return SC_L;
  if (t < 43.2) return SC_L + 0.012 * step(T.cresceu);
  // cento e vinte piadas: 14 pulinhos até ficar do tamanho do Bruno
  const n = 14, t0 = 43.25, t1 = 45.35, k = Math.min(n, Math.floor(((t - t0) / (t1 - t0)) * n) + 1);
  if (t < t0) return SC_L + 0.012;
  const a = SC_L + 0.012 + ((SC_B - SC_L - 0.012) * (k - 1)) / n, b = SC_L + 0.012 + ((SC_B - SC_L - 0.012) * k) / n;
  const tk = t0 + ((t1 - t0) * (k - 1)) / n;
  return lerp(a, b, back((t - tk) / 0.12));
};
/** quando o Léo deu um pulinho de tamanho (pra faísca, amassada e som) */
export const LEO_POPS = [10.05, 11.5, T.cresceu, ...Array.from({ length: 14 }, (_, k) => 43.25 + (2.1 * k) / 14)];
/** quando o homem do começo encolhe */
export const MAN_POPS = [T.centimetro, T.menor];

// ------------------------------------------------------------------ sprites
const bubTex = canvasTex(256, 256, (g) => {
  const gr = g.createRadialGradient(128, 128, 50, 128, 128, 116);
  gr.addColorStop(0, "rgba(255,248,236,0.12)"); gr.addColorStop(1, "rgba(255,236,196,0.5)");
  g.fillStyle = gr; g.beginPath(); g.arc(128, 128, 116, 0, Math.PI * 2); g.fill();
  g.strokeStyle = "#5a4a7a"; g.lineWidth = 7; g.stroke();
  g.fillStyle = "rgba(255,255,255,.95)"; g.beginPath(); g.ellipse(82, 74, 24, 13, -0.6, 0, Math.PI * 2); g.fill();
});
const starTex = canvasTex(128, 128, (g) => {
  g.fillStyle = "#fff3b0"; g.beginPath();
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 - Math.PI / 2, r = i % 2 ? 16 : 60; g.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); }
  g.closePath(); g.fill();
});
const puffTex = canvasTex(128, 128, (g) => {
  g.fillStyle = "rgba(255,255,255,.92)"; g.strokeStyle = "#5a4a6a"; g.lineWidth = 5;
  for (const [x, y, r] of [[44, 70, 26], [70, 52, 28], [88, 76, 24], [62, 84, 24]] as [number, number, number][]) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.stroke(); }
  for (const [x, y, r] of [[44, 70, 26], [70, 52, 28], [88, 76, 24], [62, 84, 24]] as [number, number, number][]) { g.beginPath(); g.arc(x, y, r - 2.5, 0, Math.PI * 2); g.fill(); }
});
const dropTex = canvasTex(64, 96, (g) => {
  g.fillStyle = "#8fd0ff"; g.strokeStyle = "#241726"; g.lineWidth = 5;
  g.beginPath(); g.moveTo(32, 6); g.quadraticCurveTo(58, 52, 50, 70); g.arc(32, 68, 18, 0, Math.PI); g.quadraticCurveTo(8, 52, 32, 6); g.fill(); g.stroke();
  g.fillStyle = "#ffffff"; g.beginPath(); g.ellipse(25, 62, 5, 9, 0.3, 0, Math.PI * 2); g.fill();
});
// riscos de risada (sem letras): três tracinhos saindo da cabeça
const laughTex = canvasTex(128, 128, (g) => {
  g.strokeStyle = "#241726"; g.lineWidth = 10; g.lineCap = "round";
  for (const a of [-0.55, 0, 0.55]) { g.beginPath(); g.moveTo(64 + Math.sin(a) * 26, 100 - Math.cos(a) * 26); g.lineTo(64 + Math.sin(a) * 58, 100 - Math.cos(a) * 58); g.stroke(); }
});
const bulbTex = canvasTex(128, 160, (g) => {
  g.strokeStyle = "#241726"; g.lineWidth = 7; g.lineJoin = "round";
  g.fillStyle = "#ffe36a"; g.beginPath(); g.arc(64, 62, 38, Math.PI * 0.8, Math.PI * 0.2); g.lineTo(80, 112); g.lineTo(48, 112); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = "#b8bcc4"; g.fillRect(48, 112, 32, 22); g.strokeRect(48, 112, 32, 22);
  g.fillStyle = "rgba(255,255,255,.9)"; g.beginPath(); g.ellipse(50, 50, 9, 14, -0.5, 0, Math.PI * 2); g.fill();
});
const glowTex = canvasTex(128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 4, 64, 64, 62); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.35, "rgba(255,255,255,.55)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
});

/** bolha de pensamento com bonecos miniatura dentro (sempre virada pra câmera) */
type Mini = { x: number; y: number; s: number; ry: number };
class Bubble {
  g = new THREE.Group(); ring: THREE.Sprite; trail: THREE.Sprite[] = []; minis: Char[];
  constructor(R: THREE.Group, minis: Char[]) {
    this.ring = sprite(bubTex, 1); this.ring.renderOrder = 6; this.g.add(this.ring);
    this.minis = minis; minis.forEach((m) => { m.noInk(); this.g.add(m.root); });
    for (let i = 0; i < 3; i++) { const s = sprite(bubTex, 0.2); s.renderOrder = 6; this.trail.push(s); R.add(s); }
    R.add(this.g);
  }
  hide() { this.g.visible = false; this.trail.forEach((s) => (s.visible = false)); }
  show(c: THREE.Vector3, r: number, cam: THREE.Camera, from: THREE.Vector3 | null, tk: number, lay: Mini[]) {
    this.g.visible = r > 0.005; this.g.position.copy(c); this.g.quaternion.copy(cam.quaternion);
    this.ring.scale.setScalar(Math.max(0.001, 2.1 * r));
    this.minis.forEach((m, i) => {
      const L = lay[i];
      m.root.scale.setScalar(Math.max(0.001, L.s * r));
      m.root.position.set(L.x * r, L.y * r, 0);
      m.root.rotation.set(0, L.ry, 0);
    });
    this.trail.forEach((s, i) => {
      s.visible = !!from && tk > (i + 0.5) / 3.5 && r > 0.01;
      if (!from) return;
      const end = c.clone().addScaledVector(from.clone().sub(c).normalize(), r * 0.95);
      s.position.copy(from).lerp(end, (i + 0.6) / 3.6);
      s.scale.setScalar((0.08 + 0.05 * i) * Math.min(1, r / 0.3) * 1.2);
    });
  }
}

export class EncolheWorld {
  root = new THREE.Group();
  sky: THREE.Mesh;
  hemi = new THREE.HemisphereLight("#dcecff", "#b49a78", 1.05);
  sun = new THREE.DirectionalLight("#fff3e0", 2.3);
  fog = new THREE.Fog("#b8d0ec", 50, 300);
  alarmLight = new THREE.PointLight("#ff2a2a", 0, 6, 1.8);
  heatLight = new THREE.PointLight("#ff7a2a", 0, 9, 1.2);
  ductLight = new THREE.PointLight("#ffe2b0", 0, 4, 1.2);
  door = new THREE.Group(); bell = new THREE.Group(); alarmLamp: THREE.Mesh; alarmGlow: THREE.Sprite;
  ventGrate: THREE.Group; ceilGrate: THREE.Group; thermo: THREE.Mesh; heaterMat: THREE.MeshBasicMaterial;
  hourHand = new THREE.Group(); minHand = new THREE.Group();
  bag: THREE.Group; trayG: THREE.Group; banana: THREE.Group; teacherGrate: THREE.Group;
  leo: Char; bruno: Char; man: Char; teacher: Char; kids: Char[] = [];
  miniBruno: Char; miniLeo: Char; miniBruno2: Char; miniLeo2: Char;
  bubDe: Bubble; bubCom: Bubble;
  sparks: THREE.Sprite[] = []; puffs: THREE.Sprite[] = []; drops: THREE.Sprite[] = []; laughs: THREE.Sprite[] = []; bulb: THREE.Sprite;
  flaskBubs: THREE.Sprite[] = [];

  constructor() {
    const R = this.root;
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(700, 32, 16), skyMat);
    this.sky.layers.set(NOINK); this.sky.frustumCulled = false;
    R.add(this.sky, this.hemi, this.sun, this.sun.target, this.alarmLight, this.heatLight, this.ductLight);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.03;

    // ================= a cidade e a escola (origem)
    const cobble = canvasTex(512, 512, (g) => {
      g.fillStyle = "#c7b9a0"; g.fillRect(0, 0, 512, 512);
      for (let y = 0; y < 512; y += 32) for (let x = (y / 32) % 2 ? -16 : 0; x < 512; x += 32) {
        g.fillStyle = ["#d2c4ab", "#bdae95", "#ccbea5", "#b6a78e"][(Math.floor(x / 32) + Math.floor(y / 32) * 3) & 3]; g.fillRect(x + 2, y + 2, 28, 28);
      }
    }, [60, 60]);
    R.add(mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), toonMap(cobble), V(0, 0, 0), { cast: false }));
    const road = canvasTex(256, 256, (g) => {
      g.fillStyle = "#9a929a"; g.fillRect(0, 0, 256, 256);
      g.fillStyle = "#f6f1e6"; for (let x = 0; x < 256; x += 64) g.fillRect(x + 8, 124, 36, 8);
    }, [40, 1]);
    R.add(mesh(new THREE.PlaneGeometry(160, 6).rotateX(-Math.PI / 2), toonMap(road), V(0, 0.012, 13), { cast: false }));
    for (const z of [10, 16]) R.add(mesh(box(160, 0.12, 0.22), toon("#cdbfa6"), V(0, 0.06, z)));
    // o pátio: quadra pintada
    const court = canvasTex(512, 512, (g) => {
      g.fillStyle = "#d88a5a"; g.fillRect(0, 0, 512, 512);
      g.fillStyle = "#4f9a8a"; g.fillRect(56, 70, 400, 372);
      g.strokeStyle = "#fbf4e4"; g.lineWidth = 8; g.strokeRect(56, 70, 400, 372);
      g.beginPath(); g.moveTo(56, 256); g.lineTo(456, 256); g.stroke();
      g.beginPath(); g.arc(256, 256, 54, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.arc(256, 70, 80, 0, Math.PI); g.stroke(); g.beginPath(); g.arc(256, 442, 80, Math.PI, Math.PI * 2); g.stroke();
    });
    R.add(mesh(new THREE.PlaneGeometry(27, 19.6).rotateX(-Math.PI / 2), toonMap(court), V(0, 0.015, -1.2), { cast: false }));
    // a escola (frente em z = -11)
    const school = house(26.4, 9.6, 10, "#f6c45e", 2, { roof: false }); school.name = "escola"; school.position.set(0, 0, -16); R.add(school);
    R.add(mesh(box(27, 0.5, 10.6), toon("#e2856a"), V(0, 9.85, -16)));
    R.add(mesh(box(3.2, 3.4, 3.2), toon("#f6c45e"), V(0, 11.8, -14.2)));
    R.add(mesh(new THREE.PlaneGeometry(1.6, 1.9), darkMat, V(0, 11.9, -12.58), { cast: false }));
    const bellTop = new THREE.Group(); bellTop.position.set(0, 12.3, -12.95);
    bellTop.add(mesh(new THREE.SphereGeometry(0.5, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), toon("#e2b13a"), V(0, -0.5, 0)));
    R.add(bellTop);
    const tRoof = mesh(new THREE.ConeGeometry(2.7, 2.6, 4), toon("#3f6f9a"), V(0, 14.8, -14.2)); tRoof.rotation.y = Math.PI / 4; R.add(tRoof);
    R.add(mesh(box(4.4, 0.3, 1.4), toon("#e9dcc0"), V(0, 0.15, -10.3)));
    for (const x of [-1.8, 1.8]) R.add(mesh(new THREE.CylinderGeometry(0.2, 0.22, 3.0, 12), toon("#fbf4e4"), V(x, 1.5, -10.0)));
    R.add(mesh(box(4.6, 0.28, 1.6), toon("#e2856a"), V(0, 3.14, -10.3)));
    R.add(mesh(box(2.2, 2.6, 0.1), toon("#c8573a"), V(0, 1.3, -10.95)));
    // muro e grade do pátio, portão aberto no meio
    for (const s of [-1, 1]) {
      const x0 = s * 1.6, x1 = s * 14, cx = (x0 + x1) / 2, w = Math.abs(x1 - x0);
      R.add(mesh(box(w, 0.55, 0.28), toon("#e2856a"), V(cx, 0.275, FENCE_Z)));
      R.add(mesh(box(w, 0.07, 0.07), toon("#2f5a4a"), V(cx, 1.55, FENCE_Z)));
      for (let x = Math.min(x0, x1) + 0.2; x < Math.max(x0, x1); x += 0.4) R.add(mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.05, 6), toon("#2f5a4a"), V(x, 1.05, FENCE_Z)));
      R.add(mesh(box(0.5, 2.0, 0.5), toon("#e9dcc0"), V(x0, 1.0, FENCE_Z)));
      R.add(mesh(new THREE.SphereGeometry(0.22, 12, 10), toon("#e2856a"), V(x0, 2.2, FENCE_Z)));
      R.add(mesh(box(0.28, 2.2, 19.6), toon("#e2856a"), V(s * 14, 1.1, -1.2)));
    }
    for (const [x, z, sc] of [[-9.5, 5, 1], [10, 5.4, 1.05], [-10.5, -6.5, 0.95], [10.5, -7, 1]] as [number, number, number][]) { const tr = tree(sc); tr.position.set(x, 0, z); R.add(tr); }
    for (const [x, z, ry] of [[-6, 7.6, Math.PI], [6.5, 7.6, Math.PI], [-12.9, 0, Math.PI / 2]] as [number, number, number][]) { const b = bench(); b.position.set(x, 0, z); b.rotation.y = ry; R.add(b); }
    // tabela de basquete
    { const h = new THREE.Group(); h.name = "tabela"; h.position.set(0, 0, -9.0);
      h.add(mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.2, 8), toon("#2a2f3a"), V(-3.5, 1.6, 0)));
      R.add(h); }
    // casas da rua (frente pra escola), atrás da escola e dos lados
    let hi = 0;
    const put = (g: THREE.Group, x: number, z: number, ry: number) => { g.position.set(x, 0, z); g.rotation.y = ry; R.add(g); };
    for (let x = -60; x < 60;) { const w = 6 + (hi % 3) * 1.2; put(house(w, [7, 8.4, 9.8, 7.6][hi % 4], 8, HOUSE_COLS[hi % 9], hi), x + w / 2, 22.5, Math.PI); x += w + 0.15; hi++; }
    for (const s of [-1, 1]) for (let x = 15; x < 60;) { const w = 6 + (hi % 3) * 1.1; put(house(w, [8.4, 7, 9.8, 7.6][hi % 4], 8, HOUSE_COLS[hi % 9], hi), s * (x + w / 2), -10, 0); x += w + 0.15; hi++; }
    for (let i = 0; i < 16; i++) put(house(8, 10 + (i % 3) * 2.5, 8, HOUSE_COLS[(i * 5) % 9], i + 20), -64 + i * 8.6, -32 - (i % 2) * 5, 0);
    for (let i = 0; i < 16; i++) put(house(8, 8 + (i % 3) * 2, 8, HOUSE_COLS[(i * 7) % 9], i + 40), -64 + i * 8.6, 36 + (i % 2) * 4, Math.PI);
    for (const x of [-20, -8, 4, 16]) { const l = lampPost(); l.position.set(x, 0, 16.6); R.add(l); }
    for (const x of [-16, 9, 22]) { const l = lampPost(); l.position.set(x, 0, 9.4); R.add(l); }
    // morros verdes lá longe
    for (const [x, z, r] of [[-70, -90, 40], [10, -110, 55], [90, -95, 45], [-110, 60, 50], [120, 70, 48]] as [number, number, number][]) R.add(mesh(new THREE.SphereGeometry(r, 24, 12), toon(hash(x) > 0.5 ? "#7fb85a" : "#6aa84f"), V(x, -r * 0.55, z), { cast: false }));
    // casca de banana (cena 2) e mochila (cena 3)
    this.banana = new THREE.Group(); this.banana.name = "casca de banana";
    for (let k = 0; k < 3; k++) { const p = mesh(new THREE.CapsuleGeometry(0.03, 0.1, 4, 8), toon("#f2d24e"), V(Math.cos(k * 2.1) * 0.05, 0.02, Math.sin(k * 2.1) * 0.05)); p.rotation.set(Math.PI / 2, 0, k * 2.1); p.scale.set(1, 1, 0.4); this.banana.add(p); }
    this.banana.position.set(-0.45, 0, 17.25); R.add(this.banana);
    this.bag = backpack(); this.bag.position.copy(LEO_Y).add(V(-0.34, 0, -0.08)); this.bag.rotation.y = 0.5; R.add(this.bag);
    this.trayG = tray(); R.add(this.trayG);

    // ================= o corredor e o laboratório (x = 1000)
    const tiles = (a: string, b: string, rep: [number, number]) => canvasTex(128, 128, (g) => { g.fillStyle = a; g.fillRect(0, 0, 128, 128); g.fillStyle = b; g.fillRect(0, 0, 64, 64); g.fillRect(64, 64, 64, 64); }, rep);
    R.add(mesh(new THREE.PlaneGeometry(30, 8).rotateX(-Math.PI / 2), toonMap(tiles("#e9e2d2", "#cfc4ae", [15, 4])), B_(0, 0, 2), { cast: false }));
    R.add(mesh(new THREE.PlaneGeometry(10, 7).rotateX(-Math.PI / 2), toonMap(tiles("#dfe9e4", "#b8cdc4", [6, 4.2])), B_(0, 0.004, -3.5), { cast: false }));
    const wallC = toon("#9fd0c8"), wallL = toon("#f3e2b8"), trim = toon("#2f8a7a");
    const W = (w: number, h: number, d: number, at: THREE.Vector3, m = wallC) => { const x = mesh(box(w, h, d), m, at, { cast: false }); x.name = "parede"; R.add(x); return x; };
    // parede com a porta (z = 0): pedaços em volta da porta e da boca do cano
    W(11.45, CEIL, 0.2, B_(-6.275, CEIL / 2, 0));
    W(VX - VW / 2 - 0.55, CEIL, 0.2, B_((0.55 + VX - VW / 2) / 2, CEIL / 2, 0));
    W(12 - VX - VW / 2, CEIL, 0.2, B_((12 + VX + VW / 2) / 2, CEIL / 2, 0));
    W(VW, VY, 0.2, B_(VX, VY / 2, 0));
    W(VW, CEIL - VY - VH, 0.2, B_(VX, VY + VH + (CEIL - VY - VH) / 2, 0));
    W(1.1, CEIL - 2.15, 0.2, B_(0, 2.15 + (CEIL - 2.15) / 2, 0));
    // o lado de dentro da parede pintado com a cor do laboratório
    for (const [x0, x1] of [[-5, -0.55], [0.55, 5]] as [number, number][]) R.add(mesh(new THREE.PlaneGeometry(x1 - x0, CEIL), wallL, B_((x0 + x1) / 2, CEIL / 2, -0.101), { cast: false }).rotateY(Math.PI));
    R.add(mesh(new THREE.PlaneGeometry(1.1, CEIL - 2.15), wallL, B_(0, 2.15 + (CEIL - 2.15) / 2, -0.101), { cast: false }).rotateY(Math.PI));
    // rodapé e batente da porta (lado do corredor)
    R.add(mesh(box(24, 0.16, 0.04), trim, B_(0, 0.08, 0.12), { cast: false }));
    for (const x of [-0.6, 0.6]) R.add(mesh(box(0.1, 2.2, 0.08), trim, B_(x, 1.1, 0.12)));
    R.add(mesh(box(1.3, 0.1, 0.08), trim, B_(0, 2.2, 0.12)));
    // a boca do cano: túnel escuro dentro da parede + caixa do duto do lado do laboratório
    { const boca = mesh(box(VW - 0.01, VH - 0.01, 0.2), new THREE.MeshBasicMaterial({ color: "#4a3f62", side: THREE.BackSide }), B_(VX, VY + VH / 2, 0), { cast: false }); boca.name = "boca do cano"; R.add(boca); }
    const duto = mesh(box(0.6, CEIL - VY + 0.1, 0.42), toon("#b8bcc4"), B_(VX, VY - 0.1 + (CEIL - VY + 0.1) / 2, -0.31)); duto.name = "duto"; R.add(duto);
    for (const x of [-VW / 2 - 0.03, VW / 2 + 0.03]) R.add(mesh(box(0.05, VH + 0.1, 0.05), toon("#b8bcc4"), B_(VX + x, VY + VH / 2, 0.12)));
    R.add(mesh(box(VW + 0.1, 0.05, 0.05), toon("#b8bcc4"), B_(VX, VY + VH + 0.03, 0.12)), mesh(box(VW + 0.1, 0.05, 0.05), toon("#b8bcc4"), B_(VX, VY - 0.03, 0.12)));
    this.ventGrate = grate(VW, VH); R.add(this.ventGrate);
    this.teacherGrate = grate(VW, VH);
    // paredes do laboratório e do corredor
    W(0.2, CEIL, 7, B_(-5.1, CEIL / 2, -3.5), wallL); W(0.2, CEIL, 7, B_(5.1, CEIL / 2, -3.5), wallL); W(10.4, CEIL, 0.2, B_(0, CEIL / 2, -7.1), wallL);
    W(24, CEIL, 0.2, B_(0, CEIL / 2, 3.9));
    const ceil = (w: number, d: number, at: THREE.Vector3) => { const c = mesh(new THREE.PlaneGeometry(w, d).rotateX(Math.PI / 2), toon("#f4f0e6"), at, { cast: false }); c.name = "teto"; R.add(c); };
    ceil(10.4, 7.2, B_(0, CEIL, -3.5)); ceil(24, 3.9, B_(0, CEIL, 1.95));
    for (const x of [-6, -2, 2, 6]) R.add(mesh(box(1.4, 0.05, 0.4), new THREE.MeshBasicMaterial({ color: "#fffbe8" }), B_(x, CEIL - 0.03, 1.9), { cast: false }));
    for (const [x, z] of [[-2.5, -2.5], [2.5, -2.5], [-2.5, -5], [2.5, -5]]) R.add(mesh(box(1.4, 0.05, 0.4), new THREE.MeshBasicMaterial({ color: "#fffbe8" }), B_(x, CEIL - 0.03, z), { cast: false }));
    // armários coloridos no corredor
    const lockCols = ["#e2453c", "#f2c14e", "#3f6fb5", "#4f9a3c", "#e27aa0"];
    const lockT = canvasTex(64, 192, (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 64, 192); g.fillStyle = "rgba(0,0,0,.28)"; for (let k = 0; k < 4; k++) g.fillRect(16, 18 + k * 10, 32, 4); g.fillRect(48, 90, 6, 22); g.strokeStyle = "rgba(0,0,0,.4)"; g.lineWidth = 4; g.strokeRect(2, 2, 60, 188); });
    for (let k = 0; k < 40; k++) { const x = -11.75 + k * 0.6; if (Math.abs(x - 0.3) < 1.6) continue; R.add(mesh(box(0.58, 1.9, 0.45), toonMap(lockT, lockCols[k % 5]), B_(x, 0.95, 3.57))); }
    // desenhos das crianças na parede do corredor
    const drawing = (k: number) => canvasTex(128, 96, (g) => {
      g.fillStyle = "#fffaf0"; g.fillRect(0, 0, 128, 96); g.lineWidth = 5; g.lineCap = "round";
      g.fillStyle = "#f2c14e"; g.beginPath(); g.arc(24 + k * 9, 24, 12, 0, Math.PI * 2); g.fill();
      g.fillStyle = ["#e2453c", "#3f6fb5", "#4f9a3c"][k % 3]; g.fillRect(50, 46, 44, 34); g.beginPath(); g.moveTo(44, 48); g.lineTo(72, 24); g.lineTo(100, 48); g.fill();
      g.strokeStyle = "#4f9a3c"; g.beginPath(); g.moveTo(0, 88); g.lineTo(128, 88); g.stroke();
    });
    for (const [k, x] of [[0, -4.2], [1, -3.2], [2, 1.5], [3, 4.0], [4, 5.1], [5, -6.4]] as [number, number][]) R.add(mesh(new THREE.PlaneGeometry(0.62, 0.46), new THREE.MeshBasicMaterial({ map: drawing(k) }), B_(x, 1.75 + (k % 2) * 0.12, 0.11), { cast: false }));
    // outras portas de sala
    for (const x of [-8, 8]) { R.add(mesh(box(1.0, 2.1, 0.06), toon("#3f6fb5"), B_(x, 1.05, 0.12))); }
    // a porta do laboratório: dobradiça em x = -0,5, abre pro corredor; janelinha de vidro
    this.door.position.copy(B_(-0.5, 0, 0)); this.door.name = "porta do laboratório";
    const dm = toon("#2f8a5a");
    this.door.add(mesh(box(1.0, 1.05, 0.07), dm, V(0.5, 0.525, 0)), mesh(box(1.0, 0.55, 0.07), dm, V(0.5, 1.825, 0)));
    this.door.add(mesh(box(0.3, 0.5, 0.07), dm, V(0.15, 1.3, 0)), mesh(box(0.3, 0.5, 0.07), dm, V(0.85, 1.3, 0)));
    this.door.add(mesh(new THREE.PlaneGeometry(0.4, 0.5), new THREE.MeshBasicMaterial({ color: "#cfe6f2", transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false }), V(0.5, 1.3, 0), { cast: false, noink: true }));
    for (const z of [-0.06, 0.06]) this.door.add(mesh(new THREE.SphereGeometry(0.05, 10, 8), toon("#f2c14e"), V(0.86, 0.95, z)));
    R.add(this.door);
    // alarme de incêndio no corredor
    this.bell.position.copy(B_(-2.2, 2.45, 0.1));
    this.bell.add(mesh(box(0.3, 0.3, 0.06), toon("#c8323f"), V(0, 0, 0.03)));
    const bd = mesh(new THREE.SphereGeometry(0.17, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), toon("#e2453c"), V(0, 0, 0.07)); bd.rotation.x = Math.PI / 2; this.bell.add(bd);
    this.bell.add(mesh(new THREE.SphereGeometry(0.04, 10, 8), toon("#f2c14e"), V(0, -0.2, 0.12)));
    this.bell.name = "alarme"; R.add(this.bell);
    this.alarmLamp = mesh(new THREE.SphereGeometry(0.09, 14, 10), new THREE.MeshBasicMaterial({ color: "#ff3030" }), B_(-2.2, 2.88, 0.16), { cast: false }); R.add(this.alarmLamp);
    this.alarmGlow = sprite(glowTex, 0.6); (this.alarmGlow.material as THREE.SpriteMaterial).color.setRGB(1.6, 0.25, 0.2); this.alarmGlow.position.copy(B_(-2.2, 2.88, 0.22)); R.add(this.alarmGlow);
    this.alarmLight.position.copy(B_(-2.2, 2.7, 1.2));
    // dentro do laboratório: bancadas com vidrinhos, termômetro, aquecedor, relógio, quadro
    const flaskCols = ["#7be0a0", "#ff8ab8", "#8fd0ff", "#ffd36a", "#c6a0ff"];
    for (const sx of [-1, 1]) {
      const bx = sx * 3.0;
      R.add(mesh(box(1.1, 0.9, 3.6), toon("#c9a77a"), B_(bx, 0.45, -4.0)));
      R.add(mesh(box(1.2, 0.08, 3.7), toon("#3a3a44"), B_(bx, 0.94, -4.0)));
      for (let k = 0; k < 5; k++) {
        const c = flaskCols[(k + (sx > 0 ? 2 : 0)) % 5], z = -5.4 + k * 0.7;
        R.add(mesh(new THREE.SphereGeometry(0.11, 14, 10), new THREE.MeshToonMaterial({ color: c, gradientMap: GRADMAP, emissive: c, emissiveIntensity: 0.25 }), B_(bx + 0.15 * sx, 1.08, z)));
        R.add(mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.16, 8), toon("#e8f4f8"), B_(bx + 0.15 * sx, 1.24, z)));
        if (k % 2) R.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.24, 10), new THREE.MeshToonMaterial({ color: flaskCols[(k + 1) % 5], gradientMap: GRADMAP }), B_(bx - 0.25 * sx, 1.1, z + 0.3)));
      }
    }
    const thermoBack = mesh(box(0.32, 1.5, 0.04), toon("#fbfaf6"), B_(-1.7, 1.65, -0.12)); thermoBack.name = "termômetro"; R.add(thermoBack);
    for (let k = 0; k < 9; k++) R.add(mesh(box(0.08, 0.015, 0.01), toon("#241726"), B_(-1.62, 1.18 + k * 0.13, -0.146), { cast: false }));
    R.add(mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.2, 10), new THREE.MeshBasicMaterial({ color: "#eef6fa" }), B_(-1.74, 1.72, -0.16), { cast: false }));
    R.add(mesh(new THREE.SphereGeometry(0.08, 14, 10), new THREE.MeshBasicMaterial({ color: "#e83a3a" }), B_(-1.74, 1.02, -0.17), { cast: false }));
    const tg = new THREE.CylinderGeometry(0.026, 0.026, 1, 10); tg.translate(0, 0.5, 0);
    this.thermo = mesh(tg, new THREE.MeshBasicMaterial({ color: "#e83a3a" }), B_(-1.74, 1.08, -0.175), { cast: false }); R.add(this.thermo);
    // aquecedor de parede (as resistências vão ficando vermelhas)
    R.add(mesh(box(1.1, 0.7, 0.18), toon("#d8dde4"), B_(-3.4, 0.5, -0.2)));
    this.heaterMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.4, 0.15, 0.1) });
    for (let k = 0; k < 4; k++) R.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.95, 8).rotateZ(Math.PI / 2), this.heaterMat, B_(-3.4, 0.3 + k * 0.13, -0.3), { cast: false }));
    this.heatLight.position.copy(B_(-1.5, 1.2, -1.2));
    // relógio em cima da porta
    const clockT = canvasTex(256, 256, (g) => {
      g.fillStyle = "#2a2f3a"; g.beginPath(); g.arc(128, 128, 126, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#fffaf0"; g.beginPath(); g.arc(128, 128, 110, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#2a2f3a"; for (let i = 0; i < 12; i++) { g.save(); g.translate(128, 128); g.rotate((i / 12) * Math.PI * 2); g.fillRect(-4, -100, 8, 18); g.restore(); }
    });
    const clockAt = B_(0, 2.68, -0.12);
    R.add(mesh(new THREE.CircleGeometry(0.3, 32), new THREE.MeshBasicMaterial({ map: clockT }), clockAt, { cast: false }).rotateY(Math.PI));
    this.hourHand.add(mesh(box(0.04, 0.16, 0.01), toon("#241726"), V(0, 0.07, 0), { cast: false }));
    this.minHand.add(mesh(box(0.025, 0.23, 0.01), toon("#241726"), V(0, 0.1, 0), { cast: false }));
    this.hourHand.position.copy(clockAt).add(V(0, 0, -0.012)); this.minHand.position.copy(clockAt).add(V(0, 0, -0.02));
    this.hourHand.rotation.y = this.minHand.rotation.y = Math.PI;
    R.add(this.hourHand, this.minHand);
    // quadro verde com desenhos de giz (sem letras)
    const board = canvasTex(512, 256, (g) => {
      g.fillStyle = "#2f5a4a"; g.fillRect(0, 0, 512, 256); g.strokeStyle = "rgba(255,255,255,.85)"; g.lineWidth = 5;
      const at = (x: number, y: number, r: number) => { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.stroke(); };
      at(110, 120, 30); at(170, 80, 20); at(170, 165, 20); at(50, 80, 20); g.beginPath(); g.moveTo(130, 100); g.lineTo(155, 88); g.moveTo(130, 140); g.lineTo(155, 155); g.moveTo(88, 102); g.lineTo(66, 90); g.stroke();
      g.beginPath(); g.moveTo(300, 200); g.lineTo(330, 60); g.lineTo(360, 200); g.closePath(); g.stroke(); at(330, 160, 18);
      g.beginPath(); g.moveTo(400, 190); g.bezierCurveTo(420, 60, 470, 60, 490, 190); g.stroke();
      g.strokeStyle = "#8a6a4a"; g.lineWidth = 14; g.strokeRect(0, 0, 512, 256);
    });
    R.add(mesh(new THREE.PlaneGeometry(4.0, 2.0), new THREE.MeshBasicMaterial({ map: board }), B_(0, 1.7, -6.99), { cast: false }));
    // prateleiras com potes nas paredes do lado
    for (const sx of [-1, 1]) for (const y of [1.4, 2.0]) {
      R.add(mesh(box(0.3, 0.05, 2.4), toon("#b07a4a"), B_(sx * 4.85, y, -3.2)));
      for (let k = 0; k < 5; k++) R.add(mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.2, 10), new THREE.MeshToonMaterial({ color: flaskCols[(k + (y > 1.5 ? 1 : 3)) % 5], gradientMap: GRADMAP }), B_(sx * 4.85, y + 0.125, -4.1 + k * 0.45)));
    }
    // abertura da grade do teto
    R.add(mesh(new THREE.PlaneGeometry(0.45, 0.45).rotateX(Math.PI / 2), darkMat, CVENT.clone().add(V(0, -0.006, 0)), { cast: false }));
    this.ceilGrate = grate(0.45, 0.45); R.add(this.ceilGrate);

    // ================= o cano de ventilação (x = 2000), ao longo de z
    const metal = canvasTex(256, 64, (g) => { g.fillStyle = "#a6abb5"; g.fillRect(0, 0, 256, 64); g.fillStyle = "#8a909b"; for (let x = 0; x < 256; x += 64) g.fillRect(x, 0, 6, 64); g.fillStyle = "#c2c7cf"; for (let x = 20; x < 256; x += 64) g.fillRect(x, 28, 3, 3); }, [10, 1]);
    const dW = 0.42, dH = 0.38, dL = 9;
    const pl = (g: THREE.BufferGeometry, at: THREE.Vector3) => { const m = mesh(g, toonMap(metal), at, { cast: false }); m.name = "cano"; R.add(m); };
    const zc = -dL / 2 + 0.6;
    pl(new THREE.PlaneGeometry(dL, dW).rotateX(-Math.PI / 2).rotateY(Math.PI / 2), D_(0, 0, zc));
    pl(new THREE.PlaneGeometry(dL, dW).rotateX(Math.PI / 2).rotateY(Math.PI / 2), D_(0, dH, zc));
    pl(new THREE.PlaneGeometry(dL, dH).rotateY(Math.PI / 2), D_(-dW / 2, dH / 2, zc));
    pl(new THREE.PlaneGeometry(dL, dH).rotateY(-Math.PI / 2), D_(dW / 2, dH / 2, zc));
    R.add(mesh(new THREE.PlaneGeometry(dW, dH), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.3, 0.95) }), D_(0, dH / 2, -dL + 0.62), { cast: false }));
    for (let k = 0; k < 6; k++) R.add(mesh(box(dW, 0.012, 0.012), toon("#6a707b"), D_(0, dH - 0.006, -0.6 - k * 1.3), { cast: false }));
    this.ductLight.position.copy(D_(0, 0.3, -0.9));

    // ---- bonecos
    this.leo = new Char({ shirt: "#4fb06a", skin: "#ffe0bf", hat: "hair", hair: "#c4622f", glasses: true, pants: "#3f5f9a" });
    this.bruno = new Char({ shirt: "#d9483b", skin: "#f0c49a", hat: "cap", hatCol: "#2f4f9a", pants: "#3a3a4a" });
    this.man = new Char({ shirt: "#3f6fb5", skin: "#e9b98e", hat: "bowler", hatCol: "#3a2e2a", mustache: true, tie: "#e2453c" });
    this.teacher = new Char({ shirt: "#8a5ad8", skin: "#c99067", hat: "bun", hair: "#2a1a12", skirt: true, glasses: true });
    this.teacher.hold.add(this.teacherGrate); this.teacherGrate.rotation.x = Math.PI / 2;
    const kLooks = [
      { shirt: "#f2c14e", skin: "#8a5a3c", hat: "curly" as const, hair: "#1d1612" }, { shirt: "#e27aa0", skin: "#ffe0bf", hat: "long" as const, hair: "#6a3a22", skirt: true },
      { shirt: "#2f9a8a", skin: "#f1c7a0", hat: "hair" as const, hair: "#5a3b2a" }, { shirt: "#8a5ad8", skin: "#c99067", hat: "bun" as const, hair: "#1d1612", skirt: true },
      { shirt: "#3f8fd2", skin: "#e9b98e", hat: "cap" as const, hatCol: "#f2c14e" }, { shirt: "#c46a2f", skin: "#ffe0bf", hat: "hair" as const, hair: "#e2b13a" },
    ];
    kLooks.forEach((l, i) => { const c = new Char({ ...l, scale: 0.78 + (i % 3) * 0.02 }); this.kids.push(c); R.add(c.root); });
    R.add(this.leo.root, this.bruno.root, this.man.root, this.teacher.root);
    this.miniBruno = new Char(this.bruno.look); this.miniLeo = new Char(this.leo.look);
    this.miniBruno2 = new Char(this.bruno.look); this.miniLeo2 = new Char(this.leo.look);
    this.bubDe = new Bubble(R, [this.miniBruno, this.miniLeo]); this.bubCom = new Bubble(R, [this.miniLeo2, this.miniBruno2]);
    // efeitos
    for (let i = 0; i < 70; i++) { const s = sprite(starTex, 0.5); (s.material as THREE.SpriteMaterial).color.setRGB(2.2, 2.0, 1.2); s.renderOrder = 7; this.sparks.push(s); R.add(s); }
    for (let i = 0; i < 12; i++) { const s = sprite(puffTex, 0.3); s.renderOrder = 7; this.puffs.push(s); R.add(s); }
    for (let i = 0; i < 10; i++) { const s = sprite(dropTex, 0.08); s.renderOrder = 7; this.drops.push(s); R.add(s); }
    for (let i = 0; i < 12; i++) { const s = sprite(laughTex, 0.3); s.renderOrder = 7; this.laughs.push(s); R.add(s); }
    for (let i = 0; i < 10; i++) { const s = sprite(glowTex, 0.05); (s.material as THREE.SpriteMaterial).color.setRGB(1.6, 1.8, 2.0); this.flaskBubs.push(s); R.add(s); }
    this.bulb = sprite(bulbTex, 0.2); this.bulb.renderOrder = 8; R.add(this.bulb);
    // fundo da capa da série "Nessa cidade": laranja forte com raios
    const raysTex = canvasTex(512, 512, (g) => {
      const gr2 = g.createRadialGradient(256, 300, 20, 256, 300, 380); gr2.addColorStop(0, "#ffb347"); gr2.addColorStop(1, "#ff6a00"); g.fillStyle = gr2; g.fillRect(0, 0, 512, 512);
      g.fillStyle = "rgba(255,230,150,.28)";
      for (let k = 0; k < 18; k++) { const a = (k / 18) * Math.PI * 2; g.beginPath(); g.moveTo(256, 300); g.lineTo(256 + Math.cos(a) * 800, 300 + Math.sin(a) * 800); g.lineTo(256 + Math.cos(a + 0.12) * 800, 300 + Math.sin(a + 0.12) * 800); g.closePath(); g.fill(); }
    });
    this.rays = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: raysTex, fog: false }));
    this.rays.layers.set(NOINK); this.rays.visible = false; R.add(this.rays);
  }
  rays: THREE.Mesh;

  /** o gancho (primeiro quadro = capa no feed, 0-1,6 s): o Léo, de 30 cm, em choque em close, e o Bruno rindo atrás.
   *  u = 0..1 durante o gancho. Com capa, o fundo vira o laranja com raios da capa da série. */
  gancho(cam: THREE.PerspectiveCamera, scene: THREE.Scene, u: number, capa = false) {
    const t0 = 10.4 + u * 1.2;
    this.update(t0 * FPS, cam, scene);   // a cena 5: o Bruno aponta e ri
    const L = this.leo, Bq = this.bruno;
    this.puffs.forEach((x) => (x.visible = false)); this.sparks.forEach((x) => (x.visible = false));
    const base = capa ? V(3000, 0, 0) : LEO_Y.clone();   // a capa fica num lugar vazio, com o fundo de raios atrás
    L.root.scale.setScalar(0.19); L.root.position.copy(base); L.root.rotation.set(0, 0.18, 0);
    // o susto: os braços sobem, um pulinho, a cabeça treme
    const st = sm(u / 0.3), hop = Math.max(0, Math.sin(clamp01(u / 0.35) * Math.PI));
    L.pose({ t: t0, face: "shock", blink: 0, nod: -0.12 - 0.08 * st, tilt: 0.05 + Math.sin(u * 9) * 0.07, yaw: Math.sin(u * 5) * 0.12, fwdL: 0.5 + 0.5 * st, fwdR: 0.5 + 0.5 * st, elbowL: 1.0 + 0.8 * st, elbowR: 1.0 + 0.8 * st,
      armL: 0.2 + 0.35 * st, armR: 0.2 + 0.35 * st, hop: hop * 0.05, squash: Math.sin(u * 40) * 0.015 });
    if (capa) {
      Bq.root.position.copy(base).add(V(0.1, 0, -1.05)); this.laughs.forEach((x) => (x.visible = false));
      this.kids.forEach((k) => (k.root.visible = false));
    }
    L.root.updateMatrixWorld(true); Bq.root.updateMatrixWorld(true);
    const h = L.head.getWorldPosition(V(0, 0, 0));
    const d = capa ? 0.36 : lerp(0.42, 0.37, sm(u));
    cam.position.copy(h).add(V(0.05, -0.035, d)); cam.up.set(0, 1, 0);
    cam.lookAt(h.clone().add(V(0.0, capa ? 0.07 : 0.06, 0))); cam.fov = 48; cam.near = 0.03; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    if (capa) {
      this.sky.visible = false;
      const fw = new THREE.Vector3(); cam.getWorldDirection(fw);
      this.rays.visible = true; this.rays.position.copy(cam.position).addScaledVector(fw, 6); this.rays.quaternion.copy(cam.quaternion);
      const hgt = 2 * 6 * Math.tan((cam.fov * Math.PI) / 360); this.rays.scale.set(hgt * 0.7, hgt * 1.05, 1);
      this.hemi.color.set("#fff4e6"); this.hemi.groundColor.set("#a08070"); this.hemi.intensity = 1.25;
      scene.fog = null;
      this.sun.position.copy(base).add(V(50, 100, 80)); this.sun.target.position.copy(base).add(V(0, 0.5, 0));
    } else { this.sky.visible = true; this.rays.visible = false; }
    return h;
  }

  /** pose de tudo no quadro f */
  update(f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = shotAt(f), id = s.id;
    const c = camAt(f);
    cam.position.copy(c.pos); cam.up.set(0, 1, 0); cam.lookAt(c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = id === 13 || id === 3 || id === 20 ? 0.04 : 0.1; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    cam.layers.enable(NOINK);

    // ---- luz
    const inside = s.light !== "day", lab = LAB_SHOTS.includes(id);
    const heat = lab ? sm((t - 18.6) / 1.6) : id === 23 ? 0.8 : 0;
    (skyMat.uniforms.top.value as THREE.Color).set("#3e7fd2"); (skyMat.uniforms.hor.value as THREE.Color).set("#b8d0ec");
    this.sky.position.copy(cam.position);
    this.hemi.color.set(inside ? "#f4ecdc" : "#dcecff"); this.hemi.groundColor.set(inside ? "#a89478" : "#b49a78");
    this.hemi.intensity = s.light === "duct" ? 0.75 : inside ? 1.25 : 1.05;
    if (heat > 0) this.hemi.color.lerp(new THREE.Color("#ffc08a"), heat * 0.45);
    this.sun.color.set("#fff3e0"); this.sun.intensity = s.light === "duct" ? 0.9 : inside ? 1.6 : 2.3;
    const dir = inside ? V(0.35, 0.9, 0.25).normalize() : V(0.45, 0.8, 0.4).normalize();
    const focus = c.look.clone();
    this.sun.position.copy(focus).addScaledVector(dir, 120); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera; const Rr = id === 1 || id === 26 ? 34 : inside ? 5 : id === 6 ? 16 : 7;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 260; sc.updateProjectionMatrix();
    this.fog.color.set(inside ? "#e9dcc4" : "#b8d0ec"); this.fog.near = inside ? 30 : 50; this.fog.far = inside ? 120 : 300;
    scene.fog = this.fog; scene.background = null;
    this.heatLight.intensity = 9 * heat * (1 + 0.08 * Math.sin(t * 7));
    this.heaterMat.color.setRGB(0.4 + 2.4 * heat, 0.15 + 0.7 * heat, 0.1 + 0.15 * heat);
    this.thermo.scale.y = 0.18 + 0.78 * (lab ? heat : 0) + 0.015 * Math.sin(t * 9) * heat;
    const alarmOn = id >= 7 && id <= 12, blinkA = alarmOn ? (Math.sin(t * 16) > 0 ? 1 : 0.15) : 0;
    this.alarmLight.intensity = (id === 7 ? 1.2 : 3) * blinkA;
    (this.alarmLamp.material as THREE.MeshBasicMaterial).color.setRGB(0.5 + 2.5 * blinkA, 0.12 + 0.2 * blinkA, 0.1);
    this.alarmGlow.visible = blinkA > 0.5;
    this.ductLight.intensity = id === 13 ? 1.6 : 0;
    this.bell.position.copy(B_(-2.2, 2.45, 0.1));
    if (alarmOn) this.bell.position.x += Math.sin(t * 95) * 0.012;
    // relógio do laboratório (cento e vinte piadas: os ponteiros giram depressa)
    let minA = 0.4 + t * 0.01;
    if (t > 43.1) minA += sm((t - 43.2) / 3.2) * Math.PI * 2 * 3;
    this.minHand.rotation.z = minA; this.hourHand.rotation.z = 2.1 + minA / 12;

    // ---- ajudas
    const blink = (i: number) => { const k = (Math.round(f) + i * 37) % 71; return k === 0 || k === 3 ? 0.5 : k === 1 || k === 2 ? 1 : 0; };
    const pop = (t0: number, d = 0.3) => (t < t0 ? 0 : back((t - t0) / d));
    const hide = (...xs: THREE.Object3D[]) => xs.forEach((x) => (x.visible = false));
    const L = this.leo, Bq = this.bruno, M = this.man, Tc = this.teacher, K = this.kids;
    hide(L.root, Bq.root, M.root, Tc.root, ...K.map((k) => k.root), ...this.sparks, ...this.puffs, ...this.drops, ...this.laughs, ...this.flaskBubs, this.bulb, this.trayG, this.teacherGrate);
    this.bubDe.hide(); this.bubCom.hide();
    this.bag.visible = id === 3 || id === 5;
    this.banana.visible = id === 2;
    this.door.rotation.y = 0; this.door.position.copy(B_(-0.5, 0, 0));
    this.ventGrate.position.copy(B_(VX, VY + VH / 2, 0.14)); this.ventGrate.rotation.set(0, 0, 0); this.ventGrate.visible = id < 11;
    this.ceilGrate.position.copy(CVENT).add(V(0, -0.015, 0)); this.ceilGrate.rotation.set(Math.PI / 2, 0, 0); this.ceilGrate.visible = true;
    L.root.scale.setScalar(leoScale(t)); Bq.root.scale.setScalar(SC_B);
    const place = (ch: Char, p: THREE.Vector3, ry: number) => { ch.root.visible = true; ch.root.position.copy(p); ch.root.rotation.set(0, ry, 0); };
    const sway = (k: number, a = 1) => ({ tilt: Math.sin(t * 2.3 + k) * 0.08 * a, nod: Math.sin(t * 1.9 + k * 2) * 0.06 * a, yaw: Math.sin(t * 1.7 + k * 3) * 0.12 * a });
    const headOf = (ch: Char) => ch.head.getWorldPosition(V(0, 0, 0));
    const burst = (at: THREE.Vector3, t0: number, i0: number, n: number, sp = 1.4, size = 0.35) => {
      for (let i = i0; i < i0 + n; i++) {
        const tt = t - t0; if (tt < 0 || tt > 0.8) continue;
        const p = this.sparks[i]; p.visible = true;
        const a = hash(i + 101) * Math.PI * 2, b = (hash(i + 7) - 0.5) * 2, v = sp * (0.6 + hash(i + 77) * 0.6);
        p.position.set(at.x + Math.cos(a) * v * tt, at.y + Math.sin(a) * v * tt + b * 0.2 * sp, at.z + b * v * 0.3 * tt);
        p.scale.setScalar(size * (1 - tt / 0.8) + size * 0.1); p.material.rotation = t * 3 + i;
      }
    };
    const puff = (at: THREE.Vector3, t0: number, i: number, size: number) => {
      const tt = t - t0; if (tt < 0 || tt > 0.5) return;
      const p = this.puffs[i]; p.visible = true; p.position.copy(at).add(V(0, tt * size * 0.6, 0));
      p.scale.setScalar(size * (0.5 + eo(tt / 0.3) * 0.8)); (p.material as THREE.SpriteMaterial).opacity = 1 - clamp01((tt - 0.25) / 0.25);
    };
    // riscos de risada em volta da cabeça
    const laughAt = (ch: Char, i: number, size: number, side = 1) => {
      const h = headOf(ch), r = 0.3 * ch.root.scale.x, p = this.laughs[i];
      p.visible = true; p.position.copy(h).add(V(side * r * 1.25, r * 0.9, 0)); p.scale.setScalar(size * (1 + 0.15 * Math.sin(t * 20 + i)));
      p.material.rotation = -side * 0.7 + Math.sin(t * 14 + i) * 0.1;
    };
    // gota de suor escorrendo
    const sweat = (ch: Char, i0: number, n: number, size: number) => {
      const h = headOf(ch), r = 0.3 * ch.root.scale.x;
      for (let i = i0; i < i0 + n; i++) {
        const ph = (t * 0.9 + hash(i) ) % 1, sd = i % 2 ? 1 : -1;
        const p = this.drops[i]; p.visible = true;
        p.position.copy(h).add(V(sd * r * 0.95, r * (0.55 - ph * 1.1), r * 0.35));
        p.scale.setScalar(size * (ph < 0.15 ? ph / 0.15 : 1)); (p.material as THREE.SpriteMaterial).opacity = 1 - clamp01((ph - 0.8) / 0.2);
      }
    };
    // pose de quem está rindo (balança, segura a barriga, aponta ou não)
    const laughPose = (ch: Char, k: number, point = 0, extra: Partial<Parameters<Char["pose"]>[0]> = {}) => {
      const b = Math.abs(Math.sin(t * 13 + k));
      ch.pose({ t: t + k, face: "laugh", blink: 0, hop: b * 0.03, lean: 0.1 + 0.06 * b, squash: -0.03 + 0.05 * b,
        fwdR: point ? 1.25 + Math.sin(t * 13 + k) * 0.05 : 0.55, elbowR: point ? 0.15 : 1.7, armR: point ? 0.1 : 0.05,
        fwdL: 0.55, elbowL: 1.7, armL: 0.05, tilt: Math.sin(t * 6.5 + k) * 0.12, nod: -0.12, ...extra });
    };
    // crianças andando no pátio (fundo)
    const yardKids = (n: number, cx: number, cz: number) => K.slice(0, n).forEach((w, i) => {
      w.root.visible = true;
      const r = 2.4 + (i % 3) * 1.4, d = i % 2 ? 1 : -1, a = i * 1.3 + d * t * 1.1 / r;
      w.root.position.set(cx + Math.cos(a) * r, 0, cz + Math.sin(a) * r);
      w.root.rotation.set(0, Math.atan2(-Math.sin(a) * d, Math.cos(a) * d), 0);
      w.pose({ t: t + i, walk: t * 1.7 + i * 0.3, face: i % 2 ? "smile" : "laugh", blink: blink(i + 9) });
    });

    // ============================================================ cenas
    if (id === 1) {
      yardKids(6, 0, 0);
    } else if (id === 2) {
      // o homem escorrega na casca de banana; as crianças riem dele; ele encolhe duas vezes
      const sc = 1 - 0.1 * pop(T.centimetro, 0.28) - 0.1 * pop(T.menor, 0.28);
      M.root.scale.setScalar(sc);
      const land = 2.34, air = clamp01((t - 2.2) / (land - 2.2));
      const mp = V(-0.35, 0, 17.25);
      if (t < land) { place(M, mp.clone().add(V(0, 0.32 * (1 - air) + 0.05, 0)), 2.2); M.pose({ t, sit: 1, lean: 0.55, hop: 0, face: "shock", blink: 0, armL: 1.6, armR: 1.6, elbowL: 0.4, elbowR: 0.4 }); }
      else {
        place(M, mp.clone().add(V(0, -0.45 * sc, 0)), 2.2);
        const shrink = Math.max(pop(T.centimetro, 0.28) * (1 - clamp01((t - T.centimetro - 0.3) / 0.2)), pop(T.menor, 0.28) * (1 - clamp01((t - T.menor - 0.3) / 0.2)));
        M.pose({ t, floor: 1, lean: 0.12 + Math.sin(t * 2.2) * 0.05, squash: shrink * 0.12 * Math.sin(Math.min(1, t - T.centimetro) * 20), face: t > T.centimetro ? "sad" : "shock", blink: blink(2), armL: 0.5 + Math.sin(t * 3.1) * 0.15, armR: 0.5 + Math.sin(t * 2.6 + 1) * 0.15, fwdL: 0.2, fwdR: 0.2, elbowL: 0.6, elbowR: 0.6, tilt: Math.sin(t * 2.3) * 0.12, nod: 0.1 + Math.sin(t * 1.9) * 0.08, yaw: Math.sin(t * 4.2) * 0.3 });
        for (const [k, t0] of MAN_POPS.entries()) puff(mp.clone().add(V(0, 0.75 * sc, 0.25)), t0, k, 0.9);
      }
      // as crianças que riem
      const kp: [number, number, number][] = [[-1.45, 17.5, Math.PI / 2 + 0.5], [-2.05, 17.05, Math.PI / 2 + 0.75]];
      kp.forEach(([x, z, ry], i) => {
        const k = K[i]; place(k, V(x, 0, z), ry);
        if (t > T.ri - 0.06) { laughPose(k, i * 2, i === 0 ? 1 : 0); laughAt(k, i, 0.3, i ? 1 : -1); }
        else k.pose({ t, face: "shock", blink: 0, armL: 0.3, armR: 0.3, ...sway(i) });
      });
      // gente passando lá longe na calçada da escola
      K.slice(2, 5).forEach((w, i) => { place(w, V(-6 + ((t * 1.2 + i * 4) % 12), 0, 9.3), Math.PI / 2); w.pose({ t: t + i, walk: t * 1.7 + i * 0.4, face: "smile", blink: blink(i + 4) }); });
    } else if (id === 3) {
      // o Léo, com 30 cm, ao lado da mochila; crianças gigantes passando atrás
      place(L, LEO_Y, 0.1);
      const wave = t > T.leo - 0.1 && t < T.trinta - 0.15, shrug = t > T.trinta - 0.1;
      L.pose({ t, face: shrug ? "grin" : "smile", blink: blink(1), armR: wave ? 2.4 + Math.sin(t * 10) * 0.35 : shrug ? 0.9 : 0.2, elbowR: wave ? 0.3 : shrug ? 1.2 : 0.3,
        armL: shrug ? 0.9 : 0.2, elbowL: shrug ? 1.2 : 0.3, squash: shrug ? -0.04 * pop(T.trinta - 0.1, 0.3) : 0, ...sway(2), hop: wave ? Math.abs(Math.sin(t * 5)) * 0.01 : 0 });
      K.slice(0, 3).forEach((w, i) => { place(w, LEO_Y.clone().add(V(-3.5 + ((t - 5.1) * 1.35 + i * 2.3) % 7.5, 0, -1.3 - i * 0.9)), Math.PI / 2); w.pose({ t: t + i, walk: t * 1.6 + i * 0.3, face: "smile", blink: blink(i + 4) }); });
    } else if (id === 4 || id === 5) {
      // o Bruno chega; depois aponta e ri do Léo, e o Léo encolhe
      place(L, LEO_Y, Math.PI);
      const bz = LEO_Y.z - 1.05;
      if (id === 4) {
        const u = clamp01((t - 7.5) / 0.85), turn = sm((t - 8.3) / 0.3);
        place(Bq, V(LEO_Y.x + lerp(2.6, 0.1, u), 0, bz), lerp(-Math.PI / 2, 0, turn));
        const cross = sm((t - 8.55) / 0.3);
        Bq.pose({ t, walk: u < 1 ? t * 1.8 : undefined, face: t > T.valentao ? "grin" : "neutral", blink: blink(3), fwdL: cross * 0.8, fwdR: cross * 0.8, elbowL: 0.3 + cross * 1.6, elbowR: 0.3 + cross * 1.6, armL: -cross * 0.25, armR: -cross * 0.25,
          nod: 0.18 * cross + Math.sin(t * 2.1) * 0.05, tilt: Math.sin(t * 1.9) * 0.08, lean: 0.06 * cross });
        L.pose({ t, face: t > T.bruno ? "worry" : "smile", blink: blink(1), nod: -0.35, armL: 0.25, armR: 0.25, ...{ tilt: Math.sin(t * 2.4) * 0.08, yaw: Math.sin(t * 1.8) * 0.1 } });
      } else {
        place(Bq, V(LEO_Y.x + 0.1, 0, bz), 0);
        laughPose(Bq, 0, 1, { fwdR: 0.95 + Math.sin(t * 13) * 0.05, nod: 0.12 });
        laughAt(Bq, 0, 0.32, 1); laughAt(Bq, 1, 0.32, -1);
        const shr = Math.max(...[10.05, 11.5].map((t0) => pop(t0, 0.28) * (1 - clamp01((t - t0 - 0.3) / 0.2))));
        L.pose({ t, face: t > 10.05 ? "sad" : "worry", blink: blink(1), nod: -0.35, squash: shr * 0.15 * Math.sin((t - 10.05) * 22), armL: 0.15, armR: 0.15, fwdL: 0.3, fwdR: 0.3, elbowL: 0.7, elbowR: 0.7, tilt: Math.sin(t * 2.4) * 0.08, yaw: Math.sin(t * 1.8) * 0.1 });
        for (const [k, t0] of [10.05, 11.5].entries()) puff(LEO_Y.clone().add(V(0, 0.2, 0.08)), t0, k, 0.35);
        // dois colegas rindo junto, atrás do Bruno
        [[-0.9, -2.3, 0.2], [1.1, -2.5, -0.25]].forEach(([x, z, ry], i) => { const k = K[i + 2]; place(k, LEO_Y.clone().add(V(x, 0, z)), ry); laughPose(k, i * 3 + 1, i); });
      }
    } else if (id === 6) {
      // a escola: crianças entrando, a professora na porta
      place(Tc, V(-1.4, 0, -9.0), 0.2);
      Tc.pose({ t, face: "smile", blink: blink(5), armR: 2.2 + Math.sin(t * 8) * 0.3, elbowR: 0.4, armL: 0.2, ...sway(5) });
      K.forEach((w, i) => { const z = 3.2 - (t - 12.0) * 1.25 - (i % 3) * 1.1; place(w, V(-2.6 + i * 1.05, 0, z), Math.PI); w.pose({ t: t + i, walk: t * 1.7 + i * 0.37, face: i % 2 ? "smile" : "laugh", blink: blink(i + 4) }); });
    } else if (id === 7) {
      // o alarme
    } else if (id === 8) {
      // todo mundo corre pra saída; a porta bate e emperra com o Bruno lá dentro
      const slam = t < T.porta ? 0 : back((t - T.porta) / 0.16);
      this.door.rotation.y = -1.15 * (1 - slam);
      if (t > T.emperrou) { const j = Math.max(0, Math.sin((t - T.emperrou) * 26)) * (1 - clamp01((t - T.emperrou - 0.35) / 0.15)) + (Math.sin((t - T.emperrou) * 30) > 0.85 ? 0.4 : 0); this.door.rotation.y = -0.012 * j; this.door.position.z += 0.006 * j; }
      K.forEach((w, i) => { const x = lerp(1.6 + i * 0.65, -9, clamp01((t - 14.9 - i * 0.05) / 3.2)); place(w, B_(x, 0, 1.25 + (i % 3) * 0.45), -Math.PI / 2); w.pose({ t: t + i, walk: t * 3.4 + i * 0.37, stride: 1.25, face: "shock", blink: 0, lean: -0.12, armL: 0.5, armR: 0.5 }); });
      place(Tc, B_(lerp(-3.2, -7, clamp01((t - 15.6) / 1.2)), 0, 2.2), t < 15.6 ? Math.PI / 2 : -Math.PI / 2);
      Tc.pose({ t, walk: t > 15.6 ? t * 3 : undefined, face: "shock", blink: 0, armR: t < 15.6 ? 2.3 + Math.sin(t * 12) * 0.4 : 0.4, elbowR: 0.3, armL: 0.3 });
      const bzp = lerp(-1.6, -0.74, sm((t - T.porta - 0.2) / 0.6));
      place(Bq, B_(0.15, 0, bzp), 0);
      Bq.pose({ t, walk: t > T.porta + 0.2 && t < T.porta + 0.8 ? t * 2.2 : undefined, face: t > T.porta ? "shock" : "grin", blink: blink(3), fwdL: t > T.emperrou ? 1.4 : 0.2, fwdR: t > T.emperrou ? 1.4 : 0.2, elbowL: 0.3, elbowR: 0.3, lean: t > T.emperrou ? -0.12 : 0, ...sway(3) });
    } else if (id === 9) {
      // o Bruno empurra a porta; não abre
      const shove = Math.max(0, Math.sin(t * 7.5));
      place(Bq, B_(0.15, 0, -0.76 + shove * 0.02), 0);
      const look = sm((t - (T.preso - 0.1)) / 0.3);
      Bq.pose({ t, walk: t * 1.2, stride: 0.35, face: look > 0.5 ? "shock" : "worry", blink: look > 0.5 ? 0 : blink(3), fwdL: 1.42, fwdR: 1.42, elbowL: 0.2 + shove * 0.1, elbowR: 0.2 + shove * 0.1, lean: -0.15 - shove * 0.08, yaw: -1.0 * look, nod: -0.05, tilt: Math.sin(t * 2.7) * 0.06 });
      this.door.position.z += 0.004 * shove; this.door.rotation.y = -0.006 * shove;
    } else if (id === 10) {
      // a sala esquentando: termômetro subindo, o Bruno suando e se abanando
      place(Bq, B_(-1.0, 0, -0.95), Math.PI + 0.2);
      const fan = Math.sin(t * 14);
      Bq.pose({ t, face: t > T.esquentando ? "sad" : "worry", blink: blink(3), fwdR: 1.75, elbowR: 1.45 + fan * 0.35, armR: 0.2 + fan * 0.12, fwdL: 0.25, elbowL: 0.4, armL: 0.25, nod: -0.15 + Math.sin(t * 2.1) * 0.05, tilt: Math.sin(t * 2.7) * 0.1, squash: 0.03 + Math.sin(t * 3) * 0.015, lean: 0.05 });
      sweat(Bq, 0, 4, 0.08);
      this.flaskBubs.forEach((p, i) => { const ph = (t * 0.8 + hash(i)) % 1; p.visible = true; p.position.copy(B_(i % 2 ? 3.15 : -2.85, 1.12 + ph * 0.35, -5.4 + (i % 5) * 0.7)); p.scale.setScalar(0.05 * (1 - ph)); });
    } else if (id === 11) {
      // ninguém cabe no cano: um menino tenta enfiar a cabeça
      const k0 = K[4];
      const tryIn = sm((t - 20.75) / 0.4) * (1 - sm((t - 21.35) / 0.35));
      place(k0, B_(VX, 0, lerp(0.75, 0.42, tryIn)), Math.PI);
      k0.pose({ t, face: t > 21.4 ? "sad" : "worry", blink: blink(6), lean: -0.06 * tryIn, armL: 0.4, armR: 0.4, fwdL: 0.15 * tryIn, fwdR: 0.15 * tryIn, elbowL: 0.9, elbowR: 0.9, yaw: t > 21.5 ? Math.sin((t - 21.5) * 11) * 0.35 : Math.sin(t * 1.7) * 0.08, nod: 0.06, tilt: Math.sin(t * 2.3) * 0.06 });
      [[VX - 0.75, 2.4, Math.PI - 0.5], [VX - 1.35, 2.2, Math.PI - 0.7]].forEach(([x, z, ry], i) => { const k = K[i]; place(k, B_(x, 0, z), ry); k.pose({ t: t + i, face: "worry", blink: blink(i + 7), fwdL: 0.3, elbowL: 1.0, armR: 0.2, ...sway(i + 2) }); });
    } else if (id === 12) {
      // só o Léo: a professora segura ele na mão, na frente da boca do cano, e ele entra
      place(Tc, B_(VX + 0.55, 0, 0.6), Math.PI + 0.9);
      Tc.pose({ t, face: "smile", blink: blink(5), fwdR: 1.3, elbowR: 0.55, armR: 0.05, armL: 0.25, fwdL: 0.2, nod: 0.18, tilt: Math.sin(t * 2.3) * 0.06 });
      Tc.root.updateMatrixWorld(true);
      const hand = Tc.armR.tip.getWorldPosition(V(0, 0, 0));
      // move a professora pra mão dela ficar bem na frente da boca do cano
      const want = B_(VX, 0, 0.36);
      Tc.root.position.x += want.x - hand.x; Tc.root.position.z += want.z - hand.z;
      Tc.root.updateMatrixWorld(true); Tc.armR.tip.getWorldPosition(hand);
      const go = sm((t - 22.85) / 0.35);
      const lp = hand.clone().add(V(0, 0.03, 0)).lerp(B_(VX, VY, -0.02), go);
      lp.y += Math.sin(go * Math.PI) * 0.015;
      place(L, lp, Math.PI);
      L.pose({ t, walk: go > 0 && go < 1 ? t * 3 : undefined, lean: -0.25 * go, face: t > T.leo2 - 0.1 ? "proud" : "smile", blink: blink(1), armR: 0.2 + pop(T.leo2 - 0.1, 0.3) * 0.3, armL: 0.2, fwdR: t > T.leo2 - 0.1 && go < 0.1 ? 1.6 : 0, elbowR: 0.6, ...sway(1, 0.6) });
      [[VX + 0.2, 2.3, Math.PI - 0.2], [VX + 1.0, 2.1, Math.PI + 0.5]].forEach(([x, z, ry], i) => { const k = K[i]; place(k, B_(x, 0, z), ry); k.pose({ t: t + i, face: "shock", blink: 0, armL: 0.5, armR: 0.5, ...sway(i + 2) }); });
    } else if (id === 13) {
      // dentro do cano: o Léo vem andando abaixado, com a luz do fim do cano atrás dele
      const z = lerp(-3.4, -1.25, clamp01((t - 23.2) / 1.55));
      place(L, D_(Math.sin(t * 2) * 0.02, 0, z), 0);
      L.pose({ t, walk: t * 2.6, stride: 0.8, face: "proud", blink: blink(1), lean: -0.18, nod: -0.05, armL: 0.25, armR: 0.25, tilt: Math.sin(t * 2.4) * 0.06 });
    } else if (id >= 14 && id <= 22) {
      // no laboratório quente
      const hotPose = { tilt: Math.sin(t * 2.7) * 0.08, nod: Math.sin(t * 2.1) * 0.05 };
      if (id === 14) {
        // a grade do teto cai, o Léo cai do lado do Bruno
        const gf = clamp01((t - 24.8) / 0.3);
        this.ceilGrate.position.copy(CVENT).add(V(-0.35 * gf, -0.015 - (CEIL - 0.03) * gf * gf, -0.3 * gf)); this.ceilGrate.rotation.set(Math.PI / 2 - 1.2 * gf, 0, 0.8 * gf);
        if (gf >= 1) { this.ceilGrate.position.y = 0.03; this.ceilGrate.rotation.set(-Math.PI / 2, 0, 0.8); }
        const fall = clamp01((t - 24.88) / 0.3), landT = 24.88 + 0.3;
        const lp = B_(-0.8, (CEIL - 0.4) * (1 - fall * fall), -1.1);
        place(L, lp, Math.PI - 0.4);
        const squ = t > landT ? Math.sin(clamp01((t - landT) / 0.25) * Math.PI) * 0.35 : -0.15;
        L.pose({ t, face: t < landT ? "shock" : t > landT + 0.3 ? "grin" : "shock", blink: 0, squash: squ, armL: t < landT ? 2.4 : 0.3 + pop(landT + 0.3) * 0.2, armR: t < landT ? 2.4 : 0.3, elbowL: 0.3, elbowR: 0.3, ...hotPose, yaw: t > T.bruno3 ? -0.6 : 0 });
        L.root.visible = t > 24.86;
        if (t > landT) puff(lp.clone().add(V(0, 0.06, 0)), landT, 0, 0.45);
        const jump = t > landT ? Math.max(0, Math.sin(clamp01((t - landT) / 0.35) * Math.PI)) : 0;
        place(Bq, B_(0.15, 0, -0.85), lerp(Math.PI - 0.15, Math.PI - 1.3, sm((t - T.bruno3 + 0.2) / 0.3)));
        Bq.pose({ t, face: t > landT ? "shock" : "worry", blink: t > landT ? 0 : blink(3), hop: jump * 0.12, armL: 0.25 + jump * 0.9, armR: 0.25 + jump * 0.9, ...hotPose, nod: t > T.bruno3 ? 0.35 : 0.05 });
        sweat(Bq, 0, 2, 0.08);
      } else if (id === 15) {
        // o Léo empurra a porta com toda a força e escorrega pra trás
        const fail = sm((t - (T.porta2 - 0.1)) / 0.3);
        const lp = B_(0.18, 0, lerp(-0.16, -0.42, fail));
        place(L, lp.clone().add(V(0, -0.45 * SC_L * fail, 0)), 0);
        const strain = Math.sin(t * 22) * 0.04;
        L.pose({ t, walk: fail < 0.5 ? t * 3.2 : undefined, stride: 0.6, floor: fail, face: fail > 0.5 ? "sad" : t > T.movia ? "worry" : "puff", blink: 0, fwdL: (1 - fail) * 1.45, fwdR: (1 - fail) * 1.45, elbowL: 0.2, elbowR: 0.2, lean: -0.35 * (1 - fail) + strain, squash: 0.06 * (1 - fail) + strain, nod: 0.05, tilt: Math.sin(t * 2.3) * 0.05 });
        sweat(L, 0, 2, 0.03);
        place(Bq, B_(0.85, 0, -1.3), -0.5 + Math.sin(t * 0.9) * 0.08);
        Bq.pose({ t, face: t > T.movia ? "sad" : "worry", blink: blink(3), fwdL: 0.6, elbowL: 1.6, armR: 0.2, fwdR: 0.2, ...hotPose, nod: 0.25 + Math.sin(t * 2.1) * 0.05 });
        sweat(Bq, 2, 2, 0.08);
      } else {
        // o Bruno sentado no chão encostado na parede; o Léo na frente dele
        const standUp = id === 21 ? sm((t - 44.4) / 0.55) : id === 22 ? 1 : 0;
        if (id !== 22) {
          const bp = BRUNO_SIT.clone().add(V(0, -0.44 * SC_B * (1 - standUp), -0.1 * standUp));
          const bryTarget = id === 21 ? Math.atan2(LEO_JOKE.x - BRUNO_SIT.x, LEO_JOKE.z - BRUNO_SIT.z) : Math.PI;
          place(Bq, bp, lerp(Math.PI, bryTarget, id === 21 ? 1 : 0));
        }
        if (id === 16) {
          // a ideia
          place(L, LEO_LAB, Math.PI - 0.2);
          const up = sm((t - (T.detalhe + 0.15)) / 0.3);
          L.root.position.y = -0.45 * SC_L * (1 - up);
          L.pose({ t, floor: 1 - up, face: t > T.detalhe ? "shock" : t > T.lembrou ? "neutral" : "sad", blink: t > T.detalhe ? 0 : blink(1), nod: t > T.lembrou ? -0.15 : 0.2, tilt: Math.sin(t * 2.3) * 0.08, yaw: Math.sin(t * 1.7) * 0.1, armR: t > T.detalhe ? 0.2 + pop(T.detalhe, 0.3) * 2.0 : 0.3, elbowR: 0.3, armL: 0.3, hop: up * Math.max(0, Math.sin(clamp01((t - T.detalhe - 0.15) / 0.3) * Math.PI)) * 0.06 });
          if (t > T.detalhe - 0.02) { const h = headOf(L); this.bulb.visible = true; this.bulb.position.copy(h).add(V(0, 0.2 + pop(T.detalhe - 0.02, 0.3) * 0.02, 0)); this.bulb.scale.setScalar(0.16 * pop(T.detalhe - 0.02, 0.3)); }
          burst(headOf(L).add(V(0, 0.2, 0)), T.detalhe, 0, 12, 0.22, 0.035);
          Bq.pose({ t, floor: 1, face: "sad", blink: blink(3), fwdL: 1.1, fwdR: 1.1, elbowL: 1.5, elbowR: 1.5, armL: 0.1, armR: 0.1, nod: 0.3 + Math.sin(t * 2.1) * 0.05, tilt: Math.sin(t * 2.7) * 0.08 });
          sweat(Bq, 0, 2, 0.08);
        } else if (id === 17) {
          // as duas bolhas: rir DE você (o Léo encolhe) e rir COM você (o Léo cresce)
          place(L, LEO_LAB, Math.PI - 0.2);
          L.pose({ t, face: t > T.com ? "grin" : "neutral", blink: blink(1), nod: -0.25, tilt: 0.15 + Math.sin(t * 2.3) * 0.06, yaw: Math.sin(t * 1.4) * 0.15, fwdR: 1.3, elbowR: 1.9, armR: 0.2, armL: 0.25 });
          Bq.pose({ t, floor: 1, face: "worry", blink: blink(3), fwdL: 1.1, fwdR: 1.1, elbowL: 1.5, elbowR: 1.5, armL: 0.1, armR: 0.1, nod: 0.25 + Math.sin(t * 2.1) * 0.05, tilt: Math.sin(t * 2.7) * 0.08 });
          sweat(Bq, 0, 2, 0.08);
          const from = headOf(L).add(V(0, 0.06, 0));
          const wob = (k: number) => 1 + 0.05 * Math.sin(t * 2.6 + k);
          const dePop = t > T.com ? clamp01((t - T.com) / 0.15) : 0;
          const r1 = 0.3 * eo((t - T.regra + 0.15) / 0.4) * wob(0) * (1 - dePop);
          const c1 = B_(-0.05, 0.74, -0.95);
          const loop = (t * 1.4) % 1;
          if (r1 > 0.005) {
            this.bubDe.show(c1, r1, cam, from, clamp01((t - T.regra + 0.3) / 0.35), [{ x: -0.3, y: -0.55, s: 0.5, ry: 0.5 }, { x: 0.36, y: -0.55, s: lerp(0.15, 0.06, sm(loop * 1.6)), ry: -0.5 }]);
            laughPose(this.miniBruno, 1, 1, { fwdR: 1.1 });
            this.miniLeo.pose({ t, face: "sad", blink: 0, nod: -0.3, armL: 0.2, armR: 0.2, squash: Math.sin(loop * 30) * 0.08 * (loop < 0.6 ? 1 : 0) });
          }
          burst(c1, T.com, 0, 14, 0.8, 0.1);
          const r2 = 0.33 * eo((t - T.nao + 0.1) / 0.4) * wob(2) * (1 + 0.15 * pop(T.com, 0.4) - 0.15 * (t > T.com ? 1 : 0));
          const c2 = B_(0.32, 1.4, -0.95);
          if (t > T.nao - 0.1) {
            this.bubCom.show(c2, r2, cam, t < T.com ? null : from, clamp01((t - T.com) / 0.35), [{ x: -0.3, y: -0.55, s: lerp(0.1, 0.45, sm(((t * 1.1) % 1) * 1.4)), ry: 0.5 }, { x: 0.32, y: -0.55, s: 0.48, ry: -0.5 }]);
            laughPose(this.miniLeo2, 2); laughPose(this.miniBruno2, 3);
          }
          burst(c2, T.nao - 0.05, 20, 14, 0.8, 0.1);
        } else if (id === 18 || id === 19) {
          // a piada boba; o Bruno segura a risada e depois explode; o Léo ri junto
          const walkIn = id === 18 ? sm((t - 36.5) / 0.45) : 1;
          place(L, LEO_LAB.clone().lerp(LEO_JOKE, walkIn), lerp(Math.PI - 0.2, Math.PI / 2, sm((t - 36.5) / 0.3)));
          const talking = id === 18 && t > T.contou - 0.1 && t < 39.2;
          if (id === 18) {
            L.pose({ t, walk: walkIn > 0 && walkIn < 1 ? t * 3 : undefined, face: talking ? "talk" : "grin", mouth: talking ? Math.abs(Math.sin(t * 13)) : 0, blink: blink(1), armL: talking ? 0.5 + Math.sin(t * 5) * 0.6 : 0.3, armR: talking ? 0.6 + Math.cos(t * 4.3) * 0.7 : 0.3, elbowL: 0.6, elbowR: 0.8, hop: talking ? Math.abs(Math.sin(t * 6)) * 0.012 : 0, tilt: Math.sin(t * 3.1) * 0.12, nod: -0.25 });
            const hold = t > T.boba ? 1 : 0;
            Bq.pose({ t, floor: 1, face: hold ? "puff" : "neutral", blink: blink(3), fwdL: 0.8, fwdR: 0.8, elbowL: 1.9, elbowR: 1.9, armL: -0.25, armR: -0.25, squash: hold ? Math.sin(t * 30) * 0.03 : 0, nod: 0.05 + Math.sin(t * 2.1) * 0.05, tilt: Math.sin(t * 2.7) * 0.08, yaw: -0.35 });
          } else {
            const bLaugh = t > T.bruno4 - 0.05, lLaugh = t > T.leo3 - 0.05;
            if (bLaugh) { laughPose(Bq, 0, 0, { floor: 1, lean: 0.06, yaw: -0.3 }); laughAt(Bq, 0, 0.25, 1); laughAt(Bq, 1, 0.25, -1); }
            else Bq.pose({ t, floor: 1, face: "puff", blink: 0, fwdL: 0.8, fwdR: 0.8, elbowL: 1.9, elbowR: 1.9, armL: -0.25, armR: -0.25, squash: Math.sin(t * 30) * 0.04, yaw: -0.35 });
            if (lLaugh) { laughPose(L, 4); laughAt(L, 2, 0.08, 1); }
            else L.pose({ t, face: "grin", blink: blink(1), armL: 0.3, armR: 0.3, tilt: Math.sin(t * 3.1) * 0.1, nod: -0.25, hop: bLaugh ? Math.abs(Math.sin(t * 7)) * 0.01 : 0 });
          }
          sweat(Bq, 0, 2, 0.07);
        } else if (id === 20) {
          // e cresceu um centímetro
          place(L, LEO_JOKE, lerp(Math.PI / 2, Math.PI * 0.82, sm((t - 41.3) / 0.3)));
          const grown = t > T.cresceu;
          const look = sm((t - (T.centimetro2 + 0.1)) / 0.3);
          if (!grown) laughPose(L, 4);
          else L.pose({ t, face: look > 0.5 ? "grin" : "shock", blink: 0, fwdL: 0.9 * (1 - look), fwdR: 0.9 * (1 - look), elbowL: 0.8, elbowR: 0.8, armL: 0.2 + look * 2.2, armR: 0.2 + look * 2.2, nod: 0.35 * (1 - look) - 0.2 * look, squash: -0.12 * pop(T.cresceu, 0.25) * (1 - clamp01((t - T.cresceu - 0.25) / 0.2)), tilt: Math.sin(t * 2.3) * 0.08, hop: look * Math.abs(Math.sin(t * 6)) * 0.012 });
          burst(LEO_JOKE.clone().add(V(0, 0.18, 0)), T.cresceu, 0, 18, 0.45, 0.05);
          laughPose(Bq, 1, 0, { floor: 1, lean: 0.06, yaw: -0.3 }); laughAt(Bq, 0, 0.25, 1);
        } else if (id === 21) {
          // cento e vinte piadas: o Léo cresce aos pulinhos, o Bruno levanta, os dois rindo
          const lsc = leoScale(t);
          place(L, LEO_JOKE, Math.atan2(BRUNO_SIT.x - LEO_JOKE.x, BRUNO_SIT.z - 0.1 - LEO_JOKE.z));
          laughPose(L, 4, 0, { tilt: Math.sin(t * 6.5) * 0.1 });
          laughAt(L, 2, 0.3 * lsc / SC_B + 0.04, 1);
          laughPose(Bq, 1, 0, { floor: 1 - standUp, lean: 0.06 });
          laughAt(Bq, 0, 0.25, -1);
          for (const [k, tp] of LEO_POPS.slice(3).entries()) burst(LEO_JOKE.clone().add(V(0, 0.15 + (k / 14) * 1.0, 0)), tp, (k % 4) * 16, 12, 0.35 + k * 0.05, 0.05 + k * 0.012);
          sweat(Bq, 0, 2, 0.06 * (1 - standUp));
        } else {
          // os dois juntos empurram a porta
          const push = t > T.empurraram ? 1 : 0.5, give = sm((t - 48.2) / 0.25);
          const shove = Math.max(0, Math.sin(t * 9)) * push;
          place(L, B_(-0.2, 0, -0.62 + shove * 0.015 + give * 0.14), 0); place(Bq, B_(0.25, 0, -0.62 + shove * 0.015 + give * 0.14), 0);
          for (const [ch, k] of [[L, 0], [Bq, 1]] as [Char, number][]) ch.pose({ t: t + k, walk: t * (push > 0.9 ? 2.4 : 1.4) + k * 0.5, stride: 0.45, face: push > 0.9 ? "puff" : "proud", blink: 0, fwdL: 1.42, fwdR: 1.42, elbowL: 0.25 + shove * 0.1, elbowR: 0.25 + shove * 0.1, lean: -0.08 - 0.05 * push - shove * 0.03, yaw: k ? -0.3 : 0.3, tilt: Math.sin(t * 2.3 + k) * 0.06 });
          this.door.rotation.y = -0.01 * shove - 0.25 * give;
          sweat(Bq, 0, 2, 0.07); sweat(L, 2, 2, 0.07);
        }
      }
    } else if (id === 23) {
      // a porta abre de uma vez no corredor; os dois saem; todo mundo comemora
      const open = t < 48.5 ? 0 : back((t - 48.5) / 0.22);
      this.door.rotation.y = -1.8 * open;
      const out = eo((t - 48.55) / 0.45);
      place(L, B_(0.02, 0, lerp(-0.35, 0.95, out)), 0); place(Bq, B_(0.5, 0, lerp(-0.35, 1.05, out)), 0.15);
      for (const [ch, k] of [[L, 0], [Bq, 1]] as [Char, number][]) ch.pose({ t: t + k, walk: out < 1 ? t * 2.8 + k : undefined, face: "cheer", blink: 0, armL: 0.3 + sm((out - 0.55) / 0.45) * 2.1, armR: 0.3 + sm((out - 0.55) / 0.45) * 2.1, elbowL: 0.3, elbowR: 0.3, hop: out > 0.9 ? Math.abs(Math.sin((t + k) * 8)) * 0.08 : 0, tilt: Math.sin(t * 5 + k) * 0.1 });
      [[-2.0, 1.7, 0.75], [-1.2, 2.75, 0.4], [1.4, 2.6, -0.5], [-2.8, 2.6, 0.9]].forEach(([x, z, ry], i) => { const k = K[i]; place(k, B_(x, 0, z), Math.PI + ry); k.pose({ t: t + i, face: t > 48.55 ? "cheer" : "worry", blink: 0, armL: t > 48.55 ? 2.4 + Math.sin(t * 10 + i) * 0.2 : 0.3, armR: t > 48.55 ? 2.4 + Math.cos(t * 10 + i) * 0.2 : 0.3, hop: t > 48.6 ? Math.abs(Math.sin(t * 7 + i)) * 0.1 : 0 }); });
      place(Tc, B_(-3.2, 0, 1.6), Math.PI + 1.0);
      Tc.pose({ t, face: t > 48.55 ? "laugh" : "worry", blink: 0, armL: t > 48.55 ? 2.3 : 0.3, armR: t > 48.55 ? 2.3 : 0.3, elbowL: 0.4, elbowR: 0.4, ...sway(5) });
      burst(B_(0.1, 1.2, 0.3), 48.55, 0, 40, 2.2, 0.22);
    } else if (id === 24 || id === 25) {
      // no pátio: um menino tropeça com a bandeja; ninguém ri; o Bruno e o Léo ajudam ele a levantar; depois todos riem juntos
      const kt = K[5], trip = 49.75, landT = 50.0;
      const kx = lerp(-1.6, 0.25, clamp01((t - 49.4) / 0.35)), standUp = sm((t - 52.1) / 0.45);
      const fallen = t > landT;
      const ksc = kt.root.scale.x;
      if (!fallen) {
        const u = clamp01((t - trip) / (landT - trip));
        place(kt, V(kx, Math.sin(u * Math.PI) * 0.15, 1.5), Math.PI / 2 - 0.3 * u);
        kt.pose({ t, walk: t < trip ? t * 2 : undefined, floor: u, face: u > 0 ? "shock" : "smile", blink: 0, fwdL: 0.9 + u, fwdR: 0.9 + u, elbowL: 0.9 - u * 0.6, elbowR: 0.9 - u * 0.6, lean: u * 0.4 });
      } else {
        place(kt, V(0.25, -0.44 * ksc * (1 - standUp), 1.5), lerp(Math.PI / 2 - 0.3, 0.2, sm((t - 50.2) / 0.4)));
        if (id === 25) { laughPose(kt, 5); laughAt(kt, 0, 0.25, 1); }
        else kt.pose({ t, floor: 1 - standUp, face: t > 52.5 ? "smile" : "sad", blink: blink(6), fwdL: standUp > 0 || t > 51.6 ? 1.0 : 0.3, fwdR: t > 51.6 ? 1.0 : 0.3, armL: 0.6, armR: 0.6, elbowL: 0.3, elbowR: 0.3, nod: 0.15, lean: 0.08 * (1 - standUp), ...{ tilt: Math.sin(t * 2.3) * 0.08 } });
      }
      // a bandeja voa e cai de cabeça pra baixo
      this.trayG.visible = true;
      if (t < trip) { kt.root.updateMatrixWorld(true); const h = kt.armR.tip.getWorldPosition(V(0, 0, 0)); this.trayG.position.copy(h).add(V(0.05, 0.02, 0.15)); this.trayG.rotation.set(0, 0, 0); }
      else { const u = clamp01((t - trip) / 0.45); this.trayG.position.set(lerp(kx + 0.3, 1.35, u), 0.75 + Math.sin(u * Math.PI) * 0.5 - u * 0.73, lerp(1.6, 2.15, u)); this.trayG.rotation.set(0, u * 2, Math.PI * u); }
      // as crianças em volta: ninguém ri
      const ring: [number, number][] = [[-1.4, 0.4], [1.7, 0.35], [-0.5, -0.6], [0.9, -0.75]];
      ring.forEach(([x, z], i) => {
        const k = K[i]; place(k, V(x, 0, z), Math.atan2(0.25 - x, 1.5 - z));
        if (id === 25) { laughPose(k, i * 2 + 1); if (i < 2) laughAt(k, i + 1, 0.25, i ? 1 : -1); }
        else k.pose({ t: t + i, face: t > landT ? (t > 52.5 ? "smile" : "worry") : "smile", blink: blink(i + 7), fwdL: t > 51.0 && i === 1 ? 0.6 : 0.15, armL: 0.25, armR: 0.25, ...sway(i + 3) });
      });
      // o Bruno e o Léo (agora do mesmo tamanho) chegam e dão a mão
      const arrive = clamp01((t - 50.3) / 1.0);
      const pb = V(lerp(3.4, -0.55, arrive), 0, 2.05), pl = V(lerp(4.2, 1.05, arrive), 0, 2.15);
      place(Bq, pb, arrive < 1 ? -Math.PI / 2 : Math.atan2(0.25 - pb.x, 1.5 - pb.z)); place(L, pl, arrive < 1 ? -Math.PI / 2 : Math.atan2(0.25 - pl.x, 1.5 - pl.z));
      L.root.scale.setScalar(SC_B);
      for (const [ch, k] of [[Bq, 0], [L, 1]] as [Char, number][]) {
        if (id === 25) { laughPose(ch, k * 3 + 2); continue; }
        const reach = sm((t - 51.4) / 0.35) * (1 - sm((t - 52.7) / 0.3));
        ch.pose({ t: t + k, walk: arrive < 1 ? t * 1.9 + k * 0.5 : undefined, face: reach > 0.3 ? "smile" : "neutral", blink: blink(k + 1), fwdR: k ? 0.2 : reach * 1.1, fwdL: k ? reach * 1.1 : 0.2, elbowL: 0.3, elbowR: 0.3, lean: -0.15 * reach, nod: 0.2 * reach, tilt: Math.sin(t * 2.3 + k) * 0.06 });
      }
      if (id === 25) burst(V(0.3, 1.6, 1.3), T.com2, 0, 30, 1.6, 0.18);
    } else if (id === 26) {
      // melhores amigos: os dois andando pro portão rindo; a câmera sobe pra cidade
      L.root.scale.setScalar(SC_B);
      const z = 1.8 + (t - 53.95) * 1.0, ph = t * 1.7;
      place(Bq, V(-0.32, 0, z), 0.12); place(L, V(0.32, 0, z), -0.12);
      const five = sm((t - (T.amigo - 0.25)) / 0.2) * (1 - sm((t - (T.amigo + 0.35)) / 0.25));
      const tell = t < 54.5;
      if (tell) {
        L.pose({ t, walk: ph, stride: 0.85, face: "talk", mouth: Math.abs(Math.sin(t * 13)), blink: blink(1), armL: 0.35 + Math.sin(t * 5) * 0.3, yaw: -0.35, tilt: 0.08 });
        Bq.pose({ t, walk: ph + 0.5, stride: 0.85, face: "grin", blink: blink(3), yaw: 0.35, nod: Math.sin(t * 2.3) * 0.05 });
      } else {
        laughPose(L, 1, 0, { walk: ph, stride: 0.85, fwdL: 0.4, armL: 0.25 + five * 2.2, elbowL: 0.3, yaw: -0.25, hop: 0 });
        laughPose(Bq, 2, 0, { walk: ph + 0.5, stride: 0.85, fwdR: 0.4, armR: 0.25 + five * 2.2, elbowR: 0.3, yaw: 0.25, hop: 0 });
        if (t < 57) { laughAt(L, 0, 0.25, 1); laughAt(Bq, 1, 0.25, -1); }
      }
      burst(V(0, 1.95, z + 0.1), T.amigo + 0.05, 0, 24, 1.2, 0.14);
      // as outras crianças no pátio, acenando
      K.forEach((w, i) => { const x = [-3.2, -2.4, 2.6, 3.4, -4.2, 4.4][i], zz = [3.2, 5.0, 3.6, 5.4, 6.4, 6.8][i]; place(w, V(x, 0, zz), x > 0 ? -0.6 : 0.6);
        w.pose({ t: t + i, face: i % 2 ? "laugh" : "smile", blink: blink(i + 4), armR: 2.2 + Math.sin(t * 8 + i) * 0.35, elbowR: 0.4, armL: 0.25, hop: Math.abs(Math.sin(t * 4 + i)) * 0.04 }); });
    }
    return focus;
  }
}

// ------------------------------------------------------------------ câmera
type Cam = { pos: THREE.Vector3; look: THREE.Vector3; fov: number; roll: number };
type V3 = [number, number, number];
type Key = { t: number; pos: V3; look: V3; fov: number; roll?: number };
const b3 = (x: number, y: number, z: number): V3 => [X0 + x, y, z];
const d3 = (x: number, y: number, z: number): V3 => [X1 + x, y, z];
const ly = (x: number, y: number, z: number): V3 => [LEO_Y.x + x, y, LEO_Y.z + z];
const KEYS = (id: number): Key[] => {
  switch (id) {
    case 1: return [{ t: 0, pos: [0, 30, 52], look: [0, 4, -12], fov: 40 }, { t: 2.2, pos: [0, 17, 31], look: [0, 4, -12], fov: 38 }];
    case 2: return [{ t: 2.2, pos: [3.1, 1.45, 13.9], look: [-0.75, 0.75, 17.3], fov: 48 }, { t: 5.1, pos: [2.7, 1.3, 14.3], look: [-0.7, 0.65, 17.3], fov: 46 }];
    case 3: return [{ t: 5.1, pos: ly(-0.05, 0.2, 1.0), look: ly(-0.08, 0.22, 0), fov: 40 }, { t: 7.5, pos: ly(-0.1, 0.5, 1.75), look: ly(-0.12, 0.38, 0), fov: 46 }];
    case 4: return [{ t: 7.5, pos: ly(0.22, 0.2, 0.98), look: ly(0.05, 0.82, -1.05), fov: 56 }, { t: 9.75, pos: ly(0.18, 0.18, 0.82), look: ly(0.05, 0.9, -1.05), fov: 52 }];
    case 5: return [{ t: 9.75, pos: ly(1.35, 0.75, 1.5), look: ly(0.05, 0.6, -0.6), fov: 46 }, { t: 12.0, pos: ly(1.15, 0.65, 1.3), look: ly(0.05, 0.55, -0.6), fov: 44 }];
    case 6: return [{ t: 12.0, pos: [2.8, 1.6, 7.6], look: [0, 4.2, -11], fov: 50 }, { t: 14.05, pos: [2.2, 2.0, 5.4], look: [0, 4.6, -11], fov: 48 }];
    case 7: return [{ t: 14.05, pos: b3(-1.55, 2.15, 1.35), look: b3(-2.2, 2.55, 0.1), fov: 40 }, { t: 15.0, pos: b3(-1.7, 2.25, 1.05), look: b3(-2.2, 2.6, 0.1), fov: 38 }];
    case 8: return [{ t: 15.0, pos: b3(3.4, 1.45, 2.95), look: b3(0.0, 1.05, 0), fov: 50 }, { t: 16.6, pos: b3(2.9, 1.4, 2.8), look: b3(0.0, 1.1, 0), fov: 46 }];
    case 9: return [{ t: 16.6, pos: b3(1.75, 1.35, -2.8), look: b3(0.1, 1.1, -0.3), fov: 46 }, { t: 18.5, pos: b3(1.45, 1.3, -2.45), look: b3(0.1, 1.15, -0.3), fov: 44 }];
    case 10: return [{ t: 18.5, pos: b3(-1.1, 1.2, -3.3), look: b3(-1.3, 1.2, -0.2), fov: 48 }, { t: 20.6, pos: b3(-1.2, 1.3, -2.75), look: b3(-1.4, 1.35, -0.2), fov: 46 }];
    case 11: return [{ t: 20.6, pos: b3(VX + 1.05, 1.25, 1.45), look: b3(VX - 0.1, 1.05, 0.3), fov: 46 }, { t: 22.2, pos: b3(VX + 0.9, 1.22, 1.25), look: b3(VX - 0.1, 1.05, 0.3), fov: 44 }];
    case 12: return [{ t: 22.2, pos: b3(VX - 0.95, 1.3, 1.35), look: b3(VX + 0.15, 1.05, 0.25), fov: 44 }, { t: 23.2, pos: b3(VX - 0.8, 1.25, 1.15), look: b3(VX + 0.05, 1.05, 0.2), fov: 42 }];
    case 13: return [{ t: 23.2, pos: d3(0.08, 0.24, -0.1), look: d3(0, 0.16, -2.6), fov: 56 }, { t: 24.75, pos: d3(0.06, 0.23, -0.25), look: d3(0, 0.15, -2.0), fov: 54 }];
    case 14: return [{ t: 24.75, pos: b3(-0.3, 1.5, -4.4), look: b3(-0.45, 1.6, -1.0), fov: 58 }, { t: 26.2, pos: b3(-0.35, 1.2, -3.8), look: b3(-0.4, 1.1, -1.0), fov: 52 }];
    case 15: return [{ t: 26.2, pos: b3(-0.55, 0.3, -1.0), look: b3(0.18, 0.22, -0.1), fov: 46 }, { t: 28.0, pos: b3(-0.65, 0.6, -1.55), look: b3(0.3, 0.42, -0.2), fov: 50 }, { t: 30.0, pos: b3(-0.75, 0.8, -1.9), look: b3(0.4, 0.5, -0.3), fov: 50 }];
    case 16: return [{ t: 30.0, pos: b3(0.15, 0.32, -1.85), look: b3(0.05, 0.2, -0.85), fov: 42 }, { t: 32.2, pos: b3(0.12, 0.3, -1.6), look: b3(0.05, 0.22, -0.85), fov: 40 }];
    case 17: return [{ t: 32.2, pos: b3(0.15, 0.95, -3.3), look: b3(0.12, 0.95, -0.9), fov: 46 }, { t: 36.45, pos: b3(0.15, 0.95, -3.0), look: b3(0.12, 1.0, -0.9), fov: 44 }];
    case 18: return [{ t: 36.45, pos: b3(1.95, 0.7, -2.85), look: b3(0.85, 0.42, -0.78), fov: 50 }, { t: 39.55, pos: b3(1.8, 0.65, -2.6), look: b3(0.85, 0.42, -0.78), fov: 48 }];
    case 19: return [{ t: 39.55, pos: b3(1.95, 0.68, -2.85), look: b3(0.85, 0.45, -0.8), fov: 50 }, { t: 41.25, pos: b3(1.85, 0.65, -2.65), look: b3(0.85, 0.45, -0.8), fov: 50 }];
    case 20: return [{ t: 41.25, pos: b3(0.25, 0.26, -1.75), look: b3(0.5, 0.2, -1.0), fov: 40 }, { t: 43.1, pos: b3(0.22, 0.27, -1.6), look: b3(0.5, 0.22, -1.0), fov: 38 }];
    case 21: return [{ t: 43.1, pos: b3(-0.6, 0.5, -2.6), look: b3(0.8, 0.4, -0.75), fov: 46 }, { t: 46.7, pos: b3(-1.1, 1.3, -3.6), look: b3(0.85, 0.95, -0.75), fov: 48 }];
    case 22: return [{ t: 46.7, pos: b3(1.55, 1.3, -2.9), look: b3(0.02, 1.0, -0.3), fov: 48 }, { t: 48.4, pos: b3(1.35, 1.25, -2.5), look: b3(0.02, 1.0, -0.3), fov: 46 }];
    case 23: return [{ t: 48.4, pos: b3(2.4, 1.3, 3.05), look: b3(0.1, 1.05, 0.4), fov: 52 }, { t: 49.4, pos: b3(2.25, 1.35, 2.9), look: b3(0.1, 1.1, 0.5), fov: 50 }];
    case 24: return [{ t: 49.4, pos: [0.2, 1.35, 6.0], look: [0.1, 0.7, 1.4], fov: 48 }, { t: 51.0, pos: [0.9, 1.5, 5.6], look: [0.3, 0.8, 1.2], fov: 48 }, { t: 53.05, pos: [0.6, 1.45, 5.2], look: [0.3, 0.9, 1.4], fov: 46 }];
    case 25: return [{ t: 53.05, pos: [0.45, 1.45, 4.5], look: [0.3, 1.0, 1.3], fov: 46 }, { t: 53.95, pos: [0.4, 1.5, 4.1], look: [0.3, 1.05, 1.3], fov: 46 }];
    default: return [{ t: 53.95, pos: [0.1, 1.45, 6.6], look: [0, 1.05, 2.3], fov: 46 }, { t: 56.6, pos: [0.1, 1.8, 10.4], look: [0, 1.0, 4.9], fov: 46 }, { t: 57.8, pos: [0.1, 8.5, 13.0], look: [0, 1.5, 5.0], fov: 46 }, { t: 60.0, pos: [0, 26, 30], look: [0, 3, -8], fov: 44 }];
  }
};
const KICKS = [T.alarme, T.tocou, T.porta, 25.18, 48.5, T.com2];
export const camAt = (f: number): Cam => {
  const t = f / FPS, s = shotAt(f), ks = KEYS(s.id);
  let i = 0;
  while (i < ks.length - 1 && t >= ks[i + 1].t) i++;
  const a = ks[i], b = ks[Math.min(i + 1, ks.length - 1)];
  const u = b.t > a.t ? (t - a.t) / (b.t - a.t) : 0;
  const w = ks.length > 2 ? sm(u) : lerp(u, sm(u), 0.6);
  const L = (x: V3, y: V3) => V(lerp(x[0], y[0], w), lerp(x[1], y[1], w), lerp(x[2], y[2], w));
  const amp = s.light === "duct" || [15, 16, 20].includes(s.id) ? 0.006 : 0.03;
  const kick = KICKS.reduce((acc, k) => { const d = t - k; return d >= 0 && d < 0.23 ? acc + (1 - d / 0.23) * amp * (Math.round(d * FPS) % 2 ? 1 : -1) : acc; }, 0);
  const pos = L(a.pos, b.pos); pos.x += kick; pos.y += kick * 0.5;
  return { pos, look: L(a.look, b.look), fov: lerp(a.fov, b.fov, w), roll: lerp(a.roll ?? 0, b.roll ?? 0, w) };
};
/** foco da lente por cena */
export const focusAt = (f: number, w: EncolheWorld): THREE.Vector3 => {
  const id = shotAt(f).id;
  const head = (c: Char) => c.head.getWorldPosition(V(0, 0, 0));
  switch (id) {
    case 2: return V(0.6, 0.7, 17.25);
    case 3: case 16: case 20: case 13: return head(w.leo);
    case 4: case 9: case 10: return head(w.bruno);
    case 5: return LEO_Y.clone().add(V(0, 0.5, -0.5));
    case 6: return V(0, 2, -9);
    case 7: return B_(-2.2, 2.5, 0.1);
    case 8: return B_(0, 1.1, 0);
    case 11: case 12: return B_(VX, 1.1, 0.2);
    case 14: return B_(-0.4, 1.0, -1.0);
    case 15: return w.leo.root.position.clone().add(V(0, 0.2, 0));
    case 17: return B_(0.12, 0.9, -0.95);
    case 18: case 19: case 21: return B_(0.85, 0.5, -0.75);
    case 22: return B_(0.05, 1.0, -0.4);
    case 23: return B_(0.1, 1.1, 0.8);
    case 24: case 25: return V(0.3, 0.8, 1.5);
    default: return w.bruno.root.position.clone().add(V(0.3, 1.2, 0));
  }
};
/** tamanho do desfoque (px a 1080) por cena. Regra da skill: desfoque LEVE, o fundo sempre legível.
 *  0 no gancho e nos planos abertos, 3 nos planos médios, no máximo 5 nos closes. */
export const lensAt = (f: number) => {
  const id = shotAt(f).id;
  if (f / FPS < 12 || [1, 6, 7, 24, 25, 26].includes(id)) return id === 3 || id === 4 ? 2 : 0;
  if (id === 15 || id === 16 || id === 20) return 5;
  return 3;
};
