// "Nessa cidade, os amigos imaginários são de verdade" — short de 60 s em 3D.
// Três lugares num mundo só: a praça do chafariz na origem (de dia e no fim da tarde, com a rua do sul), o quarto da
// Lia em x = 1000 (com o forte de cobertor, que desmonta e monta de novo) e o quarto do Nico em x = 2000.
// Tempos: voz/amigo/words.json (a voz do ElevenLabs já encaixada; warp.ts é a identidade).
import * as THREE from "three";
import { Char, toon, GRADMAP } from "./chars";
import { NOINK } from "../pisa/ink";

export const FPS = 30;
export const TOTAL = 60 * FPS;

// palavras (s, voz do ElevenLabs encaixada)
export const T = {
  amigos: 1.18, verdade: 3.0, gente: 3.87, bicho: 4.53, existe: 5.42, esquece: 7.38, sumindo: 8.98, pedir: 9.82,
  adianta: 11.08, velhinhos: 12.52, deles: 13.75, nico: 14.35, lia: 15.01, forte: 16.66, cobertor: 17.16, nunca: 19.09,
  imaginario: 20.05, pensava: 20.83, pensava2: 21.44, nada: 22.25, umdia: 23.13, mao: 23.97, transparente: 25.28,
  correu: 26.57, casa: 27.08, braco: 28.09, sumiu: 28.43, ela: 28.85, olhou: 29.37, comecou: 30.47, desmontar: 31.05,
  forte2: 31.63, ai: 32.11, entendeu: 32.64, amigo: 33.37, imaginario2: 33.72, era: 34.31, ele: 34.54, porisso: 35.3,
  outros: 36.22, pediu: 37.84, gritou: 38.25, nada2: 38.66, entao: 39.53, ideia: 41.23, montou: 41.73, novo: 42.69,
  deixou: 43.17, carta: 43.8, lia2: 44.66, voltou: 44.87, leu: 45.37, carta2: 45.81, lembrou: 46.47, prometeu: 47.19,
  esquecer: 48.32, praca: 49.65, finalmente: 50.42, imaginou: 51.04, amigo2: 51.82, saiu: 52.36, hipo: 53.0,
  mas: 53.88, suficiente: 54.6, comenta: 57.0, hipo2: 57.6,
};

// luz: day (praça de dia), golden (praça no fim da tarde), memo (lembrança em sépia), inL (quarto da Lia), inN (quarto do Nico)
export type Light = "day" | "golden" | "memo" | "inL" | "inN";
export type Shot = { id: number; a: number; b: number; light: Light };
const S = (id: number, a: number, b: number, light: Light): Shot => ({ id, a: Math.round(a * FPS), b: Math.round(b * FPS), light });
export const SHOTS: Shot[] = [
  S(0, 0, 1.6, "inN"),          // primeiro quadro = capa no feed: o Nico em choque com a mão transparente (+ título)
  S(1, 1.6, 3.65, "day"),       // a praça vista de cima, cheia de amigos imaginários
  S(2, 3.65, 4.53, "day"),      // tem gente: o menino e o amigo de cartola azul
  S(3, 4.53, 6.18, "day"),      // e bicho: a menina e o bicho rosa de chifrinho
  S(4, 6.18, 9.67, "day"),      // o rapaz no celular, o bicho verde sumindo
  S(5, 9.67, 11.63, "day"),     // o bicho pede, puxa a manga, e some
  S(6, 11.63, 14.18, "day"),    // os velhinhos com o passarinho e a ovelha
  S(7, 14.18, 16.5, "day"),     // o Nico e a Lia brincando de pega-pega
  S(8, 16.5, 18.53, "inL"),     // dentro do forte de cobertor
  S(9, 18.53, 20.83, "day"),    // o Nico no banco olhando os outros com os amigos deles
  S(10, 20.83, 23.13, "day"),   // pensava, pensava... e nada
  S(11, 23.13, 26.23, "inN"),   // acorda: a mão transparente
  S(12, 26.23, 28.85, "day"),   // corre pela rua e o braço some
  S(13, 28.85, 30.32, "inL"),   // a Lia nem olha
  S(14, 30.32, 32.11, "inL"),   // a Lia desmonta o forte
  S(15, 32.11, 35.3, "inL"),    // ele entende
  S(16, 35.3, 37.42, "memo"),   // lembrança: ninguém nunca viu ele, a bola passa por dentro
  S(17, 37.42, 39.53, "inL"),   // pediu, gritou, nada
  S(18, 39.53, 41.73, "inL"),   // a ideia
  S(19, 41.73, 44.45, "inL"),   // monta o forte de novo e deixa a carta
  S(20, 44.45, 47.0, "inL"),    // a Lia volta, lê, lembra
  S(21, 47.0, 49.5, "inL"),     // promessa de dedinho
  S(22, 49.5, 52.36, "golden"), // na praça, o Nico imagina
  S(23, 52.36, 53.88, "golden"),// puf: um hipopótamo
  S(24, 53.88, 55.5, "golden"), // mas era o suficiente: abraço
  S(25, 55.5, 60.0, "golden"),  // fim: os três pela praça, a câmera sobe
];
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const FLASHES = [T.saiu].map((x) => Math.round(x * FPS));
/** correção de cor por quadro */
export type GradeName = "day" | "golden" | "memo";
export const gradeAt = (f: number): GradeName => { const L = shotAt(f).light; return L === "golden" ? "golden" : L === "memo" ? "memo" : "day"; };

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const sm = (x: number) => { const u = clamp01(x); return u * u * u * (u * (6 * u - 15) + 10); };
const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const hash = (i: number) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const back = (x: number) => { const u = clamp01(x), c1 = 1.9, c3 = c1 + 1; return 1 + c3 * (u - 1) ** 3 + c1 * (u - 1) ** 2; };
const pulse = (t: number, t0: number, d = 0.35) => (t > t0 && t < t0 + d ? Math.sin(((t - t0) / d) * Math.PI) : 0);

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
const own = (c: string) => new THREE.MeshToonMaterial({ color: c, gradientMap: GRADMAP });
const mesh = (g: THREE.BufferGeometry, m: THREE.Material, pos: THREE.Vector3, opts: { cast?: boolean; recv?: boolean; noink?: boolean } = {}) => {
  const x = new THREE.Mesh(g, m);
  x.position.copy(pos);
  x.castShadow = opts.cast ?? true; x.receiveShadow = opts.recv ?? true;
  if (opts.noink) x.layers.set(NOINK);
  return x;
};
const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const sph = (r: number, a = 20, b = 14) => new THREE.SphereGeometry(r, a, b);
const sprite = (tex: THREE.Texture, size: number) => {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }));
  s.scale.setScalar(size); s.layers.set(NOINK); return s;
};
function shade(hex: string, k: number) { const c = new THREE.Color(hex); c.multiplyScalar(k); return "#" + c.getHexString(); }
/** transparência de um grupo inteiro (bicho imaginário sumindo); some de verdade em 0 e sai do contorno */
const fadeObj = (o: THREE.Object3D, a: number) => o.traverse((x) => {
  const m = x as THREE.Mesh; if (!m.isMesh) return;
  const mt = m.material as THREE.Material, tr = a < 0.999 || !!m.userData.face;
  if (mt.transparent !== tr) { mt.transparent = tr; mt.needsUpdate = true; }
  mt.opacity = a; if (!m.userData.face) { mt.depthWrite = a > 0.6; m.layers.set(a < 0.98 ? NOINK : 0); m.castShadow = a > 0.5; }
  m.visible = a > 0.01;
});

const windowTex = canvasTex(128, 176, (g) => {
  g.fillStyle = "#f3efe4"; g.fillRect(0, 0, 128, 176);
  g.fillStyle = "#9cc9ec"; g.fillRect(12, 12, 104, 152);
  g.fillStyle = "#c4e0f6"; g.fillRect(12, 12, 104, 56);
  g.fillStyle = "#f3efe4"; g.fillRect(60, 12, 8, 152); g.fillRect(12, 84, 104, 8);
  g.strokeStyle = "#1a1418"; g.lineWidth = 6; g.strokeRect(3, 3, 122, 170);
});
const winMat = new THREE.MeshBasicMaterial({ map: windowTex, color: new THREE.Color(1, 1, 1) });
// céu pintado (janela de dentro de casa): nunca o vazio preto
const paintedSky = (morning: boolean) => canvasTex(256, 256, (g) => {
  const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, morning ? "#7fb6ea" : "#5ea0e6"); gr.addColorStop(1, morning ? "#ffe0b0" : "#cfe8ff");
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  if (morning) { g.fillStyle = "#fff1b8"; g.beginPath(); g.arc(190, 190, 34, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = "rgba(255,255,255,.92)";
  for (const [x, y, r] of [[60, 70, 26], [88, 62, 32], [118, 74, 24], [170, 110, 20], [196, 104, 26], [222, 116, 18]]) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = "#7fbf5a"; g.beginPath(); g.ellipse(80, 262, 140, 50, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#6aae4a"; g.beginPath(); g.ellipse(220, 270, 120, 46, 0, 0, Math.PI * 2); g.fill();
});

// ------------------------------------------------------------------ casa (frente em +z local)
const ROOFS = ["#d8584a", "#3f6fb5", "#e08a3a", "#5a9a6a", "#9a5ab8"];
const shutterCols = ["#3f6fb5", "#e05a8a", "#2f9a8a", "#f2a23a", "#7a5ad8"];
const HOUSE_COLS = ["#ffd98a", "#9fd8d0", "#ffb3a7", "#c8b6f0", "#bfe39a", "#f7c6e0", "#a8d0f6", "#ffe3b0"];
const house = (w: number, h: number, d: number, col: string, i: number) => {
  const g = new THREE.Group(); g.name = "casa";
  g.add(mesh(box(w, h, d), toon(col), V(0, h / 2, 0)));
  g.add(mesh(box(w + 0.08, 0.7, d + 0.08), toon(shade(col, 0.78)), V(0, 0.35, 0)));
  g.add(mesh(box(w + 0.3, 0.28, d + 0.3), toon(shade(col, 0.85)), V(0, h - 0.14, 0)));
  const rh = Math.min(2.8, w * 0.36);
  const sh = new THREE.Shape([new THREE.Vector2(-w / 2 - 0.35, 0), new THREE.Vector2(w / 2 + 0.35, 0), new THREE.Vector2(0, rh)]);
  const geo = new THREE.ExtrudeGeometry(sh, { depth: d + 0.5, bevelEnabled: false }); geo.translate(0, 0, -(d + 0.5) / 2);
  g.add(mesh(geo, toon(ROOFS[i % ROOFS.length]), V(0, h, 0)));
  g.add(mesh(box(0.7, 1.6, 0.7), toon(shade(col, 0.65)), V(w * 0.25, h + rh * 0.6, -d * 0.15)));
  const floors = Math.max(1, Math.round(h / 3.2));
  const n = Math.max(1, Math.floor(w / 2.4));
  const scol = shutterCols[i % shutterCols.length];
  for (let k = 0; k < floors; k++) for (let c = 0; c < n; c++) {
    const x = -w / 2 + (w * (c + 0.5)) / n, y = 1.7 + k * 3.1;
    if (k === 0 && c === Math.floor(n / 2)) {
      g.add(mesh(box(1.1, 2.1, 0.1), toon(["#3f6fb5", "#d8584a", "#2f9a8a"][i % 3]), V(x, 1.05, d / 2 + 0.03)));
      g.add(mesh(box(1.4, 0.16, 0.25), toon(shade(col, 0.7)), V(x, 2.2, d / 2 + 0.1)));
      continue;
    }
    g.add(mesh(new THREE.PlaneGeometry(0.95, 1.3), winMat, V(x, y, d / 2 + 0.02), { cast: false }));
    for (const s of [-1, 1]) g.add(mesh(box(0.42, 1.34, 0.06), toon(scol), V(x + s * 0.7, y, d / 2 + 0.04)));
    g.add(mesh(box(1.2, 0.1, 0.2), toon(shade(col, 0.75)), V(x, y - 0.72, d / 2 + 0.08)));
    for (let q = 0; q < 3; q++) g.add(mesh(sph(0.11, 8, 6), toon(["#e05a8a", "#ffd23a", "#ff8a3a"][(q + i) % 3]), V(x - 0.3 + q * 0.3, y - 0.6, d / 2 + 0.14)));
  }
  return g;
};

// ------------------------------------------------------------------ objetos
const tree = (s = 1) => {
  const t = new THREE.Group(); t.name = "árvore";
  t.add(mesh(new THREE.CylinderGeometry(0.22 * s, 0.32 * s, 2.6 * s, 9), toon("#7a5236"), V(0, 1.3 * s, 0)));
  t.add(mesh(sph(1.7 * s, 16, 12), toon("#5fae44"), V(0, 3.5 * s, 0)));
  t.add(mesh(sph(1.2 * s, 14, 10), toon("#6fc054"), V(0.7 * s, 4.3 * s, 0.4 * s)));
  t.add(mesh(sph(1.0 * s, 14, 10), toon("#4f9a3c"), V(-0.8 * s, 3.9 * s, -0.3 * s)));
  return t;
};
const lampPost = () => {
  const g = new THREE.Group(); g.name = "poste";
  g.add(mesh(new THREE.CylinderGeometry(0.07, 0.1, 3.4, 8), toon("#2f4f6a"), V(0, 1.7, 0)));
  g.add(mesh(sph(0.24, 14, 10), toon("#fff4d0"), V(0, 3.55, 0)));
  g.add(mesh(new THREE.ConeGeometry(0.34, 0.25, 8), toon("#2f4f6a"), V(0, 3.85, 0)));
  return g;
};
const bench = () => {
  const g = new THREE.Group(); g.name = "banco";
  g.add(mesh(box(1.8, 0.1, 0.5), toon("#c8783a"), V(0, 0.45, 0)));
  g.add(mesh(box(1.8, 0.4, 0.08), toon("#c8783a"), V(0, 0.8, -0.24)));
  for (const x of [-0.75, 0.75]) g.add(mesh(box(0.08, 0.45, 0.45), toon("#2f4f6a"), V(x, 0.22, 0)));
  return g;
};
/** cadeira com o encosto alto (o forte se apoia nele): assento no centro, encosto em z local = -0,19 */
const chair = () => {
  const g = new THREE.Group(); g.name = "cadeira";
  const c = toon("#e2a050");
  g.add(mesh(box(0.42, 0.05, 0.42), c, V(0, 0.45, 0)));
  for (const [x, z] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) g.add(mesh(box(0.04, 0.45, 0.04), c, V(x, 0.225, z)));
  for (const x of [-0.18, 0.18]) g.add(mesh(box(0.045, 0.9, 0.045), c, V(x, 0.9, -0.19)));
  g.add(mesh(box(0.42, 0.12, 0.04), c, V(0, 1.29, -0.19)));
  g.add(mesh(box(0.42, 0.08, 0.035), c, V(0, 0.95, -0.19)));
  return g;
};
const teddy = () => {
  const g = new THREE.Group(); g.name = "ursinho";
  const c = toon("#a8703a");
  g.add(mesh(sph(0.11, 14, 10), c, V(0, 0.12, 0)));
  g.add(mesh(sph(0.085, 14, 10), c, V(0, 0.27, 0.01)));
  for (const s of [-1, 1]) {
    g.add(mesh(sph(0.035, 8, 6), c, V(s * 0.065, 0.34, 0)));
    g.add(mesh(sph(0.045, 8, 6), c, V(s * 0.1, 0.04, 0.04)));
    g.add(mesh(sph(0.04, 8, 6), c, V(s * 0.12, 0.16, 0.02)));
  }
  g.add(mesh(sph(0.035, 8, 6), toon("#e9cfa0"), V(0, 0.255, 0.08)));
  g.add(mesh(sph(0.012, 6, 4), toon("#241726"), V(0, 0.27, 0.112)));
  for (const s of [-1, 1]) g.add(mesh(sph(0.012, 6, 4), toon("#241726"), V(s * 0.03, 0.3, 0.078)));
  return g;
};

// ------------------------------------------------------------------ sprites
const glowTex = canvasTex(128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 4, 64, 64, 62); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.35, "rgba(255,255,255,.55)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
});
const starTex = canvasTex(128, 128, (g) => {
  g.fillStyle = "#ffd43a"; g.strokeStyle = "#241726"; g.lineWidth = 7; g.lineJoin = "round"; g.beginPath();
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 - Math.PI / 2, r = i % 2 ? 24 : 56; g.lineTo(64 + Math.cos(a) * r, 66 + Math.sin(a) * r); }
  g.closePath(); g.fill(); g.stroke();
  g.fillStyle = "rgba(255,255,255,.8)"; g.beginPath(); g.ellipse(54, 46, 8, 5, -0.6, 0, Math.PI * 2); g.fill();
});
const sparkTex = canvasTex(128, 128, (g) => {
  g.fillStyle = "#fff3b0"; g.beginPath();
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 - Math.PI / 2, r = i % 2 ? 16 : 60; g.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); }
  g.closePath(); g.fill();
});
const heartTex = canvasTex(128, 128, (g) => {
  g.fillStyle = "#ff5a8a"; g.strokeStyle = "#241726"; g.lineWidth = 7; g.lineJoin = "round";
  g.beginPath(); g.moveTo(64, 108); g.bezierCurveTo(10, 70, 14, 22, 46, 24); g.bezierCurveTo(58, 25, 64, 36, 64, 44); g.bezierCurveTo(64, 36, 70, 25, 82, 24); g.bezierCurveTo(114, 22, 118, 70, 64, 108); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = "rgba(255,255,255,.75)"; g.beginPath(); g.ellipse(42, 44, 9, 6, -0.7, 0, Math.PI * 2); g.fill();
});
/** nuvenzinha de "puf" (contorno escuro por fora, miolo branco) */
const puffTex = canvasTex(256, 256, (g) => {
  const C: [number, number, number][] = [[128, 140, 62], [76, 150, 46], [180, 150, 48], [104, 96, 48], [158, 98, 44], [128, 186, 44]];
  g.fillStyle = "#3a3048"; for (const [x, y, r] of C) { g.beginPath(); g.arc(x, y, r + 7, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = "#ffffff"; for (const [x, y, r] of C) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = "#e6e2f0"; for (const [x, y, r] of C) { g.beginPath(); g.arc(x + r * 0.2, y + r * 0.3, r * 0.55, 0, Math.PI * 2); g.fill(); }
});
const cloudTex = canvasTex(256, 128, (g) => {
  g.fillStyle = "#ffffff";
  for (const [x, y, r] of [[70, 84, 36], [112, 64, 46], [158, 74, 40], [196, 88, 30], [130, 92, 36]]) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = "rgba(200,215,240,.6)"; g.fillRect(40, 100, 180, 14);
});
// a carta: papel creme com dois bonequinhos de mãos dadas e um coração (sem letra nenhuma)
const letterTex = canvasTex(256, 192, (g) => {
  g.fillStyle = "#fff6e0"; g.fillRect(0, 0, 256, 192);
  g.strokeStyle = "#c9b48a"; g.lineWidth = 3; g.strokeRect(6, 6, 244, 180);
  g.strokeStyle = "#3a6fb5"; g.lineWidth = 4; g.lineCap = "round";
  for (const [x, y] of [[30, 24], [30, 44]]) { g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 12; k++) g.lineTo(x + 8 + k * 14, y + (k % 2 ? -4 : 4)); g.stroke(); }
  const kid = (x: number, col: string) => {
    g.strokeStyle = "#241726"; g.lineWidth = 5; g.fillStyle = col;
    g.beginPath(); g.arc(x, 92, 16, 0, Math.PI * 2); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(x, 108); g.lineTo(x, 146); g.moveTo(x, 146); g.lineTo(x - 12, 172); g.moveTo(x, 146); g.lineTo(x + 12, 172); g.stroke();
  };
  kid(92, "#36b3a8"); kid(164, "#e05a8a");
  g.beginPath(); g.moveTo(92, 120); g.lineTo(164, 120); g.stroke();
  g.fillStyle = "#ff5a8a"; g.beginPath(); g.moveTo(128, 100); g.bezierCurveTo(104, 84, 110, 62, 124, 66); g.bezierCurveTo(128, 67, 128, 72, 128, 74); g.bezierCurveTo(128, 72, 128, 67, 132, 66); g.bezierCurveTo(146, 62, 152, 84, 128, 100); g.fill();
});

// ------------------------------------------------------------------ céu
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: new THREE.Color("#3f86e0") }, hor: { value: new THREE.Color("#bfe0ff") } },
  vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);} ",
  fragmentShader: `uniform vec3 top; uniform vec3 hor; varying vec3 vP;
  void main(){ float u = clamp(vP.y*1.6,0.0,1.0); gl_FragColor = vec4(mix(hor, top, pow(u,0.7)),1.0);} `,
});

