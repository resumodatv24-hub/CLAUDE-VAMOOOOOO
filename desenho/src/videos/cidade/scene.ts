// "Nessa cidade, tudo que você sonha vira realidade por 24 horas" — short de 40 s em 3D.
// Um mundo só: a praça com a torre do relógio no centro (z = -14), casas em volta, o prédio da dona Cida à esquerda,
// a rua das casas à direita (o padeiro voa por ela). Tempos das palavras tirados de voz/words.json.
import * as THREE from "three";
import { Char, toon, GRADMAP } from "./chars";
import { NOINK } from "../pisa/ink";

export const FPS = 30;
export const TOTAL = 40 * FPS;

// palavras (s) — voz/words.json
export const T = {
  cidade: 0.53, sonha: 1.75, realidade: 2.31, mas: 3.08, vinte: 3.59, horas: 4.42,
  padeiro: 5.34, voava: 6.15, entregando: 7.18, pao: 7.72, janela: 8.13,
  cida: 9.28, dino: 10.12, predio: 11.05, passear: 12.87,
  leo: 13.63, chovia: 14.25, sorvete: 14.56, sorte: 15.39, fome: 16.52, azar: 17.13, jilo: 18.16,
  noite: 19.6, tiao: 20.28, sonhou: 21.77, relogio: 22.35, parava: 23.23, parou: 24.14,
  sabe: 24.95, dizer: 25.84, se: 26.25, anda: 27.09, vinte2: 27.59, nunca: 28.57, acabam: 28.85,
  agora: 29.65, padeiro2: 30.18, dino2: 31.3, morador: 32.09, leo2: 32.83, jilo2: 33.75,
  porisso: 34.39, ninguem: 35.19, embora: 35.85, cidade2: 36.52,
};
export type Light = "day" | "golden" | "night" | "cycle";
export type Shot = { id: number; a: number; b: number; light: Light };
const S = (id: number, a: number, b: number, light: Light): Shot => ({ id, a: Math.round(a * FPS), b: Math.round(b * FPS), light });
export const SHOTS: Shot[] = [
  S(1, 0, 3.05, "day"),        // a cidade
  S(2, 3.05, 5.15, "cycle"),   // o relógio gira 24 horas (dia -> noite -> dia)
  S(3, 5.15, 8.75, "day"),     // o padeiro voando
  S(4, 8.75, 11.0, "day"),     // dona Cida e o dinossauro
  S(5, 11.0, 13.42, "day"),    // o prédio inteiro segurando a guia
  S(6, 13.42, 15.2, "day"),    // chove sorvete
  S(7, 15.2, 18.8, "day"),     // o Léo e o sorvete de jiló
  S(8, 18.8, 21.7, "night"),   // uma noite: seu Tião dormindo
  S(9, 21.7, 24.9, "night"),   // o relógio para
  S(10, 24.9, 26.2, "day"),    // "sabe o que isso quer dizer?"
  S(11, 26.2, 27.4, "day"),    // o relógio travado
  S(12, 27.4, 29.6, "day"),    // seu Tião entende e ri
  S(13, 29.6, 31.15, "golden"),// o padeiro voa pra sempre
  S(14, 31.15, 32.55, "golden"),// o dinossauro virou morador
  S(15, 32.55, 34.35, "golden"),// o Léo continua comendo jiló
  S(16, 34.35, 40.01, "golden"),// ninguém vai embora
];
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const FLASHES = [5.15, 18.8, 24.9].map((x) => Math.round(x * FPS));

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
const house = (w: number, h: number, d: number, col: string, i: number, opts: { roof?: boolean; balconyCol?: number } = {}) => {
  const g = new THREE.Group();
  g.add(mesh(box(w, h, d), toon(col), V(0, h / 2, 0)));
  g.add(mesh(box(w + 0.08, 0.7, d + 0.08), toon(shade(col, 0.78)), V(0, 0.35, 0)));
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
function shade(hex: string, k: number) { const c = new THREE.Color(hex); c.multiplyScalar(k); return "#" + c.getHexString(); }
const HOUSE_COLS = ["#e9c48a", "#e28a6a", "#f1dcb0", "#d9a75a", "#c97a5a", "#efd28a", "#b8c88a", "#e7b0a0", "#9fc0d0"];

// ------------------------------------------------------------------ objetos
const tree = (s = 1) => {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.16 * s, 0.24 * s, 2.2 * s, 8), toon("#6b4a32"), V(0, 1.1 * s, 0)));
  g.add(mesh(new THREE.SphereGeometry(1.3 * s, 16, 12), toon("#4f9a3c"), V(0, 2.9 * s, 0)));
  g.add(mesh(new THREE.SphereGeometry(0.9 * s, 14, 10), toon("#5fae44"), V(0.5 * s, 3.6 * s, 0.3 * s)));
  return g;
};
const lampPost = () => {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.07, 0.1, 3.4, 8), toon("#2a2f3a"), V(0, 1.7, 0)));
  g.add(mesh(new THREE.SphereGeometry(0.26, 14, 10), lampMat, V(0, 3.55, 0), { cast: false }));
  g.add(mesh(new THREE.ConeGeometry(0.34, 0.25, 8), toon("#2a2f3a"), V(0, 3.85, 0)));
  return g;
};
const bench = () => {
  const g = new THREE.Group();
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

// ------------------------------------------------------------------ o dinossauro (pescoçudo, simpático)
class Dino {
  root = new THREE.Group(); neck: THREE.Mesh[] = []; tail: THREE.Mesh[] = []; head = new THREE.Group(); legs: THREE.Group[] = [];
  faceMat: THREE.MeshBasicMaterial; collar: THREE.Mesh;
  NB = V(0, 2.55, 1.55);
  constructor(faceTex: (blink: number, open: number) => THREE.Texture) {
    const G = toon("#7cc456"), Gd = toon("#5fa83f");
    const body = mesh(new THREE.SphereGeometry(1, 32, 24), G, V(0, 2.15, 0)); body.scale.set(1.25, 1.05, 1.9); this.root.add(body);
    const belly = mesh(new THREE.SphereGeometry(1, 24, 16), toon("#e3eb9a"), V(0, 1.75, 0.2)); belly.scale.set(1.0, 0.7, 1.6); this.root.add(belly);
    for (let i = 0; i < 6; i++) { const sp = mesh(new THREE.SphereGeometry(0.28, 12, 10), Gd, V((i % 2 ? 0.45 : -0.4), 3.05 - Math.abs(i - 2.5) * 0.08, -1.1 + i * 0.42)); sp.scale.set(1, 0.4, 1); this.root.add(sp); }
    for (const [x, z] of [[-0.7, 1.1], [0.7, 1.1], [-0.7, -1.1], [0.7, -1.1]]) {
      const leg = new THREE.Group(); leg.position.set(x, 1.6, z);
      leg.add(mesh(new THREE.CylinderGeometry(0.34, 0.3, 1.55, 14), G, V(0, -0.75, 0)));
      const foot = mesh(new THREE.SphereGeometry(0.36, 14, 10), G, V(0, -1.5, 0.08)); foot.scale.set(1, 0.45, 1.2); leg.add(foot);
      this.legs.push(leg); this.root.add(leg);
    }
    for (let i = 0; i < 12; i++) { const s = mesh(new THREE.SphereGeometry(1, 16, 12), G, V(0, 0, 0)); this.neck.push(s); this.root.add(s); }
    for (let i = 0; i < 10; i++) { const s = mesh(new THREE.SphereGeometry(1, 14, 10), G, V(0, 0, 0)); this.tail.push(s); this.root.add(s); }
    this.collar = mesh(new THREE.TorusGeometry(0.52, 0.08, 8, 24), toon("#e2453c"), V(0, 0, 0)); this.root.add(this.collar);
    const hd = mesh(new THREE.SphereGeometry(0.5, 28, 20), G, V(0, 0, 0.1)); hd.scale.set(1.0, 0.85, 1.25); this.head.add(hd);
    const snout = mesh(new THREE.SphereGeometry(0.36, 20, 14), G, V(0, -0.12, 0.45)); snout.scale.set(1.15, 0.8, 1); this.head.add(snout);
    this.faceMat = new THREE.MeshBasicMaterial({ map: faceTex(0, 0), transparent: true, depthWrite: false });
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.78), this.faceMat); face.position.set(0, 0.02, 0.76); face.layers.set(NOINK); face.renderOrder = 2;
    this.head.add(face);
    for (const sx of [-1, 1]) { const n = mesh(new THREE.SphereGeometry(0.05, 8, 6), toon("#2b4a22"), V(0.12 * sx, -0.02, 0.8)); this.head.add(n); }
    this.root.add(this.head);
    this.root.traverse((o) => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).receiveShadow = false; });
  }
  /** head: posição da cabeça em coordenadas locais do dino */
  curl = 0;
  pose(t: number, walk: number | undefined, head: THREE.Vector3, blink: number, open: number, tex: (b: number, o: number) => THREE.Texture, look?: THREE.Vector3) {
    const ph = walk === undefined ? 0 : walk * Math.PI * 2;
    this.legs.forEach((l, i) => { l.rotation.x = walk === undefined ? 0 : Math.sin(ph + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.32; });
    const P0 = this.NB, P2 = head.clone().add(V(0, -0.25, -0.35));
    const P1 = V(P0.x * 0.5 + P2.x * 0.5, lerp(P0.y, P2.y, 0.75), lerp(P0.z, P2.z, 0.2));
    const N = this.neck.length;
    for (let i = 0; i < N; i++) {
      const u = i / (N - 1), a = (1 - u) ** 2, b = 2 * (1 - u) * u, c = u * u;
      this.neck[i].position.set(a * P0.x + b * P1.x + c * P2.x, a * P0.y + b * P1.y + c * P2.y, a * P0.z + b * P1.z + c * P2.z);
      this.neck[i].scale.setScalar(lerp(0.62, 0.3, u));
    }
    this.collar.position.copy(this.neck[2].position);
    const d = this.neck[3].position.clone().sub(this.neck[1].position).normalize();
    this.collar.quaternion.setFromUnitVectors(V(0, 0, 1), d);
    this.head.position.copy(head);
    const dir = head.clone().sub(this.neck[N - 3].position); dir.y *= 0.3;
    if (look) { const l = look.clone().sub(head); this.head.rotation.set(-Math.atan2(l.y, Math.hypot(l.x, l.z)) * 0.6 + Math.sin(t * 1.3) * 0.05, Math.atan2(l.x, l.z), Math.sin(t * 1.1) * 0.05); }
    else this.head.rotation.set(Math.sin(t * 1.3) * 0.06, Math.atan2(dir.x, dir.z) * 0.6, Math.sin(t * 1.1) * 0.05);
    const sway = Math.sin(t * 2.2) * 0.5;
    for (let i = 0; i < this.tail.length; i++) {
      const u = i / (this.tail.length - 1);
      this.tail[i].position.set(Math.sin(u * 2.2) * sway * u + this.curl * u * u * 2.6, lerp(2.2, 0.75, u) + Math.sin(u * Math.PI) * 0.25, lerp(-1.6, -5.0, u) + this.curl * u * u * 1.8);
      this.tail[i].scale.setScalar(lerp(0.72, 0.16, u));
    }
    this.faceMat.map = tex(blink, open);
  }
}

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

