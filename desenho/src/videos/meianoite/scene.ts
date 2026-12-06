// "Nessa cidade, na noite de Halloween, um nevoeiro cobre as ruas, e dele sai o Meia-Noite" — short de 60 s em 3D.
// Três lugares num mundo só: a praça da igreja na origem (casas, padaria, a casa do Davi com o esconderijo no chão), o
// pátio da escola em x = 1000 (de dia) e a padaria por dentro em x = 2000. O "outro lado" (cinza, parado na meia-noite)
// é a mesma praça e a mesma padaria com luz chapada e a cor tirada na correção de cor.
// Tempos: voz/meianoite/words_guia.json (voz-guia); a voz do ElevenLabs é encaixada nesses mesmos tempos.
import * as THREE from "three";
import { Char, toon, GRADMAP } from "./chars";
import { NOINK } from "../pisa/ink";

export const FPS = 30;
export const TOTAL = 60 * FPS;

// palavras (s)
export const T = {
  halloween: 1.66, nevoeiro: 2.34, sai: 3.9, mn1: 4.19, alto: 5.07, magro: 5.79, palido: 6.52, sorriso: 7.4, demais: 8.18,
  encosta: 9.21, igreja: 10.28, conta: 10.76, cem: 11.3, procurar: 11.78, cada: 13.13, velho: 15.24, mancando: 15.55,
  assobiando: 16.74, esse: 18.28, pijama: 19.25, prepara: 21.14, esconderijo: 21.6, garagem: 22.75, esconde: 23.34,
  nota: 24.36, escola: 24.75, davi: 25.94, padaria: 26.88, achou: 28.32, apagou: 29.17, acordou: 30.35, cinza: 31.85,
  mudo: 32.22, parado: 32.59, meianoite2: 33.15, senhor: 34.16, tirou: 34.45, chapeu: 34.9, aqui: 35.28, pega: 36.62,
  sino: 37.74, toca: 38.04, volta: 38.72, quando: 39.7, davi2: 40.76, nevoeiro2: 41.31, sorriu: 42.77, demais2: 43.37,
  atravessou: 44.41, saiu: 45.24, corpo: 45.54, roupa: 46.82, ai: 47.85, entendeu: 48.24, velho2: 48.83, senhor2: 50.12,
  assobio: 50.58, senhora: 51.61, la: 52.12, nao: 53.49, parar: 54.06, foi: 54.78, irma: 55.75, pegou: 56.53,
};

// luz: night (praça à noite), day, inN (padaria à noite), gray / inG (o outro lado), memo (lembrança dos anos passados)
export type Light = "night" | "day" | "inN" | "inG" | "gray" | "memo";
export type Shot = { id: number; a: number; b: number; light: Light };
const S = (id: number, a: number, b: number, light: Light): Shot => ({ id, a: Math.round(a * FPS), b: Math.round(b * FPS), light });
export const SHOTS: Shot[] = [
  S(0, 0, 1.6, "night"),          // primeiro quadro = capa no feed: o rosto do Davi em choque, o sorriso atrás (+ título)
  S(1, 1.6, 3.0, "night"),        // a cidade de Halloween vista de cima
  S(2, 3.0, 4.0, "night"),        // o nevoeiro entrando pela rua
  S(3, 4.0, 5.0, "night"),        // a silhueta saindo do nevoeiro
  S(4, 5.0, 8.9, "night"),        // de baixo pra cima: alto, magro, pálido, o sorriso
  S(5, 8.9, 12.95, "night"),      // contando na parede da igreja
  S(6, 12.95, 14.7, "memo"),      // os três, um de cada ano
  S(7, 14.7, 16.05, "memo"),      // o velho mancando
  S(8, 16.05, 18.15, "memo"),     // o que assobiava
  S(9, 18.15, 20.0, "night"),     // esse ano: de pijama
  S(10, 20.0, 23.25, "day"),      // o esconderijo no lugar da garagem
  S(11, 23.25, 25.7, "day"),      // esconde-esconde vale nota
  S(12, 25.7, 27.6, "night"),     // o Davi corre pra padaria
  S(13, 27.6, 29.2, "inN"),       // o sorriso por cima do balcão
  S(14, 29.2, 32.5, "inG"),       // acorda cinza
  S(15, 32.5, 33.95, "gray"),     // o relógio parado na meia-noite
  S(16, 33.95, 37.6, "gray"),     // o senhor tira o chapéu
  S(17, 37.6, 39.6, "gray"),      // o sino
  S(18, 39.6, 42.65, "gray"),     // o Davi anda pro nevoeiro
  S(19, 42.65, 44.15, "gray"),    // todo mundo sorri grande demais
  S(20, 44.15, 45.15, "gray"),    // entra no nevoeiro
  S(21, 45.15, 47.8, "night"),    // sai no corpo do Meia-Noite, com a roupa dele
  S(22, 47.8, 48.75, "night"),    // entendeu
  S(23, 48.75, 50.5, "memo"),     // o velho mancando vira o senhor
  S(24, 50.5, 52.85, "memo"),     // o do assobio vira a senhora
  S(25, 52.85, 54.75, "night"),   // não conseguia parar
  S(26, 54.75, 56.55, "night"),   // o esconderijo da irmã
  S(27, 56.55, 60.0, "night"),    // fim: o esconderijo aberto e o ursinho
];
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const FLASHES = [45.15].map((x) => Math.round(x * FPS));
/** tela preta: "e tudo apagou" e "e pegou" */
export const blackAt = (f: number) => {
  const t = f / FPS;
  if (t >= T.apagou && t < 30.0) return 1;
  if (t >= 30.0 && t < 30.9) return 1 - (t - 30.0) / 0.9;
  if (t >= 56.55 && t < 57.15) return 1;
  if (t >= 57.15 && t < 57.75) return 1 - (t - 57.15) / 0.6;
  return 0;
};
/** correção de cor por quadro: [preset, preset2, mistura] */
export type GradeName = "night" | "day" | "gray" | "memo";
export const gradeAt = (f: number): [GradeName, GradeName, number] => {
  const t = f / FPS, s = shotAt(f);
  if (s.id === 23) return ["memo", "gray", sm((t - 49.35) / 0.7)];
  if (s.id === 24) return ["memo", "gray", sm((t - 51.35) / 0.7)];
  const L = s.light;
  const g: GradeName = L === "day" ? "day" : L === "gray" || L === "inG" ? "gray" : L === "memo" ? "memo" : "night";
  return [g, g, 0];
};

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
  g.fillStyle = "#c9b48a"; g.fillRect(12, 12, 104, 152);
  g.fillStyle = "#e2cfa2"; g.fillRect(12, 12, 104, 56);
  g.fillStyle = "#f3efe4"; g.fillRect(60, 12, 8, 152); g.fillRect(12, 84, 104, 8);
  g.strokeStyle = "#1a1418"; g.lineWidth = 6; g.strokeRect(3, 3, 122, 170);
});
// janelas: acesas (amarelo quente) de noite, normais de dia, apagadas do outro lado
const winMat = new THREE.MeshBasicMaterial({ map: windowTex, color: new THREE.Color(1, 1, 1) });
const darkMat = new THREE.MeshBasicMaterial({ color: "#1d1622" });
// rosto de abóbora (brilha de noite)
const jackTex = canvasTex(128, 128, (g) => {
  g.fillStyle = "#ffd24a";
  g.beginPath(); g.moveTo(30, 52); g.lineTo(52, 30); g.lineTo(56, 58); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(98, 52); g.lineTo(76, 30); g.lineTo(72, 58); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(22, 74);
  for (let k = 0; k <= 8; k++) g.lineTo(22 + k * 10.5, 74 + (k % 2 ? 14 : 0) + Math.sin((k / 8) * Math.PI) * 18);
  g.lineTo(106, 74); g.quadraticCurveTo(64, 128, 22, 74); g.fill();
});
const jackMat = new THREE.MeshBasicMaterial({ map: jackTex, transparent: true, depthWrite: false, color: new THREE.Color(2.2, 1.4, 0.5) });
const stainMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.62, 1.3) });

// ------------------------------------------------------------------ casa (frente em +z local)
const ROOFS = ["#4a3f5a", "#3b4a66", "#5a3f4a", "#3f4f5a", "#6a3a2e"];
const shutterCols = ["#2a2f3a", "#6a2e3a", "#2f5a4a", "#e2856a", "#5a3a6a"];
const HOUSE_COLS = ["#b9a7d6", "#e6b07a", "#9fc3b8", "#d9a3a3", "#d6cf8a", "#8fa8c8", "#c9a0b8", "#a8c48a"];
const house = (w: number, h: number, d: number, col: string, i: number, opts: { door?: boolean } = {}) => {
  const g = new THREE.Group(); g.name = "casa";
  g.add(mesh(box(w, h, d), toon(col), V(0, h / 2, 0)));
  g.add(mesh(box(w + 0.08, 0.7, d + 0.08), toon(shade(col, 0.72)), V(0, 0.35, 0)));
  g.add(mesh(box(w + 0.3, 0.28, d + 0.3), toon(shade(col, 0.8)), V(0, h - 0.14, 0)));
  const rh = Math.min(2.8, w * 0.36);
  const sh = new THREE.Shape([new THREE.Vector2(-w / 2 - 0.35, 0), new THREE.Vector2(w / 2 + 0.35, 0), new THREE.Vector2(0, rh)]);
  const geo = new THREE.ExtrudeGeometry(sh, { depth: d + 0.5, bevelEnabled: false }); geo.translate(0, 0, -(d + 0.5) / 2);
  g.add(mesh(geo, toon(ROOFS[i % ROOFS.length]), V(0, h, 0)));
  g.add(mesh(box(0.7, 1.6, 0.7), toon(shade(col, 0.6)), V(w * 0.25, h + rh * 0.6, -d * 0.15)));
  const floors = Math.max(1, Math.round(h / 3.2));
  const n = Math.max(1, Math.floor(w / 2.4));
  const scol = shutterCols[i % shutterCols.length];
  for (let k = 0; k < floors; k++) for (let c = 0; c < n; c++) {
    const x = -w / 2 + (w * (c + 0.5)) / n, y = 1.7 + k * 3.1;
    if (k === 0 && c === Math.floor(n / 2) && opts.door !== false) {
      g.add(mesh(box(1.1, 2.1, 0.1), toon("#4a2a1c"), V(x, 1.05, d / 2 + 0.03)));
      g.add(mesh(box(1.4, 0.16, 0.25), toon(shade(col, 0.7)), V(x, 2.2, d / 2 + 0.1)));
      continue;
    }
    g.add(mesh(new THREE.PlaneGeometry(0.95, 1.3), winMat, V(x, y, d / 2 + 0.02), { cast: false }));
    for (const s of [-1, 1]) g.add(mesh(box(0.42, 1.34, 0.06), toon(scol), V(x + s * 0.7, y, d / 2 + 0.04)));
    g.add(mesh(box(1.2, 0.1, 0.2), toon(shade(col, 0.75)), V(x, y - 0.72, d / 2 + 0.08)));
  }
  return g;
};