// ------------------------------------------------------------------ bichos imaginários
type Expr = "happy" | "plead" | "laugh" | "wow";
const faceCache = new Map<string, THREE.Texture>();
const critFace = (e: Expr) => {
  let t = faceCache.get(e); if (t) return t;
  t = canvasTex(256, 256, (g) => {
    const big = e === "plead" || e === "wow";
    for (const s of [-1, 1]) {
      const x = 128 + s * 44, y = 112;
      g.fillStyle = "#ffffff"; g.strokeStyle = "#241726"; g.lineWidth = 7;
      if (e === "laugh") { g.lineWidth = 9; g.lineCap = "round"; g.beginPath(); g.arc(x, y + 10, 22, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); continue; }
      g.beginPath(); g.ellipse(x, y, 30, 36, 0, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = "#241726"; g.beginPath(); g.arc(x - s * 3, y + 8, big ? 22 : 16, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#ffffff"; g.beginPath(); g.arc(x - s * 3 - 7, y, big ? 8 : 6, 0, Math.PI * 2); g.fill(); g.beginPath(); g.arc(x - s * 3 + 6, y + 14, 3, 0, Math.PI * 2); g.fill();
      if (e === "plead") { g.strokeStyle = "#241726"; g.lineWidth = 6; g.beginPath(); g.moveTo(x - s * 26, y - 52); g.lineTo(x + s * 14, y - 40); g.stroke();
        g.fillStyle = "#7fc8ff"; g.beginPath(); g.ellipse(x + s * 18, y + 44, 7, 11, 0, 0, Math.PI * 2); g.fill(); }
    }
    g.strokeStyle = "#241726"; g.lineWidth = 8; g.lineCap = "round";
    if (e === "happy") { g.beginPath(); g.arc(128, 160, 26, 0.2 * Math.PI, 0.8 * Math.PI); g.stroke(); }
    else if (e === "plead") { g.beginPath(); g.moveTo(108, 184); g.quadraticCurveTo(128, 168, 148, 184); g.stroke(); }
    else { g.fillStyle = "#7a1f2e"; g.beginPath(); g.ellipse(128, 172, e === "wow" ? 14 : 28, e === "wow" ? 18 : 20, 0, 0, Math.PI * 2); g.fill(); g.stroke();
      if (e === "laugh") { g.fillStyle = "#ff7a8a"; g.beginPath(); g.ellipse(128, 182, 14, 8, 0, 0, Math.PI * 2); g.fill(); } }
  });
  faceCache.set(e, t); return t;
};
type Crit = { g: THREE.Group; body: THREE.Group; armL: THREE.Group; armR: THREE.Group; fm: THREE.MeshBasicMaterial; legs: THREE.Group[] };
const critter = (kind: "horn" | "blob" | "bird" | "sheep"): Crit => {
  const g = new THREE.Group(); g.name = "amigo imaginário";
  const body = new THREE.Group(); g.add(body);
  const armL = new THREE.Group(), armR = new THREE.Group(); body.add(armL, armR);
  const legs: THREE.Group[] = [];
  const P = (geo: THREE.BufferGeometry, c: string, at: THREE.Vector3, parent: THREE.Object3D = body, sc?: [number, number, number]) => {
    const m = mesh(geo, own(c), at); m.name = "amigo imaginário"; if (sc) m.scale.set(...sc); parent.add(m); return m;
  };
  let fr = 0.26, fy = 0.33, fz = 0.24;
  if (kind === "horn") {
    const c = "#ff8ac4";
    P(sph(0.26, 24, 18), c, V(0, 0.3, 0), body, [1, 1.1, 0.95]);
    P(sph(0.17), "#ffc4e0", V(0, 0.25, 0.14), body, [1, 1, 0.5]);
    for (const s of [-1, 1]) {
      const h = P(new THREE.ConeGeometry(0.05, 0.17, 10), "#fff0b8", V(s * 0.12, 0.6, -0.02)); h.rotation.z = -s * 0.35;
      P(sph(0.07, 10, 8), "#e06aa6", V(s * 0.1, 0.045, 0.06), body, [1, 0.6, 1.4]);
      P(sph(0.045, 8, 6), "#e06aa6", V(s * 0.12, 0.42, -0.2));
    }
    for (const [a, s] of [[armL, -1], [armR, 1]] as [THREE.Group, number][]) { a.position.set(s * 0.25, 0.33, 0); P(new THREE.CapsuleGeometry(0.04, 0.1, 4, 8), c, V(0, -0.07, 0), a); }
    P(sph(0.06, 10, 8), c, V(0, 0.2, -0.26));
  } else if (kind === "blob") {
    const c = "#7fd36a"; fr = 0.22; fy = 0.26; fz = 0.2;
    P(sph(0.22, 24, 18), c, V(0, 0.24, 0), body, [1.1, 1, 1]);
    for (const s of [-1, 1]) {
      const an = P(new THREE.CylinderGeometry(0.012, 0.012, 0.18, 6), "#4f9a3c", V(s * 0.08, 0.52, 0)); an.rotation.z = -s * 0.3;
      P(sph(0.04, 10, 8), "#ffd23a", V(s * 0.11, 0.62, 0));
      P(sph(0.06, 10, 8), "#5fb04a", V(s * 0.1, 0.035, 0.05), body, [1, 0.6, 1.3]);
    }
    for (const [a, s] of [[armL, -1], [armR, 1]] as [THREE.Group, number][]) { a.position.set(s * 0.23, 0.26, 0); P(new THREE.CapsuleGeometry(0.035, 0.1, 4, 8), c, V(0, -0.07, 0), a); }
  } else if (kind === "bird") {
    const c = "#ffd23a"; fr = 0.11; fy = 0.15; fz = 0.095;
    P(sph(0.11, 18, 12), c, V(0, 0.13, 0));
    const bk = P(new THREE.ConeGeometry(0.025, 0.07, 8), "#ff8a3a", V(0, 0.12, 0.12)); bk.rotation.x = Math.PI / 2;
    for (let k = 0; k < 3; k++) { const tf = P(new THREE.ConeGeometry(0.015, 0.06, 6), "#ffb020", V(-0.02 + k * 0.02, 0.26, -0.01)); tf.rotation.z = (k - 1) * 0.4; }
    for (const [a, s] of [[armL, -1], [armR, 1]] as [THREE.Group, number][]) { a.position.set(s * 0.1, 0.15, -0.01); P(sph(0.05, 10, 8), "#ffb020", V(s * 0.02, -0.03, 0), a, [0.4, 1, 0.9]); }
    for (const s of [-1, 1]) P(new THREE.CylinderGeometry(0.008, 0.008, 0.03, 4), "#ff8a3a", V(s * 0.03, 0.015, 0));
    P(new THREE.ConeGeometry(0.04, 0.08, 6), "#ffb020", V(0, 0.12, -0.12)).rotation.x = -Math.PI / 2 - 0.4;
  } else {
    fr = 0.14; fy = 0.43; fz = 0.4;
    for (let k = 0; k < 9; k++) { const a = k * 2.1, r = k === 0 ? 0 : 0.14; P(sph(0.15, 14, 10), "#fbf8f0", V(Math.cos(a) * r, 0.36 + Math.sin(k * 1.7) * 0.06, Math.sin(a) * r * 0.9 - 0.02)); }
    P(sph(0.14, 16, 12), "#9a8ab8", V(0, 0.43, 0.27));
    for (let k = 0; k < 3; k++) P(sph(0.06, 8, 6), "#fbf8f0", V(-0.05 + k * 0.05, 0.56, 0.24));
    for (const s of [-1, 1]) { const e = P(sph(0.05, 8, 6), "#9a8ab8", V(s * 0.15, 0.45, 0.24), body, [1.5, 0.5, 0.8]); e.rotation.z = s * 0.4; }
    for (const [x, z] of [[-0.1, 0.12], [0.1, 0.12], [-0.1, -0.12], [0.1, -0.12]]) {
      const l = new THREE.Group(); l.position.set(x, 0.24, z); body.add(l); legs.push(l);
      P(new THREE.CylinderGeometry(0.035, 0.035, 0.24, 6), "#5a4a6a", V(0, -0.12, 0), l);
    }
    armL.position.set(-0.2, 0.36, 0); armR.position.set(0.2, 0.36, 0);
  }
  const fm = new THREE.MeshBasicMaterial({ map: critFace("happy"), transparent: true, depthWrite: false });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(fr * 1.25, fr * 1.25), fm);
  face.position.set(0, fy, fz); face.layers.set(NOINK); face.renderOrder = 2; face.userData.face = true; face.name = "amigo imaginário";
  body.add(face);
  return { g, body, armL, armR, fm, legs };
};
const critPose = (c: Crit, o: { t: number; hop?: number; squash?: number; armL?: number; armR?: number; face?: Expr; walk?: number }) => {
  const sq = o.squash ?? 0;
  c.body.position.y = o.hop ?? 0; c.body.scale.set(1 + sq * 0.4, 1 - sq, 1 + sq * 0.4);
  c.armL.rotation.z = -(o.armL ?? 0.5); c.armR.rotation.z = o.armR ?? 0.5;
  if (o.walk !== undefined) c.legs.forEach((l, i) => (l.rotation.x = Math.sin(o.walk! * Math.PI * 2 + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI : 0)) * 0.4));
  c.fm.map = critFace(o.face ?? "happy");
};

// ------------------------------------------------------------------ o hipopótamo
type Hippo = { g: THREE.Group; body: THREE.Group; head: THREE.Group; legs: THREE.Group[] };
const hippo = (): Hippo => {
  const g = new THREE.Group(); g.name = "hipopótamo";
  const body = new THREE.Group(); g.add(body);
  const head = new THREE.Group(); head.position.set(0, 0.82, 0.78); body.add(head);
  const legs: THREE.Group[] = [];
  const c = "#9d8cc0", cl = "#c3b4dd", cd = "#8a79ad";
  const P = (geo: THREE.BufferGeometry, col: string, at: THREE.Vector3, parent: THREE.Object3D, sc?: [number, number, number]) => {
    const m = mesh(geo, toon(col), at); m.name = "hipopótamo"; if (sc) m.scale.set(...sc); parent.add(m); return m;
  };
  P(sph(1, 32, 20), c, V(0, 0.62, 0), body, [0.55, 0.45, 0.8]);
  P(sph(1, 28, 16), cl, V(0, 0.5, 0.05), body, [0.47, 0.3, 0.66]);
  P(sph(0.32, 24, 16), c, V(0, 0, 0), head, [1, 0.9, 1]);
  P(sph(1, 24, 16), cl, V(0, -0.12, 0.3), head, [0.36, 0.26, 0.3]);
  for (const s of [-1, 1]) {
    P(sph(0.035, 8, 6), "#4a3a5a", V(s * 0.1, 0.07, 0.55), head);
    P(sph(0.075, 12, 10), "#ffffff", V(s * 0.14, 0.22, 0.2), head);
    P(sph(0.04, 10, 8), "#241726", V(s * 0.145, 0.235, 0.265), head);
    P(sph(0.07, 10, 8), cd, V(s * 0.2, 0.29, -0.06), head, [0.6, 1, 0.45]);
    P(sph(0.04, 8, 6), "#ffb3c8", V(s * 0.2, 0.29, -0.03), head, [0.5, 0.8, 0.3]);
    P(box(0.06, 0.07, 0.04), "#fbf8f0", V(s * 0.07, -0.29, 0.56), head);
    P(sph(0.06, 10, 8), "#ffb3c8", V(s * 0.25, -0.05, 0.38), head, [1, 0.6, 0.4]);
  }
  // sorriso: um arco fino na frente do focinho
  const sm1 = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.012, 6, 20, Math.PI * 0.8), toon("#4a3a5a"));
  sm1.position.set(0, -0.15, 0.56); sm1.rotation.set(0.35, 0, Math.PI + Math.PI * 0.1); sm1.name = "hipopótamo"; head.add(sm1);
  for (const [x, z] of [[-0.3, 0.45], [0.3, 0.45], [-0.3, -0.45], [0.3, -0.45]]) {
    const l = new THREE.Group(); l.position.set(x, 0.36, z); body.add(l); legs.push(l);
    P(new THREE.CylinderGeometry(0.13, 0.14, 0.36, 12), cd, V(0, -0.18, 0), l);
    for (const k of [-1, 0, 1]) P(sph(0.035, 8, 6), "#fbf8f0", V(k * 0.06, -0.33, 0.12), l);
  }
  const tail = P(new THREE.CylinderGeometry(0.02, 0.035, 0.18, 6), cd, V(0, 0.68, -0.86), body); tail.rotation.x = -0.6;
  return { g, body, head, legs };
};