// ------------------------------------------------------------------ o mundo
export const TOWER = V(0, 0, -14);
const CLOCK = V(0, 13.5, -11.0);
const LEO = V(3, 0, 3);
const BENCH = V(6, 0, 5);
const TIAO_D = V(-1.6, 0, -8.6);
const CHAIR = V(-2.1, 0, -10.4);
const DINO_HOME = V(-24, 4.6, -6);
const DINO_WIN = V(-15.7, 8.5, -6);
const BALC = V(16.55, 4.25, -4.5);
const cidaX = (t: number) => -9.5 + 0.95 * (t - 8.75);

export class CidadeWorld {
  root = new THREE.Group();
  sky: THREE.Mesh; moon: THREE.Mesh; sunDisk: THREE.Mesh;
  hemi = new THREE.HemisphereLight("#dcecff", "#b49a78", 1.0);
  sun = new THREE.DirectionalLight("#fff3e0", 2.6);
  fog = new THREE.Fog("#bcd6f0", 40, 260);
  lampLight = new THREE.PointLight("#ffc070", 0, 14, 1.6);
  hourHand = new THREE.Group(); minHand = new THREE.Group(); clockFace: THREE.MeshBasicMaterial;
  baker: Char; neighbor: Char; cida: Char; rope: Char[] = []; leo: Char; tiaoN: Char; tiaoD: Char; walkers: Char[] = [];
  dino: Dino; chair: THREE.Group; leoCone: THREE.Group; leoScoop: THREE.Mesh; basket: THREE.Group; flyBread: THREE.Group;
  scoops: THREE.Mesh[] = []; ropeSegs: THREE.Mesh[] = []; bubbles: THREE.Sprite[] = []; sparks: THREE.Sprite[] = []; zz: THREE.Sprite[] = [];
  bench: THREE.Group; balcony: THREE.Group;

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

