// "Nessa cidade, tudo que você sonha vira realidade por 24 horas" — short de 60 s em 3D (v3: o Caio e a menina dos sonhos).
// v3 (regras atuais): 60 s, gancho com o rosto do Caio + título, cenas novas (espelho, meio da rua, a noite sem dormir,
// os dois sonhando juntos). As cenas antigas continuam no tempo da coreografia v2 (T abaixo); as novas moram em
// 100-135 s de coreografia; warp.ts leva o tempo real da voz nova pra coreografia.
// Três lugares num mundo só: a praça com a torre do relógio na origem (começo e final), a rua do Caio em x = 1000
// (a casa dele de um lado, a menina do outro lado da rua) e o quarto do Caio em x = 2000. Tempos de voz/words.json.
import * as THREE from "three";
import { Char, toon, GRADMAP } from "./chars";
import { NOINK } from "../pisa/ink";

export const FPS = 30;
export const TOTAL = 60 * FPS;

// palavras (s) — voz/words.json
export const T = {
  realidade: 2.339, mas: 3.118, horas: 4.464,
  noite: 5.352, caio: 6.189, sonhou: 6.339, menina: 6.937, sonhos: 7.534,
  abriu: 9.032, porta: 9.442, manha: 9.852, la: 10.208, ela: 10.754, rua: 11.93,
  dia: 13.377, coragem: 14.252, oi: 14.981,
  sol: 16.275, embora: 17.191, caio2: 17.894, triste: 18.352,
  vinte: 19.049, horas2: 19.839, ela2: 20.25, sumir: 20.725,
  seguinte: 22.313, abriu2: 23.089, porta2: 23.505, devagar: 23.782,
  continuava: 25.199, la2: 25.756,
  atravessou: 27.092, rua2: 27.947, disse: 28.289, eu: 28.733, sonhei: 28.904, voce: 29.417,
  entendeu: 31.486,
  duas: 33.013, mesmo: 33.95, sonho: 34.263, dura: 34.981, sempre: 35.45,
};
export type Light = "day" | "golden" | "night" | "cycle" | "dusk" | "room";
export type Shot = { id: number; a: number; b: number; light: Light };
const S = (id: number, a: number, b: number, light: Light): Shot => ({ id, a: Math.round(a * FPS), b: Math.round(b * FPS), light });
export const SHOTS: Shot[] = [
  S(1, 0, 3.05, "day"),          // a cidade
  S(2, 3.05, 5.25, "cycle"),     // o relógio gira 24 horas
  S(3, 5.25, 8.5, "night"),      // o Caio dormindo, sonhando com a menina
  S(4, 8.5, 10.2, "day"),        // a porta abre de manhã
  S(5, 10.2, 11.45, "day"),      // lá estava ela, do outro lado da rua
  S(6, 11.45, 12.55, "day"),     // o Caio apaixonado
  S(7, 12.55, 15.55, "day"),     // o dia inteiro criando coragem (o sol passa depressa)
  S(8, 15.55, 17.7, "golden"),   // o sol indo embora
  S(9, 17.7, 18.95, "golden"),   // o Caio triste
  S(10, 18.95, 20.15, "dusk"),   // o relógio: vinte e quatro horas
  S(11, 20.15, 21.95, "dusk"),   // ela ia sumir
  S(12, 21.95, 24.65, "day"),    // no dia seguinte a porta abre devagar
  S(13, 24.65, 25.85, "day"),    // e ela continuava lá
  S(14, 25.85, 26.55, "day"),    // o Caio sai pulando
  S(15, 26.55, 28.25, "day"),    // ela atravessa a rua
  S(16, 28.25, 30.35, "day"),    // "eu sonhei com você"
  S(17, 30.35, 32.6, "day"),     // o Caio entende
  S(18, 32.6, 34.95, "day"),     // os dois sonhos viram um só
  S(19, 34.95, 40.01, "day"),    // pra sempre: os dois na praça, a câmera sobe
  // cenas novas da v3 (tempo de coreografia separado)
  S(20, 100, 101.5, "room"),     // ensaiou no espelho (a câmera é o espelho)
  S(21, 110, 114.2, "day"),      // chegou até o meio da rua, e voltou correndo
  S(22, 120, 124.4, "night"),    // nem dormiu: olhando o despertador a noite inteira
  S(23, 130, 133.2, "night"),    // e agora os dois sonham juntos, toda noite
];
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const FLASHES = [5.25, 8.5, 21.95].map((x) => Math.round(x * FPS));

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const sm = (x: number) => { const u = clamp01(x); return u * u * u * (u * (6 * u - 15) + 10); };
const eo = (x: number) => 1 - (1 - clamp01(x)) ** 3;
const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const hash = (i: number) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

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

// janelas: material sem luz compartilhado (acende à noite)
const windowTex = canvasTex(128, 176, (g) => {
  g.fillStyle = "#f3efe4"; g.fillRect(0, 0, 128, 176);
  g.fillStyle = "#4d6f9a"; g.fillRect(12, 12, 104, 152);
  g.fillStyle = "#6f92bd"; g.fillRect(12, 12, 104, 56);
  g.fillStyle = "#f3efe4"; g.fillRect(60, 12, 8, 152); g.fillRect(12, 84, 104, 8);
  g.fillStyle = "#e8d6b0"; g.beginPath(); g.moveTo(12, 12); g.lineTo(44, 12); g.quadraticCurveTo(30, 90, 12, 120); g.fill();
  g.beginPath(); g.moveTo(116, 12); g.lineTo(84, 12); g.quadraticCurveTo(98, 90, 116, 120); g.fill();
  g.strokeStyle = "#1a1418"; g.lineWidth = 6; g.strokeRect(3, 3, 122, 170);
});
const winMat = new THREE.MeshBasicMaterial({ map: windowTex });
const lampMat = new THREE.MeshBasicMaterial({ color: "#fff1c8" });
const darkWin = new THREE.MeshBasicMaterial({ color: "#231a2a" });

// ------------------------------------------------------------------ casa (frente em +z local)
const ROOFS = ["#c0583a", "#b4503c", "#a5473a", "#c86a3f", "#8f4a3a"];
const shutterCols = ["#2f7f8a", "#3f6fb5", "#2f8a5a", "#a8452f", "#6a4a8a"];
const house = (w: number, h: number, d: number, col: string, i: number, opts: { roof?: boolean; balconyCol?: number; openDoor?: boolean } = {}) => {
  const g = new THREE.Group(); g.name = "casa";
  if (opts.openDoor) {
    // vão de porta de verdade (1,1 x 2,1 m, 1,2 m de fundo), forrado de escuro, com a porta abrindo pra dentro dele
    const CD = 1.2, DW = 1.1, DH = 2.1, sw = (w - DW) / 2, pc = toon(shade(col, 0.78));
    g.add(mesh(box(w, h, d - CD), toon(col), V(0, h / 2, -CD / 2)));
    g.add(mesh(box(w + 0.08, 0.7, d - CD + 0.04), pc, V(0, 0.35, -CD / 2 - 0.02)));
    for (const sd of [-1, 1]) {
      g.add(mesh(box(sw, h, CD), toon(col), V(sd * (DW / 2 + sw / 2), h / 2, d / 2 - CD / 2)));
      g.add(mesh(box(sw + 0.04, 0.7, CD + 0.04), pc, V(sd * (DW / 2 + sw / 2 + 0.02), 0.35, d / 2 - CD / 2 + 0.02)));
    }
    g.add(mesh(box(DW, h - DH, CD), toon(col), V(0, DH + (h - DH) / 2, d / 2 - CD / 2)));
    g.add(mesh(box(DW - 0.02, DH - 0.01, CD - 0.02), new THREE.MeshBasicMaterial({ color: "#231a2a", side: THREE.BackSide }), V(0, DH / 2, d / 2 - CD / 2 - 0.01), { cast: false }));
    g.add(mesh(box(DW - 0.02, STEP_H, CD - 0.02), darkWin, V(0, STEP_H / 2, d / 2 - CD / 2 - 0.01), { cast: false }));
  } else {
    g.add(mesh(box(w, h, d), toon(col), V(0, h / 2, 0)));
    g.add(mesh(box(w + 0.08, 0.7, d + 0.08), toon(shade(col, 0.78)), V(0, 0.35, 0)));
  }
  g.add(mesh(box(w + 0.3, 0.28, d + 0.3), toon(shade(col, 0.85)), V(0, h - 0.14, 0)));
  if (opts.roof !== false) {
    const rh = Math.min(2.6, w * 0.32);
    const sh = new THREE.Shape([new THREE.Vector2(-w / 2 - 0.35, 0), new THREE.Vector2(w / 2 + 0.35, 0), new THREE.Vector2(0, rh)]);
    const geo = new THREE.ExtrudeGeometry(sh, { depth: d + 0.5, bevelEnabled: false }); geo.translate(0, 0, -(d + 0.5) / 2);
    g.add(mesh(geo, toon(ROOFS[i % ROOFS.length]), V(0, h, 0)));
    if (i % 2 === 0) g.add(mesh(box(0.6, 1.4, 0.6), toon(shade(col, 0.7)), V(w * 0.25, h + rh * 0.5, -d * 0.15)));
  }
  const floors = Math.max(1, Math.round(h / 3.2));
  const n = Math.max(1, Math.floor(w / 2.4));
  const scol = shutterCols[i % shutterCols.length];
  for (let k = 0; k < floors; k++) for (let c = 0; c < n; c++) {
    const x = -w / 2 + (w * (c + 0.5)) / n, y = 1.7 + k * 3.1;
    if (k === 0 && c === Math.floor(n / 2)) {
      if (!opts.openDoor) g.add(mesh(box(1.1, 2.1, 0.1), toon("#5a3424"), V(x, 1.05, d / 2 + 0.03)));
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
function shade(hex: string, k: number) { const c = new THREE.Color(hex); c.multiplyScalar(k); return "#" + c.getHexString(); }
const HOUSE_COLS = ["#e9c48a", "#e28a6a", "#f1dcb0", "#d9a75a", "#c97a5a", "#efd28a", "#b8c88a", "#e7b0a0", "#9fc0d0"];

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
  g.add(mesh(new THREE.SphereGeometry(0.26, 14, 10), lampMat, V(0, 3.55, 0), { cast: false }));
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
const fountain = () => {
  const g = new THREE.Group();
  const stone = toon("#d8cbb0");
  g.add(mesh(new THREE.CylinderGeometry(2.3, 2.4, 0.6, 32), stone, V(0, 0.3, 0)));
  g.add(mesh(new THREE.CylinderGeometry(2.05, 2.05, 0.05, 32), toon("#6fb7e0"), V(0, 0.55, 0), { cast: false }));
  g.add(mesh(new THREE.CylinderGeometry(0.25, 0.35, 1.6, 12), stone, V(0, 1.2, 0)));
  g.add(mesh(new THREE.CylinderGeometry(0.9, 0.4, 0.35, 20), stone, V(0, 2.0, 0)));
  g.add(mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.04, 20), toon("#6fb7e0"), V(0, 2.16, 0), { cast: false }));
  g.add(mesh(new THREE.SphereGeometry(0.22, 12, 10), toon("#9fd3f0"), V(0, 2.4, 0)));
  return g;
};
const rocker = () => {
  const g = new THREE.Group();
  const w = toon("#8a5a34");
  g.add(mesh(box(0.66, 0.08, 0.6), w, V(0, 0.48, 0)));
  g.add(mesh(box(0.66, 0.9, 0.08), w, V(0, 0.95, -0.3)));
  g.add(mesh(box(0.7, 0.12, 0.12), w, V(0, 1.42, -0.3)));
  for (const x of [-0.3, 0.3]) {
    const r = mesh(new THREE.TorusGeometry(0.9, 0.035, 6, 24, 1.0), w, V(x, 0.95, 0)); r.rotation.set(0, Math.PI / 2, -Math.PI / 2 - 0.5); g.add(r);
    g.add(mesh(box(0.05, 0.45, 0.05), w, V(x, 0.25, 0.22)), mesh(box(0.05, 0.45, 0.05), w, V(x, 0.25, -0.25)));
    g.add(mesh(box(0.05, 0.05, 0.6), w, V(x, 0.72, 0)));
  }
  return g;
};
// sorvete
const SCOOP = new THREE.SphereGeometry(0.17, 18, 14);
const jiloMat = toon("#8dbb3a");
const coneMesh = () => {
  const g = new THREE.Group();
  const c = mesh(new THREE.ConeGeometry(0.12, 0.34, 16), toon("#d9a35a"), V(0, -0.1, 0)); c.rotation.x = Math.PI; g.add(c);
  return g;
};
const baguette = () => { const m = mesh(new THREE.CapsuleGeometry(0.07, 0.5, 4, 10), toon("#d9973f"), V(0, 0, 0)); m.rotation.z = Math.PI / 2; const g = new THREE.Group(); g.add(m); return g; };
const basket = () => {
  const g = new THREE.Group();
  const b = mesh(new THREE.CylinderGeometry(0.26, 0.2, 0.22, 16, 1, true), toon("#b07a3c"), V(0, -0.22, 0)); (b.material as THREE.Material).side = THREE.DoubleSide; g.add(b);
  g.add(mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.02, 16), toon("#8a5a2a"), V(0, -0.32, 0)));
  for (let i = 0; i < 4; i++) { const bg = baguette(); bg.position.set(-0.1 + i * 0.07, -0.08, (i % 2) * 0.08 - 0.04); bg.rotation.set(0.3, 0, 1.2 + i * 0.12); g.add(bg); }
  const h = mesh(new THREE.TorusGeometry(0.22, 0.02, 6, 16, Math.PI), toon("#8a5a2a"), V(0, -0.12, 0)); g.add(h);
  return g;
};