// ------------------------------------------------------------------ lugares
const X0 = 1000, X1 = 2000;
const B_ = (x: number, y: number, z: number) => V(X0 + x, y, z);   // quarto da Lia
const C_ = (x: number, y: number, z: number) => V(X1 + x, y, z);   // quarto do Nico
const FORT = B_(-0.4, 0, -0.9);                                       // o forte (cumeeira ao longo de x)
const KID = 0.8;

export class AmigoWorld {
  root = new THREE.Group();
  sky: THREE.Mesh;
  hemi = new THREE.HemisphereLight("#dcecff", "#b49a78", 1.05);
  sun = new THREE.DirectionalLight("#fff3e0", 2.3);
  fog = new THREE.Fog("#bfe0ff", 60, 320);
  fortLight = new THREE.PointLight("#ffb35a", 0, 3.2, 1.4);
  benches: THREE.Group[] = []; clouds: THREE.Sprite[] = [];
  nico: Char; lia: Char; kidA: Char; friendA: Char; kidB: Char; teen: Char; oldMan: Char; oldLady: Char; flash: Char[] = [];
  pink: Crit; green: Crit; bird: Crit; sheep: Crit; hip: Hippo;
  chairs: THREE.Group[] = []; tent = new THREE.Group(); folded: THREE.Mesh; pillows: THREE.Mesh[] = []; fairy: THREE.Sprite[] = [];
  letter = new THREE.Group(); teddyG: THREE.Group; phone = new THREE.Group(); ball: THREE.Mesh; flashlight = new THREE.Group();
  sparks: THREE.Sprite[] = []; puffs: THREE.Sprite[] = []; hearts: THREE.Sprite[] = []; star: THREE.Sprite; rays: THREE.Mesh;

  constructor() {
    const R = this.root;
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(700, 32, 16), skyMat);
    this.sky.layers.set(NOINK); this.sky.frustumCulled = false;
    R.add(this.sky, this.hemi, this.sun, this.sun.target, this.fortLight);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.03;