    // ---- bonecos
    this.baker = new Char({ shirt: "#f4f1ea", apron: "#e2453c", hat: "chef", hair: "#3a2418", mustache: true, skin: "#f1c7a0" });
    this.basket = basket(); this.baker.holdL.add(this.basket);
    this.flyBread = baguette(); R.add(this.flyBread);
    this.neighbor = new Char({ shirt: "#2f9a5f", hat: "curly", hair: "#2a201a", skin: "#8a5a3c" });
    this.cida = new Char({ shirt: "#8a5ad8", skirt: true, hat: "bun", hair: "#d8d4cc", glasses: true, skin: "#ffe0bf", scale: 0.88 });
    const rLooks = [
      { shirt: "#e2453c", skin: "#ffe0bf", hat: "hair" as const, hair: "#5a3b2a" },
      { shirt: "#f3d35a", skin: "#c99067", hat: "cap" as const, hatCol: "#3f6fb5" },
      { shirt: "#2f8a8a", skin: "#f1c7a0", hat: "bun" as const, hair: "#c9893a", skirt: true },
      { shirt: "#3f6fb5", skin: "#8a5a3c", hat: "curly" as const, hair: "#1d1612" },
    ];
    rLooks.forEach((l) => { const c = new Char(l); this.rope.push(c); R.add(c.root); });
    this.leo = new Char({ shirt: "#f08a2c", hat: "cap", hatCol: "#2f73cf", skin: "#e9b98e", scale: 0.66 });
    this.leoCone = coneMesh(); this.leoScoop = mesh(SCOOP, jiloMat, V(0, 0.1, 0)); this.leoScoop.scale.setScalar(0.7); this.leoCone.add(this.leoScoop); this.leo.hold.add(this.leoCone);
    this.tiaoN = new Char({ shirt: "#7a9ad8", hat: "nightcap", hatCol: "#3f5fb0", hair: "#bdb7ae", mustache: true, skin: "#f1c7a0", scale: 0.9 });
    this.tiaoD = new Char({ shirt: "#8a5a33", hat: "hair", hair: "#bdb7ae", mustache: true, glasses: true, collar: true, tie: "#2f5fa8", skin: "#f1c7a0", scale: 0.9 });
    this.chair.add(this.tiaoN.root);
    const wLooks = [
      { shirt: "#2f9a5f", skin: "#f1c7a0", hat: "hair" as const, hair: "#5a3b2a" }, { shirt: "#e27aa0", skin: "#8a5a3c", hat: "bun" as const, hair: "#1d1612", skirt: true },
      { shirt: "#f2c14e", skin: "#ffe0bf", hat: "bowler" as const, hatCol: "#3a2e2a" }, { shirt: "#3f6fb5", skin: "#e9b98e", hat: "cap" as const, hatCol: "#e2453c" },
      { shirt: "#c46a2f", skin: "#c99067", hat: "hair" as const, hair: "#2a201a" }, { shirt: "#8a5ad8", skin: "#ffe0bf", hat: "panama" as const, hatCol: "#ecd9a2" },
    ];
    wLooks.forEach((l) => { const c = new Char(l); this.walkers.push(c); R.add(c.root); });
    R.add(this.baker.root, this.neighbor.root, this.cida.root, this.leo.root, this.tiaoD.root);
    this.dino = new Dino((b, o) => dinoFace(b, o)); R.add(this.dino.root);
    for (let i = 0; i < 5; i++) { const s = mesh(new THREE.CylinderGeometry(0.025, 0.025, 1, 6), toon("#c23a3a"), V(0, 0, 0)); this.ropeSegs.push(s); R.add(s); }
    for (let i = 0; i < 70; i++) { const s = mesh(SCOOP, jiloMat, V(0, -5, 0)); this.scoops.push(s); R.add(s); }
    // bolhas de sonho, brilhos e Zzz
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
    for (let i = 0; i < 60; i++) { const s = sprite(star, 0.5); (s.material as THREE.SpriteMaterial).color.setRGB(2.2, 2.0, 1.2); this.sparks.push(s); R.add(s); }
    for (let i = 0; i < 3; i++) { const z = sprite(zt, 0.3); this.zz.push(z); R.add(z); }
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
    else P = PAL[s.light];
    (skyMat.uniforms.top.value as THREE.Color).copy(P.top); (skyMat.uniforms.hor.value as THREE.Color).copy(P.hor); skyMat.uniforms.stars.value = P.stars;
    this.sky.position.copy(cam.position);
    this.hemi.color.copy(P.hemiS); this.hemi.groundColor.copy(P.hemiG); this.hemi.intensity = P.hemiI;
    this.sun.color.copy(P.sun); this.sun.intensity = P.sunI;
    const focus = c.look.clone();
    this.sun.position.copy(focus).addScaledVector(P.dir, 120); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera; const Rr = id === 1 || id === 16 || id === 8 ? 32 : 16;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 260; sc.updateProjectionMatrix();
    this.fog.color.copy(P.hor); this.fog.near = P.fogN; this.fog.far = P.fogF;
    scene.fog = this.fog; scene.background = null;
    this.lampLight.intensity = 14 * P.night;
    winMat.color.copy(P.win); lampMat.color.copy(P.lamp); this.clockFace.color.copy(P.clock);
    this.moon.visible = P.night > 0.5; this.moon.position.copy(cam.position).add(V(-0.35, 0.42, -0.84).normalize().multiplyScalar(600));
    this.sunDisk.visible = s.light === "golden"; this.sunDisk.position.copy(cam.position).addScaledVector(V(-0.3, 0.1, -0.95).normalize(), 600);

    // ---- relógio
    let minA: number, hourA: number;
    if (t < 3.05) { minA = 0.6 + t * 0.02; hourA = 1.3; }
    else if (t < 5.15) { const u = sm((t - 3.2) / 1.75); minA = 0.66 + u * Math.PI * 2 * 24; hourA = 1.3 + u * Math.PI * 4; }
    else if (t < T.parou - 0.02) { const slow = t > T.parava ? 1 - 0.85 * clamp01((t - T.parava) / (T.parou - T.parava)) : 1; minA = 2.2 + (t - 18.8) * 0.5 * slow + (t > T.parava ? 0 : 0); hourA = 5.1 + (t - 18.8) * 0.04; }
    else { const tick = t < T.parou + 0.25 ? Math.sin((t - T.parou) * 60) * 0.06 * (1 - (t - T.parou) / 0.25) : 0; minA = 2.2 + (T.parava - 18.8) * 0.5 + 0.3 + tick; hourA = 5.1 + (T.parou - 18.8) * 0.04; }
    if (id === 11 || id === 12 || id === 10) minA += Math.sin(t * 40) * 0.025 * (t > T.se ? 1 : 0);
    this.minHand.rotation.z = -minA; this.hourHand.rotation.z = -hourA;