// ------------------------------------------------------------------ céu
const SKY: Record<"day" | "golden" | "night", [string, string]> = { day: ["#3e7fd2", "#b8d0ec"], golden: ["#6a4f8c", "#ffc47c"], night: ["#070d26", "#2a3470"] };
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, stars: { value: 0 } },
  vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);} ",
  fragmentShader: `uniform vec3 top; uniform vec3 hor; uniform float stars; varying vec3 vP;
  float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,45.164)))*43758.5453); }
  void main(){ float u = clamp(vP.y*1.6,0.0,1.0); vec3 c = mix(hor, top, pow(u,0.7));
    vec3 q = floor(vP*260.0); float s = step(0.9965, h(q)) * smoothstep(0.05,0.3,vP.y) * stars;
    c += vec3(1.0,0.95,0.8)*s*1.4; gl_FragColor = vec4(c,1.0);} `,
});

type Pal = { top: THREE.Color; hor: THREE.Color; hemiS: THREE.Color; hemiG: THREE.Color; hemiI: number; sun: THREE.Color; sunI: number; dir: THREE.Vector3; fogN: number; fogF: number; win: THREE.Color; lamp: THREE.Color; stars: number; clock: THREE.Color; night: number };
const PAL: Record<"day" | "golden" | "night", Pal> = {
  day: { top: new THREE.Color(SKY.day[0]), hor: new THREE.Color(SKY.day[1]), hemiS: new THREE.Color("#dcecff"), hemiG: new THREE.Color("#b49a78"), hemiI: 1.05, sun: new THREE.Color("#fff3e0"), sunI: 2.3, dir: V(0.45, 0.8, 0.4).normalize(), fogN: 50, fogF: 300, win: new THREE.Color(0.86, 0.88, 0.95), lamp: new THREE.Color(1, 0.96, 0.85), stars: 0, clock: new THREE.Color(1, 1, 1), night: 0 },
  golden: { top: new THREE.Color(SKY.golden[0]), hor: new THREE.Color(SKY.golden[1]), hemiS: new THREE.Color("#ffd9b0"), hemiG: new THREE.Color("#7a5a7a"), hemiI: 0.85, sun: new THREE.Color("#ffb36b"), sunI: 3.0, dir: V(-0.3, 0.32, -0.9).normalize(), fogN: 60, fogF: 420, win: new THREE.Color(1.25, 1.0, 0.7), lamp: new THREE.Color(1.6, 1.3, 0.8), stars: 0, clock: new THREE.Color(1.1, 1.0, 0.85), night: 0.15 },
  night: { top: new THREE.Color(SKY.night[0]), hor: new THREE.Color(SKY.night[1]), hemiS: new THREE.Color("#7f9cff"), hemiG: new THREE.Color("#2a2340"), hemiI: 0.62, sun: new THREE.Color("#a9bcff"), sunI: 1.15, dir: V(-0.45, 0.7, 0.55).normalize(), fogN: 30, fogF: 230, win: new THREE.Color(2.4, 1.7, 0.75), lamp: new THREE.Color(3.2, 2.5, 1.3), stars: 1, clock: new THREE.Color(1.9, 1.75, 1.3), night: 1 },
};
const mixPal = (a: Pal, b: Pal, k: number): Pal => {
  const C = (x: THREE.Color, y: THREE.Color) => x.clone().lerp(y, k);
  return { top: C(a.top, b.top), hor: C(a.hor, b.hor), hemiS: C(a.hemiS, b.hemiS), hemiG: C(a.hemiG, b.hemiG), hemiI: lerp(a.hemiI, b.hemiI, k), sun: C(a.sun, b.sun), sunI: lerp(a.sunI, b.sunI, k),
    dir: a.dir.clone().lerp(b.dir, k).normalize(), fogN: lerp(a.fogN, b.fogN, k), fogF: lerp(a.fogF, b.fogF, k), win: C(a.win, b.win), lamp: C(a.lamp, b.lamp), stars: lerp(a.stars, b.stars, k), clock: C(a.clock, b.clock), night: lerp(a.night, b.night, k) };
};

// ------------------------------------------------------------------ lugares
export const TOWER = V(0, 0, -14);
const CLOCK = V(0, 13.5, -11.0);
const BENCH = V(6, 0, 5);
const CHAIR = V(-2.1, 0, -10.4);
const BALC = V(16.55, 4.25, -4.5);
const DINO_WIN = V(-15.7, 8.5, -6);
const X0 = 1000, X1 = 2000;
const R_ = (x: number, y: number, z: number) => V(X0 + x, y, z);   // rua do Caio
const Q_ = (x: number, y: number, z: number) => V(X1 + x, y, z);   // quarto do Caio
const FAC = 7;                     // fachadas da rua em z = ±7
const STEP_H = 0.36;               // degrau da porta do Caio
const CAIO_OUT = R_(0, 0, -4.9);   // onde o Caio para na calçada
const GIRL = R_(1.2, 0, 4.3);      // a menina do outro lado da rua
const BENCH2 = R_(3.4, 0, 4.25);
const STREET_TREES: [number, number, number][] = [[5.4, -6.1, 0.8], [-6.8, 6.1, 0.85], [13, 6.1, 0.8], [-13, -6.1, 0.85]];
const LAMP_H = R_(-1.7, 0, -4.15); // a coluna de cartazes onde o Caio se esconde
// a menina atravessando a rua (a faixa de pedestre fica em x = 1)
const girlCross = (t: number) => { const u = clamp01((t - 25.95) / 2.2); const w = (u + sm(u)) / 2; return R_(lerp(1.2, 0.85, w), 0, lerp(4.3, -3.75, w)); };