// ------------------------------------------------------------------ objetos
const pumpkin = (s = 1) => {
  const g = new THREE.Group(); g.name = "abóbora";
  const b = mesh(new THREE.SphereGeometry(0.3 * s, 18, 12), toon("#e8741c"), V(0, 0.24 * s, 0)); b.scale.set(1.15, 0.8, 1.05); g.add(b);
  for (const k of [-1, 1]) { const r = mesh(new THREE.SphereGeometry(0.22 * s, 14, 10), toon("#d8651a"), V(k * 0.16 * s, 0.24 * s, 0)); r.scale.set(0.8, 1.05, 1.15); g.add(r); }
  g.add(mesh(new THREE.CylinderGeometry(0.03 * s, 0.05 * s, 0.14 * s, 6), toon("#3f6a2a"), V(0, 0.5 * s, 0)));
  g.add(mesh(new THREE.PlaneGeometry(0.42 * s, 0.42 * s), jackMat, V(0, 0.24 * s, 0.33 * s), { cast: false, noink: true }));
  return g;
};
const deadTree = (s = 1) => {
  const g = new THREE.Group(); g.name = "árvore seca";
  const c = toon("#3a2e2a");
  g.add(mesh(new THREE.CylinderGeometry(0.12 * s, 0.26 * s, 3.4 * s, 7), c, V(0, 1.7 * s, 0)));
  for (let k = 0; k < 5; k++) {
    const a = k * 1.3, L = (1.3 + hash(k + s) * 0.8) * s;
    const br = mesh(new THREE.CylinderGeometry(0.03 * s, 0.09 * s, L, 6), c, V(Math.cos(a) * L * 0.35, (2.6 + k * 0.25) * s + L * 0.3, Math.sin(a) * L * 0.35));
    br.rotation.set(Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9); g.add(br);
  }
  return g;
};
const lampPost = () => {
  const g = new THREE.Group(); g.name = "poste";
  g.add(mesh(new THREE.CylinderGeometry(0.07, 0.1, 3.4, 8), toon("#2a2f3a"), V(0, 1.7, 0)));
  g.add(mesh(new THREE.SphereGeometry(0.26, 14, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.7, 1.0) }), V(0, 3.55, 0), { cast: false }));
  g.add(mesh(new THREE.ConeGeometry(0.34, 0.25, 8), toon("#2a2f3a"), V(0, 3.85, 0)));
  return g;
};
const bench = () => {
  const g = new THREE.Group(); g.name = "banco";
  g.add(mesh(box(1.8, 0.1, 0.5), toon("#8a5a3a"), V(0, 0.45, 0)));
  g.add(mesh(box(1.8, 0.4, 0.08), toon("#8a5a3a"), V(0, 0.8, -0.24)));
  for (const x of [-0.75, 0.75]) g.add(mesh(box(0.08, 0.45, 0.45), toon("#2a2f3a"), V(x, 0.22, 0)));
  return g;
};
/** bengala pendurada na mão (comprimento em m no tamanho do boneco) */
const cane = (len: number) => {
  const g = new THREE.Group(); g.name = "bengala";
  g.add(mesh(new THREE.CylinderGeometry(0.022, 0.022, len, 8), toon("#5a3424"), V(0, -len / 2 + 0.02, 0)));
  const h = mesh(new THREE.TorusGeometry(0.06, 0.02, 6, 14, Math.PI), toon("#5a3424"), V(0.06, 0.02, 0)); g.add(h);
  return g;
};
const teddy = () => {
  const g = new THREE.Group(); g.name = "ursinho";
  const c = toon("#a8703a");
  g.add(mesh(new THREE.SphereGeometry(0.11, 14, 10), c, V(0, 0.12, 0)));
  g.add(mesh(new THREE.SphereGeometry(0.085, 14, 10), c, V(0, 0.27, 0.01)));
  for (const s of [-1, 1]) {
    g.add(mesh(new THREE.SphereGeometry(0.035, 8, 6), c, V(s * 0.065, 0.34, 0)));
    g.add(mesh(new THREE.SphereGeometry(0.045, 8, 6), c, V(s * 0.1, 0.04, 0.04)));
    g.add(mesh(new THREE.SphereGeometry(0.04, 8, 6), c, V(s * 0.12, 0.16, 0.02)));
  }
  g.add(mesh(new THREE.SphereGeometry(0.035, 8, 6), toon("#e9cfa0"), V(0, 0.255, 0.08)));
  g.add(mesh(new THREE.SphereGeometry(0.012, 6, 4), toon("#241726"), V(0, 0.27, 0.112)));
  for (const s of [-1, 1]) g.add(mesh(new THREE.SphereGeometry(0.012, 6, 4), toon("#241726"), V(s * 0.03, 0.3, 0.078)));
  return g;
};
const loaf = (c = "#d99a52") => { const m = mesh(new THREE.CapsuleGeometry(0.07, 0.22, 4, 10), toon(c), V(0, 0, 0)); m.rotation.z = Math.PI / 2; m.scale.set(1, 1, 0.8); return m; };

// ------------------------------------------------------------------ sprites
const fogTex = canvasTex(256, 256, (g) => {
  for (let k = 0; k < 9; k++) {
    const x = 128 + Math.cos(k * 2.4) * 48 * (k % 3) / 2, y = 128 + Math.sin(k * 2.4) * 30 * (k % 3) / 2, r = 70 + (k % 3) * 12;
    const gr = g.createRadialGradient(x, y, 4, x, y, r); gr.addColorStop(0, "rgba(255,255,255,.34)"); gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  }
});
const glowTex = canvasTex(128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 4, 64, 64, 62); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.35, "rgba(255,255,255,.55)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
});
const moonTex = canvasTex(256, 256, (g) => {
  const gr = g.createRadialGradient(128, 128, 60, 128, 128, 128); gr.addColorStop(0, "rgba(255,246,210,.45)"); gr.addColorStop(1, "rgba(255,246,210,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  g.fillStyle = "#fff4cf"; g.beginPath(); g.arc(128, 128, 62, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#eadcae"; for (const [x, y, r] of [[106, 110, 14], [146, 140, 10], [132, 98, 7], [112, 150, 8]]) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
});
const noteTex = canvasTex(96, 128, (g) => {
  g.fillStyle = "#241726"; g.strokeStyle = "#241726"; g.lineWidth = 9; g.lineCap = "round";
  g.beginPath(); g.ellipse(34, 98, 20, 15, -0.4, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.moveTo(52, 94); g.lineTo(52, 18); g.quadraticCurveTo(70, 40, 84, 50); g.stroke();
});
const ringTex = canvasTex(128, 128, (g) => {
  g.strokeStyle = "rgba(40,30,50,.9)"; g.lineWidth = 7; g.lineCap = "round";
  g.beginPath(); g.arc(64, 64, 52, -0.7, 0.7); g.stroke(); g.beginPath(); g.arc(64, 64, 52, Math.PI - 0.7, Math.PI + 0.7); g.stroke();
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

// ------------------------------------------------------------------ céu (com estrelas)
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: new THREE.Color("#0b1230") }, hor: { value: new THREE.Color("#3a3a6e") }, stars: { value: 1 } },
  vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);} ",
  fragmentShader: `uniform vec3 top; uniform vec3 hor; uniform float stars; varying vec3 vP;
  float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,45.164)))*43758.5453); }
  void main(){ float u = clamp(vP.y*1.6,0.0,1.0); vec3 c = mix(hor, top, pow(u,0.7));
    vec3 q = floor(vP*260.0); float s = step(0.9965, h(q)) * smoothstep(0.08, 0.4, vP.y) * stars;
    gl_FragColor = vec4(c + vec3(s*0.9),1.0);} `,
});

// ------------------------------------------------------------------ lugares
const X0 = 1000, X1 = 2000;
const B_ = (x: number, y: number, z: number) => V(X0 + x, y, z);   // pátio da escola (dia)
const C_ = (x: number, y: number, z: number) => V(X1 + x, y, z);   // padaria por dentro
const HATCH = V(-11.5, 0, 3);                                        // o esconderijo da casa do Davi (no lugar da garagem)
const HW = 2.4, HD = 2.2, PIT = 1.7;
const CLOCK = V(0, 11.6, -11.78);
const BELL = V(0, 15.4, -14);
const COUNT = V(-1.55, 0, -10.95);                                   // onde ele conta (na parede da torre)
const BAKERY_DOOR = V(13.95, 0, 1.4);
export const TALL = { legK: 2.2, armK: 1.9, bodyH: 1.35, bodyW: 0.72, headY: 1.15, skin: "#e4e6ee", scale: 1.08 };

export class MeiaNoiteWorld {
  root = new THREE.Group();
  sky: THREE.Mesh; moon: THREE.Sprite;
  hemi = new THREE.HemisphereLight("#8a9ae0", "#3a2f48", 1.3);
  sun = new THREE.DirectionalLight("#c0d0ff", 1.6);
  fog = new THREE.Fog("#3a3a6e", 20, 110);
  lamps: THREE.PointLight[] = []; bakeryLight = new THREE.PointLight("#ffc07a", 0, 7, 1.3);
  hourHand = new THREE.Group(); minHand = new THREE.Group(); bell = new THREE.Group();
  hatchL = new THREE.Group(); hatchR = new THREE.Group(); bakeryDoor = new THREE.Group(); shopDoor = new THREE.Group();
  teddyG: THREE.Group; caneMn: THREE.Group; caneSr: THREE.Group;
  mn: Char; mnOld: Char; mnWhistle: Char; mnDavi: Char;
  davi: Char; sister: Char; mom: Char; senhor: Char; senhora: Char; teacher: Char;
  grayFolk: Char[] = []; kids: Char[] = [];
  fogs: THREE.Sprite[] = []; notes: THREE.Sprite[] = []; rings: THREE.Sprite[] = []; sparks: THREE.Sprite[] = [];
  lampGlows: THREE.Sprite[] = []; goldStar: THREE.Sprite; rays: THREE.Mesh;

  constructor() {
    const R = this.root;
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(700, 32, 16), skyMat);
    this.sky.layers.set(NOINK); this.sky.frustumCulled = false;
    this.moon = sprite(moonTex, 70); (this.moon.material as THREE.SpriteMaterial).color.setRGB(1.6, 1.55, 1.35); this.moon.renderOrder = -1;
    R.add(this.sky, this.moon, this.hemi, this.sun, this.sun.target, this.bakeryLight);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.03;