    // ---- piscadas, gestos
    const blink = (i: number) => { const k = (Math.round(f) + i * 37) % 71; return k === 0 || k === 3 ? 0.5 : k === 1 || k === 2 ? 1 : 0; };
    const back = (x: number) => { const u = clamp01(x), c1 = 1.9, c3 = c1 + 1; return 1 + c3 * (u - 1) ** 3 + c1 * (u - 1) ** 2; };
    const gest = (t0: number, d = 0.32) => (t < t0 - 0.14 ? 0 : t < t0 ? -0.22 * sm((t - (t0 - 0.14)) / 0.14) : back((t - t0) / d));
    const faceTo = (o: THREE.Object3D, x: number, z: number) => Math.atan2(x - o.position.x, z - o.position.z);

    // tudo escondido; cada cena liga o que usa
    const hide = (...xs: THREE.Object3D[]) => xs.forEach((x) => (x.visible = false));
    hide(this.baker.root, this.neighbor.root, this.cida.root, this.leo.root, this.tiaoN.root, this.tiaoD.root, this.dino.root, this.flyBread, ...this.rope.map((r) => r.root), ...this.walkers.map((w) => w.root), ...this.scoops, ...this.ropeSegs, ...this.bubbles, ...this.sparks, ...this.zz);
    this.leoCone.visible = true; this.leoScoop.visible = true; this.leoScoop.material = jiloMat;

    // figurantes passeando na praça (cenas 1, 10-12)
    const stroll = () => this.walkers.forEach((w, i) => {
      w.root.visible = true;
      const r = 3.2 + (i % 3) * 1.3, dir = i % 2 ? 1 : -1, a = i * 1.1 + dir * t * 1.2 / r;
      const cx = 5, cz = 2;
      w.root.position.set(cx + Math.cos(a) * r, 0, cz + Math.sin(a) * r);
      w.root.rotation.y = Math.atan2(-Math.sin(a) * dir, Math.cos(a) * dir);
      w.pose({ t: t + i, walk: t * 1.7 + i * 0.3, face: i % 2 ? "smile" : "neutral", blink: blink(i + 9) });
    });