// ------------------------------------------------------------------ bolha de sonho, coração, livro
const bubTex = canvasTex(256, 256, (g) => {
  const gr = g.createRadialGradient(128, 128, 50, 128, 128, 116);
  gr.addColorStop(0, "rgba(255,240,252,0.08)"); gr.addColorStop(1, "rgba(214,196,255,0.45)");
  g.fillStyle = gr; g.beginPath(); g.arc(128, 128, 116, 0, Math.PI * 2); g.fill();
  g.strokeStyle = "#5a4a7a"; g.lineWidth = 7; g.stroke();
  g.fillStyle = "rgba(255,255,255,.95)"; g.beginPath(); g.ellipse(82, 74, 24, 13, -0.6, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(58, 104, 7, 0, Math.PI * 2); g.fill();
});
const heartTex = canvasTex(128, 128, (g) => {
  g.fillStyle = "#ff4f6e"; g.strokeStyle = "#241726"; g.lineWidth = 7; g.lineJoin = "round";
  g.beginPath(); g.moveTo(64, 110); g.bezierCurveTo(8, 72, 12, 20, 44, 20); g.bezierCurveTo(56, 20, 62, 28, 64, 40);
  g.bezierCurveTo(66, 28, 72, 20, 84, 20); g.bezierCurveTo(116, 20, 120, 72, 64, 110); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = "rgba(255,255,255,.85)"; g.beginPath(); g.ellipse(42, 44, 9, 6, -0.6, 0, Math.PI * 2); g.fill();
});
const book = () => {
  const g = new THREE.Group();
  g.add(mesh(box(0.26, 0.34, 0.05), toon("#c8323f"), V(0, -0.1, 0.03)));
  g.add(mesh(box(0.24, 0.32, 0.056), toon("#fbfaf6"), V(0.012, -0.1, 0.03)));
  return g;
};
/** torre do relógio de enfeite (lá no fim da rua do Caio) */
const towerLite = (R: THREE.Group, at: THREE.Vector3, faceMat: THREE.Material) => {
  const stone = toon("#efdcb4"), stoneD = toon("#d6be8e");
  const A = (m: THREE.Mesh) => { m.position.add(at); R.add(m); return m; };
  A(mesh(box(5.6, 1.0, 5.6), stoneD, V(0, 0.5, 0))); A(mesh(box(5, 11.5, 5), stone, V(0, 6.25, 0)));
  A(mesh(box(5.8, 4.2, 5.8), toon("#f4e6c4"), V(0, 13.6, 0))); A(mesh(box(6.2, 0.4, 6.2), stoneD, V(0, 15.75, 0)));
  A(mesh(box(6.1, 0.35, 6.1), stoneD, V(0, 11.55, 0)));
  const roof = A(mesh(new THREE.ConeGeometry(4.6, 4.8, 4), toon("#3f6fb5"), V(0, 18.3, 0))); roof.rotation.y = Math.PI / 4;
  const f = A(mesh(new THREE.CircleGeometry(1.75, 48), faceMat, V(2.92, 13.5, 0), { cast: false })); f.rotation.y = Math.PI / 2;
};

/** bolha de pensamento com bonecos miniatura dentro (sempre virada pra câmera) */
class Dream {
  g = new THREE.Group(); ring: THREE.Sprite; trail: THREE.Sprite[] = []; minis: Char[];
  constructor(R: THREE.Group, minis: Char[]) {
    this.ring = sprite(bubTex, 1); this.ring.renderOrder = 6; this.g.add(this.ring);
    this.minis = minis; minis.forEach((m) => { m.noInk(); this.g.add(m.root); });
    for (let i = 0; i < 3; i++) { const s = sprite(bubTex, 0.2); s.renderOrder = 6; this.trail.push(s); R.add(s); }
    R.add(this.g);
  }
  hide() { this.g.visible = false; this.trail.forEach((s) => (s.visible = false)); }
  /** c: centro, r: raio, from: de onde sai o rastro de bolinhas (cabeça), tk: 0..1 quanto do rastro aparece */
  show(c: THREE.Vector3, r: number, cam: THREE.Camera, from: THREE.Vector3 | null, tk = 1) {
    this.g.visible = r > 0.005; this.g.position.copy(c); this.g.quaternion.copy(cam.quaternion);
    this.ring.scale.setScalar(Math.max(0.001, 2.1 * r));
    const n = this.minis.length;
    this.minis.forEach((m, i) => {
      const s = (n === 1 ? 0.56 : 0.44) * r;
      m.root.scale.setScalar(Math.max(0.001, s));
      m.root.position.set(n === 1 ? 0 : (i ? 1 : -1) * 0.25 * r, (n === 1 ? -0.5 : -0.4) * r, 0);
      m.root.rotation.set(0, n === 1 ? 0 : (i ? -0.35 : 0.35), 0);
    });
    this.trail.forEach((s, i) => {
      s.visible = !!from && tk > (i + 0.5) / 3.5 && r > 0.01;
      if (!from) return;
      const end = c.clone().addScaledVector(from.clone().sub(c).normalize(), r * 0.95);
      s.position.copy(from).lerp(end, (i + 0.6) / 3.6);
      s.scale.setScalar((0.1 + 0.07 * i) * Math.min(1, r / 0.45) * 1.6);
    });
  }
}

export class CidadeWorld {
  root = new THREE.Group();
  sky: THREE.Mesh; moon: THREE.Mesh; sunDisk: THREE.Mesh;
  hemi = new THREE.HemisphereLight("#dcecff", "#b49a78", 1.0);
  sun = new THREE.DirectionalLight("#fff3e0", 2.6);
  fog = new THREE.Fog("#bcd6f0", 40, 260);
  lampLight = new THREE.PointLight("#ffc070", 0, 14, 1.6);
  roomLight = new THREE.PointLight("#ffb466", 0, 7, 1.4);
  hourHand = new THREE.Group(); minHand = new THREE.Group(); clockFace: THREE.MeshBasicMaterial;
  bench: THREE.Group; chair: THREE.Group; balcony: THREE.Group; door = new THREE.Group(); bookG: THREE.Group;
  caio: Char; girl: Char; miniGirl: Char; miniCaio: Char; miniGirl2: Char; miniCaio2: Char; walkers: Char[] = [];
  dreamC: Dream; dreamG: Dream; dreamM: Dream;
  bubbles: THREE.Sprite[] = []; sparks: THREE.Sprite[] = []; zz: THREE.Sprite[] = []; hearts: THREE.Sprite[] = [];
  mirrorFrame!: THREE.Mesh; rays!: THREE.Mesh; alarmMin = new THREE.Group(); alarmHour = new THREE.Group();

  constructor() {
    const R = this.root;
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(700, 32, 16), skyMat);
    this.sky.layers.set(NOINK); this.sky.frustumCulled = false;
    R.add(this.sky, this.hemi, this.sun, this.sun.target, this.lampLight);
    this.lampLight.position.set(-3.3, 3.3, -9.6);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.04;
    this.moon = new THREE.Mesh(new THREE.SphereGeometry(14, 24, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.7, 1.65, 1.4), fog: false }));
    this.moon.layers.set(NOINK); R.add(this.moon);
    this.sunDisk = new THREE.Mesh(new THREE.SphereGeometry(16, 24, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.3, 1.4), fog: false }));
    this.sunDisk.layers.set(NOINK); R.add(this.sunDisk);

    // chão: rua de pedra + praça
    const cobble = canvasTex(512, 512, (g) => {
      g.fillStyle = "#b9ab95"; g.fillRect(0, 0, 512, 512);
      for (let y = 0; y < 512; y += 32) for (let x = (y / 32) % 2 ? -16 : 0; x < 512; x += 32) {
        g.fillStyle = ["#c4b69f", "#b0a089", "#bfb09a", "#a99a84"][(x * 7 + y * 3) % 4 === 0 ? 1 : ((x + y) / 32) % 4];
        g.fillRect(x + 2, y + 2, 28, 28);
      }
    }, [60, 60]);
    R.add(mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), toonMap(cobble), V(0, 0, 0), { cast: false }));
    const plaza = canvasTex(1024, 1024, (g) => {
      g.fillStyle = "#e6d6b8"; g.fillRect(0, 0, 1024, 1024);
      g.strokeStyle = "rgba(120,95,70,.35)"; g.lineWidth = 4;
      for (let r = 40; r < 512; r += 40) { g.beginPath(); g.arc(512, 512, r, 0, Math.PI * 2); g.stroke(); }
      for (let a = 0; a < 48; a++) { g.beginPath(); g.moveTo(512, 512); g.lineTo(512 + Math.cos((a / 48) * Math.PI * 2) * 512, 512 + Math.sin((a / 48) * Math.PI * 2) * 512); g.stroke(); }
      g.fillStyle = "#c97a5a"; g.beginPath(); g.arc(512, 512, 60, 0, Math.PI * 2); g.fill();
    });
    const pl = mesh(new THREE.CircleGeometry(15.5, 64).rotateX(-Math.PI / 2), toonMap(plaza), V(0, 0.015, -2), { cast: false }); R.add(pl);
    // canteiros de grama nas bordas
    for (const [x, z] of [[-12, 10], [12, 10], [-12.5, -12], [12.5, -12]]) R.add(mesh(new THREE.CylinderGeometry(2.4, 2.4, 0.25, 24), toon("#6fb24a"), V(x, 0.12, z)));

    // ---- torre do relógio
    const T0 = TOWER;
    const stone = toon("#efdcb4"), stoneD = toon("#d6be8e");
    R.add(mesh(box(5.6, 1.0, 5.6), stoneD, V(T0.x, 0.5, T0.z)));
    R.add(mesh(box(5, 11.5, 5), stone, V(T0.x, 6.25, T0.z)));
    for (const y of [4.2, 8.2]) R.add(mesh(box(5.2, 0.25, 5.2), stoneD, V(T0.x, y, T0.z)));
    R.add(mesh(box(5.8, 4.2, 5.8), toon("#f4e6c4"), V(T0.x, 13.6, T0.z)));
    R.add(mesh(box(6.1, 0.35, 6.1), stoneD, V(T0.x, 11.55, T0.z)));
    R.add(mesh(box(6.2, 0.4, 6.2), stoneD, V(T0.x, 15.75, T0.z)));
    const roof = mesh(new THREE.ConeGeometry(4.6, 4.8, 4), toon("#3f6fb5"), V(T0.x, 18.3, T0.z)); roof.rotation.y = Math.PI / 4; R.add(roof);
    R.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.6, 6), toon("#2a2f3a"), V(T0.x, 21.4, T0.z)));
    R.add(mesh(new THREE.SphereGeometry(0.22, 10, 8), toon("#f2c14e"), V(T0.x, 21.5, T0.z)));
    // janelinhas da torre
    for (const y of [6.2, 9.8]) R.add(mesh(new THREE.PlaneGeometry(0.9, 1.5), darkWin, V(T0.x, y, T0.z + 2.52), { cast: false }));
    // porta da relojoaria + placa com relógio desenhado
    R.add(mesh(box(1.5, 2.5, 0.2), toon("#6a3a24"), V(T0.x - 0.0, 1.25, T0.z + 2.55)));
    R.add(mesh(box(1.9, 0.25, 0.4), stoneD, V(T0.x, 2.62, T0.z + 2.6)));
    const awn = mesh(box(3.6, 0.12, 1.4), toon("#c8323f"), V(T0.x - 0.8, 3.0, T0.z + 3.2)); awn.rotation.x = 0.25; R.add(awn);
    const clockSign = canvasTex(256, 256, (g) => {
      g.fillStyle = "#f2c14e"; g.beginPath(); g.arc(128, 128, 120, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#fffaf0"; g.beginPath(); g.arc(128, 128, 96, 0, Math.PI * 2); g.fill();
      g.strokeStyle = "#241726"; g.lineWidth = 14; g.lineCap = "round"; g.beginPath(); g.moveTo(128, 128); g.lineTo(128, 60); g.moveTo(128, 128); g.lineTo(178, 150); g.stroke();
    });
    const cs = mesh(new THREE.CircleGeometry(0.42, 24), new THREE.MeshBasicMaterial({ map: clockSign, transparent: true }), V(T0.x + 1.25, 2.3, T0.z + 2.53), { cast: false, noink: true }); R.add(cs);
    // mostrador do relógio
    const faceTexC = canvasTex(512, 512, (g) => {
      g.fillStyle = "#2a2f3a"; g.beginPath(); g.arc(256, 256, 254, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#f2c14e"; g.beginPath(); g.arc(256, 256, 236, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#fffaf0"; g.beginPath(); g.arc(256, 256, 212, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#2a2f3a";
      for (let i = 0; i < 60; i++) { const a = (i / 60) * Math.PI * 2, big = i % 5 === 0; g.save(); g.translate(256, 256); g.rotate(a); g.fillRect(-(big ? 7 : 2.5), -200, big ? 14 : 5, big ? 34 : 14); g.restore(); }
    });
    this.clockFace = new THREE.MeshBasicMaterial({ map: faceTexC });
    R.add(mesh(new THREE.CircleGeometry(1.75, 48), this.clockFace, V(CLOCK.x, CLOCK.y, CLOCK.z), { cast: false }));
    const handMat = toon("#241726");
    const hh = mesh(box(0.2, 1.0, 0.06), handMat, V(0, 0.42, 0)); this.hourHand.add(hh);
    const mh = mesh(box(0.13, 1.45, 0.06), handMat, V(0, 0.62, 0)); this.minHand.add(mh);
    this.hourHand.position.copy(CLOCK).add(V(0, 0, 0.04)); this.minHand.position.copy(CLOCK).add(V(0, 0, 0.1));
    R.add(this.hourHand, this.minHand, mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.12, 16).rotateX(Math.PI / 2), toon("#f2c14e"), CLOCK.clone().add(V(0, 0, 0.14))));
    // relógio menor nas laterais (só o disco)
    for (const s of [-1, 1]) { const m = mesh(new THREE.CircleGeometry(1.75, 48), this.clockFace, V(T0.x + s * 2.92, CLOCK.y, T0.z), { cast: false }); m.rotation.y = s * Math.PI / 2; R.add(m); }

    // ---- casas
    let hi = 0;
    const put = (g: THREE.Group, x: number, z: number, ry: number) => { g.position.set(x, 0, z); g.rotation.y = ry; R.add(g); };
    // fileira de trás (frente pra +z)
    for (let x = -36; x < 36;) { const w = 6 + (hi % 3) * 1.2, h = [7, 8.4, 9.8, 7.6][hi % 4]; put(house(w, h, 8, HOUSE_COLS[hi % HOUSE_COLS.length], hi), x + w / 2, -23, 0); x += w + 0.15; hi++; }
    // fileira da direita (frente pra -x), fachada em x = 17
    for (let z = -17; z < 16;) { const w = 6 + (hi % 3) * 1.1, h = [8.4, 7, 9.8, 7.6][hi % 4]; put(house(w, h, 8, HOUSE_COLS[hi % HOUSE_COLS.length], hi), 21, z + w / 2, -Math.PI / 2); z += w + 0.15; hi++; }
    // fileira da esquerda (frente pra +x), fachada em x = -17, com o prédio da dona Cida
    const predio = house(10, 13.5, 10, "#f0b76a", 3, { roof: false });
    predio.add(mesh(box(10.4, 0.5, 10.4), toon("#c98a4a"), V(0, 13.6, 0)));
    put(predio, -22, -6, Math.PI / 2);
    for (const [z0, z1] of [[-19, -11.2], [-0.8, 16]] as [number, number][]) for (let z = z0; z < z1;) { const w = Math.min(6 + (hi % 3) * 1.1, z1 - z); if (w < 3) break; const h = [7.6, 9.8, 7, 8.4][hi % 4]; put(house(w, h, 8, HOUSE_COLS[hi % HOUSE_COLS.length], hi), -21, z + w / 2, Math.PI / 2); z += w + 0.15; hi++; }
    // janela aberta do dino no prédio (3º andar) + varal
    R.add(mesh(new THREE.PlaneGeometry(2.0, 2.1), darkWin, V(-16.96, DINO_WIN.y - 0.5, DINO_WIN.z), { cast: false }).rotateY(Math.PI / 2));
    // casas da frente (cantos) e fundo distante
    for (const [x, z, ry, i] of [[-26, 22, Math.PI, 0], [-18, 23, Math.PI, 1], [18, 23, Math.PI, 2], [26, 22, Math.PI, 3]] as [number, number, number, number][]) put(house(7, 8, 8, HOUSE_COLS[(i + 4) % 9], i + 7), x, z, ry);
    for (let i = 0; i < 16; i++) { const g = house(8, 10 + (i % 3) * 3, 8, HOUSE_COLS[(i * 5) % 9], i + 20); put(g, -60 + i * 8.5, -42 - (i % 2) * 6, 0); }
    // sacada do vizinho do pão
    this.balcony = new THREE.Group();
    this.balcony.add(mesh(box(0.9, 0.14, 2.0), toon("#d6c6a8"), V(0, 0, 0)));
    for (let k = 0; k < 6; k++) this.balcony.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.8, 6), toon("#2a2f3a"), V(-0.42, 0.4, -0.95 + k * 0.38)));
    this.balcony.add(mesh(box(0.06, 0.06, 2.0), toon("#2a2f3a"), V(-0.42, 0.8, 0)));
    this.balcony.position.set(BALC.x, BALC.y - 0.07, BALC.z); R.add(this.balcony);
    R.add(mesh(new THREE.PlaneGeometry(1.1, 2.0), darkWin, V(16.97, BALC.y + 1.0, BALC.z), { cast: false }).rotateY(-Math.PI / 2));

    // praça: fonte, árvores, postes, bancos
    const fo = fountain(); fo.position.set(-7, 0, -2); R.add(fo);
    for (const [x, z, s] of [[-12, 10, 1], [12, 10, 1.1], [-12.5, -12, 1.05], [12.5, -12, 0.95], [-30, 18, 1.3], [30, 18, 1.3], [-8, -19, 1.1], [9, -19, 1.2]]) { const tr = tree(s); tr.position.set(x, 0, z); R.add(tr); }
    for (const [x, z] of [[-3.6, -10.2], [-8.5, -13.5], [-10.5, 4], [10, -8], [-9, 14], [9, 14]]) { const l = lampPost(); l.position.set(x, 0, z); R.add(l); }
    this.bench = bench(); this.bench.position.copy(BENCH); R.add(this.bench);
    const b2 = bench(); b2.position.set(-10, 0, -7); b2.rotation.y = 0.9; R.add(b2);
    this.chair = rocker(); this.chair.position.copy(CHAIR); this.chair.rotation.y = 0.25; R.add(this.chair);
    R.add(this.roomLight);

    // ================= a rua do Caio (x = 1000): a casa dele de um lado, a menina do outro
    R.add(mesh(new THREE.PlaneGeometry(300, 300).rotateX(-Math.PI / 2), toonMap(cobble), R_(0, 0, 0), { cast: false }));
    const road = canvasTex(256, 256, (g) => {
      g.fillStyle = "#8f826e"; g.fillRect(0, 0, 256, 256);
      for (let y = 0; y < 256; y += 32) for (let x = (y / 32) % 2 ? -16 : 0; x < 256; x += 32) {
        g.fillStyle = ["#a89a86", "#968873", "#a2947f", "#9b8d79"][(Math.floor(x / 32) + Math.floor(y / 32) * 3) & 3]; g.fillRect(x + 2, y + 2, 28, 28);
      }
    }, [70, 3]);
    R.add(mesh(new THREE.PlaneGeometry(160, 7).rotateX(-Math.PI / 2), toonMap(road), R_(0, 0.012, 0), { cast: false }));
    const walkT = canvasTex(256, 256, (g) => {
      g.fillStyle = "#eadcc0"; g.fillRect(0, 0, 256, 256); g.strokeStyle = "rgba(120,100,80,.35)"; g.lineWidth = 4;
      for (let i = 0; i <= 256; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(256, i); g.stroke(); }
    }, [80, 2]);
    for (const sd of [-1, 1]) {
      R.add(mesh(new THREE.PlaneGeometry(160, 3.5).rotateX(-Math.PI / 2), toonMap(walkT), R_(0, 0.02, sd * 5.25), { cast: false }));
      R.add(mesh(box(160, 0.1, 0.22), toon("#cdbfa6"), R_(0, 0.05, sd * 3.5)));
    }
    for (let k = 0; k < 7; k++) R.add(mesh(new THREE.PlaneGeometry(2.6, 0.5).rotateX(-Math.PI / 2), toon("#f6f1e6"), R_(1.0, 0.022, -3 + k), { cast: false }));
    let hj = 30;
    const putS = (g: THREE.Group, x: number, z: number, ry: number) => { g.position.copy(R_(x, 0, z)); g.rotation.y = ry; R.add(g); };
    putS(house(7.2, 7, 8, "#a9cde0", 1, { openDoor: true }), 0, -FAC - 4, 0);        // a casa do Caio
    for (let x = 3.75; x < 48;) { const w = 6 + (hj % 3) * 1.1; putS(house(w, [8.4, 7, 9.8, 7.6][hj % 4], 8, HOUSE_COLS[hj % 9], hj), x + w / 2, -FAC - 4, 0); x += w + 0.15; hj++; }
    for (let x = -3.75; x > -48;) { const w = 6 + (hj % 3) * 1.1; putS(house(w, [7.6, 9.8, 7, 8.4][hj % 4], 8, HOUSE_COLS[hj % 9], hj), x - w / 2, -FAC - 4, 0); x -= w + 0.15; hj++; }
    for (let x = -48; x < 48;) { const w = 6 + (hj % 3) * 1.2; putS(house(w, [7, 8.4, 9.8, 7.6][hj % 4], 8, HOUSE_COLS[(hj * 2) % 9], hj), x + w / 2, FAC + 4, Math.PI); x += w + 0.15; hj++; }
    for (let i = 0; i < 12; i++) { putS(house(8, 12 + (i % 3) * 3, 8, HOUSE_COLS[(i * 5) % 9], i + 50), -50 + i * 8.6, -26, 0); putS(house(8, 12 + ((i + 1) % 3) * 3, 8, HOUSE_COLS[(i * 7) % 9], i + 70), -50 + i * 8.6, 26, Math.PI); }
    // a porta do Caio (abre pra dentro) e o degrau
    this.door.position.copy(R_(-0.55, 0, -FAC + 0.05));
    this.door.add(mesh(box(1.1, 2.1, 0.08), toon("#c8573a"), V(0.55, 1.05, 0)));
    for (const y of [0.6, 1.5]) this.door.add(mesh(box(0.78, 0.6, 0.03), toon("#a8442c"), V(0.55, y, 0.05)));
    this.door.add(mesh(new THREE.SphereGeometry(0.06, 10, 8), toon("#f2c14e"), V(0.95, 1.0, 0.08)));
    this.door.name = "porta do Caio"; R.add(this.door);
    // coluna de cartazes onde o Caio se esconde (grossa o bastante pra esconder ele todo)
    {
      const col = new THREE.Group(); col.name = "coluna de cartazes"; col.position.copy(LAMP_H);
      col.add(mesh(new THREE.CylinderGeometry(0.52, 0.56, 0.25, 24), toon("#2f5a4a"), V(0, 0.125, 0)));
      col.add(mesh(new THREE.CylinderGeometry(0.48, 0.48, 2.1, 24), toon("#f1e3c4"), V(0, 1.3, 0)));
      const posters = ["#e2453c", "#3f6fb5", "#f2c14e", "#4f9a3c", "#e27aa0"];
      for (let k = 0; k < 5; k++) {
        const a0 = (k / 5) * Math.PI * 2 + 0.2;
        col.add(mesh(new THREE.CylinderGeometry(0.49, 0.49, 0.75 + (k % 2) * 0.3, 16, 1, true, a0, 0.85), toon(posters[k]), V(0, 1.25 + (k % 3) * 0.12, 0)));
      }
      col.add(mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.12, 24), toon("#2f5a4a"), V(0, 2.41, 0)));
      col.add(mesh(new THREE.SphereGeometry(0.5, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), toon("#2f5a4a"), V(0, 2.47, 0)));
      col.add(mesh(new THREE.SphereGeometry(0.08, 10, 8), toon("#f2c14e"), V(0, 2.99, 0)));
      R.add(col);
    }
    R.add(mesh(box(1.8, STEP_H, 0.7), toon("#d8cbb0"), R_(0, STEP_H / 2, -FAC + 0.35)));
    for (const [x, z] of [[9, -3.85], [-11, -3.85], [19, -3.85], [-21, -3.85], [-5.5, 3.85], [8.5, 3.85], [-16, 3.85], [18, 3.85]]) { const l = lampPost(); l.position.copy(R_(x, 0, z)); R.add(l); }
    for (const [x, z, sc] of STREET_TREES) { const tr = tree(sc); tr.position.copy(R_(x, 0, z)); R.add(tr); }
    const b3 = bench(); b3.position.copy(BENCH2); b3.rotation.y = Math.PI; R.add(b3);
    towerLite(R, R_(-82, 0, 0), this.clockFace);

    // ================= o quarto do Caio (x = 2000)
    const wall = toon("#86a2d0"), wood = toon("#b07a4a");
    const floorT = canvasTex(256, 256, (g) => {
      g.fillStyle = "#c08f5e"; g.fillRect(0, 0, 256, 256); g.strokeStyle = "rgba(70,40,20,.45)"; g.lineWidth = 5;
      for (let y = 0; y <= 256; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke(); }
      for (let y = 0; y < 256; y += 32) { const x = (y * 7) % 256; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 32); g.stroke(); }
    }, [3, 3]);
    R.add(mesh(new THREE.PlaneGeometry(10, 9).rotateX(-Math.PI / 2), toonMap(floorT), Q_(0, 0, 1.5), { cast: false }));
    R.add(mesh(box(10, 4.4, 0.2), wall, Q_(0, 2.2, -2.3)));
    R.add(mesh(box(0.2, 4.4, 8), wall, Q_(-3.4, 2.2, 1.6)));
    R.add(mesh(box(10, 0.18, 0.06), toon("#f3efe4"), Q_(0, 0.09, -2.18)));
    const nightWin = canvasTex(256, 280, (g) => {
      const gr = g.createLinearGradient(0, 0, 0, 280); gr.addColorStop(0, "#0a1236"); gr.addColorStop(1, "#2f3a7a"); g.fillStyle = gr; g.fillRect(0, 0, 256, 280);
      g.fillStyle = "#ffffff"; for (let i = 0; i < 40; i++) g.fillRect(hash(i) * 256, hash(i + 9) * 190, 3, 3);
      g.fillStyle = "#fff6d8"; g.beginPath(); g.arc(178, 74, 30, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#141a3a"; g.beginPath(); g.moveTo(0, 280); g.lineTo(0, 212); g.lineTo(40, 182); g.lineTo(80, 212); g.lineTo(80, 192); g.lineTo(150, 192); g.lineTo(150, 216); g.lineTo(200, 176); g.lineTo(256, 216); g.lineTo(256, 280); g.fill();
      g.fillStyle = "#ffd27a"; g.fillRect(100, 226, 14, 18); g.fillRect(206, 232, 14, 18);
      g.strokeStyle = "#f3efe4"; g.lineWidth = 18; g.strokeRect(9, 9, 238, 262); g.lineWidth = 10; g.beginPath(); g.moveTo(128, 9); g.lineTo(128, 271); g.moveTo(9, 140); g.lineTo(247, 140); g.stroke();
      g.strokeStyle = "#1a1418"; g.lineWidth = 5; g.strokeRect(2, 2, 252, 276);
    });
    R.add(mesh(new THREE.PlaneGeometry(1.4, 1.55), new THREE.MeshBasicMaterial({ map: nightWin }), Q_(1.35, 2.15, -2.19), { cast: false }));
    R.add(mesh(box(2.4, 0.4, 1.3), wood, Q_(-0.7, 0.2, -1.45)));
    R.add(mesh(box(0.14, 1.3, 1.36), wood, Q_(-1.95, 0.65, -1.45)));
    R.add(mesh(box(0.14, 0.8, 1.36), wood, Q_(0.55, 0.4, -1.45)));
    R.add(mesh(box(2.3, 0.2, 1.2), toon("#f3efe4"), Q_(-0.7, 0.5, -1.45)));
    const pil = mesh(new THREE.SphereGeometry(0.4, 20, 12), toon("#fbfaf6"), Q_(-1.5, 0.72, -1.45)); pil.scale.set(0.75, 0.34, 1.3); R.add(pil);
    const blanket = mesh(new THREE.CapsuleGeometry(0.34, 1.35, 6, 16), toon("#e8a23c"), Q_(-0.1, 0.8, -1.42)); blanket.name = "cobertor"; blanket.rotation.z = Math.PI / 2; blanket.scale.set(0.8, 1, 1.75); R.add(blanket);
    for (let k = 0; k < 4; k++) { const st = mesh(new THREE.CapsuleGeometry(0.06, 1.35, 4, 8), toon("#c8573a"), Q_(-0.1, 0.8 + 0.25, -1.42 - 0.45 + k * 0.3)); st.name = "cobertor"; st.rotation.z = Math.PI / 2; st.scale.set(1, 1, 0.3); R.add(st); }
    R.add(mesh(box(0.65, 0.7, 0.55), wood, Q_(-2.6, 0.35, -1.7)));
    R.add(mesh(new THREE.CylinderGeometry(0.05, 0.09, 0.35, 10), toon("#2a2f3a"), Q_(-2.6, 0.88, -1.7)));
    R.add(mesh(new THREE.CylinderGeometry(0.16, 0.26, 0.3, 16), lampMat, Q_(-2.6, 1.15, -1.7), { cast: false }));
    this.roomLight.position.copy(Q_(-2.2, 1.4, -1.1));
    R.add(mesh(new THREE.CircleGeometry(1.1, 32).rotateX(-Math.PI / 2), toon("#c8323f"), Q_(1.0, 0.02, 0.3), { cast: false }));

    // ---- bonecos
    this.caio = new Char({ shirt: "#3f8fd2", hat: "curly", hair: "#2a1a12", skin: "#e9b98e" });
    const girlLook = { shirt: "#e2557a", skirt: true, hat: "long" as const, hair: "#6a3a22", skin: "#f6d2b0", flower: "#f2c14e" };
    this.girl = new Char({ ...girlLook, scale: 0.94 });
    this.bookG = book(); this.girl.hold.add(this.bookG);
    this.girl.makeFadeable();
    this.miniGirl = new Char(girlLook); this.miniGirl2 = new Char(girlLook);
    this.miniCaio = new Char(this.caio.look); this.miniCaio2 = new Char(this.caio.look);
    this.dreamC = new Dream(R, [this.miniGirl]); this.dreamG = new Dream(R, [this.miniCaio]); this.dreamM = new Dream(R, [this.miniCaio2, this.miniGirl2]);
    const wLooks = [
      { shirt: "#2f9a5f", skin: "#f1c7a0", hat: "hair" as const, hair: "#5a3b2a" }, { shirt: "#e27aa0", skin: "#8a5a3c", hat: "bun" as const, hair: "#1d1612", skirt: true },
      { shirt: "#f2c14e", skin: "#ffe0bf", hat: "bowler" as const, hatCol: "#3a2e2a" }, { shirt: "#3f6fb5", skin: "#e9b98e", hat: "cap" as const, hatCol: "#e2453c" },
      { shirt: "#c46a2f", skin: "#c99067", hat: "hair" as const, hair: "#2a201a" }, { shirt: "#8a5ad8", skin: "#ffe0bf", hat: "panama" as const, hatCol: "#ecd9a2" },
    ];
    wLooks.forEach((l) => { const c = new Char(l); this.walkers.push(c); R.add(c.root); });
    R.add(this.caio.root, this.girl.root);
    // bolhas da cidade, brilhos, Zzz, corações
    const bub = canvasTex(128, 128, (g) => {
      g.fillStyle = "rgba(235,245,255,.35)"; g.beginPath(); g.arc(64, 64, 56, 0, Math.PI * 2); g.fill();
      g.strokeStyle = "#5a4a7a"; g.lineWidth = 6; g.stroke();
      g.fillStyle = "rgba(255,255,255,.95)"; g.beginPath(); g.ellipse(44, 40, 14, 9, -0.6, 0, Math.PI * 2); g.fill();
    });
    const star = canvasTex(128, 128, (g) => {
      g.fillStyle = "#fff3b0"; g.beginPath();
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 - Math.PI / 2, r = i % 2 ? 16 : 60; g.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); }
      g.closePath(); g.fill();
    });
    const zt = canvasTex(128, 128, (g) => { g.fillStyle = "#fffaf0"; g.strokeStyle = "#241726"; g.lineWidth = 10; g.font = "900 110px Helvetica, Arial"; g.textAlign = "center"; g.textBaseline = "middle"; g.strokeText("Z", 64, 68); g.fillText("Z", 64, 68); });
    for (let i = 0; i < 26; i++) { const b = sprite(bub, 1); this.bubbles.push(b); R.add(b); }
    for (let i = 0; i < 70; i++) { const s = sprite(star, 0.5); (s.material as THREE.SpriteMaterial).color.setRGB(2.2, 2.0, 1.2); s.renderOrder = 7; this.sparks.push(s); R.add(s); }
    for (let i = 0; i < 3; i++) { const z = sprite(zt, 0.3); this.zz.push(z); R.add(z); }
    for (let i = 0; i < 14; i++) { const h = sprite(heartTex, 0.3); h.renderOrder = 7; this.hearts.push(h); R.add(h); }
    this.buildV3();
  }

  /** peças da v3: a moldura do espelho, o despertador do quarto e o fundo da capa */
  buildV3() {
    const R = this.root;
    const frameTex = canvasTex(288, 512, (g) => {
      g.fillStyle = "#8a5a34"; g.fillRect(0, 0, 288, 512);
      g.fillStyle = "#a8743f"; g.fillRect(10, 10, 268, 492);
      g.globalCompositeOperation = "destination-out"; g.beginPath(); g.ellipse(144, 256, 122, 222, 0, 0, Math.PI * 2); g.fill();
      g.globalCompositeOperation = "source-over";
      g.save(); g.beginPath(); g.ellipse(144, 256, 122, 222, 0, 0, Math.PI * 2); g.clip();
      g.strokeStyle = "rgba(255,255,255,0.22)"; g.lineWidth = 26;
      for (const k of [0, 46]) { g.beginPath(); g.moveTo(40 + k, 520); g.lineTo(300 + k, 40); g.stroke(); }
      g.restore();
      g.strokeStyle = "#f2c14e"; g.lineWidth = 12; g.beginPath(); g.ellipse(144, 256, 128, 228, 0, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = "#241726"; g.lineWidth = 5; g.beginPath(); g.ellipse(144, 256, 134, 234, 0, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.ellipse(144, 256, 122, 222, 0, 0, Math.PI * 2); g.stroke();
    });
    this.mirrorFrame = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: frameTex, transparent: true, depthTest: false, depthWrite: false, fog: false }));
    this.mirrorFrame.name = "moldura do espelho"; this.mirrorFrame.renderOrder = 30; this.mirrorFrame.layers.set(NOINK); this.mirrorFrame.visible = false; R.add(this.mirrorFrame);
    // o despertador no criado-mudo do quarto
    const faceTex = canvasTex(128, 128, (g) => {
      g.fillStyle = "#fffaf0"; g.beginPath(); g.arc(64, 64, 62, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#241726"; for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; g.beginPath(); g.arc(64 + Math.cos(a) * 50, 64 + Math.sin(a) * 50, k % 3 ? 3 : 6, 0, Math.PI * 2); g.fill(); }
    });
    const al = new THREE.Group(); al.name = "despertador"; al.position.copy(Q_(-2.72, 0.86, -1.48)); al.rotation.y = 0.55;
    const body = mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.08, 28), toon("#3f8fd2"), V(0, 0, 0)); body.rotation.x = Math.PI / 2; al.add(body);
    const fc = mesh(new THREE.CircleGeometry(0.11, 28), new THREE.MeshBasicMaterial({ map: faceTex, color: new THREE.Color(1.3, 1.25, 1.1) }), V(0, 0, 0.042), { cast: false }); al.add(fc);
    for (const sx of [-1, 1]) {
      al.add(mesh(new THREE.SphereGeometry(0.05, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), toon("#f2c14e"), V(sx * 0.08, 0.12, 0)));
      al.add(mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.06, 6), toon("#2a2f3a"), V(sx * 0.08, -0.14, 0)));
    }
    this.alarmMin.position.set(0, 0, 0.05); this.alarmHour.position.set(0, 0, 0.048);
    this.alarmMin.add(mesh(box(0.012, 0.085, 0.006), toon("#241726"), V(0, 0.038, 0), { cast: false }));
    this.alarmHour.add(mesh(box(0.016, 0.055, 0.006), toon("#c8323f"), V(0, 0.024, 0), { cast: false }));
    al.add(this.alarmMin, this.alarmHour); R.add(al);
    // fundo da capa da série "Nessa cidade": laranja forte com raios
    const raysTex = canvasTex(512, 512, (g) => {
      const gr2 = g.createRadialGradient(256, 300, 20, 256, 300, 380); gr2.addColorStop(0, "#ffb347"); gr2.addColorStop(1, "#ff6a00"); g.fillStyle = gr2; g.fillRect(0, 0, 512, 512);
      g.fillStyle = "rgba(255,230,150,.28)";
      for (let k = 0; k < 18; k++) { const a = (k / 18) * Math.PI * 2; g.beginPath(); g.moveTo(256, 300); g.lineTo(256 + Math.cos(a) * 800, 300 + Math.sin(a) * 800); g.lineTo(256 + Math.cos(a + 0.12) * 800, 300 + Math.sin(a + 0.12) * 800); g.closePath(); g.fill(); }
    });
    this.rays = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: raysTex, fog: false }));
    this.rays.layers.set(NOINK); this.rays.visible = false; R.add(this.rays);
  }

  /** o gancho (0-1,6 s, primeiro quadro = capa no feed): o Caio vê a menina dos sonhos, em close; u = 0..1.
   *  Com capa: o Caio em choque e a menina sumindo atrás, no fundo laranja com raios da capa da série. */
  gancho(cam: THREE.PerspectiveCamera, scene: THREE.Scene, u: number, capa = false) {
    const t0 = capa ? 11.6 : 11.55 + u * 0.9;
    this.update(t0 * FPS, cam, scene);
    const C = this.caio, G = this.girl;
    if (capa) {
      const base = V(3000, 0, 0);
      this.hearts.forEach((h) => (h.visible = false)); this.walkers.forEach((w) => (w.root.visible = false));
      C.root.position.copy(base); C.root.rotation.set(0, 0.12, 0);
      C.pose({ t: t0, face: "shock", blink: 0, fwdL: 0.9, fwdR: 0.9, elbowL: 1.75, elbowR: 1.75, armL: 0.3, armR: 0.3, nod: -0.03, tilt: 0.06 });
      G.root.visible = true; G.root.position.copy(base).add(V(0.7, 0, -1.3)); G.root.rotation.set(0, -0.25, 0);
      G.pose({ t: t0, face: "smile", blink: 0, armR: 2.3, elbowR: 0.4, armL: 0.25, tilt: 0.12 }); G.setAlpha(0.5);
      G.root.updateMatrixWorld(true);
      for (let i = 0; i < 16; i++) { const p = this.sparks[i], a = (i / 16) * Math.PI * 2; p.visible = true; p.position.copy(base).add(V(0.7 + Math.cos(a) * 0.55, 0.3 + (i % 5) * 0.35, -1.3 + Math.sin(a) * 0.3)); p.scale.setScalar(0.1 + (i % 3) * 0.05); }
      this.sky.visible = false; this.moon.visible = false; this.sunDisk.visible = false;
    }
    C.root.updateMatrixWorld(true);
    const h = C.head.getWorldPosition(V(0, 0, 0));
    if (capa) { cam.position.copy(h).add(V(0.55, -0.3, 2.5)); cam.up.set(0, 1, 0); cam.lookAt(h.clone().add(V(0.45, 0.15, 0))); }
    else { cam.position.copy(h).add(V(0.15, -0.12, lerp(1.85, 1.65, sm(u)))); cam.up.set(0, 1, 0); cam.lookAt(h.clone().add(V(0, 0.2, 0))); }
    cam.fov = 44; cam.near = 0.05; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    if (capa) {
      const fw = new THREE.Vector3(); cam.getWorldDirection(fw);
      this.rays.visible = true; this.rays.position.copy(cam.position).addScaledVector(fw, 7); this.rays.quaternion.copy(cam.quaternion);
      const hgt = 2 * 7 * Math.tan((cam.fov * Math.PI) / 360); this.rays.scale.set(hgt * 0.7, hgt * 1.05, 1);
      this.hemi.color.set("#fff4e6"); this.hemi.groundColor.set("#a08070"); this.hemi.intensity = 1.25; this.sun.color.set("#fff0dc"); this.sun.intensity = 2.0;
      this.sun.position.set(3060, 100, 80); this.sun.target.position.set(3000, 1, 0);
      scene.fog = null;
    }
    return h;
  }

  /** pose de tudo no quadro f */
  update(f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = shotAt(f), id = s.id;
    const c = camAt(f);
    cam.position.copy(c.pos); cam.up.set(0, 1, 0); cam.lookAt(c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.1; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    cam.layers.enable(NOINK);

    // ---- luz
    let P: Pal;
    if (s.light === "cycle") { const u = clamp01((t - 3.3) / 1.65); P = mixPal(PAL.day, PAL.night, Math.sin(Math.PI * u) ** 2); }
    else if (s.light === "dusk") P = mixPal(PAL.golden, PAL.night, id === 10 ? 0.3 : 0.3 + 0.62 * sm((t - 20.2) / 1.5));
    else if (s.light === "room") P = { ...PAL.day, hemiI: 1.3, sunI: 0.7, fogN: 80, fogF: 400 };
    else P = PAL[s.light];
    let dir = P.dir, diskDir = V(-0.3, 0.1, -0.95);
    if (id === 3) dir = V(0.5, 0.75, 0.6).normalize();
    if (id === 7) { const ph = lerp(0.3, Math.PI - 0.3, (t - 12.55) / 3.0); dir = V(Math.cos(ph) * 0.9, 0.3 + Math.sin(ph) * 0.8, 0.35).normalize(); }
    if (id === 8 || id === 9 || id === 11) { dir = V(-0.92, 0.25, -0.3).normalize(); diskDir = V(-0.97, 0.07, -0.18); }
    (skyMat.uniforms.top.value as THREE.Color).copy(P.top); (skyMat.uniforms.hor.value as THREE.Color).copy(P.hor); skyMat.uniforms.stars.value = P.stars;
    this.sky.position.copy(cam.position);
    this.hemi.color.copy(P.hemiS); this.hemi.groundColor.copy(P.hemiG); this.hemi.intensity = P.hemiI;
    this.sun.color.copy(P.sun); this.sun.intensity = P.sunI;
    const focus = c.look.clone();
    this.sun.position.copy(focus).addScaledVector(dir.clone().normalize(), 120); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera; const Rr = id === 1 || id === 19 || id === 7 || id === 8 ? 32 : 16;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 260; sc.updateProjectionMatrix();
    this.fog.color.copy(P.hor); this.fog.near = P.fogN; this.fog.far = P.fogF;
    scene.fog = this.fog; scene.background = null;
    this.lampLight.intensity = 14 * P.night;
    this.roomLight.intensity = id === 3 || id === 22 ? 7 : id === 20 ? 4 : 0;
    this.sky.visible = true; this.rays.visible = false; this.mirrorFrame.visible = false;
    // o despertador: a noite inteira passando (cena 22)
    { const k = id === 22 ? sm((t - 120.2) / 4.0) : 0; this.alarmMin.rotation.z = -(0.3 + k * Math.PI * 2 * 7); this.alarmHour.rotation.z = -(5.9 + k * Math.PI * 2 * 7 / 12); }
    winMat.color.copy(P.win); lampMat.color.copy(P.lamp); this.clockFace.color.copy(P.clock);
    this.moon.visible = P.night > 0.5 && id !== 3; this.moon.position.copy(cam.position).add(V(-0.35, 0.42, -0.84).normalize().multiplyScalar(600));
    this.sunDisk.visible = s.light === "golden" || (s.light === "dusk" && P.night < 0.6); this.sunDisk.position.copy(cam.position).addScaledVector(diskDir.normalize(), 600);
    if (s.light === "dusk") this.sunDisk.position.y -= 25 * P.night;

    // ---- piscadas, gestos
    const blink = (i: number) => { const k = (Math.round(f) + i * 37) % 71; return k === 0 || k === 3 ? 0.5 : k === 1 || k === 2 ? 1 : 0; };
    const back = (x: number) => { const u = clamp01(x), c1 = 1.9, c3 = c1 + 1; return 1 + c3 * (u - 1) ** 3 + c1 * (u - 1) ** 2; };
    const pop = (t0: number, d = 0.3) => (t < t0 ? 0 : back((t - t0) / d));

    // ---- relógio da praça
    let minA = 0.6 + t * 0.02, hourA = 1.3;
    if (t >= 3.05 && t < 5.25) { const u = sm((t - 3.2) / 1.75); minA = 0.66 + u * Math.PI * 2 * 24; hourA = 1.3 + u * Math.PI * 4; }
    if (id === 10) { const x = (t - 18.95) / 0.3, k = Math.floor(x); minA = -0.95 + (k + back((x - k) / 0.35)) * 0.105; hourA = -0.08; }
    this.minHand.rotation.z = -minA; this.hourHand.rotation.z = -hourA;

    // tudo escondido; cada cena liga o que usa
    const hide = (...xs: THREE.Object3D[]) => xs.forEach((x) => (x.visible = false));
    hide(this.caio.root, this.girl.root, ...this.walkers.map((w) => w.root), ...this.bubbles, ...this.sparks, ...this.zz, ...this.hearts);
    this.dreamC.hide(); this.dreamG.hide(); this.dreamM.hide();
    this.girl.setAlpha(1); this.bookG.visible = false; this.door.rotation.y = 0;
    const C = this.caio, G = this.girl;
    const place = (ch: Char, p: THREE.Vector3, ry: number) => { ch.root.visible = true; ch.root.position.copy(p); ch.root.rotation.set(0, ry, 0); };

    // brilhos estourando num ponto
    const burst = (at: THREE.Vector3, t0: number, i0: number, n: number, sp = 1.4, size = 0.35) => {
      for (let i = i0; i < i0 + n; i++) {
        const tt = t - t0; if (tt < 0 || tt > 0.9) continue;
        const p = this.sparks[i]; p.visible = true;
        const a = hash(i + 101) * Math.PI * 2, b = (hash(i + 7) - 0.5) * 2, v = sp * (0.6 + hash(i + 77) * 0.6);
        p.position.set(at.x + Math.cos(a) * v * tt, at.y + Math.sin(a) * v * tt + b * 0.2, at.z + b * v * 0.3 * tt);
        p.scale.setScalar(size * (1 - tt / 0.9) + 0.04); p.material.rotation = t * 3 + i;
      }
    };
    // corações subindo
    const heartsUp = (at: THREE.Vector3, t0: number, i0: number, n: number, spread = 0.5, size = 0.2) => {
      for (let i = i0; i < i0 + n; i++) {
        const tt = t - t0 - (i - i0) * 0.13; if (tt < 0 || tt > 1.3) continue;
        const h = this.hearts[i]; h.visible = true;
        h.position.set(at.x + Math.sin(i * 2.3) * spread * (0.4 + tt * 0.5) + Math.sin(tt * 6 + i) * 0.04, at.y + tt * 0.75, at.z + Math.cos(i * 1.7) * 0.15);
        h.scale.setScalar(size * (0.6 + 0.4 * Math.min(1, tt * 5)) * (tt > 1.0 ? 1 - (tt - 1.0) / 0.3 : 1));
        h.material.rotation = Math.sin(tt * 5 + i) * 0.25;
      }
    };
    // figurantes passeando (praça) — centro configurável
    const stroll = (cx: number, cz: number) => this.walkers.forEach((w, i) => {
      w.root.visible = true;
      const r = 3.2 + (i % 3) * 1.3, d = i % 2 ? 1 : -1, a = i * 1.1 + d * t * 1.2 / r;
      w.root.position.set(cx + Math.cos(a) * r, 0, cz + Math.sin(a) * r);
      w.root.rotation.y = Math.atan2(-Math.sin(a) * d, Math.cos(a) * d);
      w.pose({ t: t + i, walk: t * 1.7 + i * 0.3, face: i % 2 ? "smile" : "neutral", blink: blink(i + 9) });
    });
    // gente na rua do Caio: lá longe, indo e voltando (fast = dia passando depressa)
    const street = (fast: boolean) => this.walkers.forEach((w, i) => {
      w.root.visible = true;
      const lanes = fast ? [-5.9, -2.0, 1.8, -2.0, 1.8, -1.0] : [5.6, 5.9, 2.2, 5.6, 2.2, 5.9];
      const sp = fast ? 13 : 1.25, d = i % 2 ? 1 : -1;
      let x: number;
      if (fast) { x = (((t * sp * d + i * 11) % 56) + 56) % 56 - 28; }
      else { const span = 9, ph = (t * sp + i * 5.3) % (2 * span); x = (i < 3 ? 7 : -16) + (ph < span ? ph : 2 * span - ph); }
      const dirx = fast ? d : (((t * sp + i * 5.3) % 18) < 9 ? 1 : -1);
      // desvia das árvores da calçada (sem isso a cabeça atravessa a copa)
      let z = lanes[i];
      for (const [tx, tz] of STREET_TREES) if (Math.sign(tz) === Math.sign(z) && Math.abs(z) > 5) { const k = clamp01(1 - Math.abs(x - tx) / 1.8); z -= Math.sign(z) * 1.1 * k * k * (3 - 2 * k); }
      w.root.position.copy(R_(x, 0, z)); w.root.rotation.y = dirx > 0 ? Math.PI / 2 : -Math.PI / 2;
      w.pose({ t: t + i, walk: t * (fast ? 6 : 1.6) + i * 0.3, stride: fast ? 1.2 : 0.9, face: "smile", blink: blink(i + 9) });
    });

    if (id === 1 || id === 2) {
      stroll(5, 2);
      // bolhas de sonho saem das janelas e estouram em brilho no "realidade"
      this.bubbles.forEach((b, i) => {
        const x0 = (hash(i) - 0.5) * 40, z0 = -18 + hash(i + 50) * 22, side = hash(i + 9);
        const bx = side < 0.25 ? -16.5 : side < 0.5 ? 16.5 : x0 * 0.6, bz = side < 0.5 ? z0 : -18.5 + hash(i + 31) * 10;
        const tt = t - hash(i + 3) * 0.9;
        if (tt < 0 || t > T.realidade + 0.05 || id !== 1) return;
        b.visible = true;
        b.position.set(bx + Math.sin(tt * 2 + i) * 0.4, 4 + (i % 4) * 1.5 + tt * 2.2, bz);
        b.scale.setScalar(1.6 + hash(i + 7) * 2.0);
      });
      this.sparks.forEach((p, i) => {
        const tt = t - T.realidade + 0.02;
        if (tt < 0 || tt > 1.6 || id !== 1 || i >= 60) return;
        p.visible = true;
        const j = i % 26, x0 = (hash(j) - 0.5) * 40, side = hash(j + 9), z0 = -18 + hash(j + 50) * 22;
        const bx = side < 0.25 ? -16.5 : side < 0.5 ? 16.5 : x0 * 0.6, bz = side < 0.5 ? z0 : -18.5 + hash(j + 31) * 10;
        const a = hash(i + 101) * Math.PI * 2, sp = 1.5 + hash(i + 77) * 2.5;
        p.position.set(bx + Math.cos(a) * sp * tt, 4 + (j % 4) * 1.5 + T.realidade * 2.2 * 0.6 + Math.sin(a) * sp * tt + tt * 1.2, bz + (hash(i + 5) - 0.5) * 2 * tt);
        p.scale.setScalar(0.9 * (1 - tt / 1.6) + 0.15);
        p.material.rotation = t * 3 + i;
      });
    } else if (id === 3) {
      // noite: o Caio dormindo de ladinho; a bolha do sonho sai da cabeça e a menina aparece dentro
      C.root.visible = true; C.root.position.copy(Q_(0.36, 0.98, -1.42)); C.root.rotation.set(0, 0, Math.PI / 2);
      const sn = Math.sin(t * 2.2);
      C.pose({ t, face: t > T.menina + 0.15 ? "dream" : "sleep", blink: 1, armL: 0.08, armR: 0.08, fwdL: 0, fwdR: 0, elbowL: 0.1, elbowR: 0.1, nod: 0.12, squash: sn * 0.03 });
      const head = Q_(-1.25, 1.25, -1.2);
      this.zz.forEach((z, i) => {
        const ph = ((t * 0.55 + i / 3) % 1);
        z.visible = t < T.sonhou + 0.2;
        z.position.set(head.x + 0.2 + ph * 0.5, head.y + 0.25 + ph * 0.9, head.z + 0.2);
        z.scale.setScalar(0.14 + ph * 0.22); (z.material as THREE.SpriteMaterial).opacity = Math.sin(ph * Math.PI) * (1 - clamp01((t - T.sonhou) / 0.2));
      });
      const grow = eo((t - (T.sonhou - 0.05)) / 0.55) * (1 + 0.06 * Math.sin(t * 2.4));
      const cB = Q_(-0.45, 2.45 + Math.sin(t * 1.6) * 0.04, -1.25);
      this.dreamC.show(cB, 0.62 * grow, cam, head, clamp01((t - T.sonhou + 0.35) / 0.45));
      const mg = this.miniGirl; mg.root.visible = t > T.menina - 0.04;
      const wave = Math.sin(t * 8) * 0.35;
      mg.pose({ t, face: t > T.sonhos ? "laugh" : "smile", blink: blink(4), armR: 2.3 + wave, elbowR: 0.4, armL: 0.25, hop: Math.abs(Math.sin(t * 5)) * 0.06, tilt: 0.1 });
      mg.root.position.y += Math.sin(t * 2) * 0.02;
      burst(cB, T.menina - 0.03, 0, 18, 1.2, 0.3);
      heartsUp(cB.clone().add(V(0, 0.3, 0)), T.sonhos, 0, 6, 0.6, 0.18);
    } else if (id >= 4 && id <= 7) {
      // primeiro dia
      if (id !== 7) street(false); else street(true);
      // a menina
      if (id === 7) {
        place(G, R_(BENCH2.x - X0 - 0.15, STEP_H - 0.36 + 0.45 - 0.62 * 0.94 + 0.06, BENCH2.z - 0.05), Math.PI);
        this.bookG.visible = true;
        const look = t > T.oi + 0.08 ? 1 : 0;
        G.pose({ t, sit: 1, face: look ? "smile" : "neutral", blink: blink(4), fwdR: 0.95, elbowR: 1.1, armR: 0.25, fwdL: 0.9, elbowL: 1.1, armL: 0.3, nod: 0.3 - look * 0.3 + Math.sin(t * 2.1) * 0.04, yaw: look * -0.15 + Math.sin(t * 1.6) * 0.1 });   // lendo: os olhos correm a linha
        G.upright(this.bookG, Math.PI, -0.7);
      } else {
        place(G, GIRL, Math.PI);
        const wv = id === 5 && t > T.ela - 0.1 ? Math.sin((t - T.ela) * 9) * 0.35 : 0;
        G.pose({ t, face: id === 5 && t > T.ela - 0.1 ? "laugh" : "smile", blink: blink(4), armR: id === 5 && t > T.ela - 0.1 ? 2.3 + wv : 0.2, elbowR: 0.4, armL: 0.25, fwdL: 0.25, elbowL: 0.6, tilt: 0.12 });
      }
      // o Caio
      if (id === 4) {
        this.door.rotation.y = 1.55 * sm((t - 8.95) / 0.45);
        if (t > 9.3) {
          const u = clamp01((t - 9.3) / 0.9), z = lerp(-7.4, CAIO_OUT.z, u);
          const y = z < -FAC + 0.68 ? STEP_H : STEP_H * (1 - clamp01((z - (-FAC + 0.68)) / 0.25));
          place(C, R_(0, y, z), 0);
          const stretch = sm((t - 9.55) / 0.2) * (1 - sm((t - 9.95) / 0.2));
          C.pose({ t, walk: u < 1 ? t * 1.9 : undefined, face: stretch > 0.3 ? "laugh" : "smile", blink: blink(1), armL: 0.2 + stretch * 2.5, armR: 0.2 + stretch * 2.5, elbowL: 0.3 + stretch * 0.6, elbowR: 0.3 + stretch * 0.6, lean: stretch * 0.15 });
        }
      } else if (id === 5) {
        place(C, CAIO_OUT, 0);
        const sk = t > T.ela - 0.05 ? 1 : 0;
        C.pose({ t, face: sk ? "shock" : "smile", blink: blink(1), hop: sk ? Math.max(0, Math.sin((t - T.ela) / 0.3 * Math.PI)) * 0.12 * (t < T.ela + 0.3 ? 1 : 0) : 0, armL: 0.2 + sk * 0.5, armR: 0.2 + sk * 0.5, lean: sk * 0.08 });
      } else if (id === 6) {
        place(C, CAIO_OUT, 0);
        const lv = t > 11.82, k = pop(11.82, 0.35);
        C.pose({ t, face: lv ? "love" : "shock", blink: lv ? 0 : blink(1), hop: lv ? Math.max(0, Math.sin((t - 11.82) / 0.32 * Math.PI)) * 0.1 * (t < 12.14 ? 1 : 0) : 0, armL: 0.2 + k * 0.35, armR: 0.2 + k * 0.35, fwdL: k * 0.9, fwdR: k * 0.9, elbowL: 0.3 + k * 1.5, elbowR: 0.3 + k * 1.5, tilt: lv ? Math.sin(t * 3) * 0.12 : 0, squash: lv ? -0.05 * (1 - clamp01((t - 11.82) / 0.3)) : 0 });
        heartsUp(R_(0, 1.9, CAIO_OUT.z + 0.1), 11.82, 0, 8, 0.45, 0.2);
      } else {
        // o dia inteiro criando coragem: vai até o meio-fio, volta correndo, se esconde atrás do poste, espia, ensaia o "oi"
        const kf: [number, number, number][] = [[12.55, 0, -4.9], [13.2, 0.15, -3.75], [13.3, 0.15, -3.75], [13.6, 0, -4.95], [14.25, LAMP_H.x - X0, -5.05], [14.75, LAMP_H.x - X0, -5.05], [15.0, LAMP_H.x - X0 + 0.9, -4.45], [15.55, LAMP_H.x - X0 + 0.9, -4.45]];
        let i = 0; while (i < kf.length - 2 && t >= kf[i + 1][0]) i++;
        const [ta, xa, za] = kf[i], [tb, xb, zb] = kf[i + 1], u = sm((t - ta) / (tb - ta));
        const moving = Math.hypot(xb - xa, zb - za) > 0.05 && u > 0 && u < 1;
        const backwards = i === 2;
        const peek = sm((t - 14.3) / 0.2) * (1 - sm((t - 14.75) / 0.25));
        place(C, R_(lerp(xa, xb, u) + peek * 0.42, 0, lerp(za, zb, u)), backwards ? 0 : i === 3 ? -Math.PI / 2 : 0);
        const hi = t > T.oi - 0.1 ? pop(T.oi - 0.1, 0.3) * (1 - sm((t - 15.15) / 0.2)) : 0;
        const scratch = sm((t - 15.15) / 0.2);
        C.pose({ t, walk: moving ? t * (backwards ? -3.2 : 2.2) : undefined, stride: backwards ? 1.2 : 1, face: i === 2 ? "shock" : scratch > 0.5 ? "worry" : peek > 0.3 || hi > 0.3 ? "grin" : "smile", blink: blink(1),
          lean: i === 2 && moving ? 0.15 : 0, yaw: peek * 0.5, tilt: peek * -0.3, armR: 0.2 + hi * 1.6 + scratch * 0.2, elbowR: 0.3 + hi * 0.3 + scratch * 1.7, fwdR: scratch * 2.6, armL: 0.2 });
      }
    } else if (id === 8 || id === 9) {
      // pôr do sol: o Caio sentado no degrau, cada vez mais triste; a menina lendo no banco do outro lado
      place(C, R_(0, STEP_H - 0.62 + 0.08, -FAC + 0.55), 0);
      const sad = t > T.triste - 0.1;
      const sigh = t > T.triste ? Math.sin(clamp01((t - T.triste) / 0.6) * Math.PI) : 0;
      C.pose({ t, sit: 1, face: sad ? "sad" : id === 9 ? "worry" : "neutral", blink: blink(1), fwdL: 1.25, fwdR: 1.25, elbowL: 1.6, elbowR: 1.6, armL: 0.1, armR: 0.1, nod: 0.25 + sigh * 0.12, squash: sigh * 0.06, lean: -0.08, tilt: Math.sin(t * 2.7) * 0.07, yaw: Math.sin(t * 1.7 + 2) * 0.1 });
      place(G, R_(BENCH2.x - X0 - 0.15, 0.45 - 0.62 * 0.94 + 0.06, BENCH2.z - 0.05), Math.PI);
      this.bookG.visible = true;
      G.pose({ t, sit: 1, face: "smile", blink: blink(4), fwdR: 0.95, elbowR: 1.1, armR: 0.25, fwdL: 0.9, elbowL: 1.1, armL: 0.3, nod: 0.25 });
      G.upright(this.bookG, Math.PI, -0.7);
    } else if (id === 11) {
      // ela ia sumir: brilhos em volta, ela pisca transparente
      place(G, GIRL, Math.PI);
      const fade = sm((t - (T.sumir - 0.15)) / 0.7);
      G.setAlpha(1 - fade * (0.45 + 0.25 * (0.5 + 0.5 * Math.sin(t * 23))));
      G.pose({ t, face: "smile", blink: blink(4), armL: 0.15, armR: 0.15, fwdL: -0.25, fwdR: -0.25, elbowL: 0.4, elbowR: 0.4, tilt: 0.12 + Math.sin(t * 2.7) * 0.07, nod: 0.05 + Math.sin(t * 2.1 + 1) * 0.05, yaw: Math.sin(t * 1.7 + 2) * 0.12 });
      for (let i = 0; i < 40; i++) {
        const tt = t - (T.sumir - 0.25) - hash(i) * 0.8; if (tt < 0) continue;
        const p = this.sparks[i]; p.visible = true;
        const a = hash(i + 3) * Math.PI * 2 + tt * 2.2, r = 0.45 + hash(i + 5) * 0.3;
        p.position.copy(GIRL).add(V(Math.cos(a) * r, 0.2 + ((hash(i + 8) * 1.6 + tt * 0.5) % 1.9), Math.sin(a) * r * 0.6));
        p.scale.setScalar(0.12 + 0.1 * Math.sin(tt * 7 + i) ** 2); p.material.rotation = t * 2 + i;
      }
    } else if (id >= 12 && id <= 18) {
      // segundo dia
      if (id === 13 || id === 15) street(false);
      if (id === 12) {
        // a porta abre devagar; o Caio espia com medo
        this.door.rotation.y = 1.45 * sm((t - 22.95) / 1.0);
        place(C, R_(0.3, STEP_H, -FAC - 0.4), 0);
        const out = sm((t - 23.6) / 0.5);
        C.pose({ t, face: t > T.devagar + 0.2 ? "worry" : "neutral", blink: t > T.devagar + 0.4 ? blink(1) : 0, lean: -0.32 * out, tilt: 0.3 * out, yaw: -0.2 * out, armL: 0.2, armR: 0.2 });
        C.root.visible = out > 0.02;
      } else if (id === 13) {
        place(G, GIRL, Math.PI);
        const wv = t > T.la2 - 0.25 ? Math.sin((t - T.la2) * 9) * 0.35 : 0;
        G.pose({ t, face: t > T.la2 - 0.25 ? "laugh" : "smile", blink: blink(4), armR: t > T.la2 - 0.25 ? 2.3 + wv : 0.2, elbowR: 0.4, armL: 0.25, tilt: 0.12, hop: t > T.la2 - 0.2 ? Math.abs(Math.sin((t - T.la2) * 6)) * 0.05 : 0 });
        this.door.rotation.y = 1.45;
      } else if (id === 14) {
        // o Caio sai pulando
        this.door.rotation.y = 1.45 + 0.1 * sm((t - 25.85) / 0.15);
        const u = clamp01((t - 25.9) / 0.55), z = lerp(-7.2, -5.6, eo(u));
        place(C, R_(0, (z < -FAC + 0.68 ? STEP_H : 0) + Math.sin(u * Math.PI) * 0.35, z), 0);
        C.pose({ t, face: "cheer", blink: 0, armL: 2.4, armR: 2.4, elbowL: 0.3, elbowR: 0.3, hop: 0, squash: u > 0.95 ? 0.1 : -0.06 });
        heartsUp(R_(0, 2.0, -5.5), 26.1, 0, 6, 0.5, 0.2);
      } else if (id === 15) {
        // ela atravessa a rua; o Caio espera de costas pra câmera
        const zc = lerp(-5.6, -4.6, sm((t - 26.55) / 0.5));
        place(C, R_(0, 0, zc), 0);
        C.pose({ t, walk: t < 27.05 ? t * 2 : undefined, face: "love", blink: 0, armL: 0.2, armR: 0.2, nod: 0.05 + Math.sin(t * 2.3) * 0.05, tilt: Math.sin(t * 2.7) * 0.08 });
        const gp = girlCross(t), moving = t < 28.15;
        place(G, gp, Math.PI);
        G.pose({ t, walk: moving ? t * 2.5 : undefined, stride: 1.05, face: "laugh", blink: blink(4), hop: moving ? Math.abs(Math.sin(t * 2.5 * Math.PI)) * 0.05 : 0, armL: 0.35, armR: 0.35, tilt: 0.1 });
      } else {
        // os dois na calçada, de frente um pro outro
        const cpos = R_(0, 0, -4.4), gpos = R_(0.85, 0, -4.3);
        place(C, cpos, Math.PI / 2 - 0.75); place(G, gpos, -Math.PI / 2 + 0.75);
        const talk = t > T.eu - 0.05 && t < T.voce + 0.35;
        const hold = id === 18 ? sm((t - 33.4) / 0.5) : 0;
        if (id === 16) {
          G.pose({ t, face: talk ? "talk" : "smile", mouth: talk ? Math.abs(Math.sin(t * 13)) : 0, blink: blink(4), fwdL: -0.35, fwdR: -0.35, armL: 0.15, armR: 0.15, elbowL: 0.6, elbowR: 0.6, tilt: talk ? 0.1 + Math.sin(t * 4) * 0.05 : 0.16, nod: -0.06 });
          C.pose({ t, face: t > T.voce + 0.1 ? "shock" : "love", blink: t > T.voce + 0.1 ? blink(1) : 0, armL: 0.2, armR: 0.2, nod: -0.04 + Math.sin(t * 2.3) * 0.05, tilt: Math.sin(t * 2.7 + 1) * 0.07 });
        } else if (id === 17) {
          const got = t > T.entendeu - 0.1;
          C.pose({ t, face: got ? "grin" : "shock", blink: got ? blink(1) : 0, yaw: 0.2, armL: 0.2 + pop(T.entendeu, 0.35) * 0.5, armR: 0.2, nod: got ? -0.08 : 0, hop: got && t < T.entendeu + 0.3 ? Math.sin((t - T.entendeu) / 0.3 * Math.PI) * 0.08 : 0 });
          G.pose({ t, face: "smile", blink: blink(4), fwdL: -0.35, fwdR: -0.35, armL: 0.15, armR: 0.15, elbowL: 0.6, elbowR: 0.6, tilt: 0.16 + Math.sin(t * 2.7) * 0.07, nod: Math.sin(t * 2.1) * 0.05 });
        } else {
          C.pose({ t, face: t > T.sonho ? "laugh" : "love", blink: 0, armL: 0.2, fwdL: hold * 0.75, elbowL: 0.3 + hold * 0.25, armR: 0.2, hop: t > T.sonho && t < T.sonho + 0.35 ? Math.sin((t - T.sonho) / 0.35 * Math.PI) * 0.07 : 0 });
          G.pose({ t, face: t > T.sonho ? "laugh" : "love", blink: 0, fwdR: hold * 0.75, elbowR: 0.3 + hold * 0.25, armR: 0.15, armL: 0.2, tilt: 0.12, hop: t > T.sonho && t < T.sonho + 0.35 ? Math.sin((t - T.sonho) / 0.35 * Math.PI) * 0.07 : 0 });
        }
        // as bolhas: a dela (com o Caio dentro), a dele (com a menina), e depois uma só
        const gTop = gpos.clone().add(V(0.05, 1.75, 0)), cTop = cpos.clone().add(V(-0.05, 1.85, 0));
        const gC = gpos.clone().add(V(0.12, 2.55, 0.05)), cC = cpos.clone().add(V(-0.12, 2.6, 0.05));
        const mid = cpos.clone().lerp(gpos, 0.5).add(V(0, 2.75, 0.05));
        const showG = t > T.sonhei - 0.05, showC = id >= 17 && t > T.entendeu - 0.08;
        const merge = id === 18 ? sm((t - 33.5) / (T.sonho - 33.5)) : 0;
        const wob = (k: number) => 1 + 0.05 * Math.sin(t * 2.6 + k);
        if (showG && merge < 1) {
          const r = 0.5 * eo((t - T.sonhei + 0.05) / 0.4) * wob(0);
          this.dreamG.show(gC.clone().lerp(mid, merge), r * (1 - merge * 0.3), cam, merge > 0.2 ? null : gTop, clamp01((t - T.sonhei + 0.3) / 0.35) * (1 - merge));
          this.miniCaio.pose({ t, face: "laugh", blink: blink(7), armR: 2.3 + Math.sin(t * 8) * 0.35, armL: 0.25, hop: Math.abs(Math.sin(t * 5)) * 0.06 });
        }
        if (showC && merge < 1) {
          const r = 0.5 * eo((t - T.entendeu + 0.08) / 0.4) * wob(2);
          this.dreamC.show(cC.clone().lerp(mid, merge), r * (1 - merge * 0.3), cam, merge > 0.2 ? null : cTop, clamp01((t - T.entendeu + 0.2) / 0.35) * (1 - merge));
          this.miniGirl.pose({ t, face: "laugh", blink: blink(8), armR: 2.3 + Math.sin(t * 8 + 1) * 0.35, armL: 0.25, hop: Math.abs(Math.sin(t * 5 + 1)) * 0.06 });
        }
        if (id === 16) burst(gC, T.sonhei, 0, 16, 1.0, 0.25);
        if (id === 17) burst(cC, T.entendeu - 0.05, 20, 16, 1.0, 0.25);
        if (merge >= 1) {
          const r = 0.72 * (1 + 0.15 * back(clamp01((t - T.sonho) / 0.4)) - 0.15) * wob(1);
          this.dreamM.show(mid.clone().add(V(0, 0.15 * clamp01((t - T.sonho) / 0.6), 0)), r, cam, null, 0);
          this.posePair(t, blink);
          burst(mid, T.sonho, 0, 30, 1.8, 0.4);
          heartsUp(mid.clone().add(V(0, 0.4, 0)), T.sonho + 0.15, 0, 8, 0.8, 0.18);
        }
      }
    } else if (id === 20) {
      // ensaiou no espelho: a câmera é o espelho; ele arruma o cabelo e treina o "oi"
      place(C, Q_(0.15, 0, 1.0), Math.PI / 2);
      const hair = sm((t - 100.05) / 0.2) * (1 - sm((t - 100.55) / 0.2)), hi = sm((t - 100.7) / 0.2);
      const talk = t > 100.75 && t < 101.15;
      C.pose({ t, face: talk ? "talk" : hi > 0.5 ? "grin" : "neutral", mouth: talk ? Math.abs(Math.sin(t * 11)) : 0, blink: blink(1),
        fwdR: hair * 2.5, elbowR: 0.3 + hair * 1.7 + hi * 0.3, armR: 0.2 + hi * (2.1 + Math.sin(t * 10) * 0.3), armL: 0.2, fwdL: 0.15,
        tilt: Math.sin(t * 3.1) * 0.08 + hair * 0.12, nod: -0.04 + hi * 0.06, yaw: Math.sin(t * 2.2) * 0.1 });
      const fw = new THREE.Vector3(); cam.getWorldDirection(fw);
      const hgt = 2 * 0.3 * Math.tan((cam.fov * Math.PI) / 360);
      this.mirrorFrame.visible = true; this.mirrorFrame.position.copy(cam.position).addScaledVector(fw, 0.3); this.mirrorFrame.quaternion.copy(cam.quaternion);
      this.mirrorFrame.scale.set(hgt * 0.5625 * 1.04, hgt * 1.04, 1);
    } else if (id === 21) {
      // chegou até o meio da rua e voltou correndo; a menina lendo no banco levanta os olhos
      street(false);
      place(G, R_(BENCH2.x - X0 - 0.15, 0.45 - 0.62 * 0.94 + 0.06, BENCH2.z - 0.05), Math.PI);
      this.bookG.visible = true;
      const look = sm((t - 111.3) / 0.25) * (1 - sm((t - 113.5) / 0.4));
      G.pose({ t, sit: 1, face: look > 0.5 ? "smile" : "neutral", blink: blink(4), fwdR: 0.95, elbowR: 1.1, armR: 0.25, fwdL: 0.9, elbowL: 1.1, armL: 0.3,
        nod: 0.3 - look * 0.32 + Math.sin(t * 2.1) * 0.04, yaw: look * 0.25 + Math.sin(t * 1.6) * 0.08 });
      G.upright(this.bookG, Math.PI, -0.7 + look * 0.35);
      const kf: [number, number, number][] = [[110.0, 0, -3.7], [111.25, 0, -0.55], [111.6, 0, -0.55], [112.3, 0, -4.3], [112.75, -1.7, -5.25], [114.2, -1.7, -5.25]];
      let i = 0; while (i < kf.length - 2 && t >= kf[i + 1][0]) i++;
      const [ta, xa, za] = kf[i], [tb, xb, zb] = kf[i + 1], u = clamp01((t - ta) / (tb - ta));
      const ue = i === 0 ? lerp(u, sm(u), 0.4) : i >= 2 ? u : sm(u);
      const moving = Math.hypot(xb - xa, zb - za) > 0.05 && u > 0 && u < 1;
      const turn = sm((t - 111.6) / 0.18), ryRun = i === 3 ? Math.atan2(xb - xa, zb - za) : Math.PI;
      const ry = t < 111.6 ? 0 : i <= 2 ? lerp(0, Math.PI, turn) : i === 3 ? ryRun : lerp(ryRun, 0, sm((t - 112.75) / 0.25));
      place(C, R_(lerp(xa, xb, ue), 0, lerp(za, zb, ue)), ry);
      const frozen = t > 111.25 && t < 111.6, run = t > 111.6 && t < 112.75, peek = sm((t - 113.0) / 0.25);
      C.pose({ t, walk: moving ? t * (run ? 3.6 : 2.6) : undefined, stride: run ? 1.35 : 1.1, face: frozen || run ? "shock" : peek > 0.3 ? "worry" : "smile", blink: frozen ? 0 : blink(1),
        lean: run ? 0.16 : i === 0 ? 0.05 : 0, armL: frozen ? 0.5 : 0.2, armR: frozen ? 0.5 : 0.2, hop: frozen ? Math.max(0, Math.sin((t - 111.25) / 0.2 * Math.PI)) * 0.06 * (t < 111.45 ? 1 : 0) : 0,
        yaw: peek * 0.45, tilt: -peek * 0.25 });
      if (peek > 0) C.root.position.x += peek * 0.4;
    } else if (id === 22) {
      // nem dormiu: sentado na beira da cama no escuro, olhando o despertador; a noite inteira passa no relógio
      place(C, Q_(-1.15, 0.6 - 0.62 + 0.08, -0.7), 0);
      const tired = sm((t - 122.6) / 1.2), slow = (Math.round(f) % 52) < 4 ? 1 : 0;
      const turn = 0.55 + Math.sin(t * 0.8) * 0.08 - 0.25 * sm((t - 121.0) / 0.4) * (1 - sm((t - 121.6) / 0.4));
      C.pose({ t, sit: 1, face: tired > 0.5 ? "sad" : "worry", blink: Math.max(slow, tired * 0.35), fwdL: 1.25, fwdR: 1.25, elbowL: 1.6, elbowR: 1.6, armL: 0.1, armR: 0.1,
        yaw: -turn, nod: 0.08 + tired * 0.12 + Math.sin(t * 1.3) * 0.03, tilt: -0.1 + Math.sin(t * 1.1) * 0.05, squash: Math.sin(t * 1.9) * 0.02 });
    } else if (id === 23) {
      // e agora os dois sonham juntos: de noite, a bolha sai da janela dele e a dela vem do outro lado; viram uma só
      const winC = R_(0, 5.2, -6.75), mid = R_(0.3, 6.75, -1.9);
      const wob = (k: number) => 1 + 0.05 * Math.sin(t * 2.6 + k);
      const merge = sm((t - 131.55) / 0.45);
      const rc = 0.85 * eo((t - 130.05) / 0.5) * wob(0), rg = 0.85 * eo((t - 130.35) / 0.5) * wob(2);
      const pc = winC.clone().lerp(R_(-0.25, 6.6, -2.3), sm((t - 130.1) / 1.4)), pg = R_(1.3, 9.6, 3.2).lerp(R_(0.85, 6.9, -1.6), sm((t - 130.3) / 1.3));
      if (merge < 1) {
        this.dreamC.show(pc.lerp(mid, merge), rc * (1 - merge * 0.3), cam, merge > 0.2 ? null : winC, clamp01((t - 130.0) / 0.4) * (1 - merge));
        this.miniGirl.pose({ t, face: "laugh", blink: blink(8), armR: 2.3 + Math.sin(t * 8 + 1) * 0.35, armL: 0.25, hop: Math.abs(Math.sin(t * 5 + 1)) * 0.06 });
        this.dreamG.show(pg.lerp(mid, merge), rg * (1 - merge * 0.3), cam, null, 0);
        this.miniCaio.pose({ t, face: "laugh", blink: blink(7), armR: 2.3 + Math.sin(t * 8) * 0.35, armL: 0.25, hop: Math.abs(Math.sin(t * 5)) * 0.06 });
      } else {
        const r = 1.15 * (1 + 0.15 * back(clamp01((t - 132.0) / 0.4)) - 0.15) * wob(1);
        this.dreamM.show(mid.clone().add(V(0, 0.25 * clamp01((t - 132.0) / 1.2), 0)), r, cam, null, 0);
        this.posePair(t, blink);
      }
      burst(mid, 132.0, 0, 30, 2.0, 0.45);
      heartsUp(mid.clone().add(V(0, 0.6, 0)), 132.1, 0, 8, 1.0, 0.3);
    } else if (id === 10) {
      // só o relógio
    } else if (id === 19) {
      // pra sempre: os dois atravessando a praça de mãos dadas, a bolha em cima, as bolhas da cidade subindo de novo
      stroll(7.5, -3.5);
      const z = 6.6 - 1.05 * (t - 34.95), wph = t * 1.6;
      place(C, V(0.36, 0, z), Math.PI); place(G, V(-0.36, 0, z), Math.PI);
      C.pose({ t, walk: wph, stride: 0.8, face: "laugh", blink: blink(1), armR: 0.62, elbowR: 0.15, yaw: -0.25 });
      G.pose({ t, walk: wph + 0.5, stride: 0.8, face: "laugh", blink: blink(4), armL: 0.62, elbowL: 0.15, yaw: 0.25, tilt: 0.1 });
      const rise = Math.max(0, t - 37.2);
      const bc = V(0, 2.9 + rise * rise * 0.5 + rise * 0.8 + Math.sin(t * 1.6) * 0.06, z + 0.1 - rise * 1.5);
      this.dreamM.show(bc, 0.72 * (1 + rise * 0.25), cam, null, 0);
      this.posePair(t, blink);
      this.bubbles.forEach((b, i) => {
        const x0 = (hash(i) - 0.5) * 40, z0 = -18 + hash(i + 50) * 22, side = hash(i + 9);
        const bx = side < 0.25 ? -16.5 : side < 0.5 ? 16.5 : x0 * 0.6, bz = side < 0.5 ? z0 : -18.5 + hash(i + 31) * 10;
        const tt = t - 36.3 - hash(i + 3) * 1.6; if (tt < 0) return;
        b.visible = true;
        b.position.set(bx + Math.sin(tt * 2 + i) * 0.4, 4 + (i % 4) * 1.5 + tt * 2.4, bz);
        b.scale.setScalar(1.6 + hash(i + 7) * 2.0);
      });
      this.sparks.forEach((p, i) => {
        const tt = t - 35.6 - hash(i) * 3.5; if (tt < 0) return;
        p.visible = true;
        p.position.set((hash(i + 3) - 0.5) * 30, 1 + tt * (2 + hash(i + 4) * 2), -10 + (hash(i + 8) - 0.5) * 24);
        p.scale.setScalar(0.5 + 0.4 * Math.sin(tt * 3 + i) ** 2); p.material.rotation = t * 2 + i;
      });
    }
    return focus;
  }
  /** os dois miniatura de mãos dadas dentro da bolha grande */
  posePair(t: number, blink: (i: number) => number) {
    const k = Math.abs(Math.sin(t * 4));
    this.miniCaio2.pose({ t, face: "laugh", blink: blink(7), armR: 0.75, elbowR: 0.1, armL: 2.2 + Math.sin(t * 8) * 0.3, hop: k * 0.05 });
    this.miniGirl2.pose({ t, face: "laugh", blink: blink(8), armL: 0.75, elbowL: 0.1, armR: 2.2 + Math.sin(t * 8 + 1) * 0.3, hop: k * 0.05 });
  }
}