    // ================= a praça da igreja (origem)
    const cobble = canvasTex(512, 512, (g) => {
      g.fillStyle = "#8f8478"; g.fillRect(0, 0, 512, 512);
      for (let y = 0; y < 512; y += 32) for (let x = (y / 32) % 2 ? -16 : 0; x < 512; x += 32) {
        g.fillStyle = ["#a89c8c", "#9a8e7e", "#a39787", "#948878"][(Math.floor(x / 32) + Math.floor(y / 32) * 3) & 3]; g.fillRect(x + 2, y + 2, 28, 28);
      }
    }, [1 / 8, 1 / 8]);
    // chão com o buraco do esconderijo
    const gs = new THREE.Shape([new THREE.Vector2(-200, -200), new THREE.Vector2(200, -200), new THREE.Vector2(200, 200), new THREE.Vector2(-200, 200)]);
    const hx0 = HATCH.x - HW / 2, hx1 = HATCH.x + HW / 2, hz0 = HATCH.z - HD / 2, hz1 = HATCH.z + HD / 2;
    gs.holes.push(new THREE.Path([new THREE.Vector2(hx0, -hz1), new THREE.Vector2(hx0, -hz0), new THREE.Vector2(hx1, -hz0), new THREE.Vector2(hx1, -hz1)]));
    const ground = mesh(new THREE.ShapeGeometry(gs).rotateX(-Math.PI / 2), toonMap(cobble), V(0, 0, 0), { cast: false }); ground.name = "chão"; R.add(ground);
    // o buraco (paredes de tábua e chão de terra)
    const plank = canvasTex(128, 128, (g) => { g.fillStyle = "#8a6a4a"; g.fillRect(0, 0, 128, 128); g.fillStyle = "#5a4030"; for (let y = 0; y < 128; y += 32) g.fillRect(0, y, 128, 4); }, [2, 2]);
    const pm = toonMap(plank); pm.side = THREE.DoubleSide;
    const pit = (g: THREE.BufferGeometry, at: THREE.Vector3) => { const m = mesh(g, pm, at, { cast: false }); m.name = "esconderijo"; R.add(m); };
    pit(new THREE.PlaneGeometry(HW, HD).rotateX(-Math.PI / 2), V(HATCH.x, -PIT, HATCH.z));
    pit(new THREE.PlaneGeometry(HW, PIT), V(HATCH.x, -PIT / 2, hz0));
    pit(new THREE.PlaneGeometry(HW, PIT), V(HATCH.x, -PIT / 2, hz1));
    pit(new THREE.PlaneGeometry(HD, PIT).rotateY(Math.PI / 2), V(hx0, -PIT / 2, HATCH.z));
    pit(new THREE.PlaneGeometry(HD, PIT).rotateY(Math.PI / 2), V(hx1, -PIT / 2, HATCH.z));
    // escadinha dentro
    for (let k = 0; k < 4; k++) { const st = mesh(box(0.6, 0.06, 0.3), toon("#6a4a32"), V(HATCH.x + 0.75, -PIT + 0.35 + k * 0.38, hz0 + 0.18)); st.name = "esconderijo"; R.add(st); }
    // moldura de pedra e as duas portas (dobradiça nos lados x)
    for (const [w, d, x, z] of [[HW + 0.5, 0.25, HATCH.x, hz0 - 0.125], [HW + 0.5, 0.25, HATCH.x, hz1 + 0.125], [0.25, HD, hx0 - 0.125, HATCH.z], [0.25, HD, hx1 + 0.125, HATCH.z]] as number[][]) R.add(mesh(box(w, 0.12, d), toon("#7a7068"), V(x, 0.06, z)));
    const doorTex = canvasTex(128, 256, (g) => { g.fillStyle = "#9a6a3a"; g.fillRect(0, 0, 128, 256); g.fillStyle = "#6a4426"; for (let x = 0; x < 128; x += 32) g.fillRect(x, 0, 4, 256); g.fillRect(0, 30, 128, 14); g.fillRect(0, 212, 128, 14); });
    for (const [G, s] of [[this.hatchL, 1], [this.hatchR, -1]] as [THREE.Group, number][]) {
      const d = mesh(box(HW / 2, 0.08, HD), toonMap(doorTex), V((s * HW) / 4, 0.04, 0)); d.name = "porta do esconderijo"; G.add(d);
      G.add(mesh(new THREE.TorusGeometry(0.07, 0.018, 6, 12, Math.PI), toon("#2a2f3a"), V((s * HW) / 2 - s * 0.18, 0.09, 0)));
      G.position.set(s > 0 ? hx0 : hx1, 0.08, HATCH.z); R.add(G);
    }
    // a igreja: torre na frente (frente em z = -11.8), campanário aberto com o sino, relógio, nave atrás
    const stone = toon("#bdb3a6"), stoneD = toon("#9a9084");
    const tw = (g: THREE.BufferGeometry, at: THREE.Vector3, m = stone) => { const x = mesh(g, m, at); x.name = "igreja"; R.add(x); return x; };
    tw(box(4.4, 13.5, 4.4), V(0, 6.75, -14));
    for (const [x, z] of [[-1.95, -11.95], [1.95, -11.95], [-1.95, -16.05], [1.95, -16.05]]) tw(box(0.5, 3.6, 0.5), V(x, 15.3, z));
    tw(box(4.6, 0.6, 4.6), V(0, 17.4, -14), stoneD); tw(box(4.6, 0.3, 4.6), V(0, 13.6, -14), stoneD);
    const spire = mesh(new THREE.ConeGeometry(3.0, 6.0, 4), toon("#4a3f5a"), V(0, 20.7, -14)); spire.rotation.y = Math.PI / 4; R.add(spire);
    R.add(mesh(new THREE.SphereGeometry(0.2, 10, 8), toon("#c9a24a"), V(0, 23.8, -14)));
    tw(box(10, 9, 14), V(0, 4.5, -23));
    const ns = new THREE.Shape([new THREE.Vector2(-5.4, 0), new THREE.Vector2(5.4, 0), new THREE.Vector2(0, 4.2)]);
    const ng = new THREE.ExtrudeGeometry(ns, { depth: 14.6, bevelEnabled: false }); ng.translate(0, 0, -7.3); R.add(mesh(ng, toon("#4a3f5a"), V(0, 9, -23)));
    for (const x of [-3.6, 3.6]) { R.add(mesh(new THREE.PlaneGeometry(1.1, 3.2), stainMat, V(x, 4.2, -15.98), { cast: false })); R.add(mesh(new THREE.CircleGeometry(0.55, 16, 0, Math.PI), stainMat, V(x, 5.8, -15.98), { cast: false })); }
    // porta da igreja e degrau
    R.add(mesh(box(1.7, 3.0, 0.12), toon("#3a2418"), V(0, 1.5, -11.76)));
    R.add(mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.12, 16, 1, false, -Math.PI / 2, Math.PI), toon("#3a2418"), V(0, 3.0, -11.76)).rotateX(Math.PI / 2));
    R.add(mesh(box(2.2, 0.25, 1.1), stoneD, V(0, 0.125, -11.25)));
    // relógio
    const clockTex = canvasTex(256, 256, (g) => {
      g.fillStyle = "#f3ead2"; g.beginPath(); g.arc(128, 128, 124, 0, Math.PI * 2); g.fill();
      g.strokeStyle = "#241726"; g.lineCap = "round";
      for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; g.lineWidth = k % 3 ? 7 : 13; g.beginPath(); g.moveTo(128 + Math.sin(a) * 96, 128 - Math.cos(a) * 96); g.lineTo(128 + Math.sin(a) * 114, 128 - Math.cos(a) * 114); g.stroke(); }
    });
    R.add(mesh(new THREE.CircleGeometry(1.25, 40), new THREE.MeshBasicMaterial({ map: clockTex, color: new THREE.Color(1.15, 1.1, 0.95) }), CLOCK.clone(), { cast: false }));
    R.add(mesh(new THREE.TorusGeometry(1.28, 0.09, 8, 40), toon("#3a3040"), CLOCK.clone().add(V(0, 0, 0.02))));
    this.hourHand.add(mesh(box(0.11, 0.62, 0.04), toon("#241726"), V(0, 0.27, 0)));
    this.minHand.add(mesh(box(0.07, 1.0, 0.04), toon("#241726"), V(0, 0.45, 0)));
    for (const h of [this.hourHand, this.minHand]) { h.position.copy(CLOCK).add(V(0, 0, 0.06)); R.add(h); }
    R.add(mesh(new THREE.SphereGeometry(0.09, 8, 6), toon("#241726"), CLOCK.clone().add(V(0, 0, 0.09))));
    // o sino (balança em volta do eixo x)
    const bellM = mesh(new THREE.CylinderGeometry(0.35, 0.75, 1.1, 20, 1, true), toon("#c9a24a"), V(0, -0.75, 0)); (bellM.material as THREE.Material).side = THREE.DoubleSide;
    this.bell.add(bellM, mesh(new THREE.SphereGeometry(0.36, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), toon("#c9a24a"), V(0, -0.2, 0)), mesh(new THREE.SphereGeometry(0.14, 10, 8), toon("#6a5a3a"), V(0, -1.35, 0)));
    this.bell.add(mesh(box(0.12, 0.2, 0.12), toon("#3a3040"), V(0, 0.05, 0)));
    this.bell.position.copy(BELL).add(V(0, 0.8, 0)); R.add(this.bell);
    R.add(mesh(box(4.0, 0.18, 0.18), toon("#4a3a2a"), BELL.clone().add(V(0, 0.9, 0))));

    // casas em volta da praça: oeste (frente pra +x), leste (frente pra -x), sul (frente pra -z) com a rua no meio
    let hi = 0;
    const put = (g: THREE.Group, x: number, z: number, ry: number) => { g.position.set(x, 0, z); g.rotation.y = ry; R.add(g); return g; };
    for (let z = -10; z < 14;) {
      const w = 6 + (hi % 3); const h = [7.6, 9, 8.2][hi % 3];
      if (!(z < 4 && z + w > 0)) put(house(w, h, 8, HOUSE_COLS[hi % 8], hi), -18, z + w / 2, Math.PI / 2);
      z += w + 0.15; hi++;
    }
    for (let z = -10; z < 14;) { const w = 6 + (hi % 3); if (!(z < 4.6 && z + w > -1.8)) put(house(w, [8.2, 7.6, 9][hi % 3], 8, HOUSE_COLS[hi % 8], hi), 18, z + w / 2, -Math.PI / 2); z += w + 0.15; hi++; }
    for (const s of [-1, 1]) for (let x = 3.2; x < 30;) { const w = 6 + (hi % 3) * 1.1; put(house(w, [8.4, 7, 9.6][hi % 3], 8, HOUSE_COLS[hi % 8], hi), s * (x + w / 2), 19, Math.PI); x += w + 0.15; hi++; }
    for (const s of [-1, 1]) for (let x = 7; x < 30;) { const w = 6 + (hi % 3); put(house(w, [9, 8.2, 10][hi % 3], 8, HOUSE_COLS[hi % 8], hi), s * (x + w / 2), -16, 0); x += w + 0.15; hi++; }
    // a rua do sul (de onde vem o nevoeiro): casas dos dois lados
    for (const s of [-1, 1]) for (let z = 24; z < 70;) { const w = 6 + (hi % 3); put(house(w, [8, 7.2, 9][hi % 3], 8, HOUSE_COLS[hi % 8], hi), s * 7.2, z + w / 2, s > 0 ? -Math.PI / 2 : Math.PI / 2); z += w + 0.15; hi++; }
    for (let i = 0; i < 14; i++) put(house(8, 10 + (i % 3) * 2.5, 8, HOUSE_COLS[(i * 5) % 8], i + 30), -60 + i * 9, -40 - (i % 2) * 5, 0);
    // a casa do Davi (oeste, z ~ 3), com o esconderijo na frente no lugar da garagem
    put(house(7, 8, 8, "#c9b0e0", 3), -18, 2.0, Math.PI / 2);
    R.add(mesh(box(0.15, 0.9, 6), toon("#f3ead2"), V(-13.4, 0.45, -2.2)));
    // a padaria (leste, frente pra -x): toldo listrado, vitrine acesa, placa de pão, porta que abre
    { const g = put(house(7, 7.6, 8, "#f2c6a0", 1, { door: false }), 18, 1.4, -Math.PI / 2); g.name = "padaria";
      const stripe = canvasTex(128, 32, (q) => { for (let x = 0; x < 128; x += 32) { q.fillStyle = "#c8453a"; q.fillRect(x, 0, 16, 32); q.fillStyle = "#f6ecd8"; q.fillRect(x + 16, 0, 16, 32); } }, [4, 1]);
      const aw = mesh(box(6.4, 0.12, 1.4), toonMap(stripe), V(0, 3.1, 4.6)); aw.rotation.x = 0.35; g.add(aw);
      g.add(mesh(new THREE.PlaneGeometry(3.2, 1.7), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.15, 0.6) }), V(-1.4, 1.55, 4.02), { cast: false }));
      for (let k = 0; k < 4; k++) { const l = loaf(); l.position.set(-2.6 + k * 0.8, 0.95, 4.15); g.add(l); }
      g.add(mesh(box(3.5, 0.14, 0.3), toon("#8a5a3a"), V(-1.4, 0.7, 4.12)));
      const sign = loaf("#e0a050"); sign.scale.set(3.2, 3.2, 1.6); sign.position.set(2.2, 3.9, 4.6); g.add(sign);
      g.add(mesh(box(0.06, 0.5, 0.06), toon("#2a2f3a"), V(2.2, 4.4, 4.5)));
      g.add(mesh(new THREE.PlaneGeometry(1.15, 2.2), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.05, 0.55) }), V(1.6, 1.1, 4.015), { cast: false }));
      const dd = mesh(box(1.15, 2.2, 0.08), toon("#6a3a24"), V(0.575, 1.1, 0)); dd.name = "porta da padaria"; this.bakeryDoor.add(dd);
      this.bakeryDoor.add(mesh(new THREE.PlaneGeometry(0.6, 0.7), winMat, V(0.575, 1.5, 0.05), { cast: false }));
      this.bakeryDoor.position.set(1.6 - 0.575, 0, 4.06); g.add(this.bakeryDoor);
    }
    // postes (com luz quente), árvores secas, bancos e abóboras
    for (const [x, z] of [[-7, -6], [7, -6], [-9.0, 11.0], [7, 8], [-3.6, 20], [3.6, 32]] as [number, number][]) {
      const l = lampPost(); l.position.set(x, 0, z); R.add(l);
      const g = sprite(glowTex, 2.2); (g.material as THREE.SpriteMaterial).color.setRGB(1.0, 0.7, 0.35); g.position.set(x, 3.55, z); this.lampGlows.push(g); R.add(g);
      const p = new THREE.PointLight("#ffb35a", 0, 13, 1.6); p.position.set(x, 3.3, z); this.lamps.push(p); R.add(p);
    }
    for (const [x, z, s] of [[-10, -9, 1.1], [10.5, -8.5, 1], [-11, 11, 0.95], [11, 12, 1.05]] as [number, number, number][]) { const t = deadTree(s); t.position.set(x, 0, z); R.add(t); }
    for (const [x, z, ry] of [[-4, -8, 0], [4.5, 9.8, Math.PI], [-8.6, 1.5, Math.PI / 2]] as [number, number, number][]) { const b = bench(); b.position.set(x, 0, z); b.rotation.y = ry; R.add(b); }
    const pumps: [number, number, number, number][] = [[-1.3, -10.6, 1, 0], [1.3, -10.6, 0.8, 0], [-13.2, 4.6, 0.9, Math.PI / 2], [-13.2, 5.3, 0.7, Math.PI / 2], [13.3, -0.3, 0.9, -Math.PI / 2],
      [-6.4, -5.6, 0.8, 0.3], [6.5, 8.5, 0.9, Math.PI], [-6.3, 8.6, 0.7, Math.PI], [-2.6, 15.4, 0.9, Math.PI], [2.6, 15.4, 0.8, Math.PI], [-13.3, -6, 0.8, Math.PI / 2], [13.3, 8, 0.8, -Math.PI / 2], [-12.5, 0.6, 0.6, 1.2]];
    for (const [x, z, s, ry] of pumps) { const p = pumpkin(s); p.position.set(x, 0, z); p.rotation.y = ry; R.add(p); }
    // morros escuros lá longe
    for (const [x, z, r] of [[-70, -100, 40], [10, -120, 55], [90, -100, 45], [-110, 80, 50], [120, 80, 48]] as [number, number, number][]) R.add(mesh(new THREE.SphereGeometry(r, 24, 12), toon("#3f5a4a"), V(x, -r * 0.55, z), { cast: false }));

    // ================= o pátio da escola (x = 1000, de dia)
    const grass = canvasTex(128, 128, (g) => { g.fillStyle = "#7fb85a"; g.fillRect(0, 0, 128, 128); g.fillStyle = "#73ab50"; for (let k = 0; k < 60; k++) g.fillRect(hash(k) * 128, hash(k + 9) * 128, 6, 3); }, [40, 40]);
    R.add(mesh(new THREE.PlaneGeometry(160, 160).rotateX(-Math.PI / 2), toonMap(grass), B_(0, 0, 0), { cast: false }));
    const school = house(22, 8.4, 9, "#f6c45e", 2); school.name = "escola"; school.position.copy(B_(0, 0, -12)); R.add(school);
    { const t = new THREE.Group(); t.name = "árvore";
      t.add(mesh(new THREE.CylinderGeometry(0.28, 0.4, 3.0, 9), toon("#6b4a32"), V(0, 1.5, 0)));
      t.add(mesh(new THREE.SphereGeometry(1.9, 16, 12), toon("#4f9a3c"), V(0, 4.0, 0)));
      t.add(mesh(new THREE.SphereGeometry(1.3, 14, 10), toon("#5fae44"), V(0.8, 4.9, 0.4)));
      t.position.copy(B_(-2.4, 0, -4.2)); R.add(t); }
    for (const [x, z, r] of [[2.4, -5.2, 0.9], [3.6, -4.4, 0.75], [-5.2, -2.4, 0.85]] as number[][]) { const b = mesh(new THREE.SphereGeometry(r, 14, 10), toon("#3f8a3a"), B_(x, r * 0.7, z)); b.name = "arbusto"; R.add(b); }
    { const tc = new THREE.Group(); tc.name = "lixeira";
      tc.add(mesh(new THREE.CylinderGeometry(0.36, 0.3, 0.9, 16), toon("#3f6fb5"), V(0, 0.45, 0)));
      tc.position.copy(B_(0.9, 0, -2.6)); R.add(tc); }
    for (const x of [-9, 9]) { const b = bench(); b.position.copy(B_(x, 0, 1)); R.add(b); }
    for (let i = 0; i < 6; i++) { const p = pumpkin(0.8); p.position.copy(B_(-8 + i * 3.1, 0, -7.2)); R.add(p); }

    // ================= a padaria por dentro (x = 2000)
    const tiles = canvasTex(128, 128, (g) => { g.fillStyle = "#efe4d0"; g.fillRect(0, 0, 128, 128); g.fillStyle = "#c86a4a"; g.fillRect(0, 0, 64, 64); g.fillRect(64, 64, 64, 64); }, [8, 8]);
    R.add(mesh(new THREE.PlaneGeometry(6.2, 6.2).rotateX(-Math.PI / 2), toonMap(tiles), C_(0, 0, 0), { cast: false }));
    const wallIn = toon("#f2dcb4"), CE = 3.9;   // pé-direito alto: o Meia-Noite tem ~3 m com a touca
    const IW = (g: THREE.BufferGeometry, at: THREE.Vector3, ry = 0) => { const m = mesh(g, wallIn, at, { cast: false }); m.rotation.y = ry; m.name = "parede"; R.add(m); return m; };
    IW(new THREE.PlaneGeometry(6.2, CE), C_(0, CE / 2, -3.1));
    IW(new THREE.PlaneGeometry(6.2, CE), C_(-3.1, CE / 2, 0), Math.PI / 2);
    IW(new THREE.PlaneGeometry(6.2, CE), C_(3.1, CE / 2, 0), -Math.PI / 2);
    // parede da frente (z = 3) com a porta (x 1.0..2.2) e a janela (x -2.2..-0.4, y 1.0..2.2)
    const FW = (w: number, h: number, x: number, y: number) => { const m = mesh(box(w, h, 0.2), wallIn, C_(x, y, 3.2), { cast: false }); m.name = "parede"; R.add(m); };
    FW(0.9, CE, -2.65, CE / 2); FW(1.4, CE, 0.3, CE / 2); FW(0.9, CE, 2.65, CE / 2);
    FW(1.8, 1.0, -1.3, 0.5); FW(1.8, CE - 2.2, -1.3, 2.2 + (CE - 2.2) / 2); FW(1.2, CE - 2.3, 1.6, 2.3 + (CE - 2.3) / 2);
    R.add(mesh(new THREE.PlaneGeometry(6, 6), new THREE.MeshBasicMaterial({ color: "#2c3a66" }), C_(0, 1.5, 6.5), { cast: false }));
    R.add(mesh(new THREE.PlaneGeometry(6.2, 6.2).rotateX(Math.PI / 2), toon("#e9d2a6"), C_(0, CE, 0), { cast: false }));
    this.shopDoor.add(mesh(box(1.2, 2.3, 0.07), toon("#6a3a24"), V(-0.6, 1.15, 0)));
    this.shopDoor.position.copy(C_(2.2, 0, 3.15)); R.add(this.shopDoor);
    R.add(mesh(new THREE.SphereGeometry(0.07, 10, 8), toon("#e0b040"), C_(1.6, 2.4, 3.0)));
    // balcão, pães, prateleiras, lâmpada
    const ctr = mesh(box(3.2, 1.0, 0.6), toon("#9a5f34"), C_(-0.6, 0.5, -0.5)); ctr.name = "balcão"; R.add(ctr);
    R.add(mesh(box(3.3, 0.08, 0.7), toon("#f3ead2"), C_(-0.6, 1.04, -0.5)));
    for (let k = 0; k < 4; k++) { const l = loaf(); l.position.copy(C_(-1.8 + k * 0.75, 1.15, -0.5)); R.add(l); }
    for (const y of [0.9, 1.5, 2.1]) {
      R.add(mesh(box(4.6, 0.06, 0.4), toon("#8a5a3a"), C_(0, y, -2.88)));
      for (let k = 0; k < 7; k++) { const l = loaf(["#d99a52", "#c9843a", "#e8b070"][k % 3]); l.position.copy(C_(-1.9 + k * 0.64, y + 0.1, -2.88)); R.add(l); }
    }
    // lâmpada longe de onde o Meia-Noite se debruça (x -1.15)
    R.add(mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.9, 4), toon("#2a2f3a"), C_(1.2, CE - 0.45, -1.4)));
    R.add(mesh(new THREE.ConeGeometry(0.3, 0.25, 14, 1, true), toon("#2f5a4a"), C_(1.2, CE - 0.95, -1.4)));
    R.add(mesh(new THREE.SphereGeometry(0.1, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.0, 1.6, 1.0) }), C_(1.2, CE - 1.05, -1.4), { cast: false }));
    this.bakeryLight.position.copy(C_(-0.4, 2.2, 0.2));

    // ---- bonecos
    const mnLook = { ...TALL, shirt: "#a9c0ea", stripes: "#6f8cc8", hat: "nightcap" as const, hatCol: "#a9c0ea" };
    this.mn = new Char(mnLook);
    this.mnOld = new Char({ ...TALL, shirt: "#6b5a4a", hat: "bowler", hatCol: "#2e2a2a", mustache: true, hair: "#cfcfcf" });
    this.mnWhistle = new Char({ ...TALL, shirt: "#7a5a9a", skirt: true, hat: "bun", hair: "#d0d0d8" });
    this.mnDavi = new Char({ ...TALL, shirt: "#f28c28", hat: "cap", hatCol: "#2f4f9a" });
    this.davi = new Char({ shirt: "#f28c28", skin: "#f1c7a0", hat: "cap", hatCol: "#2f4f9a", scale: 0.8 });
    this.sister = new Char({ shirt: "#c45ad8", skin: "#f1c7a0", hat: "long", hair: "#6a3a22", skirt: true, scale: 0.62 });
    this.mom = new Char({ shirt: "#2f9a8a", skin: "#f1c7a0", hat: "bun", hair: "#6a3a22", skirt: true, scale: 0.98 });
    this.senhor = new Char({ shirt: "#6b5a4a", skin: "#e9b98e", hat: "bowler", hatCol: "#2e2a2a", mustache: true, hair: "#cfcfcf" });
    this.senhora = new Char({ shirt: "#7a5a9a", skin: "#f0c49a", hat: "bun", hair: "#d0d0d8", skirt: true, scale: 0.95 });
    this.teacher = new Char({ shirt: "#e2853a", skin: "#c99067", hat: "bun", hair: "#2a1a12", skirt: true, glasses: true });
    const gLooks = [
      { shirt: "#3f8fd2", skin: "#e9b98e", hat: "hair" as const, hair: "#5a3b2a" }, { shirt: "#e27aa0", skin: "#ffe0bf", hat: "long" as const, hair: "#c4622f", skirt: true, scale: 0.8 },
      { shirt: "#2f9a8a", skin: "#8a5a3c", hat: "curly" as const, hair: "#1d1612" }, { shirt: "#d9483b", skin: "#f1c7a0", hat: "panama" as const, hatCol: "#e9dcc0", hair: "#3a2418" },
    ];
    gLooks.forEach((l) => { const c = new Char(l); this.grayFolk.push(c); R.add(c.root); });
    const kLooks = [
      { shirt: "#f2c14e", skin: "#8a5a3c", hat: "curly" as const, hair: "#1d1612", scale: 0.78 }, { shirt: "#e27aa0", skin: "#ffe0bf", hat: "long" as const, hair: "#6a3a22", skirt: true, scale: 0.76 },
      { shirt: "#2f9a8a", skin: "#f1c7a0", hat: "hair" as const, hair: "#5a3b2a", scale: 0.8 },
    ];
    kLooks.forEach((l) => { const c = new Char(l); this.kids.push(c); R.add(c.root); });
    // chapéu não faz sombra no próprio rosto (o gorro do pijama deixava a cara toda escura)
    for (const ch of [this.mn, this.mnOld, this.mnDavi, this.davi, this.senhor]) ch.hat.traverse((o) => { (o as THREE.Mesh).castShadow = false; });
    this.caneMn = cane(1.0); this.mnOld.hold.add(this.caneMn);
    this.caneSr = cane(0.66); this.senhor.hold.add(this.caneSr);
    this.teddyG = teddy(); R.add(this.teddyG);
    for (const c of [this.mnOld, this.senhor, this.mnWhistle, this.senhora]) c.makeFadeable();
    R.add(this.mn.root, this.mnOld.root, this.mnWhistle.root, this.mnDavi.root, this.davi.root, this.sister.root, this.mom.root, this.senhor.root, this.senhora.root, this.teacher.root);
    // efeitos
    for (let i = 0; i < 46; i++) { const s = sprite(fogTex, 6); s.renderOrder = 5; this.fogs.push(s); R.add(s); }
    for (let i = 0; i < 8; i++) { const s = sprite(noteTex, 0.3); s.renderOrder = 7; this.notes.push(s); R.add(s); }
    for (let i = 0; i < 4; i++) { const s = sprite(ringTex, 1); s.renderOrder = 7; this.rings.push(s); R.add(s); }
    for (let i = 0; i < 24; i++) { const s = sprite(sparkTex, 0.3); (s.material as THREE.SpriteMaterial).color.setRGB(2.2, 2.0, 1.2); s.renderOrder = 7; this.sparks.push(s); R.add(s); }
    this.goldStar = sprite(starTex, 0.6); this.goldStar.renderOrder = 8; R.add(this.goldStar);
    // fundo da capa da série "Nessa cidade": laranja forte com raios
    const raysTex = canvasTex(512, 512, (g) => {
      const gr = g.createRadialGradient(256, 300, 20, 256, 300, 380); gr.addColorStop(0, "#ffb347"); gr.addColorStop(1, "#ff6a00"); g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
      g.fillStyle = "rgba(255,230,150,.28)";
      for (let k = 0; k < 18; k++) { const a = (k / 18) * Math.PI * 2; g.beginPath(); g.moveTo(256, 300); g.lineTo(256 + Math.cos(a) * 800, 300 + Math.sin(a) * 800); g.lineTo(256 + Math.cos(a + 0.12) * 800, 300 + Math.sin(a + 0.12) * 800); g.closePath(); g.fill(); }
    });
    this.rays = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: raysTex, fog: false }));
    this.rays.layers.set(NOINK); this.rays.visible = false; R.add(this.rays);
  }

  /** a capa feita da série: o Davi em choque em close, o Meia-Noite atrás, fundo laranja com raios (o texto vem por cima no React) */
  capa(cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    this.update(24, cam, scene);
    this.fogs.forEach((x) => (x.visible = false)); this.moon.visible = false; this.sky.visible = false;
    cam.position.set(0.56, 1.0, 7.3); cam.up.set(0, 1, 0); cam.lookAt(0.64, 1.62, 5.6); cam.fov = 46; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const fw = new THREE.Vector3(); cam.getWorldDirection(fw);
    this.rays.visible = true; this.rays.position.copy(cam.position).addScaledVector(fw, 7.5); this.rays.quaternion.copy(cam.quaternion);
    const hgt = 2 * 7.5 * Math.tan((cam.fov * Math.PI) / 360); this.rays.scale.set(hgt * 0.7, hgt * 1.05, 1);
    this.hemi.color.set("#fff4e6"); this.hemi.groundColor.set("#a08070"); this.hemi.intensity = 1.25; this.sun.color.set("#fff0dc"); this.sun.intensity = 2.0;
    this.lamps.forEach((p) => (p.intensity = 0));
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
    const night = L === "night" || L === "memo", gray = L === "gray" || L === "inG", inside = L === "inN" || L === "inG";
    const sky = (a: string, b: string, st: number) => { (skyMat.uniforms.top.value as THREE.Color).set(a); (skyMat.uniforms.hor.value as THREE.Color).set(b); skyMat.uniforms.stars.value = st; };
    if (L === "day") sky("#3e7fd2", "#b8d0ec", 0); else if (gray) sky("#76767c", "#a6a6aa", 0); else sky("#0b1230", "#3a3a6e", 1);
    this.sky.position.copy(cam.position); this.sky.visible = true; this.rays.visible = false;
    if (L === "day") { this.hemi.color.set("#dcecff"); this.hemi.groundColor.set("#b49a78"); this.hemi.intensity = 1.05; this.sun.color.set("#fff3e0"); this.sun.intensity = 2.3; }
    else if (L === "inN") { this.hemi.color.set("#ffe6c4"); this.hemi.groundColor.set("#6a5040"); this.hemi.intensity = 1.1; this.sun.color.set("#a8b8ff"); this.sun.intensity = 0.6; }
    else if (gray) { this.hemi.color.set("#e8e8e8"); this.hemi.groundColor.set("#8a8a8a"); this.hemi.intensity = 1.35; this.sun.color.set("#ffffff"); this.sun.intensity = 0.9; }
    else { this.hemi.color.set("#8a9ae0"); this.hemi.groundColor.set("#3a2f48"); this.hemi.intensity = 1.3; this.sun.color.set("#c0d0ff"); this.sun.intensity = 1.7; }
    const dir = L === "day" ? V(0.45, 0.8, 0.4).normalize() : inside ? V(0.3, 0.9, 0.5).normalize() : V(0.35, 0.8, 0.45).normalize();
    const focus = c.look.clone();
    this.sun.position.copy(focus).addScaledVector(dir, 120); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera; const Rr = id === 1 || id === 27 ? 30 : inside ? 5 : [15, 17].includes(id) ? 12 : 8;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 260; sc.updateProjectionMatrix();
    const foggy = [2, 3, 6, 7, 8, 18, 19, 20, 21, 23, 24].includes(id);
    if (L === "day") { this.fog.color.set("#b8d0ec"); this.fog.near = 50; this.fog.far = 300; }
    else if (inside) { this.fog.color.set(gray ? "#a6a6aa" : "#3a3a6e"); this.fog.near = 30; this.fog.far = 120; }
    else if (gray) { this.fog.color.set("#a6a6aa"); this.fog.near = foggy ? 10 : 14; this.fog.far = foggy ? 60 : 80; }
    else { this.fog.color.set("#3a3a6e"); this.fog.near = foggy ? 16 : 22; this.fog.far = foggy ? 85 : 120; }
    scene.fog = this.fog; scene.background = null;
    winMat.color.setRGB(...((L === "day" ? [1, 1, 1] : gray ? [0.45, 0.45, 0.45] : [1.7, 1.25, 0.6]) as [number, number, number]));
    jackMat.color.setRGB(...((L === "day" ? [0.3, 0.2, 0.12] : gray ? [0.22, 0.22, 0.22] : [2.2, 1.4, 0.5]) as [number, number, number]));
    stainMat.color.setRGB(...((L === "day" ? [0.6, 0.45, 0.7] : gray ? [0.4, 0.4, 0.4] : [1.0, 0.62, 1.3]) as [number, number, number]));
    const lampOn = night ? 1 : 0;
    this.lamps.forEach((p) => (p.intensity = 7 * lampOn));
    this.lampGlows.forEach((g) => (g.visible = night));
    this.bakeryLight.intensity = L === "inN" ? 9 : 0;
    // a lua: sempre no céu atrás do assunto, nos planos de noite que olham pra cima
    this.moon.visible = night && [0, 1, 2, 3, 4, 9, 21, 25, 26, 27].includes(id);
    { const fw = new THREE.Vector3(); cam.getWorldDirection(fw); fw.y = 0; fw.normalize(); const rt = V(-fw.z, 0, fw.x);
      const up = id === 4 ? 0.95 : id === 26 ? 2.6 : id === 27 ? 0.75 : 0.55, side = id === 27 ? -0.25 : id === 4 ? 0.12 : 0.32;
      this.moon.position.copy(cam.position).addScaledVector(fw.add(rt.multiplyScalar(side)).add(V(0, up, 0)).normalize(), 600); }
    // relógio: quase meia-noite de noite, parado na meia-noite do outro lado
    const minA = gray ? 0 : -((58 + t / 60) / 60) * Math.PI * 2;
    this.minHand.rotation.z = minA; this.hourHand.rotation.z = gray ? 0 : -((11 + 58 / 60) / 12) * Math.PI * 2;
    // sino
    let bellA = 0;
    if (id === 17) bellA = Math.sin((t - T.sino + 0.3) * 4.2) * 0.55 * sm((t - 37.7) / 0.5);
    this.bell.rotation.x = bellA;

    // ---- ajudas
    const blink = (i: number) => { const k = (Math.round(f) + i * 37) % 71; return k === 0 || k === 3 ? 0.5 : k === 1 || k === 2 ? 1 : 0; };
    const flap = (a: number, b: number, k = 0) => (t > a && t < b ? Math.abs(Math.sin((t - a) * 13 + k)) * (0.5 + 0.5 * Math.abs(Math.sin(t * 4.7 + k))) : 0);
    const hide = (...xs: THREE.Object3D[]) => xs.forEach((x) => (x.visible = false));
    const MN = this.mn, MO = this.mnOld, MW = this.mnWhistle, MD = this.mnDavi, D = this.davi, Si = this.sister, Mo = this.mom, Sr = this.senhor, Sa = this.senhora, Tc = this.teacher, GF = this.grayFolk, K = this.kids;
    hide(MN.root, MO.root, MW.root, MD.root, D.root, Si.root, Mo.root, Sr.root, Sa.root, Tc.root, ...GF.map((k) => k.root), ...K.map((k) => k.root), ...this.fogs, ...this.notes, ...this.rings, ...this.sparks, this.goldStar, this.teddyG);
    for (const ch of [MO, Sr, MW, Sa]) { ch.setAlpha(1); inkLayer(ch, true); }
    this.hatchL.rotation.z = 0; this.hatchR.rotation.z = 0;
    this.bakeryDoor.rotation.y = 0; this.shopDoor.rotation.y = 0;
    Sr.hat.position.set(0, 0.23, 0); Sr.hat.rotation.set(0, 0, 0); this.mn.hat.rotation.z = 0;
    const place = (ch: Char, p: THREE.Vector3, ry: number) => { ch.root.visible = true; ch.root.position.copy(p); ch.root.rotation.set(0, ry, 0); };
    const sway = (k: number, a = 1) => ({ tilt: Math.sin(t * 2.3 + k) * 0.08 * a, nod: Math.sin(t * 1.9 + k * 2) * 0.06 * a, yaw: Math.sin(t * 1.7 + k * 3) * 0.12 * a });
    const headOf = (ch: Char) => ch.head.getWorldPosition(V(0, 0, 0));
    /** anda de a até b (em t0..t1), virado pra onde anda; devolve a fase da caminhada */
    const walkTo = (ch: Char, a: THREE.Vector3, b: THREE.Vector3, t0: number, t1: number, step = 0.8) => {
      const u = clamp01((t - t0) / (t1 - t0)), p = a.clone().lerp(b, u), d = b.clone().sub(a);
      place(ch, p, Math.atan2(d.x, d.z));
      return (a.distanceTo(b) * u) / (step * ch.root.scale.x);
    };
    // nevoeiro: um banco de nuvens baixas em volta de um ponto
    let fi = 0;
    const fogBank = (cx: THREE.Vector3, w: number, d: number, n: number, size: number, op: number, drift = 0.3, dz = 0) => {
      for (let k = 0; k < n && fi < this.fogs.length; k++, fi++) {
        const sp = this.fogs[fi]; sp.visible = true;
        const x = (hash(k * 3 + 1) - 0.5) * w + Math.sin(t * 0.35 + k) * drift, z = (hash(k * 5 + 2) - 0.5) * d + dz, y = 0.4 + hash(k * 7 + 3) * size * 0.35;
        sp.position.set(cx.x + x, cx.y + y, cx.z + z);
        sp.scale.setScalar(size * (0.8 + hash(k + 11) * 0.5));
        const m = sp.material as THREE.SpriteMaterial; m.opacity = op * 0.42; m.rotation = k + t * 0.05 * (k % 2 ? 1 : -1);
        if (gray) m.color.setRGB(1.05, 1.05, 1.05); else if (L === "day") m.color.setRGB(1, 1, 1); else m.color.setRGB(0.78, 0.84, 1.05);
      }
    };
    const notesAt = (ch: Char, i0: number, n: number, size: number) => {
      const h = headOf(ch), r = 0.3 * ch.root.scale.x;
      for (let i = i0; i < i0 + n; i++) {
        const ph = (t * 0.7 + i / n) % 1, sd = i % 2 ? 1 : -1, p = this.notes[i]; p.visible = true;
        p.position.copy(h).add(V(sd * r * (0.6 + ph * 1.6), -r * 0.2 + ph * r * 3.2, r * 0.6));
        p.scale.setScalar(size * Math.sin(ph * Math.PI)); p.material.rotation = Math.sin(t * 5 + i) * 0.4;
      }
    };
    const burst = (at: THREE.Vector3, t0: number, i0: number, n: number, sp = 1.4, size = 0.35) => {
      for (let i = i0; i < i0 + n; i++) {
        const tt = t - t0; if (tt < 0 || tt > 0.8) continue;
        const p = this.sparks[i]; p.visible = true;
        const a = hash(i + 101) * Math.PI * 2, b = (hash(i + 7) - 0.5) * 2, v = sp * (0.6 + hash(i + 77) * 0.6);
        p.position.set(at.x + Math.cos(a) * v * tt, at.y + Math.sin(a) * v * tt + b * 0.2 * sp, at.z + b * v * 0.3 * tt);
        p.scale.setScalar(size * (1 - tt / 0.8) + size * 0.1); p.material.rotation = t * 3 + i;
      }
    };
    // o Meia-Noite parado: mão comprida meio aberta, balanço lento e torto, sem piscar
    const creepIdle = (ch: Char, k: number, extra: Parameters<Char["pose"]>[0] = {}) => ch.pose({ t, armL: 0.22 + Math.sin(t * 1.3 + k) * 0.1, armR: 0.22 + Math.sin(t * 1.1 + k) * 0.1, elbowL: 0.35 + Math.sin(t * 1.7 + k) * 0.15, elbowR: 0.35, tilt: 0.16 + Math.sin(t * 0.9 + k) * 0.12, yaw: Math.sin(t * 0.7 + k) * 0.18, face: "creep", ...extra });
    // mancar: pulinho desigual e corpo caindo pro lado da perna ruim
    const limp = (ph: number) => ({ hop: Math.max(0, Math.sin(ph * Math.PI * 2)) * 0.03, lean: -0.12, tilt: 0.12 + Math.sin(ph * Math.PI * 2) * 0.1 });

    // ================= cenas
    if (id === 0) {
      // o gancho: o Davi olha pra gente em choque; atrás dele, no nevoeiro, o sorriso grande demais chegando perto
      fogBank(V(0.2, 0, 1.5), 8, 4, 12, 5, 0.22, 0.3);
      place(D, V(0.5, 0, 6.0), 0.12);
      D.pose({ t, fwdL: 1.45 + Math.sin(t * 3) * 0.08, fwdR: 1.45, elbowL: 2.05, elbowR: 2.05 + Math.sin(t * 2.6) * 0.1, armL: 0.42, armR: 0.42, nod: -0.06 + Math.sin(t * 2.2) * 0.05, tilt: Math.sin(t * 30) * 0.015 + Math.sin(t * 1.5) * 0.06, face: "shock" });
      D.root.position.x += Math.sin(t * 41) * 0.003;
      place(MN, V(1.45, 0, 2.6 + 0.3 * sm(t / 1.6)), -0.25);
      MN.pose({ t, lean: -0.42, nod: 0.3, tilt: -0.25, yaw: -0.1, armL: 0.3, armR: 0.3, fwdR: 0.9, fwdL: 0.5, elbowR: 0.5, face: "creep" });
    }
    if (id === 1) {
      fogBank(V(0, 0, 30), 10, 30, 14, 7, 0.3, 0.4, -16 * sm((t - 1.6) / 1.4));
    }
    if (id === 2) {
      // o nevoeiro rolando pela rua do sul em direção à praça
      const adv = (t - 3.0) * 2.6;
      fogBank(V(0, 0, 30 - adv), 9, 22, 30, 5.5, 0.62, 0.5);
    }
    if (id === 3) {
      fogBank(V(0, 0, 17), 10, 10, 26, 5, 0.6, 0.4);
      const ph = walkTo(MN, V(0, 0, 15.5), V(0, 0, 12.6), 3.95, 5.4);
      place(MN, MN.root.position, Math.PI);
      MN.pose({ t, walk: ph, stride: 0.55, armL: 0.25, armR: 0.25, elbowL: 0.4, elbowR: 0.4, tilt: 0.14, face: "creep" });
    }
    if (id === 4) {
      fogBank(V(0, 0, 16), 12, 8, 18, 5, 0.5, 0.4);
      place(MN, V(0, 0, 11.6), Math.PI);
      const k = sm((t - 7.2) / 0.9);
      creepIdle(MN, 0, { tilt: 0.08 + 0.22 * k + Math.sin(t * 1.2) * 0.06, nod: -0.06 - 0.1 * k, yaw: 0.05 + Math.sin(t * 0.8) * 0.12 });
    }
    if (id === 5) {
      // encostado na parede da torre, braço tampando os olhos, contando; no "procurar" vira a cabeça com o sorriso
      place(MN, COUNT, Math.PI);
      const turn = sm((t - (T.procurar - 0.35)) / 0.6), cnt = Math.max(0, Math.sin((t - T.encosta) * 7)) * 0.12 * (t > T.encosta + 0.2 && t < T.procurar ? 1 : 0);
      const sway = Math.sin(t * 2.3) * 0.05 * (1 - turn);
      MN.pose({ t, lean: -0.06 * (1 - turn) + sway, fwdR: 1.95 * (1 - turn * 0.8), armR: 0.25, elbowR: 1.9 * (1 - turn * 0.7), armL: 0.2 + 0.14 * Math.sin(t * 2.3), elbowL: 0.3 + 0.25 * cnt / 0.12, fwdL: 0.25 * cnt / 0.12,
        nod: 0.18 * (1 - turn) + cnt, yaw: -1.25 * turn + 0.1 * turn * Math.sin(t * 1.7), tilt: 0.2 * turn + 0.06 * Math.sin(t * 1.1), face: "creep" });
    }
    if (id === 6) {
      // os três, um de cada ano, de pé no nevoeiro
      fogBank(V(0, 0, 12), 12, 10, 26, 5, 0.55, 0.4);
      place(MO, V(-1.7, 0, 9.3), Math.PI - 0.25); creepIdle(MO, 1, { lean: -0.12, armR: 0.12, elbowR: 0.2 }); MO.upright(this.caneMn);
      place(MW, V(0.1, 0, 11.4), Math.PI); creepIdle(MW, 2, { face: "whistle" });
      place(MN, V(1.9, 0, 13.4), Math.PI + 0.25); creepIdle(MN, 3);
      notesAt(MW, 0, 4, 0.45);
    }
    if (id === 7) {
      fogBank(V(0, 0, 14), 12, 10, 24, 5, 0.5, 0.4);
      const ph = walkTo(MO, V(1.6, 0, 15.5), V(-0.6, 0, 11.8), 14.6, 16.2, 0.95);
      MO.pose({ t, walk: ph, stride: 0.6, ...limp(ph), armL: 0.25, armR: 0.1, elbowR: 0.2, face: "creep" });
      MO.upright(this.caneMn);
    }
    if (id === 8) {
      fogBank(V(0, 0, 14), 12, 10, 24, 5, 0.5, 0.4);
      const ph = walkTo(MW, V(-1.4, 0, 15.6), V(0.4, 0, 11.4), 15.9, 18.3, 0.9);
      MW.pose({ t, walk: ph, stride: 0.55, armL: 0.25, armR: 0.25, elbowL: 0.4, elbowR: 0.4, tilt: 0.16 + Math.sin(t * 3) * 0.06, nod: -0.1, face: "whistle" });
      notesAt(MW, 0, 6, 0.42);
    }
    if (id === 9) {
      // esse ano: de pijama, andando pela praça
      const ph = walkTo(MN, V(4.6, 0, 3.6), V(1.2, 0, 0.6), 18.0, 20.2, 0.95);
      MN.pose({ t, walk: ph, stride: 0.6, armL: 0.25, armR: 0.25, elbowL: 0.4, elbowR: 0.4, tilt: 0.14, face: "creep" });
    }
    if (id === 10) {
      // de dia: a mãe abre o esconderijo e o Davi e a irmã descem
      const op = sm((t - 20.15) / 0.7);
      this.hatchL.rotation.z = 1.9 * op; this.hatchR.rotation.z = -1.9 * op;
      place(Mo, V(HATCH.x + 2.15, 0, HATCH.z + 1.0), -2.3);
      Mo.pose({ t, armR: 0.6 + 0.3 * sm((t - 21.4) / 0.4) + Math.sin(t * 2.4) * 0.12, fwdR: 0.9, elbowR: 0.3 + Math.sin(t * 3.1) * 0.2, armL: 0.2, ...sway(2, 0.8), face: "talk", mouth: flap(21.3, 23.0) });
      // o Davi pula pra dentro
      const dj = clamp01((t - 21.55) / 0.55), dd = clamp01((t - 22.1) / 0.35);
      place(D, V(HATCH.x + 0.25, 0.45 * Math.sin(dj * Math.PI) - 1.0 * eo(dd), HATCH.z + 2.3 - 2.1 * sm(dj)), Math.PI);
      D.pose({ t, walk: dj < 1 ? t * 1.6 : undefined, stride: 0.8, hop: 0, fwdL: 0.6 * dj, fwdR: 0.6 * dj, armL: 0.5, armR: 0.5, face: "grin", blink: blink(1) });
      if (dd >= 1) D.root.visible = false;
      // a irmã logo atrás, com o ursinho
      const sj = clamp01((t - 22.35) / 0.6), sd = clamp01((t - 22.95) / 0.3);
      place(Si, V(HATCH.x - 0.4, 0.3 * Math.sin(sj * Math.PI) - 0.8 * eo(sd), HATCH.z + 2.9 - 2.8 * sm(sj)), Math.PI + 0.15);
      Si.pose({ t, walk: sj > 0 && sj < 1 ? t * 1.8 : undefined, fwdR: 0.7, elbowR: 1.2, armL: 0.4, face: "smile", blink: blink(2) });
      Si.hold.add(this.teddyG); this.teddyG.visible = true; this.teddyG.position.set(0, -0.06, 0.05); Si.upright(this.teddyG, 0);
      if (sd >= 1) { Si.root.visible = false; this.teddyG.visible = false; }
    }
    if (id === 11) {
      // pátio da escola: a professora conta na árvore, o Davi escondido na lixeira ganha a estrela
      const turn = sm((t - 23.95) / 0.4);
      place(Tc, B_(-2.4, 0, -3.25), Math.PI * (1 - turn) + 0.6 * turn);
      Tc.pose({ t, fwdR: 2.5 * (1 - turn) + 0.4 * turn, elbowR: 1.5 * (1 - turn), armL: 0.2, nod: 0.2 * (1 - turn), fwdL: 1.6 * sm((t - T.nota + 0.3) / 0.3), elbowL: 0.4, face: turn > 0.5 ? "shock" : "neutral" });
      const up = sm((t - 23.75) / 0.35);
      place(D, B_(0.9, -0.62 + 0.62 * up + 0.05 * Math.sin(Math.min(1, up) * Math.PI), -2.6), -0.6);
      D.pose({ t, armL: 0.4 + 1.6 * sm((t - 24.0) / 0.3), armR: 0.4 + 1.6 * sm((t - 24.0) / 0.3), elbowL: 0.4, elbowR: 0.4, face: up > 0.5 ? "cheer" : "smile", blink: blink(3) });
      if (t > T.nota - 0.1) { const k = back((t - T.nota + 0.1) / 0.35); this.goldStar.visible = true; this.goldStar.position.copy(headOf(D)).add(V(0, 0.55, 0)); this.goldStar.scale.setScalar(0.55 * k); this.goldStar.material.rotation = Math.sin(t * 5) * 0.15; burst(headOf(D).add(V(0, 0.55, 0)), T.nota, 0, 14, 1.0, 0.18); }
      // dois amigos espiando de trás dos arbustos
      place(K[0], B_(3.1, -0.15, -5.9), -0.4); K[0].pose({ t, ...sway(1, 0.6), face: "grin", blink: blink(4) });
      place(K[1], B_(-5.0, -0.2, -3.2), 0.6); K[1].pose({ t, ...sway(2, 0.6), face: "smile", blink: blink(5) });
      place(K[2], B_(4.6, 0, -3.6), -0.8); K[2].pose({ t, walk: t * 1.6, stride: 0.6, ...sway(3, 0.4), face: "grin", blink: blink(6) });
    }
    if (id === 12) {
      // noite: o Davi corre pra padaria e entra
      const ph = walkTo(D, V(6.2, 0, 4.8), V(13.6, 0, 1.4), 25.6, 27.15, 0.75);
      D.pose({ t, walk: ph * 0.8, stride: 1.25, lean: -0.15, fwdL: 0.3, fwdR: 0.3, armL: 0.35, armR: 0.35, yaw: Math.sin(t * 5) * 0.4, face: "worry", blink: blink(1) });
      const dop = sm((t - 26.75) / 0.25) * (1 - sm((t - 27.35) / 0.2));
      this.bakeryDoor.rotation.y = 1.6 * dop;
      if (t > 27.05) D.root.visible = false;
    }
    if (id === 13) {
      // dentro: o Davi encolhido atrás do balcão; o sorriso aparece por cima
      place(D, C_(-1.15, -0.44 * 0.8, -1.35), Math.PI * 0.05);
      D.pose({ t: t * 3, floor: 1, fwdL: 1.1, fwdR: 1.1, elbowL: 1.4, elbowR: 1.4, armL: 0.35, armR: 0.35, nod: 0.12 + Math.sin(t * 40) * 0.015, face: t > T.achou - 0.1 ? "shock" : "worry", blink: blink(2) });
      D.root.position.x += Math.sin(t * 47) * 0.004;
      const lean = sm((t - 27.85) / 0.5);
      place(MN, C_(-1.15, 0, 0.95), Math.PI);
      MN.pose({ t, lean: -0.62 * lean, nod: 0.55 * lean + Math.sin(t * 1.3) * 0.05, tilt: 0.25 + Math.sin(t * 0.9) * 0.1, yaw: Math.sin(t * 0.7) * 0.12, armL: 0.3, armR: 0.3, fwdR: 1.25 * lean, fwdL: 1.15 * lean, elbowL: 0.3 + 1.3 * lean, elbowR: 0.3 + 1.4 * lean, face: "creep" });
      MN.root.visible = lean > 0.01;
      this.shopDoor.rotation.y = -1.2 * sm((t - 27.6) / 0.3);
    }
    if (id === 14) {
      // o outro lado: tudo cinza; ele acorda no mesmo lugar, levanta e olha em volta
      const up = sm((t - 30.75) / 0.6);
      place(D, C_(-1.15, lerp(-0.44 * 0.8, 0, Math.pow(up, 0.55)), -1.35), lerp(Math.PI / 2, Math.PI / 2 + 0.25, up));
      D.pose({ t, floor: 1 - up, fwdL: 0.6 * (1 - up), fwdR: 0.6 * (1 - up), armL: 0.3, armR: 0.3, yaw: up * Math.sin((t - 31.3) * 1.6) * 0.7, nod: -0.1 * up, face: t < 30.6 ? "sleep" : "worry", blink: blink(3) });
    }
    if (id === 15) {
      fogBank(V(0, 6, -9), 10, 4, 10, 6, 0.4, 0.2);
    }
    if (id === 16 || id === 18 || id === 19 || id === 20) {
      // gente parada do outro lado (cinza)
      const spots: [number, number, number][] = id === 19 ? [[-2.4, 1.6, 0], [2.6, 1.2, 0], [-1.1, 3.6, 0], [1.4, 3.8, 0]] : [[-4.2, 1.4, 1.2], [3.6, -4.8, -0.6], [-2.8, -6.0, 0.4], [-6.2, -2.4, 1.3]];
      GF.forEach((g, i) => {
        const [x, z, ry] = spots[i];
        if (id === 19) { place(g, V(x, 0, z), Math.atan2(0 - x, -5 - z)); g.pose({ t, armL: 0.15, armR: 0.15, tilt: 0.1 * (i % 2 ? 1 : -1), face: t > T.sorriu - 0.15 ? "creep" : "neutral" }); }
        else { place(g, V(x, 0, z), ry); g.pose({ t: 0, armL: 0.15, armR: 0.15, face: "neutral" }); }
      });
    }
    if (id === 16) {
      // o senhor chega mancando, tira o chapéu, fala; a senhora assobia no banco
      const ph = walkTo(Sr, V(-2.6, 0, -2.4), V(-0.5, 0, -0.5), 33.8, 34.6, 0.7);
      const lp = t < 34.6 ? limp(ph) : { hop: 0, lean: -0.08, tilt: 0.06 };
      place(Sr, Sr.root.position, Math.atan2(1.2 - Sr.root.position.x, 1.5 - Sr.root.position.z));
      const tip = sm((t - 34.4) / 0.35) * (1 - sm((t - 35.25) / 0.35));
      Sr.pose({ t, walk: t < 34.6 ? ph : undefined, stride: 0.6, ...lp, ...(t > 35.3 ? { tilt: Math.sin(t * 1.9) * 0.1, yaw: Math.sin(t * 1.3) * 0.15, nod: Math.sin(t * 2.3) * 0.08 } : {}), fwdL: 2.3 * tip + (t > 35.6 ? 0.5 + 0.3 * Math.sin(t * 2.7) : 0), armL: 0.35 + 0.2 * tip, elbowL: 1.6 * tip + 0.2, armR: 0.12, elbowR: 0.2, face: "talk", mouth: flap(35.2, 38.0), blink: blink(4) });
      Sr.upright(this.caneSr);
      Sr.hat.position.y = 0.23 + 0.16 * tip; Sr.hat.rotation.x = -0.4 * tip; Sr.hat.position.z = 0.04 * tip;
      place(D, V(1.2, 0, 1.5), Math.atan2(-0.5 - 1.2, -0.5 - 1.5));
      D.pose({ t, ...sway(5, 1.2), armL: 0.2 + Math.sin(t * 1.6) * 0.1, armR: 0.2, fwdR: t > T.pega - 0.2 ? 0.5 : 0, elbowR: t > T.pega - 0.2 ? 1.6 : 0.25, nod: -0.12, face: t > T.pega - 0.2 ? "shock" : "worry", blink: blink(5) });
      place(Sa, V(-4.0, 0, -7.75), 0); Sa.pose({ t, sit: 1, armL: 0.2, armR: 0.2, tilt: Math.sin(t * 2) * 0.06, face: "whistle", blink: blink(6) });
      Sa.root.position.y = 0.02;
      notesAt(Sa, 0, 3, 0.3);
    }
    if (id === 17) {
      fogBank(V(0, 8, -9), 12, 4, 10, 7, 0.35, 0.2);
      if (t > T.toca - 0.1) for (let i = 0; i < 3; i++) {
        const tt = (t - T.toca + 0.1 + i * 0.45) % 1.35; const r = this.rings[i]; r.visible = true;
        r.position.copy(BELL).add(V(0, -0.6, 1.8)); r.scale.setScalar(1.2 + tt * 3.2); (r.material as THREE.SpriteMaterial).opacity = 1 - tt / 1.35;
      }
    }
    if (id === 18) {
      // o nevoeiro chega na frente da igreja; o Davi vai andando até ele
      fogBank(V(0, 0, -9.2), 11, 3.5, 30, 5, 0.6 * sm((t - 39.7) / 1.4), 0.4);
      const ph = walkTo(D, V(1.0, 0, 1.4), V(0.4, 0, -4.2), 40.2, 42.8, 0.6);
      D.pose({ t, walk: t > 40.2 ? ph : undefined, stride: 0.7, armL: 0.25, armR: 0.25, yaw: t < 40.2 ? -0.4 : 0, face: "worry", blink: blink(1) });
      place(Sr, V(-1.6, 0, 3.0), Math.atan2(D.root.position.x + 1.6, D.root.position.z - 3.0)); Sr.pose({ t, armR: 0.12, elbowR: 0.2, lean: -0.08, face: "smile", blink: blink(2) }); Sr.upright(this.caneSr);
    }
    if (id === 19) {
      fogBank(V(0, 0, -9.2), 11, 3.5, 20, 5, 0.6, 0.4);
      place(Sr, V(0.2, 0, 2.4), Math.atan2(-0.2, -7.4)); Sr.pose({ t, armR: 0.12, elbowR: 0.2, lean: -0.08, tilt: 0.18 * sm((t - T.sorriu) / 0.4) + Math.sin(t * 1.1) * 0.05, yaw: Math.sin(t * 0.9) * 0.1, face: t > T.sorriu - 0.15 ? "creep" : "smile" }); Sr.upright(this.caneSr);
      place(Sa, V(-0.9, 0, 4.2), Math.atan2(0.9, -9.2)); Sa.pose({ t, armL: 0.2, armR: 0.2, tilt: -0.18 * sm((t - T.sorriu) / 0.4) + Math.sin(t * 1.3) * 0.05, nod: Math.sin(t * 0.8) * 0.06, face: t > T.sorriu ? "creep" : "whistle" });
    }
    if (id === 20) {
      // entra no nevoeiro e some
      fogBank(V(0, 0, -9.2), 11, 3.5, 34, 5, 0.66, 0.4);
      const ph = walkTo(D, V(0.4, 0, -4.4), V(0.2, 0, -8.6), 44.1, 45.4, 0.6);
      D.pose({ t, walk: ph, stride: 0.7, armL: 0.25, armR: 0.25, face: "worry" });
    }
    if (id === 21) {
      // do outro lado do nevoeiro sai o Meia-Noite... com a roupa do Davi
      fogBank(V(0, 0, -9.6), 11, 3.5, 26, 5, 0.55, 0.4);
      const ph = walkTo(MD, V(0, 0, -9.2), V(0, 0, -6.8), 45.1, 46.5, 0.95);
      const look = sm((t - (T.roupa - 0.35)) / 0.45);
      MD.pose({ t, walk: t < 46.5 ? ph : undefined, stride: 0.55, armL: 0.25, armR: 0.25, fwdL: 1.25 * look, fwdR: 1.25 * look, elbowL: 0.6 + 0.5 * look, elbowR: 0.6 + 0.5 * look, nod: 0.5 * look, tilt: 0.12, face: "creep" });
    }
    if (id === 22) {
      place(MD, V(0, 0, -6.8), 0);
      MD.pose({ t, fwdL: 0.9 + Math.sin(t * 2.1) * 0.15, fwdR: 0.9 + Math.sin(t * 1.7) * 0.15, elbowL: 1.2, elbowR: 1.2 + Math.sin(t * 2.3) * 0.2, nod: 0.12 + Math.sin(t * 1.5) * 0.06, yaw: Math.sin(t * 2.0) * 0.15, tilt: Math.sin(t * 9) * 0.03, face: "creepfear" });
    }
    if (id === 23 || id === 24) {
      // a lembrança vira gente do outro lado: o Meia-Noite de antes some e no lugar dele aparece o senhor / a senhora
      fogBank(V(-6, 0, 4), 10, 8, 18, 5, 0.45, 0.3);
      const tall = id === 23 ? MO : MW, small = id === 23 ? Sr : Sa, t0 = id === 23 ? 49.35 : 51.35, ta = s.a / FPS, tb = s.b / FPS;
      const k = sm((t - t0) / 0.7);
      const pa = V(-6.6, 0, 5.4), pb = V(-3.9, 0, 3.6);
      const phT = walkTo(tall, pa, pb, ta, tb + 0.2, 0.95), phS = walkTo(small, pa, pb, ta, tb + 0.2, 0.6);
      if (id === 23) {
        tall.pose({ t, walk: phT, stride: 0.6, ...limp(phT), armL: 0.25, armR: 0.1, elbowR: 0.2, face: "creep" }); tall.upright(this.caneMn);
        small.pose({ t, walk: phS, stride: 0.6, ...limp(phS), armL: 0.25, armR: 0.12, elbowR: 0.2, face: "neutral", blink: blink(1) }); small.upright(this.caneSr);
      } else {
        tall.pose({ t, walk: phT, stride: 0.55, armL: 0.25, armR: 0.25, elbowL: 0.4, elbowR: 0.4, tilt: 0.16 + Math.sin(t * 3) * 0.06, face: "whistle" });
        small.pose({ t, walk: phS, stride: 0.6, armL: 0.25, armR: 0.25, tilt: Math.sin(t * 3) * 0.06, face: "whistle", blink: blink(2) });
        notesAt(k < 0.5 ? tall : small, 0, 5, k < 0.5 ? 0.42 : 0.3);
      }
      tall.setAlpha(1 - k); small.setAlpha(k);
      inkLayer(tall, k < 0.02); inkLayer(small, k > 0.98);
      tall.root.visible = k < 0.999; small.root.visible = k > 0.001;
    }
    if (id === 25) {
      // anda duro em direção à casa, tentando parar
      const ph = walkTo(MD, V(-3.0, 0, 6.6), V(-8.4, 0, 4.4), 52.7, 55.0, 0.95);
      const fight = Math.sin(t * 7) * 0.5 + 0.5;
      MD.pose({ t, walk: ph, stride: 0.5, lean: 0.12 + 0.1 * fight, fwdL: 1.1, fwdR: 1.1, elbowL: 0.2, elbowR: 0.2, armL: 0.15, armR: 0.15, yaw: Math.sin(t * 9) * 0.35 * (t > T.nao - 0.2 ? 1 : 0.3), tilt: 0.1, face: "creepfear" });
    }
    if (id === 26 || id === 27) {
      // o esconderijo da irmã: as portas abrem e aparece ele lá em cima
      const op = id === 27 ? 1 : sm((t - 55.25) / 0.45);
      this.hatchL.rotation.z = 1.75 * op; this.hatchR.rotation.z = -1.85 * op;
      if (id === 26) {
        place(Si, V(HATCH.x - 0.35, -PIT, HATCH.z - 0.25), 0.4);
        Si.pose({ t, fwdR: 0.8, elbowR: 1.3, armL: 0.3, nod: -0.55 * sm((t - 55.4) / 0.4), face: t > 55.55 ? "shock" : "worry", blink: blink(4) });
        Si.hold.add(this.teddyG); this.teddyG.visible = true; this.teddyG.position.set(0, -0.06, 0.05); Si.upright(this.teddyG, 0.4);
        const lean = sm((t - 55.4) / 0.5), reach = sm((t - 56.05) / 0.45);
        place(MD, V(HATCH.x + 0.2, 0, HATCH.z + HD / 2 + 0.55), Math.PI);
        MD.pose({ t, lean: -0.7 * lean, nod: 0.6 * lean, fwdR: 0.5 + 1.0 * reach, elbowR: 0.3, armR: 0.15, fwdL: 0.3, armL: 0.3, tilt: 0.2, face: "creep" });
        MD.root.visible = op > 0.2;
      } else {
        // o ursinho largado do lado do esconderijo aberto
        this.root.add(this.teddyG); this.teddyG.visible = true; this.teddyG.position.set(HATCH.x + 1.65, 0, HATCH.z + 0.6); this.teddyG.rotation.set(-1.35, 0.7, 0);
        fogBank(V(-6, 0, 3), 16, 12, 22, 6, 0.42, 0.5);
      }
    }
  }
}