    if (id === 1 || id === 2) {
      stroll();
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
        if (tt < 0 || tt > 1.6 || id !== 1) return;
        p.visible = true;
        const j = i % 26, x0 = (hash(j) - 0.5) * 40, side = hash(j + 9), z0 = -18 + hash(j + 50) * 22;
        const bx = side < 0.25 ? -16.5 : side < 0.5 ? 16.5 : x0 * 0.6, bz = side < 0.5 ? z0 : -18.5 + hash(j + 31) * 10;
        const a = hash(i + 101) * Math.PI * 2, sp = 1.5 + hash(i + 77) * 2.5;
        p.position.set(bx + Math.cos(a) * sp * tt, 4 + (j % 4) * 1.5 + T.realidade * 2.2 * 0.6 + Math.sin(a) * sp * tt + tt * 1.2, bz + (hash(i + 5) - 0.5) * 2 * tt);
        p.scale.setScalar(0.9 * (1 - tt / 1.6) + 0.15);
        p.material.rotation = t * 3 + i;
      });
    } else if (id === 3) {
      // o padeiro voando pela rua, joga o pão na sacada
      const B = this.baker; B.root.visible = true;
      const z = 10 - 4.2 * (t - 5.15), y = 4.7 + Math.sin(t * 3.2) * 0.18;
      B.root.position.set(12.4, y, z);
      B.root.rotation.order = "YXZ"; B.root.rotation.set(1.15, Math.PI, 0);
      const thr = gest(T.pao - 0.12, 0.3);
      B.pose({ t, fly: 1, face: t > T.pao - 0.3 ? "grin" : "cheer", blink: blink(1), fwdR: 2.9 - thr * 1.2, armR: 0.1 + thr * 0.9, elbowR: 0.1, armL: 0.35, fwdL: 0.6, elbowL: 0.6, nod: -0.85 });
      B.upright(this.basket, Math.PI);
      const N = this.neighbor; N.root.visible = true; N.root.position.copy(BALC); N.root.rotation.set(0, -Math.PI / 2, 0);
      const catchK = gest(T.janela - 0.05, 0.25);
      N.pose({ t, face: t > T.janela ? "laugh" : t > T.pao ? "shock" : "smile", blink: blink(5), fwdR: 0.6 + catchK * 1.4, elbowR: 0.6 - catchK * 0.4, fwdL: catchK * 1.2, elbowL: 0.5, hop: t > T.janela && t < T.janela + 0.3 ? Math.sin(((t - T.janela) / 0.3) * Math.PI) * 0.08 : 0 });
      // o pão voando
      if (t >= T.pao - 0.02) {
        this.flyBread.visible = true;
        const u = clamp01((t - T.pao) / (T.janela - T.pao));
        B.root.updateMatrixWorld(true); N.root.updateMatrixWorld(true);
        const a = V(12.4, 4.9, 10 - 4.2 * (T.pao - 5.15)), b = N.armR.tip.getWorldPosition(V(0, 0, 0));
        if (u < 1) { this.flyBread.position.lerpVectors(a, b, u); this.flyBread.position.y += Math.sin(u * Math.PI) * 1.0; this.flyBread.rotation.set(0, u * 6, u * 3); }
        else { this.flyBread.position.copy(b); this.flyBread.rotation.set(0, 0.3, 0.5); }
      }
    } else if (id === 4 || id === 5) {
      // dona Cida passeando com o dinossauro; o prédio inteiro segura a guia
      const xc = cidaX(t), Cd = this.cida;
      Cd.root.visible = true; Cd.root.position.set(xc, 0, 7); Cd.root.rotation.y = Math.PI / 2;
      const D = this.dino; D.root.visible = true; D.root.position.set(xc + (id === 5 ? 3.7 : 4.6), 0, 6.6); D.root.rotation.set(0, Math.PI / 2, 0); D.curl = id === 5 ? 1 : 0;
      const swoop = id === 4 ? sm((t - (T.dino - 0.3)) / 0.45) : 0;
      D.root.updateMatrixWorld(true);
      const homeHead = id === 5 ? V(-1.6, 3.7 + Math.sin(t * 2) * 0.12, 1.3) : V(0, 5.1 + Math.sin(t * 2) * 0.12, 3.2);
      const near = D.root.worldToLocal(V(xc + 1.15, 1.95, 7.35));
      const hd = homeHead.clone().lerp(near, swoop);
      D.pose(t, t * 0.75, hd, blink(13), swoop > 0.6 ? 1 : 0, dinoFace, swoop > 0.2 || id === 5 ? D.root.worldToLocal(cam.position.clone()) : undefined);
      D.root.position.y = Math.abs(Math.cos(t * 0.75 * Math.PI * 2)) * 0.05;
      const pull = id === 5 ? 1 : 0;
      Cd.pose({ t, walk: t * 1.6, stride: 0.8, face: swoop > 0.4 ? "laugh" : id === 5 ? "grin" : "smile", blink: blink(2), yaw: -0.65 + swoop * 0.4, fwdR: 0.9, elbowR: 0.3, lean: 0.12 + pull * 0.12, tilt: swoop * 0.2,
        armL: 0.3 + swoop * 0.6, fwdL: swoop * 0.8 });
      this.rope.forEach((r, i) => {
        r.root.visible = true;
        r.root.position.set(xc - 1.35 * (i + 1), 0, 7 + (i % 2 ? 0.25 : -0.2)); r.root.rotation.y = Math.PI / 2;
        const k = Math.abs(Math.sin(t * 7 + i * 1.3));
        r.pose({ t: t + i, walk: t * 1.6 + i * 0.25, stride: 0.7, face: i % 2 ? "shock" : "grin", blink: blink(i + 20), yaw: -0.7, fwdR: 0.9 + k * 0.1, fwdL: 0.85, elbowR: 0.3, elbowL: 0.35, lean: 0.25 + 0.06 * k, hop: id === 5 ? k * 0.03 : 0 });
      });
      // guia: coleira -> mão da Cida -> mãos dos vizinhos
      D.root.updateMatrixWorld(true);
      const pts = [D.collar.getWorldPosition(V(0, 0, 0))];
      Cd.root.updateMatrixWorld(true); pts.push(Cd.armR.tip.getWorldPosition(V(0, 0, 0)));
      this.rope.forEach((r) => { r.root.updateMatrixWorld(true); pts.push(r.armR.tip.getWorldPosition(V(0, 0, 0))); });
      this.ropeSegs.forEach((sg, i) => { sg.visible = true; segment(sg, pts[i], pts[i + 1]); });
    } else if (id === 6 || id === 7) {
      // chove sorvete (de jiló)
      const L = this.leo; L.root.visible = true; L.root.position.copy(LEO); L.root.rotation.set(0, 0.15, 0);
      const up = t > T.leo + 0.1 && t < T.sorte ? 1 : 0;
      const raise = sm((t - 15.55) / 0.35) * (1 - sm((t - 16.45) / 0.3));
      const eat = sm((t - 16.6) / 0.4) * (1 - sm((t - T.jilo + 0.02) / 0.12));
      const yuck = t >= T.jilo - 0.04, yk = yuck ? clamp01((t - T.jilo) / 0.25) : 0;
      const face = yuck ? "yuck" : eat > 0.5 ? "talk" : t > 16.35 ? "cheer" : t > T.sorte - 0.05 ? "grin" : t > T.chovia + 0.1 ? "shock" : "neutral";
      const shake = yuck ? Math.sin(t * 38) * 0.12 * (1 - clamp01((t - T.jilo) / 0.5)) : 0;
      L.pose({ t, face, mouth: eat > 0.5 ? Math.abs(Math.sin(t * 9)) : 0, blink: blink(3), nod: up ? -0.45 : raise > 0 ? -0.35 * raise : eat * 0.1,
        fwdR: 0.35 + raise * 2.4 + eat * 0.75 + (yuck ? 0.7 : 0), elbowR: 0.4 + eat * 1.35 - raise * 0.3 - (yuck ? 0.3 : 0), armR: 0.2 + eat * 0.45 + (yuck ? 0.6 * yk : 0),
        armL: 0.25 + (t > T.sorte ? 0.4 : 0) + (yuck ? 0.6 : 0), hop: t > 16.35 && t < 16.65 ? Math.sin(((t - 16.35) / 0.3) * Math.PI) * 0.08 : 0,
        squash: yuck ? 0.12 * (1 - yk) : 0, tilt: shake + (yuck ? 0.15 : 0), lean: yuck ? 0.1 * yk : 0 });
      L.upright(this.leoCone, 0.15);
      // bola caindo certinho na casquinha
      L.root.updateMatrixWorld(true);
      this.leoScoop.visible = t >= 16.35 || id === 6 ? t >= 16.35 : false;
      if (t < 16.35 && t > 15.6) {
        const top = this.leoCone.localToWorld(V(0, 0.1, 0)), s0 = this.scoops[69]; s0.visible = true;
        s0.position.set(top.x, top.y + 0.5 * 12 * (16.35 - t) ** 2, top.z);
      }
      this.scoops.forEach((sp, i) => {
        if (i === 69) return;
        const t0 = T.chovia - 0.6 + hash(i) * 4.2;
        if (t < t0) return;
        sp.visible = true;
        const x = LEO.x + (hash(i + 11) - 0.5) * 9, z = LEO.z + (hash(i + 23) - 0.5) * 6 - 1.5;
        const y = 13 - 0.5 * 11 * (t - t0) ** 2;
        if (y > 0.1) { sp.position.set(x, y, z); sp.scale.set(1, 1.15, 1); }
        else { sp.position.set(x, 0.05, z); sp.scale.set(1.5, 0.35, 1.5); }
      });
    } else if (id === 8 || id === 9) {
      // noite: seu Tião dormindo na cadeira de balanço
      const Ti = this.tiaoN; Ti.root.visible = true;
      Ti.root.position.set(0, 0.55 - 0.62 * 0.9 + 0.08, 0.05);
      this.chair.rotation.x = Math.sin(t * 1.6) * 0.06;
      const sn = Math.sin(t * 2.2);
      Ti.pose({ t, sit: 1, face: "sleep", blink: 1, nod: 0.25 + sn * 0.04, tilt: 0.18, armL: 0.35, armR: 0.35, fwdL: 0.5, fwdR: 0.5, elbowL: 1.0, elbowR: 1.0, squash: sn * 0.03 });
      this.zz.forEach((z, i) => {
        z.visible = id === 8;
        const ph = ((t * 0.55 + i / 3) % 1);
        const base = this.chair.localToWorld(V(0, 1.9, 0.2));
        z.position.set(base.x + 0.25 + ph * 0.7 + Math.sin(ph * 6) * 0.08, base.y + ph * 1.1, base.z);
        z.scale.setScalar(0.18 + ph * 0.3); (z.material as THREE.SpriteMaterial).opacity = Math.sin(ph * Math.PI);
      });
    } else if (id >= 10 && id <= 12) {
      stroll();
      const Ti = this.tiaoD; Ti.root.visible = true; Ti.root.position.copy(TIAO_D);
      Ti.root.rotation.y = faceTo(Ti.root, cam.position.x, cam.position.z) * 0.6 + 0.25;
      const scratch = id === 10 ? sm((t - 25.2) / 0.3) : 0;
      const get = clamp01((t - 27.5) / 0.3), lol = t >= T.nunca - 0.05;
      const k = lol ? Math.abs(Math.sin((t - T.nunca) * 10)) : 0;
      Ti.pose({ t, face: lol ? "laugh" : id === 12 && t > 27.55 ? "shock" : id === 10 && t > T.dizer - 0.2 ? "worry" : "neutral", blink: blink(6),
        nod: id === 10 ? -0.45 + scratch * 0.1 : id === 12 && !lol ? -0.1 : -0.15, tilt: scratch * 0.15,
        fwdR: scratch * 2.7 + (lol ? 2.5 : 0), elbowR: 0.3 + scratch * 1.6, armR: 0.2 + (lol ? 0.4 : 0), armL: 0.2 + (lol ? 2.3 : 0) + get * (lol ? 0 : 0.3), elbowL: 0.25 + (lol ? 0.3 : 0),
        hop: k * 0.1, squash: lol ? (k - 0.5) * 0.1 : -0.06 * get * (1 - clamp01((t - 27.8) / 0.3)), lean: lol ? 0.12 : 0 });
      // o padeiro passando lá no céu, ainda voando
      const B = this.baker; B.root.visible = true; B.root.rotation.order = "YXZ";
      B.root.position.set(-14 + (t - 24.9) * 4.5, 9 + Math.sin(t * 2) * 0.4, -22); B.root.rotation.set(1.15, Math.PI / 2, 0);
      B.pose({ t, fly: 1, face: "cheer", blink: blink(1), fwdR: 2.9, armL: 0.35, fwdL: 0.6, elbowL: 0.6, nod: -0.85 }); B.upright(this.basket, Math.PI / 2);
    } else if (id === 13) {
      const B = this.baker; B.root.visible = true; B.root.rotation.order = "YXZ";
      const u = (t - 29.6) / 1.55;
      const p = baker13(t);
      B.root.position.copy(p); B.root.rotation.set(1.0, Math.atan2(13, -1.4) - 0.35, -0.2);
      const wave = Math.sin(t * 9) * 0.5;
      B.pose({ t, fly: 1, face: "laugh", blink: blink(1), fwdR: 2.9, armL: 1.3 + wave, fwdL: 0.3, elbowL: 0.4, nod: -0.8 }); B.upright(this.basket, Math.atan2(13, -1.4) - 0.35);
    } else if (id === 14 || id === 16) {
      // o dino morando no prédio: o pescoço sai pela janela
      const D = this.dino; D.root.visible = true; D.root.position.copy(DINO_HOME); D.root.rotation.set(0, Math.PI / 2, 0);
      D.root.updateMatrixWorld(true);
      const hw = DINO_WIN.clone().add(V(Math.sin(t * 1.4) * 0.12, Math.sin(t * 2) * 0.1, Math.sin(t * 0.9) * 0.3));
      D.pose(t, undefined, D.root.worldToLocal(hw), blink(13), t > T.dino2 && t < T.morador + 0.4 ? 1 : 0, dinoFace, D.root.worldToLocal(cam.position.clone()));
      if (id === 14) {
        const N = this.neighbor; N.root.visible = true; N.root.position.set(-16.3, 4.85, -2.2); N.root.rotation.set(0, Math.PI / 2 - 0.5, 0);
        N.pose({ t, face: "laugh", blink: blink(5), armR: 2.4 + Math.sin(t * 10) * 0.35, elbowR: 0.3, armL: 0.3 });
      }
    }
    if (id === 15) {
      const L = this.leo; L.root.visible = true; L.root.position.set(BENCH.x - 0.3, 0.45 - 0.62 * 0.66 + 0.06, BENCH.z + 0.05); L.root.rotation.set(0, 0, 0);
      const lick = Math.max(0, Math.sin((t - 32.6) * 4.5));
      const yk = t > T.jilo2 - 0.05 && t < T.jilo2 + 0.55;
      L.pose({ t, sit: 1, face: yk ? "yuck" : lick > 0.4 ? "talk" : "neutral", mouth: lick, blink: blink(3), fwdR: 0.75 + lick * 0.35, elbowR: 1.25 + lick * 0.35, armR: 0.35, armL: 0.3, tilt: yk ? Math.sin(t * 36) * 0.1 : -0.05, nod: 0.1, squash: yk ? 0.06 : 0 });
      L.upright(this.leoCone, 0);
      this.walkers.forEach((w, i) => { if (i > 2) return; w.root.visible = true; w.root.position.set(BENCH.x - 6 + i * 3 + (t - 32.55) * 1.1 * (i % 2 ? 1 : -1), 0, BENCH.z - 5 - i); w.root.rotation.y = i % 2 ? Math.PI / 2 : -Math.PI / 2; w.pose({ t: t + i, walk: t * 1.7, face: "smile", blink: blink(i) }); });
    }
    if (id === 16) {
      // todo mundo na praça acenando; o padeiro dá voltas no céu; brilhos subindo
      const wv = (i: number) => Math.sin(t * 9 + i) * 0.4;
      const group: [Char, number, number][] = [[this.cida, -2.6, 3.2], [this.leo, -1.0, 4.0], [this.tiaoD, 0.6, 3.4], [this.rope[0], 2.2, 3.0], [this.rope[1], -4.2, 2.4], [this.rope[2], 3.8, 2.3], [this.rope[3], -0.2, 1.8], [this.neighbor, 1.6, 1.6]];
      group.forEach(([ch, x, z], i) => {
        ch.root.visible = true; ch.root.position.set(x, 0, z); ch.root.rotation.set(0, faceTo(ch.root, 0, 12) , 0);
        const hop = Math.abs(Math.sin(t * 6 + i * 0.9));
        ch.pose({ t: t + i, face: i % 3 === 1 ? "laugh" : "cheer", blink: blink(i + 2), armR: 2.4 + wv(i), elbowR: 0.3, armL: i % 2 ? 2.3 - wv(i) : 0.3, hop: hop * 0.07, squash: (hop - 0.5) * 0.06 });
      });
      this.leo.upright(this.leoCone, 0);
      const B = this.baker; B.root.visible = true; B.root.rotation.order = "YXZ";
      const a = (t - 34.35) * 1.0;
      B.root.position.set(Math.cos(a) * 6, 6.5 + Math.sin(t * 2.5) * 0.3, -2 + Math.sin(a) * 4);
      const yaw = Math.atan2(-6 * Math.sin(a), 4 * Math.cos(a)); B.root.rotation.set(1.05, yaw, 0.3);
      B.pose({ t, fly: 1, face: "laugh", blink: blink(1), fwdR: 2.9, armL: 1.4 + wv(9), nod: -0.8 }); B.upright(this.basket, yaw);
      this.sparks.forEach((p, i) => {
        const tt = t - 34.6 - hash(i) * 3;
        if (tt < 0) return;
        p.visible = true;
        p.position.set((hash(i + 3) - 0.5) * 30, 1 + tt * (2 + hash(i + 4) * 2), -10 + (hash(i + 8) - 0.5) * 24);
        p.scale.setScalar(0.5 + 0.4 * Math.sin(tt * 3 + i) ** 2); p.material.rotation = t * 2 + i;
      });
    }
    return focus;
  }
}