// ------------------------------------------------------------------ câmera
type Cam = { pos: THREE.Vector3; look: THREE.Vector3; fov: number; roll: number };
type V3 = [number, number, number];
type Key = { t: number; pos: V3; look: V3; fov: number; roll?: number };
const r3 = (x: number, y: number, z: number): V3 => [X0 + x, y, z];
const q3 = (x: number, y: number, z: number): V3 => [X1 + x, y, z];
const KEYS = (id: number): Key[] => {
  switch (id) {
    case 1: return [{ t: 0, pos: [0, 19, 40], look: [0, 9, -12], fov: 40 }, { t: 3.05, pos: [0, 8, 23], look: [0, 10.5, -14], fov: 38 }];
    case 2: return [{ t: 3.05, pos: [3.2, 10.0, -4.6], look: [0.2, 14.0, -11.2], fov: 38, roll: -0.04 }, { t: 5.25, pos: [2.0, 10.9, -6.2], look: [0.1, 13.9, -11.2], fov: 33, roll: -0.07 }];
    case 3: return [{ t: 5.25, pos: q3(1.4, 1.5, 2.7), look: q3(-0.75, 1.35, -1.35), fov: 44 }, { t: 8.5, pos: q3(0.75, 1.95, 2.0), look: q3(-0.65, 1.95, -1.35), fov: 44 }];
    case 4: return [{ t: 8.5, pos: r3(1.5, 1.4, -1.4), look: r3(0, 1.2, -6.8), fov: 42 }, { t: 10.2, pos: r3(1.3, 1.45, -1.9), look: r3(0, 1.25, -5.9), fov: 40 }];
    case 5: return [{ t: 10.2, pos: r3(-0.85, 1.75, -6.55), look: r3(1.2, 1.05, 4.3), fov: 34 }, { t: 11.45, pos: r3(-0.75, 1.72, -6.25), look: r3(1.2, 1.05, 4.3), fov: 30 }];
    case 6: return [{ t: 11.45, pos: r3(0.55, 1.55, -2.5), look: r3(0, 1.62, -4.9), fov: 36 }, { t: 12.55, pos: r3(0.45, 1.55, -2.85), look: r3(0, 1.65, -4.9), fov: 34 }];
    case 7: return [{ t: 12.55, pos: r3(2.0, 8.6, 6.5), look: r3(0.6, 0, 0.4), fov: 60 }, { t: 15.55, pos: r3(1.7, 8.0, 6.3), look: r3(0.3, 0, -0.1), fov: 58 }];
    case 8: return [{ t: 15.55, pos: r3(5.6, 1.2, -5.2), look: r3(-14, 2.8, -7.4), fov: 44 }, { t: 17.7, pos: r3(4.6, 1.15, -5.4), look: r3(-14, 2.6, -7.4), fov: 42 }];
    case 9: return [{ t: 17.7, pos: r3(0.95, 1.0, -4.1), look: r3(0, 1.15, -6.4), fov: 38 }, { t: 18.95, pos: r3(0.8, 1.0, -4.5), look: r3(0, 1.15, -6.4), fov: 36 }];
    case 10: return [{ t: 18.95, pos: [1.4, 7.0, -1.0], look: [0, 13.0, -11.0], fov: 36 }, { t: 20.15, pos: [0.9, 8.6, -3.6], look: [0, 13.3, -11.0], fov: 31 }];
    case 11: return [{ t: 20.15, pos: r3(0.5, 1.3, -1.6), look: r3(1.2, 1.15, 4.3), fov: 36 }, { t: 21.95, pos: r3(0.8, 1.25, 0.2), look: r3(1.2, 1.1, 4.3), fov: 34 }];
    case 12: return [{ t: 21.95, pos: r3(1.1, 1.4, -3.4), look: r3(0.1, 1.3, -7.0), fov: 40 }, { t: 24.65, pos: r3(0.85, 1.42, -4.3), look: r3(0.2, 1.35, -7.0), fov: 38 }];
    case 13: return [{ t: 24.65, pos: r3(0.2, 1.6, -6.0), look: r3(1.2, 1.1, 4.3), fov: 32 }, { t: 25.85, pos: r3(0.25, 1.58, -5.6), look: r3(1.2, 1.1, 4.3), fov: 30 }];
    case 14: return [{ t: 25.85, pos: r3(0.9, 1.4, -2.6), look: r3(0, 1.5, -6.0), fov: 42 }, { t: 26.55, pos: r3(0.8, 1.45, -2.9), look: r3(0, 1.55, -5.8), fov: 42 }];
    case 15: return [{ t: 26.55, pos: r3(1.6, 1.65, 6.5), look: r3(0.3, 1.1, -4.6), fov: 32 }, { t: 28.25, pos: r3(1.1, 1.6, 3.2), look: r3(0.35, 1.15, -4.6), fov: 32 }];
    case 16: return [{ t: 28.25, pos: r3(0.5, 1.5, 1.2), look: r3(0.42, 1.8, -4.35), fov: 44 }, { t: 30.35, pos: r3(0.5, 1.55, 0.6), look: r3(0.42, 1.85, -4.35), fov: 42 }];
    case 17: return [{ t: 30.35, pos: r3(1.7, 1.75, -1.3), look: r3(0.05, 1.95, -4.4), fov: 44 }, { t: 32.6, pos: r3(1.55, 1.8, -1.6), look: r3(0.05, 2.0, -4.4), fov: 42 }];
    case 20: return [{ t: 100, pos: q3(2.25, 1.6, 1.0), look: q3(0.15, 1.45, 1.0), fov: 40 }, { t: 101.5, pos: q3(2.1, 1.6, 1.0), look: q3(0.15, 1.45, 1.0), fov: 40 }];
    case 21: return [{ t: 110, pos: r3(2.2, 2.3, 6.3), look: r3(0.0, 0.9, -2.4), fov: 44 }, { t: 114.2, pos: r3(2.0, 2.2, 5.9), look: r3(-0.4, 0.9, -2.8), fov: 42 }];
    case 22: return [{ t: 120, pos: q3(-0.4, 1.45, 1.9), look: q3(-1.55, 1.05, -1.0), fov: 44 }, { t: 122.6, pos: q3(-0.65, 1.4, 1.6), look: q3(-1.75, 1.0, -1.1), fov: 42 }, { t: 124.4, pos: q3(-1.0, 1.35, 1.35), look: q3(-2.15, 0.98, -1.2), fov: 40 }];
    case 23: return [{ t: 130, pos: r3(0.45, 1.7, 4.6), look: r3(0.2, 5.5, -3.2), fov: 50 }, { t: 133.2, pos: r3(0.45, 1.8, 4.2), look: r3(0.25, 6.2, -2.6), fov: 48 }];
    case 18: return [{ t: 32.6, pos: r3(0.45, 1.6, 1.4), look: r3(0.42, 2.0, -4.35), fov: 44 }, { t: 34.95, pos: r3(0.45, 1.7, 0.7), look: r3(0.42, 2.15, -4.35), fov: 44 }];
    default: return [{ t: 34.95, pos: [0.3, 1.6, 11.2], look: [0, 1.9, 3.5], fov: 42 }, { t: 36.4, pos: [0, 2.8, 12.6], look: [0, 2.8, 1.5], fov: 44 }, { t: 40.0, pos: [0, 19, 40], look: [0, 9, -12], fov: 40 }];
  }
};
const KICKS = [25.9, T.sonho];
export const camAt = (f: number): Cam => {
  const t = f / FPS, s = shotAt(f), ks = KEYS(s.id);
  let i = 0;
  while (i < ks.length - 1 && t >= ks[i + 1].t) i++;
  const a = ks[i], b = ks[Math.min(i + 1, ks.length - 1)];
  const u = b.t > a.t ? (t - a.t) / (b.t - a.t) : 0;
  const w = ks.length > 2 ? sm(u) : lerp(u, sm(u), 0.6);
  const L = (x: V3, y: V3) => V(lerp(x[0], y[0], w), lerp(x[1], y[1], w), lerp(x[2], y[2], w));
  const kick = KICKS.reduce((acc, k) => { const d = t - k; return d >= 0 && d < 0.23 ? acc + (1 - d / 0.23) * 0.03 * (Math.round(d * FPS) % 2 ? 1 : -1) : acc; }, 0);
  const pos = L(a.pos, b.pos); pos.x += kick; pos.y += kick * 0.5;
  let look = L(a.look, b.look);
  return { pos, look, fov: lerp(a.fov, b.fov, w), roll: lerp(a.roll ?? 0, b.roll ?? 0, w) };
};
/** foco da lente por cena */
export const focusAt = (f: number, w: CidadeWorld): THREE.Vector3 => {
  const id = shotAt(f).id, t = f / FPS;
  switch (id) {
    case 2: case 10: return CLOCK.clone();
    case 3: return t > T.sonhou ? Q_(-0.7, 1.9, -1.3) : Q_(-1.1, 1.0, -1.4);
    case 5: case 11: case 13: return GIRL.clone().add(V(0, 1.2, 0));
    case 7: case 8: return w.caio.root.position.clone().add(V(0, 1.0, 0));
    case 15: return R_(0.2, 1.2, -4.4);
    case 16: case 18: return R_(0.42, 1.8, -4.35);
    case 4: return R_(0, 1.3, -6.2);
    case 20: return w.caio.head.getWorldPosition(V(0, 0, 0));
    case 21: return w.caio.root.position.clone().add(V(0, 1.0, 0));
    case 22: return Q_(-1.4, 1.1, -0.8);
    case 23: return R_(0.3, 6.6, -1.9);
    case 6: case 9: case 12: case 14: case 17: return w.caio.root.position.clone().add(V(0, 1.4, 0));
    default: return t < 37 && id === 19 ? w.caio.root.position.clone().add(V(-0.36, 1.4, 0)) : TOWER.clone().add(V(0, 8, 0));
  }
};
/** tamanho do desfoque (px a 1080) por cena. Regra da skill: desfoque LEVE, o fundo sempre legível.
 *  0 no gancho (os primeiros ~12 s) e nos planos abertos, 2-3 nos médios, no máximo 4-5 nos closes. */
export const lensAt = (f: number) => {
  const id = shotAt(f).id;
  if ([1, 2, 3, 4, 7, 10, 19, 20, 21, 23].includes(id)) return 0;
  if ([6, 9, 12, 14, 17, 22].includes(id)) return 4;
  return 3;
};