/** liga/desliga o contorno do mundo num boneco (pra ele poder sumir sem deixar o contorno pra trás) */
const inkLayer = (ch: Char, on: boolean) => {
  ch.root.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh || m.material === ch.faceMat) return; if (on) m.layers.set(0); else m.layers.set(NOINK); });
};

// ------------------------------------------------------------------ câmera
type Cam = { pos: THREE.Vector3; look: THREE.Vector3; fov: number; roll: number };
type V3 = [number, number, number];
type Key = { t: number; pos: V3; look: V3; fov: number; roll?: number };
const b3 = (x: number, y: number, z: number): V3 => [X0 + x, y, z];
const c3 = (x: number, y: number, z: number): V3 => [X1 + x, y, z];
const KEYS = (id: number): Key[] => {
  switch (id) {
    case 0: return [{ t: 0, pos: [0.62, 1.0, 7.7], look: [0.63, 1.42, 6.0], fov: 40 }, { t: 1.6, pos: [0.62, 1.01, 7.55], look: [0.63, 1.43, 6.0], fov: 39 }];
    case 1: return [{ t: 1.6, pos: [16, 30, 40], look: [0, 4, -4], fov: 46 }, { t: 3.0, pos: [10, 17, 30], look: [0, 3, 0], fov: 44 }];
    case 2: return [{ t: 3.0, pos: [2.6, 1.5, 7.5], look: [-0.4, 2.2, 24], fov: 48 }, { t: 4.0, pos: [2.2, 1.4, 8.8], look: [-0.3, 2.2, 24], fov: 46 }];
    case 3: return [{ t: 4.0, pos: [1.0, 0.9, 5.2], look: [0, 1.9, 13], fov: 44 }, { t: 5.0, pos: [0.9, 0.85, 5.8], look: [0, 2.0, 13], fov: 42 }];
    case 4: return [{ t: 5.0, pos: [0.35, 0.3, 9.0], look: [0, 0.55, 11.6], fov: 46 }, { t: 6.2, pos: [0.35, 0.9, 9.0], look: [0, 1.35, 11.6], fov: 44 }, { t: 7.3, pos: [0.3, 1.9, 9.25], look: [0, 2.35, 11.6], fov: 40 }, { t: 8.9, pos: [0.25, 2.5, 9.85], look: [0, 2.62, 11.6], fov: 36 }];
    case 5: return [{ t: 8.9, pos: [3.4, 1.7, -5.6], look: [-1.2, 1.9, -11.3], fov: 46 }, { t: 11.5, pos: [2.6, 1.8, -7.0], look: [-1.3, 2.1, -11.3], fov: 42 }, { t: 12.95, pos: [2.1, 2.1, -8.0], look: [-1.4, 2.5, -11.3], fov: 38 }];
    case 6: return [{ t: 12.95, pos: [-2.6, 1.6, 2.6], look: [0.3, 2.0, 11.6], fov: 46 }, { t: 14.7, pos: [-2.2, 1.6, 3.6], look: [0.3, 2.0, 11.6], fov: 44 }];
    case 7: return [{ t: 14.7, pos: [-3.4, 1.5, 9.0], look: [0.4, 1.8, 13.6], fov: 46 }, { t: 16.05, pos: [-3.4, 1.5, 8.4], look: [-0.2, 1.8, 12.4], fov: 46 }];
    case 8: return [{ t: 16.05, pos: [3.2, 1.6, 9.2], look: [-0.8, 1.9, 14.4], fov: 46 }, { t: 18.15, pos: [3.0, 1.7, 8.4], look: [0.0, 2.0, 12.4], fov: 44 }];
    case 9: return [{ t: 18.15, pos: [1.0, 0.7, -3.2], look: [3.6, 2.0, 2.9], fov: 48 }, { t: 20.0, pos: [0.4, 0.8, -3.2], look: [1.6, 2.1, 1.0], fov: 46 }];
    case 10: return [{ t: 20.0, pos: [-5.6, 2.3, 8.6], look: [-11.6, 0.4, 3.0], fov: 46 }, { t: 23.25, pos: [-6.4, 2.0, 7.8], look: [-11.6, 0.3, 3.0], fov: 44 }];
    case 11: return [{ t: 23.25, pos: b3(3.0, 1.5, 3.2), look: b3(-0.6, 1.0, -3.2), fov: 50 }, { t: 25.7, pos: b3(2.7, 1.5, 2.6), look: b3(-0.4, 1.1, -3.0), fov: 48 }];
    case 12: return [{ t: 25.7, pos: [5.0, 1.5, -2.6], look: [10.5, 1.1, 2.6], fov: 50 }, { t: 27.6, pos: [7.2, 1.5, -2.4], look: [13.2, 1.2, 1.6], fov: 48 }];
    case 13: return [{ t: 27.6, pos: c3(-0.85, 0.55, -2.6), look: c3(-1.15, 1.35, -0.3), fov: 56 }, { t: 29.2, pos: c3(-0.9, 0.55, -2.45), look: c3(-1.15, 1.55, -0.3), fov: 54 }];
    case 14: return [{ t: 29.2, pos: c3(0.95, 0.85, -1.6), look: c3(-1.15, 0.5, -1.35), fov: 46 }, { t: 32.5, pos: c3(1.05, 1.25, -1.55), look: c3(-1.0, 1.0, -1.35), fov: 50 }];
    case 15: return [{ t: 32.5, pos: [1.2, 9.2, -3.8], look: [0, 11.6, -11.8], fov: 36 }, { t: 33.95, pos: [0.9, 9.6, -5.0], look: [0, 11.6, -11.8], fov: 34 }];
    case 16: return [{ t: 33.95, pos: [5.6, 1.5, 3.1], look: [0.35, 1.15, 0.45], fov: 42 }, { t: 37.6, pos: [5.1, 1.45, 2.85], look: [0.35, 1.2, 0.45], fov: 40 }];
    case 17: return [{ t: 37.6, pos: [3.2, 12.6, -5.5], look: [0, 15.2, -14], fov: 40 }, { t: 39.6, pos: [2.8, 12.8, -6.5], look: [0, 15.2, -14], fov: 38 }];
    case 18: return [{ t: 39.6, pos: [2.3, 1.5, 4.6], look: [0.2, 1.2, -6], fov: 48 }, { t: 42.65, pos: [1.6, 1.4, 1.2], look: [0.2, 1.2, -8], fov: 48 }];
    case 19: return [{ t: 42.65, pos: [0.2, 1.3, -4.6], look: [0, 1.3, 2.6], fov: 48 }, { t: 44.15, pos: [0.2, 1.35, -3.8], look: [0, 1.4, 2.6], fov: 44 }];
    case 20: return [{ t: 44.15, pos: [0.8, 1.2, -2.2], look: [0.2, 1.0, -9], fov: 46 }, { t: 45.15, pos: [0.7, 1.2, -3.2], look: [0.2, 1.0, -9], fov: 46 }];
    case 21: return [{ t: 45.15, pos: [0.6, 0.45, -3.0], look: [0, 1.1, -8], fov: 48 }, { t: 46.2, pos: [0.6, 1.3, -3.0], look: [0, 2.0, -7.0], fov: 46 }, { t: 47.8, pos: [0.55, 2.2, -3.3], look: [0, 2.0, -6.8], fov: 44 }];
    case 22: return [{ t: 47.8, pos: [0.25, 2.62, -5.05], look: [0, 2.58, -6.8], fov: 38 }, { t: 48.75, pos: [0.2, 2.62, -5.35], look: [0, 2.58, -6.8], fov: 36 }];
    case 23: return [{ t: 48.75, pos: [-2.2, 1.6, 10.4], look: [-5.4, 1.5, 4.6], fov: 46 }, { t: 50.5, pos: [-1.6, 1.4, 9.6], look: [-4.4, 1.2, 3.9], fov: 44 }];
    case 24: return [{ t: 50.5, pos: [-2.2, 1.6, 10.4], look: [-5.4, 1.5, 4.6], fov: 46 }, { t: 52.85, pos: [-1.6, 1.4, 9.6], look: [-4.4, 1.2, 3.9], fov: 44 }];
    case 25: return [{ t: 52.85, pos: [-6.2, 1.5, 9.4], look: [-3.4, 1.9, 6.4], fov: 48 }, { t: 54.75, pos: [-9.4, 1.6, 8.6], look: [-7.4, 2.0, 4.8], fov: 46 }];
    case 26: return [{ t: 54.75, pos: [-11.05, -1.15, 2.55], look: [-11.35, 1.5, 3.35], fov: 58 }, { t: 56.55, pos: [-11.05, -1.2, 2.45], look: [-11.35, 1.7, 3.45], fov: 56 }];
    default: return [{ t: 56.55, pos: [-8.6, 1.2, 6.4], look: [-11.3, 0.1, 3.4], fov: 46 }, { t: 58.2, pos: [-7.6, 2.4, 7.6], look: [-9.6, 0.6, 2.6], fov: 46 }, { t: 60.0, pos: [-3.0, 6.0, 12.0], look: [0, 11.0, -11.8], fov: 46 }];
  }
};
const KICKS = [T.achou, T.toca, 45.15, T.pegou];
export const camAt = (f: number): Cam => {
  const t = f / FPS, s = shotAt(f), ks = KEYS(s.id);
  let i = 0;
  while (i < ks.length - 1 && t >= ks[i + 1].t) i++;
  const a = ks[i], b = ks[Math.min(i + 1, ks.length - 1)];
  const u = b.t > a.t ? (t - a.t) / (b.t - a.t) : 0;
  const w = ks.length > 2 ? sm(u) : lerp(u, sm(u), 0.6);
  const L = (x: V3, y: V3) => V(lerp(x[0], y[0], w), lerp(x[1], y[1], w), lerp(x[2], y[2], w));
  const amp = s.id === 13 || s.id === 26 ? 0.012 : 0.03;
  const kick = KICKS.reduce((acc, k) => { const d = t - k; return d >= 0 && d < 0.23 ? acc + (1 - d / 0.23) * amp * (Math.round(d * FPS) % 2 ? 1 : -1) : acc; }, 0);
  const pos = L(a.pos, b.pos); pos.x += kick; pos.y += kick * 0.5;
  return { pos, look: L(a.look, b.look), fov: lerp(a.fov, b.fov, w), roll: lerp(a.roll ?? 0, b.roll ?? 0, w) };
};
/** foco da lente por cena */
export const focusAt = (f: number, w: MeiaNoiteWorld): THREE.Vector3 => {
  const id = shotAt(f).id;
  const head = (c: Char) => c.head.getWorldPosition(V(0, 0, 0));
  switch (id) {
    case 0: return head(w.davi);
    case 4: case 9: case 3: return head(w.mn);
    case 5: return head(w.mn);
    case 7: return head(w.mnOld);
    case 8: return head(w.mnWhistle);
    case 11: return head(w.davi);
    case 12: return w.davi.root.visible ? head(w.davi) : BAKERY_DOOR.clone().add(V(0, 1.2, 0));
    case 13: return w.mn.root.visible && f / FPS > 28.1 ? head(w.mn) : head(w.davi);
    case 14: return head(w.davi);
    case 16: return head(w.senhor);
    case 19: return V(0, 1.3, 2.6);
    case 21: case 22: case 25: return head(w.mnDavi);
    case 26: return w.mnDavi.root.visible ? head(w.mnDavi) : head(w.sister);
    default: return camAt(f).look;
  }
};
/** desfoque (px a 1080): leve, fundo sempre legível — 0 no gancho e nos abertos, 3 nos médios, no máximo 5 nos closes */
export const lensAt = (f: number) => {
  const id = shotAt(f).id;
  if (id === 0) return 2;   // o rosto nítido, o Meia-Noite lá atrás só um pouquinho mais mole
  if (f / FPS < 12 || [1, 6, 10, 15, 17, 27].includes(id)) return 0;
  if ([13, 22, 26].includes(id)) return 5;
  return 3;
};