    // ================= a praça do chafariz (origem)
    const grass = canvasTex(128, 128, (g) => { g.fillStyle = "#8fc85a"; g.fillRect(0, 0, 128, 128); g.fillStyle = "#83bc50"; for (let k = 0; k < 60; k++) g.fillRect(hash(k) * 128, hash(k + 9) * 128, 6, 3); }, [90, 90]);
    const gr = mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), toonMap(grass), V(0, 0, 0), { cast: false }); gr.name = "chão"; R.add(gr);
    const stones = canvasTex(512, 512, (g) => {
      g.fillStyle = "#c9b89a"; g.fillRect(0, 0, 512, 512);
      for (let y = 0; y < 512; y += 32) for (let x = (y / 32) % 2 ? -16 : 0; x < 512; x += 32) {
        g.fillStyle = ["#efe2c6", "#e6d6b6", "#f2e8d2", "#e0cfae"][(Math.floor(x / 32) + Math.floor(y / 32) * 3) & 3]; g.fillRect(x + 2, y + 2, 28, 28);
      }
    }, [7, 7]);
    const pav = mesh(new THREE.CircleGeometry(13.5, 64).rotateX(-Math.PI / 2), toonMap(stones), V(0, 0.005, 0), { cast: false }); pav.name = "chão"; R.add(pav);
    const asphalt = canvasTex(128, 128, (g) => { g.fillStyle = "#8a8f9a"; g.fillRect(0, 0, 128, 128); g.fillStyle = "#f2efe6"; g.fillRect(60, 0, 8, 56); }, [1, 16]);
    const street = mesh(new THREE.PlaneGeometry(7, 80).rotateX(-Math.PI / 2), toonMap(asphalt), V(0, 0.006, 52), { cast: false }); street.name = "chão"; R.add(street);
    for (const s of [-1, 1]) { const sw = mesh(box(1.4, 0.12, 80), toon("#dcd2c0"), V(s * 4.2, 0.06, 52), { cast: false }); sw.name = "calçada"; R.add(sw); }
    // o chafariz
    { const fc = new THREE.Group(); fc.name = "chafariz";
      fc.add(mesh(new THREE.CylinderGeometry(2.0, 2.1, 0.5, 40), toon("#d9cdb4"), V(0, 0.25, 0)));
      const w = mesh(new THREE.CircleGeometry(1.82, 40).rotateX(-Math.PI / 2), toon("#6fc0ec"), V(0, 0.505, 0), { cast: false }); w.name = "água"; fc.add(w);
      fc.add(mesh(new THREE.CylinderGeometry(0.22, 0.3, 1.3, 16), toon("#d9cdb4"), V(0, 1.1, 0)));
      fc.add(mesh(new THREE.CylinderGeometry(0.75, 0.45, 0.22, 24), toon("#d9cdb4"), V(0, 1.8, 0)));
      const w2 = mesh(new THREE.CircleGeometry(0.68, 24).rotateX(-Math.PI / 2), toon("#8fd2f4"), V(0, 1.915, 0), { cast: false }); w2.name = "água"; fc.add(w2);
      fc.add(mesh(sph(0.16, 12, 10), toon("#8fd2f4"), V(0, 2.05, 0)));
      R.add(fc); }
    // casas em volta: oeste, leste, norte, sul (com a rua do sul no meio) e a rua do sul
    let hi = 0;
    const put = (g: THREE.Group, x: number, z: number, ry: number) => { g.position.set(x, 0, z); g.rotation.y = ry; R.add(g); return g; };
    for (let z = -13; z < 13;) { const w = 6 + (hi % 3); put(house(w, [7.6, 9, 8.2][hi % 3], 8, HOUSE_COLS[hi % 8], hi), -18, z + w / 2, Math.PI / 2); z += w + 0.15; hi++; }
    for (let z = -13; z < 13;) { const w = 6 + (hi % 3); put(house(w, [8.2, 7.6, 9][hi % 3], 8, HOUSE_COLS[hi % 8], hi), 18, z + w / 2, -Math.PI / 2); z += w + 0.15; hi++; }
    for (let x = -21; x < 21;) { const w = 6 + (hi % 3); put(house(w, [9, 8.2, 10][hi % 3], 8, HOUSE_COLS[hi % 8], hi), x + w / 2, -18, 0); x += w + 0.15; hi++; }
    for (const s of [-1, 1]) for (let x = 4.9; x < 22;) { const w = 6 + (hi % 3) * 1.1; put(house(w, [8.4, 7, 9.6][hi % 3], 8, HOUSE_COLS[hi % 8], hi), s * (x + w / 2), 18, Math.PI); x += w + 0.15; hi++; }
    for (const s of [-1, 1]) for (let z = 23; z < 76;) { const w = 6 + (hi % 3); put(house(w, [8, 7.2, 9][hi % 3], 8, HOUSE_COLS[hi % 8], hi), s * 9.0, z + w / 2, s > 0 ? -Math.PI / 2 : Math.PI / 2); z += w + 0.15; hi++; }
    for (let i = 0; i < 14; i++) put(house(8, 10 + (i % 3) * 2.5, 8, HOUSE_COLS[(i * 5) % 8], i + 30), -60 + i * 9, -40 - (i % 2) * 5, 0);
    for (let i = 0; i < 6; i++) put(house(8, 9 + (i % 2) * 2, 8, HOUSE_COLS[(i * 3) % 8], i + 50), -24 + i * 9.5, 84, Math.PI);
    // árvores, postes, bancos, canteiros
    for (const [x, z, s] of [[-11, -11, 1.1], [11, -11, 1], [-11.5, 11, 0.95], [11.5, 11.5, 1.05], [-6.2, 30, 0.8], [6.2, 40, 0.85], [-6.2, 50, 0.8]] as number[][]) { const t = tree(s); t.position.set(x, 0, z); R.add(t); }
    for (const [x, z] of [[-8.5, -8.5], [8.5, -8.5], [-9, 9], [9, 9.5], [-4.6, 26], [4.6, 34]] as [number, number][]) { const l = lampPost(); l.position.set(x, 0, z); R.add(l); }
    for (const [x, z, ry] of [[-5.5, -5, 0], [5.5, -5, 0], [-7, 4, Math.PI / 2], [6.5, 4, -Math.PI / 2]] as number[][]) { const b = bench(); b.position.set(x, 0, z); b.rotation.y = ry; R.add(b); this.benches.push(b); }
    for (const [x, z] of [[-12.6, -3], [12.6, -3], [-12.6, 3.5], [12.6, 3]] as number[][]) {
      const bed = new THREE.Group(); bed.name = "canteiro";
      bed.add(mesh(box(1.4, 0.35, 3.2), toon("#c8a070"), V(0, 0.175, 0)));
      for (let k = 0; k < 7; k++) bed.add(mesh(sph(0.22, 10, 8), toon(["#e05a8a", "#ffd23a", "#ff8a3a", "#c45ad8"][k % 4]), V((hash(k + x) - 0.5) * 0.8, 0.45, -1.3 + k * 0.43)));
      bed.position.set(x, 0, z); R.add(bed);
    }
    for (const [x, z, r] of [[-70, -100, 40], [10, -120, 55], [90, -100, 45], [-110, 80, 50], [120, 80, 48], [0, 160, 60]] as number[][]) R.add(mesh(sph(r, 24, 12), toon("#7fb06a"), V(x, -r * 0.55, z), { cast: false }));
    for (let i = 0; i < 9; i++) { const c = sprite(cloudTex, 60); c.scale.set(70 + hash(i) * 40, 35 + hash(i) * 20, 1); const a = (i / 9) * Math.PI * 2; c.position.set(Math.cos(a) * 230, 55 + hash(i + 3) * 35, Math.sin(a) * 230); this.clouds.push(c); R.add(c); }
    for (const b of this.benches) b.updateMatrixWorld(true);

    // ================= o quarto da Lia (x = 1000): 6 x 5 m, teto a 2,8 m, porta na parede da esquerda pro corredor
    const CL = 2.8;
    const wood = canvasTex(256, 256, (g) => { g.fillStyle = "#d9a66a"; g.fillRect(0, 0, 256, 256); for (let y = 0; y < 256; y += 32) { g.fillStyle = y % 64 ? "#cf9a5e" : "#e0b07a"; g.fillRect(0, y + 2, 256, 28); } }, [3, 3]);
    R.add(mesh(new THREE.PlaneGeometry(6, 5).rotateX(-Math.PI / 2), toonMap(wood), B_(0, 0, 0), { cast: false }));
    const paperL = canvasTex(256, 256, (g) => { g.fillStyle = "#ffe0ec"; g.fillRect(0, 0, 256, 256); g.fillStyle = "#ffc4da"; for (let y = 16; y < 256; y += 64) for (let x = (y / 64) % 2 ? 48 : 16; x < 256; x += 64) { g.beginPath(); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2, r = i % 2 ? 5 : 12; g.lineTo(x + Math.cos(a) * r, y + 16 + Math.sin(a) * r); } g.fill(); } }, [3, 1.4]);
    const wallL = toonMap(paperL);
    const IW = (g: THREE.BufferGeometry, at: THREE.Vector3, ry = 0, m: THREE.Material = wallL) => { const x = mesh(g, m, at, { cast: false }); x.rotation.y = ry; x.name = "parede"; R.add(x); return x; };
    IW(new THREE.PlaneGeometry(6, CL), B_(0, CL / 2, -2.5));
    IW(new THREE.PlaneGeometry(6, CL), B_(0, CL / 2, 2.5), Math.PI);
    IW(new THREE.PlaneGeometry(5, CL), B_(3, CL / 2, 0), -Math.PI / 2);
    // parede da esquerda com o vão da porta (z 0,7..1,7, até 2,1 m)
    const LW = (d: number, h: number, z: number, y: number) => { const m = mesh(box(0.15, h, d), wallL, B_(-3.075, y, z), { cast: false }); m.name = "parede"; R.add(m); };
    LW(3.2, CL, -0.9, CL / 2); LW(0.8, CL, 2.1, CL / 2); LW(1.0, CL - 2.1, 1.2, 2.1 + (CL - 2.1) / 2);
    R.add(mesh(new THREE.PlaneGeometry(6, 5).rotateX(Math.PI / 2), toon("#fff4ea"), B_(0, CL, 0), { cast: false }));
    for (const [w, h, d, x, y, z] of [[0.1, 2.2, 0.1, -2.98, 1.1, 0.66], [0.1, 2.2, 0.1, -2.98, 1.1, 1.74], [0.1, 0.1, 1.18, -2.98, 2.15, 1.2]] as number[][]) R.add(mesh(box(w, h, d), toon("#fbf8f0"), B_(x, y, z)));
    // o corredor atrás da porta (iluminado, com quadro no fim)
    const hall = toon("#cfe6d8");
    R.add(mesh(new THREE.PlaneGeometry(3.2, 2.2).rotateX(-Math.PI / 2), toonMap(wood), B_(-4.6, 0.002, 1.2), { cast: false }));
    IW(new THREE.PlaneGeometry(3.2, CL), B_(-4.6, CL / 2, 0.15), 0, hall);
    IW(new THREE.PlaneGeometry(3.2, CL), B_(-4.6, CL / 2, 2.25), Math.PI, hall);
    IW(new THREE.PlaneGeometry(2.2, CL), B_(-6.2, CL / 2, 1.2), Math.PI / 2, hall);
    R.add(mesh(new THREE.PlaneGeometry(3.2, 2.2).rotateX(Math.PI / 2), toon("#fff4ea"), B_(-4.6, CL, 1.2), { cast: false }));
    R.add(mesh(new THREE.PlaneGeometry(0.8, 0.6), new THREE.MeshBasicMaterial({ map: paintedSky(false) }), B_(-6.18, 1.5, 1.2), { cast: false }).rotateY(Math.PI / 2));
    { const dl = mesh(box(0.9, 2.05, 0.05), toon("#f2f2ea"), B_(-3.5, 1.03, 0.68)); dl.name = "porta"; R.add(dl); }
    // janela (parede da direita) com o céu pintado e cortina
    R.add(mesh(new THREE.PlaneGeometry(1.3, 1.1), new THREE.MeshBasicMaterial({ map: paintedSky(false) }), B_(2.985, 1.6, 0.8), { cast: false }).rotateY(-Math.PI / 2));
    for (const [w, h, z, y] of [[0.1, 1.25, 0.12, 1.6], [0.1, 1.25, 1.48, 1.6], [0.1, 0.08, 0.8, 2.2], [0.25, 0.08, 0.8, 1.02]] as number[][]) R.add(mesh(box(w, h, y === 1.02 ? 1.5 : z === 0.8 ? 1.44 : 0.08), toon("#fbf8f0"), B_(2.97, y, z)));
    for (const z of [-0.05, 1.65]) R.add(mesh(box(0.06, 1.5, 0.3), toon("#e05a8a"), B_(2.93, 1.55, z)));
    // cama da Lia (encostada no fundo, à direita)
    { const g = new THREE.Group(); g.name = "cama";
      g.add(mesh(box(1.1, 0.3, 2.0), toon("#f2f2ea"), V(0, 0.15, 0)));
      g.add(mesh(box(1.0, 0.18, 1.9), toon("#ffffff"), V(0, 0.39, 0)));
      g.add(mesh(box(1.1, 0.9, 0.08), toon("#f2f2ea"), V(0, 0.45, -1.0)));
      g.position.copy(B_(2.2, 0, -1.45)); R.add(g);
      const bl = mesh(box(1.04, 0.06, 1.2), toon("#c45ad8"), B_(2.2, 0.51, -0.98)); bl.name = "cobertor da cama"; R.add(bl);
    }
    // escrivaninha, prateleira, tapete, cartaz
    { const g = new THREE.Group(); g.name = "escrivaninha";
      g.add(mesh(box(1.2, 0.05, 0.6), toon("#f2f2ea"), V(0, 0.72, 0)));
      for (const [x, z] of [[-0.55, -0.25], [0.55, -0.25], [-0.55, 0.25], [0.55, 0.25]]) g.add(mesh(box(0.05, 0.72, 0.05), toon("#f2f2ea"), V(x, 0.36, z)));
      for (let k = 0; k < 5; k++) { const cr = mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.12, 6), toon(["#e05a8a", "#3f6fb5", "#ffd23a", "#2f9a8a", "#ff8a3a"][k]), V(-0.35 + k * 0.04, 0.755, 0.1)); cr.rotation.z = Math.PI / 2; g.add(cr); }
      g.position.copy(B_(-2.2, 0, -2.1)); R.add(g); }
    R.add(mesh(box(1.4, 0.05, 0.3), toon("#f2f2ea"), B_(-2.2, 1.65, -2.35)));
    for (let k = 0; k < 4; k++) R.add(mesh(k % 2 ? sph(0.09, 10, 8) : box(0.14, 0.18, 0.14), toon(["#3f6fb5", "#ffd23a", "#e05a8a", "#2f9a8a"][k]), B_(-2.7 + k * 0.33, 1.77, -2.35)));
    { const rug = mesh(new THREE.CircleGeometry(1.35, 40).rotateX(-Math.PI / 2), toon("#8fd2c8"), B_(-0.2, 0.004, 0.3), { cast: false }); rug.name = "tapete"; R.add(rug); }
    const posterRainbow = canvasTex(192, 256, (g) => { g.fillStyle = "#fffaf0"; g.fillRect(0, 0, 192, 256); const cs = ["#e05a5a", "#ff9a3a", "#ffd23a", "#5fbf5a", "#3f8fd2", "#8a5ad8"]; g.lineWidth = 14; cs.forEach((c, i) => { g.strokeStyle = c; g.beginPath(); g.arc(96, 170, 80 - i * 13, Math.PI, 0); g.stroke(); }); g.strokeStyle = "#241726"; g.lineWidth = 6; g.strokeRect(3, 3, 186, 250); });
    R.add(mesh(new THREE.PlaneGeometry(0.75, 1.0), new THREE.MeshBasicMaterial({ map: posterRainbow, color: new THREE.Color(0.95, 0.95, 0.95) }), B_(0.6, 1.7, -2.49), { cast: false }));

    // o forte: duas cadeiras, o cobertor em telhadinho, almofadas, luzinhas
    const blanketTex = canvasTex(256, 256, (g) => { g.fillStyle = "#3f6fd2"; g.fillRect(0, 0, 256, 256); g.fillStyle = "#ffd23a"; for (let k = 0; k < 14; k++) { const x = hash(k) * 256, y = hash(k + 5) * 256; g.beginPath(); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2, r = i % 2 ? 4 : 10; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.fill(); } g.fillStyle = "#f2f2ea"; g.fillRect(0, 0, 256, 10); g.fillRect(0, 246, 256, 10); }, [1, 1]);
    const bm = toonMap(blanketTex); bm.side = THREE.DoubleSide;
    { const bk = mesh(new THREE.PlaneGeometry(2.3, 1.664), bm, V(0, 0.685, -0.5)); bk.rotation.x = Math.atan2(0.6, 0.8); bk.name = "forte";
      const fr = mesh(new THREE.PlaneGeometry(2.3, 0.483), bm, V(0, 1.215, 0.2)); fr.rotation.x = -0.977; fr.name = "forte";
      this.tent.add(bk, fr); R.add(this.tent); }
    this.folded = mesh(box(0.9, 0.14, 0.5), toonMap(blanketTex), V(0, 0, 0)); this.folded.name = "cobertor dobrado"; R.add(this.folded);
    for (let k = 0; k < 2; k++) { const c = chair(); this.chairs.push(c); R.add(c); }
    const pc = ["#ffd23a", "#8fd2c8", "#e05a8a", "#c8b6f0"];
    for (let k = 0; k < 4; k++) { const p = mesh(sph(1, 16, 10), toon(pc[k]), V(0, 0, 0)); p.name = "almofada"; this.pillows.push(p); R.add(p); }
    for (let k = 0; k < 7; k++) { const s = sprite(glowTex, 0.16); (s.material as THREE.SpriteMaterial).color.setRGB(...([[2, 1.2, 0.4], [1.4, 2, 0.6], [2, 0.6, 1.2], [0.6, 1.3, 2.2]][k % 4] as [number, number, number])); this.fairy.push(s); R.add(s); }
    // a carta
    { const lm = new THREE.MeshBasicMaterial({ map: letterTex, side: THREE.DoubleSide, color: new THREE.Color(1.0, 1.0, 1.0) });
      const p = mesh(new THREE.PlaneGeometry(0.2, 0.15), lm, V(0, 0, 0), { cast: false }); p.name = "carta"; this.letter.add(p); this.letter.name = "carta"; R.add(this.letter); }
    this.teddyG = teddy(); R.add(this.teddyG);
    // lanterna (a Lia segura dentro do forte)
    { this.flashlight.name = "lanterna"; this.flashlight.add(mesh(new THREE.CylinderGeometry(0.03, 0.025, 0.16, 10), toon("#e05a5a"), V(0, -0.02, 0)));
      const l = mesh(sph(0.035, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.0, 1.4) }), V(0, 0.065, 0), { cast: false }); this.flashlight.add(l); R.add(this.flashlight); }

    // ================= o quarto do Nico (x = 2000): 4,5 x 4,5 m, teto 2,7 m, manhã
    const CN = 2.7;
    R.add(mesh(new THREE.PlaneGeometry(4.5, 4.5).rotateX(-Math.PI / 2), toonMap(wood), C_(0, 0, 0), { cast: false }));
    const paperN = canvasTex(256, 256, (g) => { g.fillStyle = "#cfe8ff"; g.fillRect(0, 0, 256, 256); g.fillStyle = "#b4d8f8"; for (let x = 0; x < 256; x += 32) g.fillRect(x, 0, 14, 256); }, [3, 1.4]);
    const wallN = toonMap(paperN);
    IW(new THREE.PlaneGeometry(4.5, CN), C_(0, CN / 2, -2.25), 0, wallN);
    IW(new THREE.PlaneGeometry(4.5, CN), C_(0, CN / 2, 2.25), Math.PI, wallN);
    IW(new THREE.PlaneGeometry(4.5, CN), C_(-2.25, CN / 2, 0), Math.PI / 2, wallN);
    IW(new THREE.PlaneGeometry(4.5, CN), C_(2.25, CN / 2, 0), -Math.PI / 2, wallN);
    R.add(mesh(new THREE.PlaneGeometry(4.5, 4.5).rotateX(Math.PI / 2), toon("#f4f8ff"), C_(0, CN, 0), { cast: false }));
    R.add(mesh(box(0.06, 2.1, 0.95), toon("#e2a050"), C_(2.22, 1.05, 1.0)));
    R.add(mesh(sph(0.04, 8, 6), toon("#ffd23a"), C_(2.17, 1.0, 0.62)));
    // janela da manhã (fundo), cortinas
    R.add(mesh(new THREE.PlaneGeometry(1.2, 1.05), new THREE.MeshBasicMaterial({ map: paintedSky(true) }), C_(0.8, 1.55, -2.24), { cast: false }));
    for (const [w, h, x, y] of [[1.36, 0.08, 0.8, 2.11], [1.36, 0.08, 0.8, 0.99], [0.08, 1.2, 0.12, 1.55], [0.08, 1.2, 1.48, 1.55], [0.08, 1.05, 0.8, 1.55]] as number[][]) R.add(mesh(box(w, h, 0.08), toon("#fbf8f0"), C_(x, y, -2.21)));
    for (const x of [-0.05, 1.65]) R.add(mesh(box(0.3, 1.5, 0.06), toon("#ffd23a"), C_(x, 1.5, -2.17)));
    { const g = new THREE.Group(); g.name = "cama";
      g.add(mesh(box(1.0, 0.3, 1.9), toon("#3f6fb5"), V(0, 0.15, 0)));
      g.add(mesh(box(0.92, 0.18, 1.8), toon("#ffffff"), V(0, 0.39, 0)));
      g.add(mesh(box(1.0, 0.9, 0.08), toon("#3f6fb5"), V(0, 0.45, -0.95)));
      g.add(mesh(box(0.55, 0.12, 0.3), toon("#ffffff"), V(0, 0.54, -0.72)));
      g.position.copy(C_(-1.15, 0, -1.2)); R.add(g);
      const bl = mesh(box(0.96, 0.22, 1.05), toon("#ff9a3a"), C_(-1.15, 0.58, -0.78)); bl.name = "cobertor da cama"; R.add(bl); }
    R.add(mesh(box(0.45, 0.5, 0.4), toon("#e2a050"), C_(-0.3, 0.25, -1.95)));
    R.add(mesh(sph(0.09, 10, 8), toon("#e05a5a"), C_(-0.3, 0.6, -1.95)));
    const posterRocket = canvasTex(192, 256, (g) => { g.fillStyle = "#1f3a6a"; g.fillRect(0, 0, 192, 256); g.fillStyle = "#ffd23a"; for (let k = 0; k < 18; k++) g.fillRect(hash(k) * 192, hash(k + 4) * 256, 4, 4);
      g.fillStyle = "#f2f2ea"; g.beginPath(); g.moveTo(96, 40); g.quadraticCurveTo(136, 100, 120, 180); g.lineTo(72, 180); g.quadraticCurveTo(56, 100, 96, 40); g.fill();
      g.fillStyle = "#e05a5a"; g.beginPath(); g.moveTo(72, 150); g.lineTo(48, 200); g.lineTo(76, 180); g.fill(); g.beginPath(); g.moveTo(120, 150); g.lineTo(144, 200); g.lineTo(116, 180); g.fill();
      g.fillStyle = "#3f8fd2"; g.beginPath(); g.arc(96, 110, 14, 0, Math.PI * 2); g.fill(); g.fillStyle = "#ff9a3a"; g.beginPath(); g.moveTo(80, 182); g.lineTo(96, 236); g.lineTo(112, 182); g.fill();
      g.strokeStyle = "#241726"; g.lineWidth = 6; g.strokeRect(3, 3, 186, 250); });
    const posterDino = canvasTex(256, 192, (g) => { g.fillStyle = "#fff4d0"; g.fillRect(0, 0, 256, 192); g.fillStyle = "#5fbf5a";
      g.beginPath(); g.ellipse(120, 120, 64, 36, 0, 0, Math.PI * 2); g.fill(); g.beginPath(); g.ellipse(190, 70, 26, 18, 0, 0, Math.PI * 2); g.fill(); g.fillRect(160, 70, 26, 60);
      g.beginPath(); g.moveTo(60, 120); g.lineTo(10, 140); g.lineTo(64, 136); g.fill(); for (const x of [90, 140]) g.fillRect(x, 140, 16, 34);
      g.fillStyle = "#241726"; g.beginPath(); g.arc(196, 64, 4, 0, Math.PI * 2); g.fill(); g.strokeStyle = "#241726"; g.lineWidth = 6; g.strokeRect(3, 3, 250, 186); });
    R.add(mesh(new THREE.PlaneGeometry(0.7, 0.95), new THREE.MeshBasicMaterial({ map: posterRocket, color: new THREE.Color(0.95, 0.95, 0.95) }), C_(-2.24, 1.6, 0.6), { cast: false }).rotateY(Math.PI / 2));
    R.add(mesh(new THREE.PlaneGeometry(0.95, 0.7), new THREE.MeshBasicMaterial({ map: posterDino, color: new THREE.Color(0.95, 0.95, 0.95) }), C_(-0.9, 1.75, -2.24), { cast: false }));
    R.add(mesh(box(0.8, 0.4, 0.45), toon("#e05a5a"), C_(1.6, 0.2, 1.6)));
    for (let k = 0; k < 3; k++) R.add(mesh(sph(0.11, 10, 8), toon(["#ffd23a", "#3f8fd2", "#5fbf5a"][k]), C_(1.4 + k * 0.2, 0.5, 1.6)));
    { const rug = mesh(new THREE.CircleGeometry(1.0, 32).rotateX(-Math.PI / 2), toon("#ffd98a"), C_(0.3, 0.004, 0.2), { cast: false }); rug.name = "tapete"; R.add(rug); }

    // ---- bonecos
    this.nico = new Char({ shirt: "#36b3a8", skin: "#e9b98e", hat: "curly", hair: "#3a2418", scale: KID });
    this.lia = new Char({ shirt: "#e05a8a", skin: "#f6cfa8", hat: "long", hair: "#c4622f", skirt: true, scale: 0.78 });
    this.kidA = new Char({ shirt: "#f2c14e", skin: "#8a5a3c", hat: "hair", hair: "#1d1612", scale: 0.76 });
    this.friendA = new Char({ shirt: "#7a4ad8", skin: "#8fbfff", hat: "top", hatCol: "#2a2040", tie: "#ffd23a", scale: 0.92 });
    this.kidB = new Char({ shirt: "#d9483b", skin: "#f1c7a0", hat: "cap", hatCol: "#2f6fd0", scale: 0.74 });
    this.teen = new Char({ shirt: "#4a5ad8", skin: "#c99067", hat: "hair", hair: "#2a1a12", scale: 0.95 });
    this.oldMan = new Char({ shirt: "#7a6a52", skin: "#e9b98e", hat: "bowler", hatCol: "#3a3030", mustache: true, hair: "#d8d8d8" });
    this.oldLady = new Char({ shirt: "#a86ab8", skin: "#f0c49a", hat: "bun", hair: "#e0e0e6", skirt: true, glasses: true, scale: 0.95 });
    this.flash = [new Char({ shirt: "#2f9a8a", skin: "#f1c7a0", hat: "hair", hair: "#5a3b2a", scale: 0.78 }), new Char({ shirt: "#e2853a", skin: "#8a5a3c", hat: "curly", hair: "#1d1612", scale: 0.76 })];
    this.nico.makeFadeable();
    for (const ch of [this.nico, this.lia, this.kidA, this.friendA, this.kidB, this.teen, this.oldMan, this.oldLady, ...this.flash]) {
      ch.hat.traverse((o) => { (o as THREE.Mesh).castShadow = false; }); ch.head.traverse((o) => { (o as THREE.Mesh).receiveShadow = false; }); R.add(ch.root);
    }
    this.pink = critter("horn"); this.green = critter("blob"); this.bird = critter("bird"); this.sheep = critter("sheep");
    for (const c of [this.pink, this.green, this.bird, this.sheep]) R.add(c.g);
    this.hip = hippo(); R.add(this.hip.g);
    // celular do rapaz
    { this.phone.name = "celular"; this.phone.add(mesh(box(0.075, 0.012, 0.14), toon("#2a2a34"), V(0, 0, 0)));
      this.phone.add(mesh(new THREE.PlaneGeometry(0.065, 0.12).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.7, 0.9, 1.3) }), V(0, 0.007, 0), { cast: false })); R.add(this.phone); }
    this.ball = mesh(sph(0.13, 18, 12), toon("#e05a5a"), V(0, 0, 0)); this.ball.name = "bola"; R.add(this.ball);
    for (const s of [-1, 1]) { const st = mesh(new THREE.TorusGeometry(0.13, 0.012, 6, 24), toon("#fbf8f0"), V(0, 0, 0)); st.rotation.y = s * 0.5; st.name = "bola"; this.ball.add(st); }
    // efeitos
    for (let i = 0; i < 40; i++) { const s = sprite(sparkTex, 0.3); (s.material as THREE.SpriteMaterial).color.setRGB(2.2, 2.0, 1.2); s.renderOrder = 7; this.sparks.push(s); R.add(s); }
    for (let i = 0; i < 14; i++) { const s = sprite(puffTex, 0.5); s.renderOrder = 8; this.puffs.push(s); R.add(s); }
    for (let i = 0; i < 6; i++) { const s = sprite(heartTex, 0.2); s.renderOrder = 8; this.hearts.push(s); R.add(s); }
    this.star = sprite(starTex, 0.4); this.star.renderOrder = 8; R.add(this.star);
    // fundo da capa da série "Nessa cidade": laranja forte com raios
    const raysTex = canvasTex(512, 512, (g) => {
      const gr2 = g.createRadialGradient(256, 300, 20, 256, 300, 380); gr2.addColorStop(0, "#ffb347"); gr2.addColorStop(1, "#ff6a00"); g.fillStyle = gr2; g.fillRect(0, 0, 512, 512);
      g.fillStyle = "rgba(255,230,150,.28)";
      for (let k = 0; k < 18; k++) { const a = (k / 18) * Math.PI * 2; g.beginPath(); g.moveTo(256, 300); g.lineTo(256 + Math.cos(a) * 800, 300 + Math.sin(a) * 800); g.lineTo(256 + Math.cos(a + 0.12) * 800, 300 + Math.sin(a + 0.12) * 800); g.closePath(); g.fill(); }
    });
    this.rays = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: raysTex, fog: false }));
    this.rays.layers.set(NOINK); this.rays.visible = false; R.add(this.rays);
  }

  /** a capa feita da série: o Nico em choque com a mão transparente, fundo laranja com raios (o texto vem no React) */
  capa(cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    this.update(30, cam, scene);
    const N = this.nico;
    N.root.position.set(3000, 0, 0); N.root.rotation.set(0, 0.1, 0);
    N.pose({ t: 1, fwdR: 1.35, elbowR: 1.6, armR: 0.3, fwdL: 0.4, armL: 0.7, elbowL: 1.1, nod: -0.04, tilt: 0.1, yaw: 0.1, face: "shock", blink: 0 });
    N.fade(1, 0.28, 1);
    this.sparks.forEach((s) => (s.visible = false));
    N.root.updateMatrixWorld(true);
    const hand = N.armR.tip.getWorldPosition(V(0, 0, 0));
    for (let i = 0; i < 8; i++) { const p = this.sparks[i], a = (i / 8) * Math.PI * 2; p.visible = true; p.position.copy(hand).add(V(Math.cos(a) * 0.14, Math.sin(a) * 0.14, 0.05)); p.scale.setScalar(0.07 + (i % 3) * 0.02); }
    this.sky.visible = false;
    cam.position.set(3000.1, 1.0, 1.95); cam.up.set(0, 1, 0); cam.lookAt(3000.08, 1.2, 0); cam.fov = 42; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const fw = new THREE.Vector3(); cam.getWorldDirection(fw);
    this.rays.visible = true; this.rays.position.copy(cam.position).addScaledVector(fw, 7.5); this.rays.quaternion.copy(cam.quaternion);
    const hgt = 2 * 7.5 * Math.tan((cam.fov * Math.PI) / 360); this.rays.scale.set(hgt * 0.7, hgt * 1.05, 1);
    this.hemi.color.set("#fff4e6"); this.hemi.groundColor.set("#a08070"); this.hemi.intensity = 1.25; this.sun.color.set("#fff0dc"); this.sun.intensity = 2.0;
    this.sun.position.set(3060, 100, 80); this.sun.target.position.set(3000, 1, 0);
    scene.fog = null;
  }

  /** pose de tudo no quadro f */
  update(f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = shotAt(f), id = s.id, L = s.light;
    const c = camAt(f);
    cam.position.copy(c.pos); cam.up.set(0, 1, 0); cam.lookAt(c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.08; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    cam.layers.enable(NOINK);

    // ---- luz
    const inside = L === "inL" || L === "inN", golden = L === "golden";
    const sky = (a: string, b: string) => { (skyMat.uniforms.top.value as THREE.Color).set(a); (skyMat.uniforms.hor.value as THREE.Color).set(b); };
    if (golden) sky("#5a7fd0", "#ffc890"); else sky("#3f86e0", "#bfe0ff");
    this.sky.position.copy(cam.position); this.sky.visible = true; this.rays.visible = false;
    this.clouds.forEach((x) => { x.visible = !inside; (x.material as THREE.SpriteMaterial).color.setRGB(...((golden ? [1.25, 1.0, 0.85] : [1.1, 1.1, 1.1]) as [number, number, number])); x.position.y = x.position.y; });
    if (golden) { this.hemi.color.set("#ffe0bc"); this.hemi.groundColor.set("#8a6a5a"); this.hemi.intensity = 1.0; this.sun.color.set("#ffbe80"); this.sun.intensity = 2.5; }
    else if (L === "inL") { this.hemi.color.set("#fff1de"); this.hemi.groundColor.set("#b08a70"); this.hemi.intensity = 1.3; this.sun.color.set("#fff0d8"); this.sun.intensity = 1.5; }
    else if (L === "inN") { this.hemi.color.set("#f2f4ff"); this.hemi.groundColor.set("#a89080"); this.hemi.intensity = 1.3; this.sun.color.set("#ffe8c8"); this.sun.intensity = 1.5; }
    else { this.hemi.color.set("#dcecff"); this.hemi.groundColor.set("#b49a78"); this.hemi.intensity = 1.05; this.sun.color.set("#fff3e0"); this.sun.intensity = 2.3; }
    const dir = golden ? V(0.45, 0.42, 0.78).normalize() : L === "inL" ? V(0.75, 0.6, 0.3).normalize() : L === "inN" ? V(0.3, 0.65, -0.7).normalize() : V(0.45, 0.8, 0.35).normalize();
    const focus = c.look.clone();
    this.sun.position.copy(focus).addScaledVector(dir, 120); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera; const Rr = id === 1 || id === 25 ? 26 : id === 12 ? 10 : inside ? 5 : 8;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 260; sc.updateProjectionMatrix();
    if (golden) { this.fog.color.set("#ffc890"); this.fog.near = 50; this.fog.far = 280; }
    else { this.fog.color.set("#bfe0ff"); this.fog.near = inside ? 80 : 60; this.fog.far = 320; }
    scene.fog = this.fog; scene.background = null;
    winMat.color.setRGB(...((golden ? [1.1, 0.95, 0.8] : [1, 1, 1]) as [number, number, number]));

    // ---- ajudas
    const blink = (i: number) => { const k = (Math.round(f) + i * 37) % 71; return k === 0 || k === 3 ? 0.5 : k === 1 || k === 2 ? 1 : 0; };
    const flap = (a: number, b: number, k = 0) => (t > a && t < b ? Math.abs(Math.sin((t - a) * 13 + k)) * (0.5 + 0.5 * Math.abs(Math.sin(t * 4.7 + k))) : 0);
    const N = this.nico, Li = this.lia, KA = this.kidA, FA = this.friendA, KB = this.kidB, TE = this.teen, OM = this.oldMan, OL = this.oldLady, F = this.flash;
    const allChars = [N, Li, KA, FA, KB, TE, OM, OL, ...F];
    allChars.forEach((ch) => (ch.root.visible = false));
    for (const x of [this.pink.g, this.green.g, this.bird.g, this.sheep.g, this.hip.g, this.ball, ...this.sparks, ...this.puffs, ...this.hearts, this.star, this.teddyG, this.phone, this.flashlight, this.letter]) x.visible = false;
    this.fortLight.intensity = 0;
    const place = (ch: Char, p: THREE.Vector3, ry: number) => { ch.root.visible = true; ch.root.position.copy(p); ch.root.rotation.set(0, ry, 0); };
    const sway = (k: number, a = 1) => ({ tilt: Math.sin(t * 2.3 + k) * 0.08 * a, nod: Math.sin(t * 1.9 + k * 2) * 0.06 * a, yaw: Math.sin(t * 1.7 + k * 3) * 0.12 * a });
    const headOf = (ch: Char) => ch.head.getWorldPosition(V(0, 0, 0));
    const seat = (b: THREE.Object3D, lx: number, scl: number) => b.localToWorld(V(lx, 0.45 - 0.62 * scl + 0.1, 0.05));
    const floorAt = (p: THREE.Vector3, scl: number, lift = 0) => p.clone().add(V(0, -0.45 * scl + lift, 0));
    const faceTo = (from: THREE.Vector3, to: THREE.Vector3) => Math.atan2(to.x - from.x, to.z - from.z);
    /** anda de a até b (em t0..t1), virado pra onde anda; devolve a fase da caminhada */
    const walkTo = (ch: Char, a: THREE.Vector3, b: THREE.Vector3, t0: number, t1: number, step = 0.8) => {
      const u = clamp01((t - t0) / (t1 - t0)), p = a.clone().lerp(b, u), d = b.clone().sub(a);
      place(ch, p, Math.atan2(d.x, d.z));
      return (a.distanceTo(b) * u) / (step * ch.root.scale.x);
    };
    let si = 0;
    /** brilhos girando em volta de um ponto (mão transparente, mágica) */
    const twinkle = (at: THREE.Vector3, n: number, r: number, size: number, k = 0) => {
      for (let i = 0; i < n && si < this.sparks.length; i++, si++) {
        const p = this.sparks[si], a = t * 1.6 + (i / n) * Math.PI * 2 + k;
        p.visible = true; p.position.copy(at).add(V(Math.cos(a) * r, Math.sin(a * 1.3 + i) * r * 0.8, Math.sin(a) * r));
        p.scale.setScalar(size * (0.6 + 0.4 * Math.abs(Math.sin(t * 5 + i * 1.7)))); p.material.rotation = t * 2 + i;
      }
    };
    const burst = (at: THREE.Vector3, t0: number, n: number, sp = 1.4, size = 0.3, dur = 0.8) => {
      for (let i = 0; i < n && si < this.sparks.length; i++, si++) {
        const tt = t - t0; if (tt < 0 || tt > dur) continue;
        const p = this.sparks[si]; p.visible = true;
        const a = hash(i + 101) * Math.PI * 2, b = (hash(i + 7) - 0.5) * 2, v = sp * (0.6 + hash(i + 77) * 0.6);
        p.position.set(at.x + Math.cos(a) * v * tt, at.y + Math.sin(a) * v * tt + b * 0.2 * sp, at.z + b * v * 0.3 * tt);
        p.scale.setScalar(size * (1 - tt / dur) + size * 0.1); p.material.rotation = t * 3 + i;
      }
    };
    let pi = 0;
    const poof = (at: THREE.Vector3, t0: number, n: number, size: number, dur = 0.7) => {
      for (let i = 0; i < n && pi < this.puffs.length; i++, pi++) {
        const tt = (t - t0) / dur; if (tt < 0 || tt > 1) continue;
        const p = this.puffs[pi]; p.visible = true; const a = (i / n) * Math.PI * 2 + 0.4;
        p.position.copy(at).add(V(Math.cos(a) * size * 0.5 * (0.3 + tt), Math.sin(a) * size * 0.35 * (0.3 + tt) + tt * size * 0.2, 0.05 * i));
        p.scale.setScalar(size * (0.5 + 0.6 * Math.sin(Math.min(1, tt * 1.4) * Math.PI * 0.5)) * (1 - tt * tt * 0.6));
        (p.material as THREE.SpriteMaterial).opacity = 1 - sm((tt - 0.55) / 0.45);
      }
    };

    // ---- o Nico sumindo: corpo, mão direita e braço direito
    const restore = sm((t - T.lembrou) / 0.6);
    let nA = 1, hand = 1, arm = 1;
    if (id === 0) hand = 0.28;
    else if (id !== 16 && t >= 23.13) {
      hand = lerp(0.28, 1, restore);
      arm = t < 27.75 ? 1 : lerp(lerp(1, 0, sm((t - 27.75) / 0.68)), 1, restore);
      const body = t < 32.64 ? 1 : t < 34.54 ? lerp(1, 0.6, sm((t - 32.64) / 1.9)) : t < 39.5 ? lerp(0.6, 0.45, (t - 34.54) / 4.96) : lerp(0.45, 0.32, clamp01((t - 39.5) / 4.95));
      nA = lerp(body * (t > 32.64 ? 1 + 0.07 * Math.sin(t * 9) * Math.sin(t * 3.1) : 1), 1, restore);
    }
    N.fade(Math.min(1, nA), hand, arm);

    // ---- o forte: 1 = montado, 0 = desmontado (desmonta 31,1-32,2; monta de novo 41,75-43,0)
    const pieceK = (i: number) => {
      const d = [31.65, 31.8, 31.1, 31.35, 31.47, 31.59, 31.71][i], r = [41.75, 41.95, 42.2, 42.55, 42.67, 42.79, 42.91][i];
      if (t < d) return 1; if (t < r) return 1 - sm((t - d) / 0.45); return sm((t - r) / 0.45);
    };
    const F0 = FORT;
    const chairBuilt: [THREE.Vector3, number][] = [[F0.clone().add(V(-1.12, 0, 0)), -Math.PI / 2], [F0.clone().add(V(1.12, 0, 0)), Math.PI / 2]];
    const chairAway: [THREE.Vector3, number][] = [[B_(-2.2, 0, -1.45), Math.PI], [B_(-1.15, 0, -2.2), 0]];
    this.chairs.forEach((ch, i) => { const k = pieceK(i); ch.position.copy(chairAway[i][0]).lerp(chairBuilt[i][0], k); ch.rotation.y = lerp(chairAway[i][1], chairBuilt[i][1], k); });
    { const k = pieceK(2), bedTop = B_(2.2, 0.48, -1.0);
      this.tent.visible = k > 0.08; this.tent.position.copy(bedTop).lerp(F0, k).add(V(0, Math.sin(k * Math.PI) * 0.35, 0));
      this.tent.scale.set(lerp(0.35, 1, k), lerp(0.08, 1, k), lerp(0.3, 1, k));
      this.folded.visible = k < 0.92; this.folded.position.copy(B_(2.2, 0.55, -0.95)); this.folded.scale.setScalar(Math.max(0.01, 1 - k));
      this.fairy.forEach((g, i) => { const x = -1.0 + (i / 6) * 2.0; g.visible = k > 0.97; g.position.copy(F0).add(V(x, 1.31 - Math.sin((i / 6) * Math.PI) * 0.05, 0.03)); (g.material as THREE.SpriteMaterial).opacity = 0.6 + 0.4 * Math.abs(Math.sin(t * 2 + i)); });
    }
    const pilBuilt: [THREE.Vector3, [number, number, number], number][] = [
      [F0.clone().add(V(-0.38, 0.06, -0.1)), [0.26, 0.07, 0.26], 0], [F0.clone().add(V(0.38, 0.06, -0.1)), [0.26, 0.07, 0.26], 0],
      [F0.clone().add(V(0.25, 0.2, -0.62)), [0.3, 0.19, 0.1], -0.55], [F0.clone().add(V(-0.3, 0.2, -0.64)), [0.28, 0.18, 0.1], -0.6]];
    this.pillows.forEach((p, i) => {
      const k = pieceK(3 + i), away = B_(2.05 + (i % 2) * 0.3, 0.56 + Math.floor(i / 2) * 0.12, -2.05 + (i % 2) * 0.05), sa: [number, number, number] = [0.25, 0.06, 0.16];
      p.position.copy(away).lerp(pilBuilt[i][0], k).add(V(0, Math.sin(k * Math.PI) * 0.5, 0));
      p.scale.set(lerp(sa[0], pilBuilt[i][1][0], k), lerp(sa[1], pilBuilt[i][1][1], k), lerp(sa[2], pilBuilt[i][1][2], k));
      p.rotation.set(lerp(0, pilBuilt[i][2], k), (1 - k) * 0.3 * i, 0);
    });

    // ---- a praça: quem está lá
    const outside = L === "day" || L === "golden" || L === "memo";
    const B1 = this.benches[0], B2 = this.benches[1], B3 = this.benches[2], B4 = this.benches[3];
    const showOld = () => {
      place(OM, seat(B3, -0.45, 1), B3.rotation.y);
      OM.pose({ t, sit: 1, fwdL: 0.35, elbowL: 0.7, armL: 0.25, fwdR: 0.45, elbowR: 0.9, armR: 0.15, nod: 0.05 + Math.sin(t * 1.4) * 0.05, yaw: 0.45 + Math.sin(t * 0.9) * 0.15, tilt: Math.sin(t * 1.7) * 0.06, face: id === 6 && t > T.velhinhos ? "laugh" : "smile", blink: blink(5), mouth: id === 6 ? flap(12.6, 13.6) : 0 });
      place(OL, seat(B3, 0.45, 0.95), B3.rotation.y);
      OL.pose({ t, sit: 1, fwdR: 0.9 + Math.sin(t * 3) * 0.12, elbowR: 0.4, armR: -0.1, fwdL: 0.3, elbowL: 0.8, nod: 0.3, yaw: -0.15 + Math.sin(t * 1.1) * 0.1, tilt: 0.1, face: "smile", blink: blink(6) });
      const bp = B3.localToWorld(V(-0.82, 1.0, -0.24)); const bh = Math.max(0, Math.sin(t * 4.4)) * 0.06;
      this.bird.g.visible = true; this.bird.g.position.copy(bp).add(V(0, bh, 0)); this.bird.g.rotation.y = faceTo(bp, headOf(OM));
      critPose(this.bird, { t, squash: -bh * 1.5, armL: 0.3 + flap(0, 99) * 0.6 * (bh > 0.02 ? 1 : 0), armR: 0.3 + flap(0, 99) * 0.6 * (bh > 0.02 ? 1 : 0), face: id === 6 && t > 12.8 ? "laugh" : "happy" });
      const sp = B3.localToWorld(V(0.55, 0, 0.88));
      this.sheep.g.visible = true; this.sheep.g.position.copy(sp); this.sheep.g.rotation.y = B3.rotation.y + Math.PI;
      critPose(this.sheep, { t, hop: 0, squash: Math.sin(t * 3) * 0.03, face: Math.sin(t * 0.7) > 0.3 ? "laugh" : "happy" });
    };
    const showWalkers = () => {
      const th = -0.94 - 0.09 * t;
      for (const [ch, r, k] of [[KA, 5.8, 0], [FA, 6.4, 1]] as [Char, number, number][]) {
        const p = V(r * Math.cos(th), 0, r * Math.sin(th)), d = V(Math.sin(th), 0, -Math.cos(th));
        place(ch, p, Math.atan2(d.x, d.z));
        const wave = id === 2 && k === 1 ? sm((t - 3.8) / 0.2) : 0;
        ch.pose({ t, walk: (r * 0.09 * t) / (0.8 * ch.root.scale.x), stride: 0.7, armR: 0.2 + wave * 2.2, elbowR: 0.3 + wave * (0.4 + Math.sin(t * 12) * 0.35), yaw: (k ? 1 : -1) * (0.45 + Math.sin(t * 1.3) * 0.15), face: k ? "grin" : id === 2 ? "laugh" : "talk", mouth: k ? 0 : flap(0, 99, 1) * 0.6, blink: blink(k + 2) });
      }
    };
    const kbP = V(2.7, 0, 3.2), pkP = V(3.95, 0, 3.0);
    const showKidB = () => {
      const h1 = Math.max(0, Math.sin(t * 5.2)), h2 = Math.max(0, Math.sin(t * 5.2 + Math.PI));
      place(KB, kbP, faceTo(kbP, pkP) + 0.35);
      KB.pose({ t, hop: h1 * 0.12, armL: 0.4 + h1 * 1.6, armR: 0.4 + h1 * 1.6, elbowL: 0.3, elbowR: 0.3, yaw: -0.3, face: "laugh", blink: blink(3) });
      this.pink.g.visible = true; this.pink.g.position.copy(pkP); this.pink.g.rotation.y = faceTo(pkP, kbP) - 0.4;
      critPose(this.pink, { t, hop: h2 * 0.2, squash: h2 > 0.05 ? -0.08 : 0.08 * Math.sin(t * 10.4) ** 2, armL: 0.5 + h2 * 1.8, armR: 0.5 + h2 * 1.8, face: "laugh" });
    };
    const greenA = t < 7.38 ? 1 : t < 9.67 ? lerp(1, 0.55, sm((t - 7.38) / 2.29)) : t < 10.75 ? lerp(0.55, 0.42, (t - 9.67) / 1.08) : t < 11.05 ? lerp(0.42, 0, sm((t - 10.75) / 0.3)) : 0;
    const showTeen = () => {
      place(TE, seat(B2, -0.15, 0.95), B2.rotation.y);
      TE.pose({ t, sit: 1, fwdL: 0.95, fwdR: 0.95 + Math.max(0, Math.sin(t * 5)) * 0.08, elbowL: 1.35, elbowR: 1.35 + Math.max(0, Math.sin(t * 5)) * 0.15, armL: -0.12, armR: -0.12, nod: 0.42 + Math.sin(t * 0.8) * 0.05, yaw: Math.sin(t * 0.5) * 0.12, tilt: Math.sin(t * 0.9) * 0.08, face: t % 3 < 1.5 ? "neutral" : "smile", blink: blink(4) });
      TE.hold.add(this.phone); this.phone.visible = true; this.phone.position.set(0.03, -0.03, 0.02); TE.upright(this.phone, B2.rotation.y, -0.9);
      if (greenA > 0.005) {
        const gp = B2.localToWorld(V(0.5, 0.45, 0.02)); const plead = id === 5;
        const jump = plead ? Math.max(0, Math.sin(t * 7)) * 0.05 : 0;
        this.green.g.visible = true; this.green.g.position.copy(gp); this.green.g.rotation.y = B2.rotation.y - (plead ? 0.9 : 0.5);
        critPose(this.green, { t, hop: jump, armL: plead ? 1.6 + Math.sin(t * 9) * 0.3 : 0.5 + Math.max(0, Math.sin(t * 6)) * 1.2, armR: plead ? 0.4 : 0.5, face: plead ? "plead" : t > T.esquece ? "wow" : "happy", squash: plead ? Math.sin(t * 14) * 0.03 : 0 });
        fadeObj(this.green.g, greenA);
      }
      burst(B2.localToWorld(V(0.5, 0.75, 0.02)), 11.05, 14, 1.1, 0.16);
    };
    if (outside && id !== 12) {
      showOld();
      if (id !== 16) { showWalkers(); showKidB(); }
      if (id <= 6) showTeen();
    }

    // ================= cenas
    if (id === 0) {
      // o gancho: o Nico olha pra mão transparente em choque, bem perto
      place(N, C_(0.15, 0, 0), 0.08);
      N.pose({ t, fwdR: 1.3 + Math.sin(t * 2.6) * 0.08, elbowR: 1.55 + Math.sin(t * 7) * 0.12, armR: 0.25, fwdL: 0.35 + Math.sin(t * 3) * 0.1, armL: 0.6, elbowL: 0.9, lean: 0.05, nod: -0.05 + Math.sin(t * 2.2) * 0.06, tilt: Math.sin(t * 1.5) * 0.08 + 0.08, yaw: 0.14 + Math.sin(t * 1.8) * 0.1, face: "shock", blink: 0 });
      N.root.position.x += Math.sin(t * 41) * 0.003;
      N.root.updateMatrixWorld(true); twinkle(N.armR.tip.getWorldPosition(V(0, 0, 0)), 7, 0.13, 0.07);
    }
    if (id === 8) {
      // dentro do forte: lanterna, luzinhas, risada
      this.fortLight.intensity = 3.2; this.fortLight.position.copy(F0).add(V(0, 0.75, -0.2));
      place(N, floorAt(F0.clone().add(V(-0.38, 0, -0.08)), KID, 0.07), 0.3);
      N.pose({ t, floor: 1, lean: -0.08 - pulse(t, 17.3, 0.5) * 0.06, fwdL: 1.0 + Math.sin(t * 6) * 0.2, elbowL: 1.4, fwdR: 1.3, elbowR: 1.6 + Math.sin(t * 7) * 0.3, armR: 0.2, nod: 0.05, tilt: Math.sin(t * 3) * 0.12, yaw: 0.35, face: t > 17.2 ? "laugh" : "grin", blink: blink(1) });
      place(Li, floorAt(F0.clone().add(V(0.38, 0, -0.08)), 0.78, 0.07), -0.3);
      Li.pose({ t, floor: 1, fwdR: 1.25, elbowR: 0.9, armR: 0.1, fwdL: 0.4, elbowL: 0.9, lean: 0.12 * pulse(t, 17.25, 0.6), nod: -0.05, tilt: -0.1 + Math.sin(t * 2.6) * 0.08, yaw: -0.35, face: t > 17.25 ? "laugh" : "smile", blink: blink(2) });
      Li.hold.add(this.flashlight); this.flashlight.visible = true; this.flashlight.position.set(0, -0.02, 0.03); Li.upright(this.flashlight, 0, -1.0);
      for (let i = 0; i < 3; i++) { const h = this.hearts[i], u = ((t - 16.6) * 0.5 + i / 3) % 1; h.visible = t > 17.2; h.position.copy(F0).add(V(-0.2 + i * 0.2, 0.95 + u * 0.3, -0.05)); h.scale.setScalar(0.09 * Math.sin(u * Math.PI)); }
    }
    if (id === 9 || id === 10) {
      // o Nico sozinho no banco: olha os outros com os amigos deles; depois tenta imaginar
      place(N, seat(B4, 0, KID), B4.rotation.y);
      if (id === 9) N.pose({ t, sit: 1, fwdL: 0.9, fwdR: 0.9, elbowL: 1.2, elbowR: 1.2, armL: -0.05, armR: -0.05, nod: 0.12, yaw: -0.18 + Math.sin(t * 0.8) * 0.08, tilt: 0.12 + Math.sin(t * 1.4) * 0.05, face: t > T.nunca ? "sad" : "neutral", blink: blink(1) });
      else {
        const p1 = pulse(t, T.pensava, 0.5), p2 = pulse(t, T.pensava2, 0.5), give = sm((t - T.nada - 0.1) / 0.4);
        N.pose({ t, sit: 1, fwdL: lerp(1.15, 0.7, give), fwdR: lerp(1.15, 0.7, give), elbowL: lerp(2.0, 1.0, give), elbowR: lerp(2.0, 1.0, give), armL: lerp(-0.25, 0.05, give), armR: lerp(-0.25, 0.05, give), squash: (p1 + p2) * 0.07 + Math.sin(t * 30) * 0.006 * (1 - give), nod: lerp(-0.05, 0.32, give), tilt: lerp(Math.sin(t * 20) * 0.03, 0.15, give), face: t < 21.0 ? "neutral" : give > 0.4 ? "sad" : "puff", blink: give > 0.4 ? blink(1) : 0 });
        // o "puf" pequenininho que não vira nada
        N.root.updateMatrixWorld(true); const hp = headOf(N).add(V(0, 0.45, 0));
        poof(hp, T.nada - 0.05, 3, 0.22, 0.55);
      }
    }
    if (id === 7) {
      // pega-pega em volta de um canteiro imaginário: a Lia na frente, o Nico atrás
      const cx = V(-2.6, 0, 6.2), r = 1.15, w = 2.0;
      for (const [ch, off, k] of [[N, 0, 0], [Li, 1.3, 1]] as [Char, number, number][]) {
        const th = t * w + off, p = cx.clone().add(V(r * Math.cos(th), 0, r * Math.sin(th)));
        place(ch, p, Math.atan2(-Math.sin(th), Math.cos(th)));
        ch.pose({ t, walk: (r * w * t) / (0.8 * ch.root.scale.x) + k * 0.5, stride: 1.1, lean: -0.12, armL: 0.5, armR: 0.5, fwdR: k ? 0 : 1.3, elbowR: k ? 0.4 : 0.2, yaw: k ? 0.6 : 0, face: "laugh", blink: blink(k + 1), hop: 0 });
      }
    }
    if (id === 11) {
      // acorda sentado na cama e vê a mão transparente
      place(N, C_(-1.15, 0.48 - 0.45 * KID, -1.45), 0);
      const st = sm((t - T.umdia) / 0.4) * (1 - sm((t - 23.75) / 0.3)), look = sm((t - T.mao + 0.15) / 0.3), sh = sm((t - T.transparente + 0.1) / 0.2);
      N.pose({ t, floor: 1, fwdL: lerp(0.3, 2.8, st), fwdR: lerp(lerp(0.3, 2.8, st), 1.3, look), elbowL: lerp(0.6, 0.3, st), elbowR: lerp(0.3, 1.45 + Math.sin(t * 18) * 0.12 * sh, look), armR: 0.2, armL: lerp(0.3, 0.6, sh),
        lean: lerp(0.15, 0.05, look) + sh * 0.08, nod: lerp(0.0, 0.18, look) - sh * 0.1, yaw: lerp(0, 0.35, look), tilt: Math.sin(t * 2) * 0.05, squash: pulse(t, T.transparente, 0.3) * -0.08,
        face: t < 23.6 ? "sleep" : look < 0.5 ? "neutral" : "shock", blink: t < 23.6 ? 1 : blink(1) });
      N.root.updateMatrixWorld(true); twinkle(N.armR.tip.getWorldPosition(V(0, 0, 0)), 6, 0.12, 0.06);
    }
    if (id === 12) {
      // corre pela rua; o braço some no caminho
      const zz = (tt: number) => (tt < 28.3 ? 32 - 4 * (tt - 26.23) : 32 - 4 * 2.07 - 4 * (tt - 28.3) + 4 * (tt - 28.3) ** 2);
      const tc = Math.min(t, 28.8), z = zz(tc), stop = sm((t - 28.3) / 0.5);
      place(N, V(0.5, 0, z), Math.PI);
      const saw = sm((t - T.sumiu + 0.1) / 0.25);
      N.pose({ t, walk: (32 - z) / (0.8 * KID) * 0.9, stride: lerp(1.2, 0.5, stop), lean: lerp(-0.18, 0.05, stop), armL: 0.4, armR: 0.4, fwdL: saw * 0.6, elbowL: 0.5, yaw: saw * 0.85, nod: saw * 0.25, face: saw > 0.5 ? "shock" : "worry", blink: saw > 0.5 ? 0 : blink(1) });
      N.root.updateMatrixWorld(true);
      if (t > 27.75 && t < 28.6) twinkle(N.armR.mid.getWorldPosition(V(0, 0, 0)), 6, 0.14, 0.06);
    }
    // Lia no quarto
    const LIA_FLOOR = floorAt(B_(0.75, 0, 0.55), 0.78), LIA_RY = -2.47;
    if (id === 13) {
      place(N, B_(-2.55, 0, 1.2), Math.PI / 2);
      N.pose({ t, armL: 2.5, elbowL: 0.4 + Math.sin(t * 9) * 0.4, hop: Math.max(0, Math.sin(t * 6)) * 0.03, lean: 0.03, nod: -0.05, face: t < 29.6 ? "talk" : "worry", mouth: flap(28.9, 29.6), blink: blink(1) });
      place(Li, LIA_FLOOR, LIA_RY);
      Li.pose({ t, floor: 1, fwdL: 1.1, fwdR: 1.1, elbowL: 1.1, elbowR: 1.1 + Math.sin(t * 3) * 0.2, armL: -0.15, armR: -0.15, nod: 0.3, yaw: -0.15, tilt: Math.sin(t * 1.7) * 0.06, face: "neutral", blink: blink(2) });
      Li.hold.add(this.teddyG); this.teddyG.visible = true; this.teddyG.position.set(0, -0.1, 0.04); Li.upright(this.teddyG, LIA_RY + Math.PI, 0);
    }
    if (id === 14) {
      // levanta e desmonta o forte, sem olhar pro Nico
      place(N, B_(-2.55, 0, 1.2), Math.PI / 2);
      N.pose({ t, fwdL: 0.9 + Math.sin(t * 5) * 0.1, elbowL: 0.3, armL: 0.3, lean: -0.08, nod: 0.05, yaw: 0.25, face: t > T.desmontar ? "shock" : "worry", blink: blink(1) });
      const up = sm((t - T.comecou) / 0.35);
      const p0 = LIA_FLOOR.clone().lerp(B_(0.75, 0, 0.55), up), at = B_(-0.4, 0, -0.1);
      if (t < 30.85) { place(Li, p0, LIA_RY); Li.pose({ t, floor: 1 - up, nod: 0.2 * (1 - up), face: "neutral", blink: blink(2) }); }
      else if (t < 31.05) { const ph = walkTo(Li, B_(0.75, 0, 0.55), at, 30.85, 31.05); Li.pose({ t, walk: ph, stride: 0.7, face: "neutral", blink: blink(2) }); }
      else {
        place(Li, at, Math.PI);
        const pull = sm((t - 31.1) / 0.4), toss = Math.max(0, Math.sin((t - 31.35) * 9)) * (t > 31.35 && t < 32.0 ? 1 : 0);
        Li.pose({ t, fwdL: lerp(1.75, 1.1, pull) + toss * 0.5, fwdR: lerp(1.75, 1.1, pull) + toss * 0.5, elbowL: 0.3, elbowR: 0.3, lean: pull * 0.15 * (1 - sm((t - 31.6) / 0.4)), nod: 0.1, yaw: Math.sin(t * 4) * 0.15, face: "neutral", blink: blink(2) });
      }
      // o ursinho fica no tapete
      this.teddyG.visible = true; this.root.add(this.teddyG); this.teddyG.position.copy(B_(0.95, 0, 0.85)); this.teddyG.rotation.set(-1.35, 0.6, 0);
    }
    if (id >= 15 && id <= 21 && id !== 16) { this.teddyG.visible = true; this.root.add(this.teddyG); this.teddyG.position.copy(B_(0.95, 0, 0.85)); this.teddyG.rotation.set(-1.35, 0.6, 0); }
    if (id === 15) {
      // ele entende: o corpo começa a ficar transparente
      place(N, B_(-2.55, 0, 1.2), Math.PI / 2);
      const look = sm((t - T.amigo) / 0.35) * (1 - sm((t - T.era) / 0.35)), sad = sm((t - T.ele) / 0.4);
      N.pose({ t, fwdL: lerp(0.3 + Math.sin(t * 2.3) * 0.12, 1.0, look), elbowL: lerp(0.4, 1.5, look), armL: 0.3, nod: lerp(-0.04 + Math.sin(t * 1.7) * 0.06, 0.38, look) + sad * 0.12, yaw: lerp(0.1 + Math.sin(t * 2.6) * 0.15, 0.45, look) * (1 - sad), tilt: Math.sin(t * 1.5) * 0.08 + sad * 0.12, lean: 0.03, hop: pulse(t, T.entendeu, 0.3) * 0.04,
        face: sad > 0.5 ? "sad" : t > T.entendeu - 0.1 ? "shock" : "worry", blink: t > T.entendeu - 0.1 && sad < 0.5 ? 0 : blink(1) });
      N.root.updateMatrixWorld(true); twinkle(N.hips.getWorldPosition(V(0, 0, 0)).add(V(0, 0.4, 0)), 6, 0.3, 0.05);
    }
    if (id === 16) {
      // lembrança: os outros brincam de bola e ninguém vê o Nico; a bola passa por dentro dele
      const f1 = V(-3.9, 0, 5.9), f2 = V(-1.1, 0, 8.1), np = V(-2.5, 0, 7.0);
      place(F[0], f1, faceTo(f1, f2)); place(F[1], f2, faceTo(f2, f1));
      const kick = pulse(t, 35.75, 0.3);
      F[0].pose({ t, hop: kick * 0.04 + (t > 36.4 ? Math.max(0, Math.sin(t * 6.5)) * 0.05 : 0), lean: -kick * 0.1, armL: 0.5 + (t > 36.4 ? Math.max(0, Math.sin(t * 6.5)) * 1.4 : 0), armR: 0.5 + (t > 36.4 ? Math.max(0, Math.sin(t * 6.5)) * 1.4 : 0), yaw: Math.sin(t * 1.9) * 0.2, face: "laugh", blink: blink(3) });
      F[1].pose({ t, armL: 0.6 + Math.sin(t * 5) * 0.2, armR: 0.6, fwdL: 0.5, fwdR: 0.5, hop: Math.max(0, Math.sin(t * 6)) * 0.04, face: "grin", blink: blink(4) });
      const u = clamp01((t - 35.85) / 1.2); this.ball.visible = true;
      this.ball.position.copy(f1.clone().lerp(f2, lerp(0.08, 0.92, u))).add(V(0, 0.13 + Math.abs(Math.sin(u * Math.PI * 3)) * 0.35, 0)); this.ball.rotation.set(t * 8, 0, t * 3);
      place(N, np, faceTo(np, f1) + 0.5);
      N.pose({ t, armL: 2.2 * (1 - sm((t - 36.3) / 0.4)) + 0.3, elbowL: 0.5 + Math.sin(t * 9) * 0.35 * (t < 36.3 ? 1 : 0), fwdR: 0.4, elbowR: 0.4, hop: t < 36.0 ? Math.max(0, Math.sin(t * 7)) * 0.04 : 0, nod: t > 36.4 ? 0.3 : 0, face: t > 36.4 ? "sad" : "talk", mouth: flap(35.3, 36.1), blink: blink(1) });
    }
    if (id === 17) {
      // pediu, gritou, nada: a Lia sai do quarto sem ver ele
      const ph = t < 39.0 ? walkTo(Li, B_(0.3, 0, 0.5), B_(-2.4, 0, 1.2), 37.5, 39.0) : walkTo(Li, B_(-2.4, 0, 1.2), B_(-4.3, 0, 1.2), 39.0, 39.8) + 4.2;
      Li.pose({ t, walk: ph, stride: 0.75, face: "neutral", yaw: Math.sin(t * 1.3) * 0.1, blink: blink(2) });
      const np = B_(-1.6, 0, 2.0), lp = Li.root.position.clone();
      place(N, np, faceTo(np, lp));
      const ask = pulse(t, T.pediu, 0.45), yell = sm((t - T.gritou + 0.05) / 0.15) * (1 - sm((t - T.nada2) / 0.3)), give = sm((t - T.nada2) / 0.4);
      N.pose({ t, fwdL: lerp(1.2 + ask * 0.4, 0.2, give) + yell * 0.6, elbowL: 0.3, armL: 0.3 + yell * 0.8, hop: ask * 0.06, squash: -yell * 0.08, lean: -ask * 0.1 + yell * 0.08, nod: give * 0.4 - yell * 0.15, tilt: Math.sin(t * 2) * 0.06,
        face: give > 0.5 ? "sad" : yell > 0.3 ? "shock" : "worry", mouth: yell > 0.3 ? 1 : flap(37.8, 38.2), blink: blink(1) });
    }
    if (id === 18) {
      // sentado no chão, triste... e a ideia
      const up = sm((t - T.ideia + 0.25) / 0.3), np = B_(0.4, 0, 0.5);
      place(N, np.clone().add(V(0, -0.45 * KID * (1 - up), 0)), 0);
      N.pose({ t, floor: 1 - up, hop: pulse(t, T.ideia, 0.35) * 0.12, fwdL: lerp(0.3, 0.2, up), armL: lerp(0.4, 2.6, up), elbowL: lerp(0.6, 0.2, up), armR: 0.3, nod: lerp(0.35, -0.1, up), tilt: Math.sin(t * 1.4) * 0.06, face: up > 0.4 ? "cheer" : "sad", blink: blink(1) });
      N.root.updateMatrixWorld(true);
      const k = sm((t - T.ideia + 0.2) / 0.25); this.star.visible = k > 0.01; this.star.position.copy(headOf(N)).add(V(0, 0.42, 0)); this.star.scale.setScalar(0.32 * back(k)); this.star.material.rotation = Math.sin(t * 3) * 0.2;
      burst(headOf(N).add(V(0, 0.42, 0)), T.ideia - 0.1, 10, 0.8, 0.12);
    }
    if (id === 19) {
      // monta tudo de novo (bem rápido, aos pulinhos) e escreve a carta
      const K: [number, THREE.Vector3, number][] = [
        [41.73, B_(1.25, 0, -0.55), -Math.PI / 2], [42.15, B_(-0.4, 0, 0.3), Math.PI], [42.5, B_(1.2, 0, -0.15), Math.PI / 2],
        [43.0, B_(0.45, 0, 0.05), -Math.PI / 2], [43.45, B_(-0.4, 0, 0.08), Math.PI], [43.95, B_(0.6, 0, 0.9), faceTo(B_(0.6, 0, 0.9), F0)]];
      let i = 0; while (i < K.length - 1 && t >= K[i + 1][0]) i++;
      const nx = K[Math.min(i + 1, K.length - 1)], u = 0;
      if (t - K[i][0] < 0.3 && i > 0) poof(K[i][1].clone().add(V(0, 0.5, 0)), K[i][0], 3, 0.5, 0.35);
      const p = K[i][1].clone().lerp(nx[1], u);
      place(N, i === 3 ? p.clone().add(V(0, -0.45 * KID, 0)) : p, lerp(K[i][2], nx[2], u));
      const busy = Math.sin(t * 14);
      const seg = i;
      N.pose({ t, hop: seg === 3 ? 0 : Math.max(0, Math.sin(t * 9)) * 0.04, floor: seg === 3 ? 1 : 0, stride: 0.6,
        fwdL: seg === 1 ? 2.3 : seg === 3 ? 1.2 : seg === 4 ? 1.55 : seg === 5 ? 0.5 : 1.3 + busy * 0.3, elbowL: seg === 3 ? 0.9 + busy * 0.15 : 0.3, armL: 0.2,
        nod: seg === 3 ? 0.35 : seg === 5 ? -0.05 : 0.1, lean: seg === 1 ? 0.1 : 0, face: seg === 5 ? "smile" : "puff", blink: blink(1) });
    }
    // a carta: na mesa (escrevendo), na mão do Nico, presa na frente do forte, na mão da Lia
    if (id >= 19 && id <= 21) {
      const L0 = this.letter;
      if (t < 43.0) L0.visible = false;
      else if (t < 43.45) { L0.visible = true; this.root.add(L0); L0.position.copy(B_(0.2, 0.006, -0.2)); L0.rotation.set(-Math.PI / 2, 0, 0.3); }
      else if (t < 43.8) { L0.visible = true; N.holdL.add(L0); L0.position.set(0, -0.06, 0.03); N.upright(L0, Math.PI, 0); }
      else if (t < T.leu + 0.05) { L0.visible = true; this.root.add(L0); L0.position.copy(F0).add(V(0, 1.0, 0.42)); L0.rotation.set(-0.12, 0, 0.04); }
      else if (id === 20) { L0.visible = true; Li.holdL.add(L0); L0.position.set(0.04, -0.05, 0.03); Li.upright(L0, Li.root.rotation.y + Math.PI, -0.35); }
      else { L0.visible = true; Li.hold.add(L0); L0.position.set(0, -0.05, 0.02); Li.upright(L0, Li.root.rotation.y, -1.1); }
    }
    if (id === 20) {
      // a Lia volta, acha o forte, lê a carta... e lembra
      let ph = 0;
      if (t < 44.75) ph = walkTo(Li, B_(-4.2, 0, 1.2), B_(-2.3, 0, 1.2), 44.3, 44.75);
      else if (t < 45.15) ph = walkTo(Li, B_(-2.3, 0, 1.2), B_(-0.4, 0, -0.1), 44.75, 45.15) + 3;
      else if (t < 45.45) { place(Li, B_(-0.4, 0, -0.1), Math.PI); }
      else { const u = sm((t - 45.45) / 0.35); place(Li, B_(-0.42, 0, lerp(-0.1, 0.3, u)), lerp(Math.PI, Math.PI * 2 - 0.3, u)); }
      const reach = pulse(t, T.leu - 0.15, 0.45) * 1.25, read = sm((t - 45.5) / 0.3), rem = sm((t - T.lembrou) / 0.3);
      Li.pose({ t, walk: t < 45.15 ? ph : undefined, stride: 0.75, fwdL: lerp(lerp(0.2, 1.55, reach), 1.15, read), fwdR: lerp(0.2, 1.15, read) + rem * 0.3, elbowL: lerp(0.3, 1.2, read), elbowR: lerp(0.3, 1.2, read), armL: -0.25 * read, armR: -0.25 * read,
        nod: lerp(0, 0.3, read) * (1 - rem) - rem * 0.05, yaw: rem * 0.6, tilt: rem * 0.1, face: rem > 0.4 ? "love" : t > 44.95 ? "shock" : "neutral", blink: t > 44.95 && rem < 0.4 ? 0 : blink(2) });
      const np = B_(0.3, 0, 0.4);
      place(N, np, faceTo(np, Li.root.position));
      N.pose({ t, fwdL: 0.3 + rem * 1.2, armL: 0.3 + rem * 0.8, armR: 0.3 + rem * 0.8, fwdR: rem * 1.2, elbowL: 0.4, elbowR: 0.4, hop: pulse(t, T.lembrou + 0.1, 0.4) * 0.1, nod: 0.08 * (1 - rem), face: rem > 0.3 ? "cheer" : "worry", blink: blink(1) });
      N.root.updateMatrixWorld(true);
      burst(N.hips.getWorldPosition(V(0, 0, 0)).add(V(0, 0.35, 0)), T.lembrou, 22, 1.4, 0.16, 0.9);
      if (t < T.lembrou) twinkle(N.hips.getWorldPosition(V(0, 0, 0)).add(V(0, 0.4, 0)), 5, 0.3, 0.05);
    }
    if (id === 21) {
      // promessa de dedinho
      const lp = B_(0, 0, 0.12), np = B_(0, 0, 0.84);
      place(Li, lp, 0); place(N, np, Math.PI);
      const hook = sm((t - T.prometeu - 0.1) / 0.35), joy = pulse(t, T.esquecer, 0.5);
      Li.pose({ t, fwdL: lerp(0.3, 1.25, hook), elbowL: lerp(0.4, 0.5, hook), armL: lerp(0.3, -0.15, hook), fwdR: 0.3, elbowR: 0.6, hop: joy * 0.06, nod: 0.05 + Math.sin(t * 5) * 0.05 * hook, tilt: -0.1, face: t > T.esquecer ? "laugh" : "smile", blink: blink(2), mouth: flap(47.1, 48.4) * 0.7 });
      N.pose({ t, fwdR: lerp(0.3, 1.25, hook), elbowR: lerp(0.4, 0.5, hook), armR: lerp(0.3, -0.15, hook), fwdL: 0.3, armL: 0.3 + joy * 1.5, hop: joy * 0.08, nod: 0.05, tilt: 0.1, face: t > T.esquecer ? "laugh" : "cheer", blink: blink(1) });
      N.root.updateMatrixWorld(true);
      for (let i = 0; i < 4; i++) { const h = this.hearts[i], u = ((t - 47.2) * 0.45 + i / 4) % 1; h.visible = t > 47.3; h.position.copy(B_(-0.12 + (i - 1.5) * 0.12, 1.15 + u * 0.55, 0.48)); h.scale.setScalar(0.11 * Math.sin(u * Math.PI)); }
    }
    // a praça no fim da tarde
    const hp0 = V(-3.6, 0, -3.3), HRY = -2.39;
    if (id === 22 || id === 23) {
      place(Li, seat(B1, -0.42, 0.78), 0); place(N, seat(B1, 0.42, KID), 0);
      if (id === 22) {
        const tr = sm((t - T.finalmente) / 0.4), p1 = pulse(t, T.imaginou, 0.6), p2 = pulse(t, T.amigo2, 0.5);
        N.pose({ t, sit: 1, fwdL: lerp(0.8, 1.15, tr), fwdR: lerp(0.8, 1.15, tr), elbowL: lerp(1.0, 2.0, tr), elbowR: lerp(1.0, 2.0, tr), armL: lerp(0.05, -0.25, tr), armR: lerp(0.05, -0.25, tr), squash: (p1 + p2) * 0.07, nod: lerp(0.1, -0.05, tr), tilt: Math.sin(t * 20) * 0.03 * tr, face: tr > 0.5 ? "puff" : "neutral", blink: tr > 0.5 ? 0 : blink(1) });
        Li.pose({ t, sit: 1, fwdL: 0.9 + Math.sin(t * 1.9) * 0.15, fwdR: 0.9, elbowL: 1.3, elbowR: 1.3 + Math.sin(t * 2.4) * 0.2, armL: -0.2, armR: -0.2, yaw: 0.55 + Math.sin(t * 1.3) * 0.15, tilt: 0.12 + Math.sin(t * 2.2) * 0.08, nod: 0.05 + pulse(t, T.imaginou, 0.5) * 0.15, face: "smile", blink: blink(2) });
        N.root.updateMatrixWorld(true); twinkle(headOf(N).add(V(0, 0.42, 0)), Math.round(lerp(2, 8, clamp01((t - T.imaginou) / 1.2))), 0.16 + 0.1 * clamp01((t - T.imaginou) / 1.2), 0.07);
      } else {
        const k = clamp01((t - T.saiu - 0.12) / 0.4), wow = sm((t - 52.5) / 0.2), lol = sm((t - 53.25) / 0.3);
        N.pose({ t, sit: 1, fwdL: 0.6 + lol * 1.5, fwdR: 0.6 + lol * 1.5, elbowL: 0.4, elbowR: 0.4, armL: 0.2 + wow * 0.5, armR: 0.2 + wow * 0.5, nod: -0.05 - wow * 0.1, yaw: Math.sin(t * 2) * 0.15, face: lol > 0.5 ? "laugh" : wow > 0.5 ? "shock" : "puff", blink: 0 });
        Li.pose({ t, sit: 1, fwdL: 0.5 + wow * 0.9, fwdR: 0.5 + wow * 0.9, elbowL: 1.2, elbowR: 1.2, armL: -0.1, armR: -0.1, nod: -wow * 0.1 + Math.sin(t * 7) * 0.05 * wow, tilt: Math.sin(t * 2.1) * 0.1, yaw: lerp(0.55, 0.1, wow) + Math.sin(t * 1.6) * 0.12, face: lol > 0.4 ? "laugh" : wow > 0.5 ? "shock" : "smile", blink: blink(2) });
        poof(hp0.clone().add(V(0, 0.75, 0)), T.saiu, 7, 0.9, 0.8);
        burst(hp0.clone().add(V(0, 0.85, 0)), T.saiu + 0.05, 16, 2.0, 0.18);
        if (k > 0) {
          this.hip.g.visible = true; this.hip.g.position.copy(hp0); this.hip.g.rotation.set(0, HRY, 0);
          this.hip.g.scale.setScalar(Math.max(0.01, back(k)));
          this.hip.head.rotation.set(Math.sin(t * 3) * 0.06, Math.sin(t * 1.7) * 0.12, Math.sin(t * 2.2) * 0.05);
          this.hip.legs.forEach((l) => (l.rotation.x = 0)); this.hip.body.position.y = pulse(t, 53.3, 0.35) * 0.05;
        }
      }
    }
    if (id === 24) {
      // mas era o suficiente: o Nico abraça o hipopótamo; a Lia ri no banco
      this.hip.g.visible = true; this.hip.g.position.copy(hp0); this.hip.g.rotation.set(0, HRY, 0); this.hip.g.scale.setScalar(1);
      this.hip.head.rotation.set(0.05, -0.3 * sm((t - 54.2) / 0.4), -0.12 * sm((t - 54.2) / 0.4)); this.hip.legs.forEach((l) => (l.rotation.x = 0));
      const jump = sm((t - 53.9) / 0.35), np = seat(B1, 0.42, KID).lerp(V(-4.72, 0, -4.48), jump);
      place(N, np, lerp(0, HRY + Math.PI, jump));
      const hug = sm((t - 54.25) / 0.3);
      N.pose({ t, sit: 1 - jump, hop: Math.sin(jump * Math.PI) * 0.2, fwdL: lerp(0.6, 1.45, hug), fwdR: lerp(0.6, 1.45, hug), elbowL: lerp(0.4, 1.3, hug), elbowR: lerp(0.4, 1.3, hug), armL: lerp(0.3, 0.45, hug), armR: lerp(0.3, 0.45, hug), lean: -0.08 * hug, tilt: 0.25 * hug, nod: 0.1 * hug, face: hug > 0.5 ? "love" : "laugh", blink: hug > 0.5 ? 1 : 0 });
      place(Li, seat(B1, -0.42, 0.78), 0);
      Li.pose({ t, sit: 1, fwdL: 1.5 + Math.sin(t * 8) * 0.1, fwdR: 1.5, elbowL: 1.6, elbowR: 1.6, armL: -0.3, armR: -0.3, nod: Math.sin(t * 9) * 0.06, yaw: 0.45, face: "laugh", blink: blink(2) });
      N.root.updateMatrixWorld(true);
      for (let i = 0; i < 3; i++) { const h = this.hearts[i], u = ((t - 54.3) * 0.6 + i / 3) % 1; h.visible = t > 54.35; h.position.copy(V(-4.6 + (i - 1) * 0.18, 1.3 + u * 0.5, -4.4)); h.scale.setScalar(0.12 * Math.sin(u * Math.PI)); }
    }
    if (id === 25) {
      // fim: o Nico montado no hipopótamo, a Lia do lado, pela praça; a câmera sobe
      const a = V(-4.6, 0, -2.4), b = V(-3.6, 0, 2.4), u = clamp01((t - 55.5) / 4.5), d = b.clone().sub(a), ry = Math.atan2(d.x, d.z);
      const hp = a.clone().lerp(b, u), ph = (a.distanceTo(b) * u) / 0.55;
      this.hip.g.visible = true; this.hip.g.position.copy(hp); this.hip.g.rotation.set(0, ry, 0); this.hip.g.scale.setScalar(1);
      this.hip.legs.forEach((l, i) => (l.rotation.x = Math.sin(ph * Math.PI * 2 + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.35));
      this.hip.body.position.y = Math.abs(Math.sin(ph * Math.PI * 2)) * 0.03; this.hip.head.rotation.set(Math.sin(ph * Math.PI * 2) * 0.05, Math.sin(t * 0.9) * 0.15, 0);
      this.hip.g.updateMatrixWorld(true);
      place(N, this.hip.g.localToWorld(V(0, 1.02 - 0.62 * KID + 0.04, -0.05)).add(V(0, this.hip.body.position.y, 0)), ry);
      N.pose({ t, sit: 1, armL: 2.2 + Math.sin(t * 6) * 0.2, armR: 2.2 + Math.sin(t * 6 + 1) * 0.2, elbowL: 0.3, elbowR: 0.3, tilt: Math.sin(t * 3) * 0.1, nod: -0.08, face: "laugh", blink: blink(1) });
      const side = V(d.z, 0, -d.x).normalize();
      const lp0 = a.clone().add(side.clone().multiplyScalar(0.95)).add(d.clone().normalize().multiplyScalar(0.3)), lp1 = b.clone().add(side.clone().multiplyScalar(0.95)).add(d.clone().normalize().multiplyScalar(0.3));
      const lph = walkTo(Li, lp0, lp1, 55.5, 60.0);
      Li.pose({ t, walk: lph, stride: 0.6, yaw: -0.55, armR: 0.4, armL: 0.3, face: "laugh", blink: blink(2) });
    }
  }
}

// ------------------------------------------------------------------ câmera
type Cam = { pos: THREE.Vector3; look: THREE.Vector3; fov: number; roll: number };
type V3 = [number, number, number];
type Key = { t: number; pos: V3; look: V3; fov: number; roll?: number };
const b3 = (x: number, y: number, z: number): V3 => [X0 + x, y, z];
const c3 = (x: number, y: number, z: number): V3 => [X1 + x, y, z];
const KEYS = (id: number): Key[] => {
  switch (id) {
    case 0: return [{ t: 0, pos: c3(0.32, 1.17, 1.55), look: c3(0.15, 1.13, 0), fov: 40 }, { t: 1.6, pos: c3(0.3, 1.16, 1.42), look: c3(0.15, 1.13, 0), fov: 40 }];
    case 1: return [{ t: 1.6, pos: [11, 19, 12.5], look: [0, 1, -1.0], fov: 48 }, { t: 3.65, pos: [8.5, 12.5, 11], look: [0, 1, 0], fov: 46 }];
    case 2: return [{ t: 3.65, pos: [-1.6, 1.3, -4.0], look: [1.7, 1.05, -5.9], fov: 46 }, { t: 4.53, pos: [-1.35, 1.28, -4.2], look: [1.45, 1.05, -5.95], fov: 45 }];
    case 3: return [{ t: 4.53, pos: [3.4, 1.25, 7.7], look: [3.3, 0.6, 3.1], fov: 44 }, { t: 6.18, pos: [3.25, 1.2, 7.3], look: [3.3, 0.6, 3.1], fov: 43 }];
    case 4: return [{ t: 6.18, pos: [4.8, 1.05, -2.1], look: [5.75, 0.75, -5.0], fov: 44 }, { t: 9.67, pos: [4.95, 1.0, -2.45], look: [5.8, 0.75, -5.0], fov: 43 }];
    case 5: return [{ t: 9.67, pos: [5.75, 1.15, -2.6], look: [5.7, 0.8, -4.95], fov: 44 }, { t: 11.63, pos: [5.72, 1.12, -2.8], look: [5.7, 0.8, -4.95], fov: 43 }];
    case 6: return [{ t: 11.63, pos: [-4.0, 1.25, 5.9], look: [-6.8, 0.85, 4.0], fov: 44 }, { t: 14.18, pos: [-4.3, 1.2, 5.55], look: [-6.8, 0.85, 4.0], fov: 43 }];
    case 7: return [{ t: 14.18, pos: [1.3, 1.55, 11.0], look: [-2.6, 0.7, 6.2], fov: 48 }, { t: 16.5, pos: [0.9, 1.5, 10.6], look: [-2.6, 0.7, 6.2], fov: 47 }];
    case 8: return [{ t: 16.5, pos: b3(-0.35, 0.62, 1.25), look: b3(-0.4, 0.8, -0.95), fov: 50 }, { t: 18.53, pos: b3(-0.42, 0.62, 1.12), look: b3(-0.4, 0.8, -0.95), fov: 50 }];
    case 9: return [{ t: 18.53, pos: [9.0, 1.65, 5.3], look: [3.3, 0.7, 3.1], fov: 44 }, { t: 20.83, pos: [8.8, 1.6, 5.2], look: [3.3, 0.7, 3.1], fov: 42 }];
    case 10: return [{ t: 20.83, pos: [4.65, 1.02, 3.55], look: [6.45, 0.95, 4.0], fov: 42 }, { t: 23.13, pos: [4.92, 1.0, 3.65], look: [6.45, 0.95, 4.0], fov: 41 }];
    case 11: return [{ t: 23.13, pos: c3(0.55, 1.25, 0.7), look: c3(-1.1, 1.1, -1.35), fov: 46 }, { t: 26.23, pos: c3(0.38, 1.22, 0.48), look: c3(-1.1, 1.12, -1.35), fov: 44 }];
    case 13: return [{ t: 28.85, pos: b3(2.6, 1.45, -0.1), look: b3(-1.0, 0.95, 0.9), fov: 46 }, { t: 30.32, pos: b3(2.45, 1.43, 0.0), look: b3(-1.0, 0.95, 0.9), fov: 45 }];
    case 14: return [{ t: 30.32, pos: b3(2.25, 1.6, 2.2), look: b3(-1.6, 0.85, 0.4), fov: 56 }, { t: 32.11, pos: b3(2.1, 1.55, 2.1), look: b3(-1.6, 0.85, 0.4), fov: 55 }];
    case 15: return [{ t: 32.11, pos: b3(-1.2, 1.18, 1.5), look: b3(-2.55, 1.12, 1.2), fov: 42 }, { t: 35.3, pos: b3(-1.45, 1.16, 1.42), look: b3(-2.55, 1.1, 1.2), fov: 41 }];
    case 16: return [{ t: 35.3, pos: [-7.0, 2.4, 13.0], look: [-2.5, 0.7, 7.0], fov: 52 }, { t: 37.42, pos: [-6.75, 2.3, 12.7], look: [-2.5, 0.7, 7.0], fov: 51 }];
    case 17: return [{ t: 37.42, pos: b3(1.9, 1.35, -0.3), look: b3(-1.6, 0.95, 1.3), fov: 48 }, { t: 39.53, pos: b3(1.8, 1.33, -0.15), look: b3(-1.6, 0.95, 1.3), fov: 47 }];
    case 18: return [{ t: 39.53, pos: b3(0.62, 1.0, 2.25), look: b3(0.4, 0.75, 0.5), fov: 50 }, { t: 41.73, pos: b3(0.57, 1.1, 2.2), look: b3(0.4, 0.95, 0.5), fov: 50 }];
    case 19: return [{ t: 41.73, pos: b3(2.2, 1.75, 2.2), look: b3(-0.9, 0.8, -0.8), fov: 56 }, { t: 44.45, pos: b3(2.05, 1.7, 2.1), look: b3(-0.9, 0.8, -0.8), fov: 55 }];
    case 20: return [{ t: 44.45, pos: b3(1.0, 1.35, 2.2), look: b3(0.0, 0.95, 0.3), fov: 51 }, { t: 47.0, pos: b3(0.95, 1.32, 2.1), look: b3(0.0, 0.95, 0.3), fov: 50 }];
    case 21: return [{ t: 47.0, pos: b3(-2.35, 1.12, 0.5), look: b3(0, 1.0, 0.48), fov: 40 }, { t: 49.5, pos: b3(-2.1, 1.1, 0.5), look: b3(0, 1.0, 0.48), fov: 40 }];
    case 22: return [{ t: 49.5, pos: [-4.6, 1.05, -1.9], look: [-5.5, 0.85, -4.9], fov: 42 }, { t: 52.36, pos: [-4.72, 1.03, -2.25], look: [-5.4, 0.88, -4.9], fov: 41 }];
    case 23: return [{ t: 52.36, pos: [-3.0, 1.45, -0.2], look: [-4.6, 0.75, -4.1], fov: 48 }, { t: 53.88, pos: [-3.15, 1.42, -0.45], look: [-4.6, 0.75, -4.1], fov: 47 }];
    case 24: return [{ t: 53.88, pos: [-1.6, 1.35, -6.3], look: [-4.6, 0.85, -4.6], fov: 52 }, { t: 55.5, pos: [-1.8, 1.32, -6.2], look: [-4.6, 0.88, -4.6], fov: 51 }];
    default: return [{ t: 55.5, pos: [-0.6, 1.6, 4.6], look: [-4.6, 1.0, -0.5], fov: 46 }, { t: 57.5, pos: [1.0, 4.5, 7.5], look: [-4.0, 1.0, 0.5], fov: 46 }, { t: 60.0, pos: [3.5, 12, 12.5], look: [-2.5, 1.0, 0.5], fov: 46 }];
  }
};
const KICKS = [T.gritou, T.saiu];
/** a corrida da rua: a câmera vai de costas na frente do Nico */
const runZ = (t: number) => { const tc = Math.min(t, 28.8); return tc < 28.3 ? 32 - 4 * (tc - 26.23) : 32 - 4 * 2.07 - 4 * (tc - 28.3) + 4 * (tc - 28.3) ** 2; };
export const camAt = (f: number): Cam => {
  const t = f / FPS, s = shotAt(f);
  let pos: THREE.Vector3, look: THREE.Vector3, fov: number, roll = 0;
  if (s.id === 12) {
    const z = runZ(t), k = sm((t - 28.3) / 0.6);
    pos = V(1.6 - 0.3 * k, 1.15, z - 3.3 + 0.9 * k); look = V(0.5, 0.95, z); fov = 44 - 3 * k;
  } else {
    const ks = KEYS(s.id);
    let i = 0;
    while (i < ks.length - 1 && t >= ks[i + 1].t) i++;
    const a = ks[i], b = ks[Math.min(i + 1, ks.length - 1)];
    const u = b.t > a.t ? (t - a.t) / (b.t - a.t) : 0;
    const w = ks.length > 2 ? sm(u) : lerp(u, sm(u), 0.6);
    const L = (x: V3, y: V3) => V(lerp(x[0], y[0], w), lerp(x[1], y[1], w), lerp(x[2], y[2], w));
    pos = L(a.pos, b.pos); look = L(a.look, b.look); fov = lerp(a.fov, b.fov, w); roll = lerp(a.roll ?? 0, b.roll ?? 0, w);
  }
  const kick = KICKS.reduce((acc, k) => { const d = t - k; return d >= 0 && d < 0.23 ? acc + (1 - d / 0.23) * 0.015 * (Math.round(d * FPS) % 2 ? 1 : -1) : acc; }, 0);
  pos.x += kick; pos.y += kick * 0.5;
  return { pos, look, fov, roll };
};
/** foco da lente por cena */
export const focusAt = (f: number, w: AmigoWorld): THREE.Vector3 => {
  const id = shotAt(f).id;
  const head = (c: Char) => c.head.getWorldPosition(V(0, 0, 0));
  switch (id) {
    case 0: case 9: case 10: case 11: case 12: case 15: case 18: return head(w.nico);
    case 2: return head(w.friendA);
    case 3: return head(w.kidB);
    case 4: return head(w.teen);
    case 5: return w.green.g.visible ? w.green.g.position.clone().add(V(0, 0.3, 0)) : head(w.teen);
    case 6: return head(w.oldMan);
    case 13: case 14: case 17: case 20: return head(w.lia);
    case 21: return V(X0, 1.0, 0.48);
    case 22: return head(w.nico);
    case 23: case 24: return V(-4.6, 0.9, -4.3);
    default: return camAt(f).look;
  }
};
/** desfoque (px a 1080): leve, fundo sempre legível — 0 no gancho e nos abertos, 2-3 nos médios, no máximo 5 nos closes */
export const lensAt = (f: number) => {
  const id = shotAt(f).id;
  if (f / FPS < 12 || [1, 12, 14, 19, 25].includes(id)) return 0;
  if ([15, 21].includes(id)) return 4;
  return 2.5;
};