/** cilindro fino ligando a -> b (a guia) */
function segment(m: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3) {
  const d = b.clone().sub(a), L = Math.max(0.01, d.length());
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
  m.scale.set(1, L, 1);
}

// rosto do dino: olhos grandes e um sorrisão
const dinoCache = new Map<string, THREE.Texture>();
function dinoFace(blink: number, open: number) {
  const key = `${blink}|${open}`;
  const hit = dinoCache.get(key); if (hit) return hit;
  const tex = canvasTex(512, 512, (g) => {
    const INK = "#241726"; g.fillStyle = INK; g.strokeStyle = INK; g.lineCap = "round"; g.lineWidth = 16;
    for (const x of [150, 362]) {
      if (blink >= 1) { g.beginPath(); g.moveTo(x - 40, 170); g.quadraticCurveTo(x, 130, x + 40, 170); g.stroke(); continue; }
      g.fillStyle = "#fffaf0"; g.beginPath(); g.ellipse(x, 160, 52, blink > 0 ? 26 : 62, 0, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = INK; g.beginPath(); g.ellipse(x + (x < 256 ? 10 : -10), 168, 26, blink > 0 ? 14 : 32, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#ffffff"; g.beginPath(); g.arc(x + 2, 154, 10, 0, Math.PI * 2); g.fill();
    }
    g.fillStyle = INK;
    if (open) { g.beginPath(); g.moveTo(170, 330); g.quadraticCurveTo(256, 470, 342, 330); g.closePath(); g.fill(); g.fillStyle = "#e05a62"; g.beginPath(); g.ellipse(256, 392, 40, 22, 0, 0, Math.PI * 2); g.fill(); }
    else { g.beginPath(); g.moveTo(160, 340); g.quadraticCurveTo(256, 420, 352, 340); g.stroke(); }
  });
  dinoCache.set(key, tex);
  return tex;
}

// ------------------------------------------------------------------ câmera
type Cam = { pos: THREE.Vector3; look: THREE.Vector3; fov: number; roll: number };
type Key = { t: number; pos: [number, number, number]; look: [number, number, number]; fov: number; roll?: number };
const bakerZ = (t: number) => 10 - 4.2 * (t - 5.15);
const baker13 = (t: number) => { const u = (t - 29.6) / 1.55; return V(lerp(-4.5, 8.5, u), lerp(2.7, 3.9, u) + Math.sin(t * 3) * 0.15, lerp(7.6, 6.2, u)); };
const KEYS = (id: number): Key[] => {
  switch (id) {
    case 1: return [{ t: 0, pos: [0, 19, 40], look: [0, 9, -12], fov: 40 }, { t: 3.05, pos: [0, 8, 23], look: [0, 10.5, -14], fov: 38 }];
    case 2: return [{ t: 3.05, pos: [3.2, 10.0, -4.6], look: [0.2, 14.0, -11.2], fov: 38, roll: -0.04 }, { t: 5.15, pos: [2.0, 10.9, -6.2], look: [0.1, 13.9, -11.2], fov: 33, roll: -0.07 }];
    case 3: return [{ t: 5.15, pos: [7.0, 4.0, 12.5], look: [12.4, 4.7, 9.4], fov: 40 }, { t: 7.4, pos: [7.4, 4.3, bakerZ(7.4) + 3.0], look: [12.4, 4.8, bakerZ(7.4) - 0.3], fov: 40 },
      { t: 8.75, pos: [9.0, 4.4, -0.8], look: [15.8, 5.3, -4.5], fov: 38 }];
    case 4: return [{ t: 8.75, pos: [cidaX(8.75) + 1.3, 1.3, 10.4], look: [cidaX(8.75) + 0.25, 1.3, 7], fov: 40 }, { t: 9.95, pos: [cidaX(9.95) + 1.4, 1.35, 10.5], look: [cidaX(9.95) + 0.35, 1.35, 7], fov: 40 }, { t: 11.0, pos: [cidaX(11) + 1.9, 1.75, 11.6], look: [cidaX(11) + 0.6, 1.7, 7], fov: 44 }];
    case 5: return [{ t: 11.0, pos: [cidaX(11) + 6.8, 2.5, 18.2], look: [cidaX(11) + 2.3, 2.5, 7], fov: 56 }, { t: 13.42, pos: [cidaX(13.42) + 6.2, 2.4, 17.2], look: [cidaX(13.42) + 2.3, 2.5, 7], fov: 54 }];
    case 6: return [{ t: 13.42, pos: [3.5, 0.42, 6.0], look: [3.0, 2.9, 1.5], fov: 54 }, { t: 15.2, pos: [3.4, 0.45, 5.6], look: [3.0, 2.6, 1.8], fov: 50 }];
    case 7: return [{ t: 15.2, pos: [3.7, 1.0, 6.4], look: [3.0, 0.95, 3.0], fov: 32 }, { t: 18.1, pos: [3.55, 0.97, 5.8], look: [3.0, 0.9, 3.0], fov: 30 }, { t: 18.8, pos: [3.5, 0.96, 5.6], look: [3.0, 0.9, 3.0], fov: 29, roll: 0.04 }];
    case 8: return [{ t: 18.8, pos: [2.5, 5.5, 20], look: [0, 7.5, -12], fov: 46 }, { t: 21.7, pos: [-0.4, 1.7, -6.0], look: [-2.1, 1.1, -10.4], fov: 40 }];
    case 9: return [{ t: 21.7, pos: [1.4, 7.0, -1.0], look: [0, 13.0, -11.0], fov: 36 }, { t: 24.9, pos: [0.7, 9.4, -4.6], look: [0, 13.3, -11.0], fov: 31 }];
    case 10: return [{ t: 24.9, pos: [-0.75, 1.4, -5.4], look: [-1.6, 1.5, -8.6], fov: 38 }, { t: 26.2, pos: [-0.8, 1.38, -5.7], look: [-1.6, 1.5, -8.6], fov: 35 }];
    case 11: return [{ t: 26.2, pos: [0.9, 11.0, -6.0], look: [0, 13.5, -11.2], fov: 30 }, { t: 27.4, pos: [0.7, 11.4, -6.6], look: [0, 13.5, -11.2], fov: 27 }];
    case 12: return [{ t: 27.4, pos: [-0.9, 1.35, -6.5], look: [-1.6, 1.45, -8.6], fov: 34 }, { t: 28.4, pos: [-0.9, 1.33, -6.3], look: [-1.6, 1.45, -8.6], fov: 34 }, { t: 29.6, pos: [-0.8, 1.4, -5.2], look: [-1.6, 1.6, -8.6], fov: 42 }];
    case 13: return [{ t: 29.6, pos: [1.6, 2.0, 12.6], look: [0, 3.4, 5], fov: 46 }, { t: 31.15, pos: [2.6, 2.2, 12.4], look: [12, 5.3, -3], fov: 46 }];
    case 14: return [{ t: 31.15, pos: [-11.2, 6.6, -1.6], look: [-15.7, 8.3, -5.8], fov: 38 }, { t: 32.55, pos: [-11.8, 7.0, -2.4], look: [-15.7, 8.4, -5.9], fov: 34 }];
    case 15: return [{ t: 32.55, pos: [BENCH.x - 0.1, 0.95, BENCH.z + 2.8], look: [BENCH.x - 0.3, 0.8, BENCH.z], fov: 36 }, { t: 34.35, pos: [BENCH.x - 0.2, 0.92, BENCH.z + 2.4], look: [BENCH.x - 0.3, 0.8, BENCH.z], fov: 34 }];
    default: return [{ t: 34.35, pos: [0, 1.5, 9.5], look: [0, 1.6, 2.5], fov: 42 }, { t: 36.2, pos: [0, 3.2, 13], look: [0, 3.2, 0], fov: 44 }, { t: 40.0, pos: [0, 16, 36], look: [0, 8.5, -10], fov: 44 }];
  }
};
const KICKS = [T.dino, 16.35, T.jilo, T.parou];
export const camAt = (f: number): Cam => {
  const t = f / FPS, s = shotAt(f), ks = KEYS(s.id);
  let i = 0;
  while (i < ks.length - 1 && t >= ks[i + 1].t) i++;
  const a = ks[i], b = ks[Math.min(i + 1, ks.length - 1)];
  const u = b.t > a.t ? (t - a.t) / (b.t - a.t) : 0;
  const w = ks.length > 2 ? sm(u) : lerp(u, sm(u), 0.6);
  const L = (x: [number, number, number], y: [number, number, number]) => V(lerp(x[0], y[0], w), lerp(x[1], y[1], w), lerp(x[2], y[2], w));
  // shot 4/5/3: acompanha o personagem que anda
  const kick = KICKS.reduce((acc, k) => { const d = t - k; return d >= 0 && d < 0.23 ? acc + (1 - d / 0.23) * (k === T.parou || k === T.jilo ? 0.05 : 0.03) * (Math.round(d * FPS) % 2 ? 1 : -1) : acc; }, 0);
  const pos = L(a.pos, b.pos); pos.x += kick; pos.y += kick * 0.5;
  let look = s.id === 13 ? baker13(t).add(V(0, -0.3, 0)) : L(a.look, b.look);
  if (s.id === 3) {
    const k = sm((t - 7.7) / 0.7);
    look = V(12.4, 4.8, bakerZ(t) - 0.6).lerp(V(15.8, 5.3, -4.5), k);
    pos.copy(V(7.0, 4.2, bakerZ(t) + 3.4).lerp(V(9.4, 4.5, -0.4), k)); pos.x += kick;
  }
  return { pos, look, fov: lerp(a.fov, b.fov, w), roll: lerp(a.roll ?? 0, b.roll ?? 0, w) };
};
/** foco da lente por cena */
export const focusAt = (f: number, w: CidadeWorld): THREE.Vector3 => {
  const id = shotAt(f).id, t = f / FPS;
  switch (id) {
    case 2: case 9: case 11: return CLOCK.clone();
    case 3: return w.baker.root.position.clone();
    case 4: return w.cida.root.position.clone().add(V(0, 1.3, 0));
    case 5: return w.cida.root.position.clone().add(V(0, 1.3, 0));
    case 6: case 7: return LEO.clone().add(V(0, 0.9, 0));
    case 8: return t > 20.5 ? CHAIR.clone().add(V(0, 1.2, 0)) : CLOCK.clone();
    case 10: case 12: return TIAO_D.clone().add(V(0, 1.4, 0));
    case 13: return w.baker.root.position.clone();
    case 14: return DINO_WIN.clone();
    case 15: return BENCH.clone().add(V(0, 0.9, 0));
    default: return t < 36 && id === 16 ? V(0, 1.4, 3) : TOWER.clone().add(V(0, 8, 0));
  }
};
/** tamanho do desfoque (px a 1080) por cena */
export const lensAt = (f: number) => {
  const id = shotAt(f).id, t = f / FPS;
  if (id === 1) return 0;
  if (id === 16) return t < 36 ? 8 * (1 - clamp01((t - 34.35) / 1.6)) : 0;
  if (id === 2 || id === 9 || id === 11) return 5;
  if (id === 8) return t > 20.5 ? 7 : 0;
  if (id === 3 || id === 13 || id === 14 || id === 5) return 7;
  return 12;
};
