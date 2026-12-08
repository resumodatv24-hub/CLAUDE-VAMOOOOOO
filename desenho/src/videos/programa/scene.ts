// "Nessa cidade, toda vez que o Davi faz algo, ele ouve vozes do céu" — short de 60 s em 3D, na CIDADE PRONTA com o
// ELENCO PRONTO (Mãe, Dona Cida, Prefeito Bento, Guarda Zé, figurantes). O protagonista novo é o Davi.
// O céu do oeste é de pano: uma parede de 300 x 150 m em x = -170 pintada igual ao céu (com morros e a estrada
// continuando), que amassa quando o Davi bate a cara e rasga. Atrás dela, o estúdio: sala roxa escura cheia de telas,
// a mesa do prefeito com o microfone, a câmera de TV no tripé. Tempos = a voz do ElevenLabs encaixada (voz/programa/words.json).
import * as THREE from "three";
import { Char, toon, faceTex, suitcase, Face } from "../cidadepronta/chars";
import { Cidade, V, mesh, box, parede, canvasTex, trashBin, CASA } from "../cidadepronta/cidade";
import { pessoa, figurante, rostoFigurante } from "../cidadepronta/elenco";
import { NOINK } from "../pisa/ink";

export const FPS = 30;
export const TOTAL = 60 * FPS;

// palavras (s) — voz/programa/words.json (a voz do usuário, já encaixada)
export const T = {
  davi: 2.25, faz: 2.6, vozes: 3.85, ceu: 4.38, so: 4.64, cai: 7.02, ri: 7.85, acerta: 9.24, ooh: 10.78,
  semana: 11.72, van: 13.59, passada: 14.41, cida: 16.01, dia: 17.15, parou: 17.89, casa: 18.45, vez: 19.93, mae: 20.24,
  correu: 21.59, fim: 22.38, bateu: 23.73, cara: 24.22, ceu2: 24.71, pano: 26.18, rasgou: 27.47,
  la: 28.15, telas: 30.05, prefeito: 31.32, programa: 33.16, tv: 33.79, publico: 35.81, votava: 36.38, saia: 37.32,
  tentou: 38.23, segurar: 38.52, pegou: 40.17, microfone: 40.68, contou: 41.52, maldades: 42.36,
  votos: 44.22, prefeito2: 45.02, entrou: 46.17, van2: 46.74, ele: 47.12, mae2: 48.31, voltou: 48.52, nada: 49.77,
  agora: 50.32, vozes2: 51.87, sorri: 52.85, famoso: 53.9, comenta: 54.49,
};
/** o tombo (bunda no chão) e a risada do céu; a bolinha de papel na lixeira e o "óóóh" */
export const TOMBO = 6.95, TOMBO2 = 50.75, BONK = 24.05, CESTA = 10.15;

export type Shot = { id: number; a: number; b: number };
const S = (id: number, a: number, b: number): Shot => ({ id, a: Math.round(a * FPS), b: Math.round(b * FPS) });
export const SHOTS: Shot[] = [
  S(1, 0, 3.55),        // a cidade de cima, descendo até a praça: o Davi chuta uma pedrinha
  S(2, 3.55, 4.6),      // ele olha pro céu (as vozes)
  S(3, 4.6, 5.85),      // só ele ouve: o Guarda Zé e o povo passam como se nada
  S(4, 5.85, 8.1),      // ele cai sentado; o céu ri
  S(5, 8.1, 11.1),      // a bolinha de papel na lixeira; o céu faz óóóh
  S(6, 11.1, 14.3),     // o bairro: a van preta descendo a rua, os vizinhos olhando
  S(7, 14.3, 17.0),     // a Dona Cida entra na van com a mala
  S(8, 17.0, 19.35),    // a van para na casa do Davi
  S(9, 19.35, 21.0),    // a sala: a Mãe com a mala, o Davi em choque
  S(10, 21.0, 22.35),   // ele sai correndo pela porta
  S(11, 22.35, 23.6),   // correndo pela estrada, pro fim da cidade
  S(12, 23.6, 25.1),    // PÁ: bate a cara no céu
  S(13, 25.1, 26.95),   // o céu era de pano (aperta, belisca)
  S(14, 26.95, 27.9),   // rasga
  S(15, 27.9, 31.95),   // o estúdio: telas e o prefeito de costas, que vira
  S(16, 31.95, 34.4),   // o Davi se vê no telão (ao vivo)
  S(17, 34.4, 37.55),   // a votação no telão: a Mãe na frente
  S(18, 37.55, 39.45),  // o prefeito tenta agarrar; o Davi escapa por baixo
  S(19, 39.45, 43.65),  // o microfone: as maldades no telão
  S(20, 43.65, 45.7),   // todos os votos pro prefeito
  S(21, 45.7, 48.0),    // o prefeito entra na van
  S(22, 48.0, 50.2),    // a Mãe de volta, sem entender; o abraço
  S(23, 50.2, 53.3),    // a praça: ele cai de novo, o céu ri, ele sorri
  S(24, 53.3, 60.01),   // famoso: tchau pro céu (Comenta FAMOSO)
];
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const sm = (x: number) => { const u = clamp01(x); return u * u * u * (u * (6 * u - 15) + 10); };
const eo = (x: number) => 1 - (1 - clamp01(x)) ** 3;
const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
const back = (x: number) => { const u = clamp01(x), c1 = 1.9, c3 = c1 + 1; return 1 + c3 * (u - 1) ** 3 + c1 * (u - 1) ** 2; };
const hash = (i: number) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

// ------------------------------------------------------------------ lugares
const WX = -170;                 // o céu de pano (parede em x = WX, de frente pro leste)
const ZR = 40.5;                 // onde o Davi corre e rasga (estrada z = 40)
const ST = { x0: -187, x1: WX, z0: 31, z1: 49, h: 6.0 };   // o estúdio atrás do céu
const SCREEN_X = ST.x0 + 0.12;
const BIG = { z: 40, y: 3.35, w: 4.6, h: 2.6 };
const DESK = { x: -181.8, z: 40.2, w: 0.8, d: 3.2, h: 0.9 };
const YAW13 = -0.9;
const CHAIR = V(-180.85, 0, 40.2);
const SEAT = 0.22;   // sentado, o boneco desce isso (o pé encosta no chão) e o assento é baixo
const MIC = V(-181.75, DESK.h, 41.25);
const TRIPOD = V(-183.4, 0, 44.0);
const VAN_X = -43.2;             // pista oeste da rua do bairro (x = -40)
const CIDA_Z = -20.5, CASA_Z = -3;   // portõezinhos (cerca em x = -48,3)
const LIXO = V(4.3, 0, 13.4);    // a lixeira da cesta (na praça)
const DAVI_SC = 0.78;

// ------------------------------------------------------------------ a van preta (oca: dá pra entrar; porta de correr no lado esquerdo)
const VAN = { L: 5.2, W: 2.1, H: 2.2, Y: 0.75 };
const vanPreta = () => {
  const g = new THREE.Group(); g.name = "van preta";
  const cor = "#34364e", dentro = toon("#5a4d7a"), c = toon(cor);
  const { L, W, H, Y } = VAN, cab = 1.35, xb = L / 2 - cab;   // a cabine vai de xb até L/2
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, p: THREE.Vector3, nome = "van preta") => { const x = mesh(geo, m, p); x.name = nome; g.add(x); return x; };
  add(box(L, 0.1, W), toon("#3a3550"), V(0, Y - 0.05, 0));                         // assoalho
  add(box(L, 0.12, W), c, V(0, Y + H + 0.06, 0));                                   // teto
  add(box(0.1, H, W), c, V(-L / 2 + 0.05, Y + H / 2, 0));                           // traseira
  add(box(cab, H * 0.62, W), c, V(xb + cab / 2, Y + H * 0.31, 0));                  // cabine (baixo)
  add(box(cab * 0.55, H * 0.38, W), c, V(xb + cab * 0.275, Y + H * 0.81, 0));       // cabine (em cima, atrás do para-brisa)
  add(box(L, 0.42, W), c, V(0, 0.55, 0));                                           // saia de baixo (cobre as rodas por dentro)
  add(box(xb + L / 2, H, 0.08), c, V((xb - L / 2) / 2, Y + H / 2, W / 2 - 0.04));   // lado direito (rua)
  // lado esquerdo (calçada) com o vão da porta de x = -0,4 a 0,9
  add(box(-0.4 + L / 2, H, 0.08), c, V((-0.4 - L / 2) / 2, Y + H / 2, -W / 2 + 0.04));
  add(box(xb - 0.9, H, 0.08), c, V((0.9 + xb) / 2, Y + H / 2, -W / 2 + 0.04));
  add(box(1.3, 0.25, 0.08), c, V(0.25, Y + H - 0.125, -W / 2 + 0.04));
  // por dentro: roxo (nunca preto)
  for (const s of [-1, 1]) add(new THREE.PlaneGeometry(xb + L / 2 - 0.1, H - 0.05), dentro, V((xb - L / 2) / 2, Y + H / 2, s * (W / 2 - 0.09)), "van por dentro").rotation.y = s > 0 ? Math.PI : 0;
  add(new THREE.PlaneGeometry(W - 0.2, H - 0.05), dentro, V(xb - 0.02, Y + H / 2, 0), "van por dentro").rotation.y = -Math.PI / 2;
  // vidros escuros, para-brisa, faróis
  const vid = new THREE.MeshBasicMaterial({ color: "#4f5a78" });
  for (const s of [-1, 1]) add(new THREE.PlaneGeometry(cab * 0.8, H * 0.32), vid, V(xb + cab * 0.5, Y + H * 0.8, s * (W / 2 + 0.01)), "vidro").rotation.y = s > 0 ? 0 : Math.PI;
  { const ws = add(new THREE.PlaneGeometry(W * 0.85, H * 0.36), vid, V(xb + cab * 0.56, Y + H * 0.8, 0), "vidro"); ws.rotation.set(0, Math.PI / 2, 0.35); }
  for (const s of [-1, 1]) add(new THREE.SphereGeometry(0.12, 10, 8), new THREE.MeshBasicMaterial({ color: "#fff3c8" }), V(L / 2 + 0.01, Y + 0.25, s * 0.7), "farol");
  for (const s of [-1, 1]) add(box(0.06, 0.14, 0.3), new THREE.MeshBasicMaterial({ color: "#e2453c" }), V(-L / 2 - 0.01, Y + 0.45, s * 0.75), "lanterna");
  for (const [x, z] of [[-1.7, -0.92], [-1.7, 0.92], [1.75, -0.92], [1.75, 0.92]]) { const w = add(new THREE.CylinderGeometry(0.36, 0.36, 0.26, 16), toon("#22202c"), V(x, 0.36, z), "roda"); w.rotation.x = Math.PI / 2; }
  // degrau na frente da porta
  add(box(1.1, 0.06, 0.32), toon("#8a909b"), V(0.25, 0.38, -W / 2 - 0.16), "degrau");
  // a porta de correr (fica do lado de fora, desliza pra trás)
  const porta = mesh(box(1.32, H - 0.27, 0.06), c, V(0.25, Y + (H - 0.27) / 2, -W / 2 - 0.03)); porta.name = "porta da van"; g.add(porta);
  const pv = mesh(new THREE.PlaneGeometry(0.9, 0.5), vid, V(0, 0.55, -0.035), { cast: false }); pv.rotation.y = Math.PI; porta.add(pv);
  g.userData.porta = porta;
  return g;
};

// ------------------------------------------------------------------ retratos pintados (telas do estúdio)
const PORTRAIT_CACHE = new Map<string, HTMLCanvasElement>();
type Retrato = { skin: string; hair: string; shirt: string; face: Face; hat?: "top" | "police" | "bun" | "long" | "hair" | "spiky"; hatCol?: string; mustache?: boolean; glasses?: boolean };
const RET: Record<string, Retrato> = {
  davi: { skin: "#e9b98e", hair: "#3a2418", shirt: "#2f9a8a", face: "grin", hat: "hair" },
  daviCai: { skin: "#e9b98e", hair: "#3a2418", shirt: "#2f9a8a", face: "shock", hat: "hair" },
  mae: { skin: "#c99067", hair: "#3a2418", shirt: "#e27aa0", face: "smile", hat: "long" },
  maeTriste: { skin: "#c99067", hair: "#3a2418", shirt: "#e27aa0", face: "sad", hat: "long" },
  cida: { skin: "#f1c7a0", hair: "#c8c8d0", shirt: "#8a5aa8", face: "yuck", hat: "bun", glasses: true },
  ze: { skin: "#8a5a3c", hair: "#1d1612", shirt: "#3f6fb5", face: "proud", hat: "police", hatCol: "#2f3a5a", mustache: true },
  rosa: { skin: "#f1c7a0", hair: "#c4622f", shirt: "#f4a99a", face: "smile", hat: "long" },
  bento: { skin: "#e9b98e", hair: "#5a5a62", shirt: "#2f3a5a", face: "proud", hat: "top", hatCol: "#1d1a22", mustache: true },
  bentoMau: { skin: "#e9b98e", hair: "#5a5a62", shirt: "#2f3a5a", face: "grin", hat: "top", hatCol: "#1d1a22", mustache: true },
  bentoChoque: { skin: "#e9b98e", hair: "#5a5a62", shirt: "#2f3a5a", face: "shock", hat: "top", hatCol: "#1d1a22", mustache: true },
};
/** desenha um retrato (cabeça + ombros) com o rosto de verdade dos bonecos, num quadrado de lado s */
const retrato = (g: CanvasRenderingContext2D, r: Retrato, cx: number, cy: number, s: number) => {
  const R = s * 0.28;
  g.fillStyle = r.shirt; g.beginPath(); g.ellipse(cx, cy + s * 0.5, s * 0.36, s * 0.3, 0, Math.PI, 0); g.fill();
  if (r.hat === "long") { g.fillStyle = r.hair; g.beginPath(); g.ellipse(cx, cy + R * 0.35, R * 1.18, R * 1.35, 0, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = r.skin; g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.fill();
  const key = `${r.face}|${r.mustache ? 1 : 0}`;
  let fc = PORTRAIT_CACHE.get(key);
  if (!fc) { fc = faceTex(r.face, !!r.mustache, 0).image as HTMLCanvasElement; PORTRAIT_CACHE.set(key, fc); }
  g.drawImage(fc, cx - R * 0.9, cy - R * 0.92, R * 1.8, R * 1.8);
  if (r.glasses) { g.strokeStyle = "#2a2230"; g.lineWidth = R * 0.07; for (const d of [-1, 1]) { g.beginPath(); g.arc(cx + d * R * 0.3, cy - R * 0.03, R * 0.22, 0, Math.PI * 2); g.stroke(); } }
  g.fillStyle = r.hair;
  if (r.hat !== "police" && r.hat !== "top") { g.beginPath(); g.arc(cx, cy - R * 0.08, R * 1.04, Math.PI * 1.08, Math.PI * 1.92); g.fill(); }
  if (r.hat === "bun") { g.beginPath(); g.arc(cx, cy - R * 1.12, R * 0.38, 0, Math.PI * 2); g.fill(); }
  if (r.hat === "top") { g.fillStyle = r.hatCol!; g.fillRect(cx - R * 0.72, cy - R * 2.0, R * 1.44, R * 1.25); g.fillRect(cx - R * 1.1, cy - R * 0.82, R * 2.2, R * 0.2); g.fillStyle = "#e2453c"; g.fillRect(cx - R * 0.72, cy - R * 1.0, R * 1.44, R * 0.18); }
  if (r.hat === "police") { g.fillStyle = r.hatCol!; g.beginPath(); g.ellipse(cx, cy - R * 0.72, R * 1.08, R * 0.42, 0, Math.PI, 0); g.fill(); g.fillRect(cx - R * 1.0, cy - R * 0.76, R * 2.0, R * 0.22); g.fillStyle = "#ffd23a"; g.beginPath(); g.arc(cx, cy - R * 0.95, R * 0.13, 0, Math.PI * 2); g.fill(); }
};
/** fundo de tela: degradê + linhas de varredura */
const telaFundo = (g: CanvasRenderingContext2D, w: number, h: number, a: string, b: string) => {
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, a); gr.addColorStop(1, b); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = "rgba(255,255,255,0.05)"; for (let y = 0; y < h; y += 6) g.fillRect(0, y, w, 2);
};
const ponto = (g: CanvasRenderingContext2D, x: number, y: number, r: number, on: boolean) => { g.fillStyle = on ? "#ff3b3b" : "#6a2a3a"; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); };
// as 8 telas pequenas (fixas): a vida do Davi vista pelo programa
const SMALL_DRAW: ((g: CanvasRenderingContext2D) => void)[] = [
  (g) => { telaFundo(g, 256, 144, "#5fb6e8", "#c4dcf2"); retrato(g, RET.davi, 128, 66, 150); },
  (g) => { telaFundo(g, 256, 144, "#7fbf5a", "#cfc6b8"); g.fillStyle = "#e9dcc0"; g.beginPath(); g.ellipse(128, 104, 70, 20, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = "#5fb6e8"; g.beginPath(); g.ellipse(128, 100, 58, 14, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = "#e9dcc0"; g.fillRect(120, 50, 16, 50); g.fillStyle = "#7fc8f0"; g.beginPath(); g.arc(128, 46, 12, 0, Math.PI * 2); g.fill(); },
  (g) => { telaFundo(g, 256, 144, "#a9d3f0", "#e8f2fa"); g.fillStyle = "#f6c2d4"; g.fillRect(70, 60, 116, 70); g.fillStyle = "#d0643c"; g.beginPath(); g.moveTo(60, 62); g.lineTo(128, 18); g.lineTo(196, 62); g.fill(); g.fillStyle = "#5a3424"; g.fillRect(116, 92, 26, 38); g.fillStyle = "#cfe6f2"; g.fillRect(82, 76, 24, 20); g.fillRect(152, 76, 24, 20); },
  (g) => { telaFundo(g, 256, 144, "#c4dcf2", "#dfe9f2"); g.fillStyle = "#8e8a96"; g.fillRect(0, 112, 256, 32); g.fillStyle = "#34364e"; g.fillRect(52, 50, 150, 64); g.fillRect(170, 66, 42, 48); g.fillStyle = "#4f5a78"; g.fillRect(176, 72, 28, 20); g.fillStyle = "#22202c"; for (const x of [84, 180]) { g.beginPath(); g.arc(x, 116, 16, 0, Math.PI * 2); g.fill(); } },
  (g) => { telaFundo(g, 256, 144, "#c9b3e6", "#efe6fb"); retrato(g, RET.cida, 128, 66, 150); },
  (g) => { telaFundo(g, 256, 144, "#ffd23a", "#fbe08a"); retrato(g, RET.daviCai, 128, 66, 150); },
  (g) => { telaFundo(g, 256, 144, "#3f86d8", "#c4dcf2"); for (let k = 0; k < 9; k++) { g.fillStyle = ["#c9b3e6", "#a8e0c8", "#f7e3b5", "#f4a99a", "#a9d3f0"][k % 5]; const h = 30 + hash(k) * 60; g.fillRect(8 + k * 27, 144 - h, 24, h); } },
  (g) => { const c = ["#fbfaf6", "#ffd23a", "#5fd8e8", "#4fd06a", "#e85fd8", "#e2453c", "#3f6fb5"]; c.forEach((x, k) => { g.fillStyle = x; g.fillRect(k * 37, 0, 37, 104); }); g.fillStyle = "#2a2440"; g.fillRect(0, 104, 256, 40); },
];

// ------------------------------------------------------------------ o céu de pano (shader: pintura do céu + morros + estrada; amassa e rasga)
const NOISE = /* glsl */ `
float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++){ s += a*vn(p); p *= 2.03; a *= 0.5; } return s; }`;
const skyWallMat = new THREE.ShaderMaterial({
  side: THREE.DoubleSide, fog: false,
  uniforms: {
    top: { value: new THREE.Color("#3f86d8") }, hor: { value: new THREE.Color("#c4dcf2") }, eye: { value: V(-150, 1.25, ZR) },
    bump: { value: new THREE.Vector4(1.15, ZR, 0, 0.6) },      // y, z, quanto (m, + = pra dentro), raio
    rip: { value: new THREE.Vector2(99, 0) },                 // tempo desde o PÁ, força
    hand: { value: new THREE.Vector4(1.0, ZR, 0, 0.18) },      // y, z, quanto, raio (a mão apertando/puxando)
    tear: { value: new THREE.Vector4(ZR, 2.3, 2.3, 0) },       // z, y de cima, y de baixo, meia-largura
  },
  vertexShader: /* glsl */ `
    uniform vec4 bump; uniform vec2 rip; uniform vec4 hand; varying vec3 vW;
    void main(){
      vec4 w = modelMatrix * vec4(position, 1.0);
      vec2 d = vec2(w.y - bump.x, w.z - bump.y); float r = length(d);
      float k = bump.z * exp(-r*r/(bump.w*bump.w));
      k += rip.y * sin(r*7.0 - rip.x*16.0) * exp(-rip.x*2.2) * exp(-r*0.6) * step(0.0, rip.x) * step(r, rip.x*16.0 + 0.5);
      vec2 dh = vec2(w.y - hand.x, w.z - hand.y); k += hand.z * exp(-dot(dh, dh)/(hand.w*hand.w));
      w.x -= k; vW = w.xyz;
      gl_Position = projectionMatrix * viewMatrix * w;
    }`,
  fragmentShader: /* glsl */ `
    uniform vec3 top; uniform vec3 hor; uniform vec3 eye; uniform vec4 tear; varying vec3 vW;
    ${NOISE}
    vec3 L(vec3 c){ return pow(c, vec3(2.2)); }
    void main(){
      float y = vW.y, z = vW.z;
      // o rasgo: some o pano (borda clara do avesso + contorno escuro)
      float edge = 9.0;
      if (tear.w > 0.001 && y < tear.y + 0.05) {
        float hw = tear.w * sqrt(clamp((tear.y - y) / 0.55, 0.0, 1.0)) * sqrt(clamp((y - tear.z) / 0.35, 0.0, 1.0));
        hw += (0.035*sin(y*37.0) + 0.025*sin(y*71.0 + 1.3)) * step(0.02, hw);
        float dz = abs(z - tear.x) - hw;
        if (dz < 0.0 && hw > 0.0) discard;
        edge = dz;
      }
      vec3 col;
      if (!gl_FrontFacing) {
        // o avesso (dentro do estúdio): lona roxa acinzentada com costuras
        col = L(vec3(0.36, 0.34, 0.52)) * (0.92 + 0.08*vn(vec2(z*0.6, y*0.6)));
        col = mix(col, L(vec3(0.48, 0.46, 0.66)), smoothstep(0.03, 0.0, abs(fract((z + 1.0)/4.0) - 0.5) - 0.47));
      } else {
        vec3 dir = normalize(vW - eye);
        float u = clamp(dir.y * 1.6, 0.0, 1.0);
        col = mix(hor, top, pow(u, 0.7));
        // nuvens pintadas
        float c = fbm(vec2(z*0.035, y*0.07) + vec2(3.1, 1.7));
        float cm = smoothstep(0.58, 0.68, c) * smoothstep(6.0, 14.0, y);
        col = mix(col, L(vec3(1.0, 0.99, 0.97)), cm * 0.95);
        col = mix(col, L(vec3(0.86, 0.9, 0.97)), cm * smoothstep(0.7, 0.58, c) * 0.4);
        // morros pintados (dois planos) acima do horizonte
        float hz = 1.25;
        float h1 = hz + 2.2 + 1.3*sin(z*0.09) + 0.8*sin(z*0.23 + 1.0);
        float h2 = hz + 1.0 + 0.7*sin(z*0.13 + 2.0) + 0.5*sin(z*0.31);
        if (y < h1) col = mix(col, L(vec3(0.62, 0.8, 0.55)), 0.85);
        if (y < h2) col = L(vec3(0.5, 0.74, 0.41));
        // abaixo do horizonte: o campo e a estrada continuando (pintada!)
        if (y < hz) {
          col = mix(vec3(0.53, 0.76, 0.38), L(vec3(0.62, 0.8, 0.52)), y / hz);
          float hw = 5.0 * (1.0 - y / hz);
          if (abs(z - 40.0) < hw) {
            col = L(vec3(0.56, 0.54, 0.59));
            if (abs(z - 40.0) < hw * 0.04 && fract(y * 3.0 / hz) < 0.5) col = L(vec3(0.98, 0.96, 0.9));
          }
        }
        // costuras do pano a cada 10 m (só de perto)
        float sz = abs(fract((z + 5.0)/10.0) - 0.5) * 10.0;
        col = mix(col, col * 0.86, smoothstep(0.03, 0.0, abs(sz - 5.0) - 0.01) * step(0.5, fract(y * 4.0)));
      }
      // borda do rasgo
      col = mix(vec3(0.93, 0.95, 0.98), col, smoothstep(0.03, 0.06, edge));
      col = mix(vec3(0.14, 0.09, 0.15), col, smoothstep(0.0, 0.018, edge));
      gl_FragColor = vec4(col, 1.0);
      #include <colorspace_fragment>
    }`,
});

// ------------------------------------------------------------------ texturas de efeito
const puffTex = canvasTex(128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 4, 64, 64, 60); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.6, "rgba(255,255,255,0.7)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.beginPath(); g.arc(64, 64, 60, 0, Math.PI * 2); g.fill();
});
const starTex = canvasTex(128, 128, (g) => {
  g.fillStyle = "#ffd23a"; g.strokeStyle = "#241726"; g.lineWidth = 7; g.beginPath();
  for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k / 10) * Math.PI * 2, r = k % 2 ? 22 : 54; g.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); }
  g.closePath(); g.fill(); g.stroke();
});
const sprite = (tex: THREE.Texture, size: number) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false })); s.scale.setScalar(size); s.layers.set(NOINK); return s; };

// ------------------------------------------------------------------ o mundo
export class ProgramaWorld {
  c = new Cidade();
  root: THREE.Group;
  sun: THREE.DirectionalLight;
  davi: Char; mae: Char; cida: Char; bento: Char; ze: Char;
  figs: Char[] = [];
  van = vanPreta();
  wall: THREE.Mesh;
  studio = new THREE.Group();
  big: THREE.Mesh; bigMat: THREE.MeshBasicMaterial;
  bigCanvas: HTMLCanvasElement; bigTex: THREE.CanvasTexture;
  smalls: THREE.Mesh[] = [];
  liveRT = new THREE.WebGLRenderTarget(512, 288, { type: THREE.HalfFloatType });
  liveCam = new THREE.PerspectiveCamera(15, 512 / 288, 0.05, 600);
  liveOn = false;
  chair = new THREE.Group();
  mic = new THREE.Group(); micStand = new THREE.Group();
  tvcam = new THREE.Group();
  bags: THREE.Group[] = [suitcase("#8a5a33"), suitcase("#c4622f"), suitcase("#5a3a2a")];   // Cida, Mãe, Bento
  paper: THREE.Mesh; lixo = trashBin(); pebble: THREE.Mesh;
  stars: THREE.Sprite[] = []; puffs: THREE.Sprite[] = [];
  rays: THREE.Mesh;
  recLamp: THREE.Mesh;

  constructor() {
    const C = this.c; this.root = C.root; this.sun = C.sun;
    const R = this.root;
    // ---- gente
    this.davi = new Char({ shirt: "#2f9a8a", pants: "#3f4f7a", skin: "#e9b98e", hat: "hair", hair: "#3a2418", scale: DAVI_SC });
    this.mae = new Char(pessoa("mae").look); this.cida = new Char(pessoa("cida").look); this.bento = new Char(pessoa("bento").look); this.ze = new Char(pessoa("ze").look);
    for (let i = 0; i < 7; i++) this.figs.push(new Char(figurante(i + 21, i >= 5)));
    for (const ch of [this.davi, this.mae, this.cida, this.bento, this.ze, ...this.figs]) R.add(ch.root);
    // ---- a van
    R.add(this.van);
    // ---- a cesta da praça
    this.lixo.position.copy(LIXO); R.add(this.lixo);
    this.paper = mesh(new THREE.IcosahedronGeometry(0.06, 1), toon("#fbfaf6"), V(0, -10, 0)); this.paper.name = "bolinha de papel"; R.add(this.paper);
    this.pebble = mesh(new THREE.DodecahedronGeometry(0.05, 0), toon("#9a9088"), V(0, -10, 0)); this.pebble.name = "pedrinha"; R.add(this.pebble);
    // ---- o céu de pano
    const geo = new THREE.PlaneGeometry(300, 150, 300, 150); geo.rotateY(Math.PI / 2); geo.translate(0, 75, 0);
    this.wall = new THREE.Mesh(geo, skyWallMat); this.wall.position.set(WX, 0, ZR); this.wall.name = "céu de pano";
    this.wall.layers.set(NOINK); this.wall.frustumCulled = false; this.wall.castShadow = false; this.wall.receiveShadow = false;
    R.add(this.wall);
    // ---- o estúdio
    const P = this.studio; P.name = "estúdio"; R.add(P);
    const parC = "#4d4580";
    { const f = mesh(new THREE.PlaneGeometry(ST.x1 - ST.x0, ST.z1 - ST.z0).rotateX(-Math.PI / 2), toon("#5d5590"), V((ST.x0 + ST.x1) / 2, 0.025, (ST.z0 + ST.z1) / 2), { cast: false }); f.name = "piso"; P.add(f); }
    parede(P, "x", ST.z0, ST.x0, ST.x1, ST.h, parC); parede(P, "x", ST.z1, ST.x0, ST.x1, ST.h, parC); parede(P, "z", ST.x0, ST.z0, ST.z1, ST.h, "#3e3870");
    { const t = mesh(box(ST.x1 - ST.x0 + 0.3, 0.16, ST.z1 - ST.z0 + 0.3), toon("#6a62a0"), V((ST.x0 + ST.x1) / 2, ST.h + 0.08, (ST.z0 + ST.z1) / 2), { cast: false }); t.name = "teto"; P.add(t); }
    // treliça no teto com refletores
    for (const z of [35, 45]) { const tr = mesh(box(ST.x1 - ST.x0 - 1, 0.18, 0.18), toon("#8a909b"), V((ST.x0 + ST.x1) / 2, ST.h - 0.5, z), { cast: false }); tr.name = "treliça"; P.add(tr);
      for (let x = ST.x0 + 2.5; x < ST.x1 - 1; x += 3.2) { const sp = mesh(new THREE.CylinderGeometry(0.16, 0.24, 0.4, 12), toon("#2a2730"), V(x, ST.h - 0.8, z), { cast: false }); sp.name = "refletor"; P.add(sp);
        const l = mesh(new THREE.CircleGeometry(0.2, 12).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.5, 1.2) }), V(x, ST.h - 1.01, z), { cast: false, noink: true }); P.add(l); } }
    // as telas (parede oeste)
    this.bigCanvas = document.createElement("canvas"); this.bigCanvas.width = 512; this.bigCanvas.height = 288;
    this.bigTex = new THREE.CanvasTexture(this.bigCanvas); this.bigTex.colorSpace = THREE.SRGBColorSpace;
    this.bigMat = new THREE.MeshBasicMaterial({ map: this.bigTex, color: new THREE.Color(1.15, 1.15, 1.15), toneMapped: true });
    const moldura = (w: number, h: number, y: number, z: number) => { const m = mesh(box(0.12, h + 0.16, w + 0.16), toon("#1f1c30"), V(ST.x0 + 0.06, y, z), { cast: false }); m.name = "tela"; P.add(m); };
    moldura(BIG.w, BIG.h, BIG.y, BIG.z);
    this.big = mesh(new THREE.PlaneGeometry(BIG.w, BIG.h), this.bigMat, V(SCREEN_X + 0.01, BIG.y, BIG.z), { cast: false, recv: false, noink: true }); this.big.rotation.y = Math.PI / 2; this.big.name = "telão"; P.add(this.big);
    const smallPos: [number, number, number, number][] = [[34.75, 4.0, 2.1, 1.2], [34.75, 2.55, 2.1, 1.2], [45.25, 4.0, 2.1, 1.2], [45.25, 2.55, 2.1, 1.2], [35.4, 1.15, 2.3, 1.1], [38.05, 1.15, 2.3, 1.1], [41.95, 1.15, 2.3, 1.1], [44.6, 1.15, 2.3, 1.1]];
    smallPos.forEach(([z, y, w, h], i) => {
      moldura(w, h, y, z);
      const tex = canvasTex(256, 144, SMALL_DRAW[i]);
      const s = mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(1.1, 1.1, 1.1) }), V(SCREEN_X + 0.01, y, z), { cast: false, recv: false, noink: true });
      s.rotation.y = Math.PI / 2; s.name = "tela"; P.add(s); this.smalls.push(s);
    });
    // a lâmpada vermelha de "no ar" em cima do telão
    this.recLamp = mesh(new THREE.SphereGeometry(0.16, 14, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.8, 0.25, 0.25) }), V(ST.x0 + 0.2, BIG.y + BIG.h / 2 + 0.45, BIG.z), { cast: false, noink: true }); P.add(this.recLamp);
    // a mesa (console) com botões
    { const d = new THREE.Group(); d.name = "mesa do prefeito";
      d.add(mesh(box(DESK.w, DESK.h, DESK.d), toon("#544e86"), V(0, DESK.h / 2, 0)));
      const tampo = mesh(box(DESK.w + 0.1, 0.06, DESK.d + 0.1), toon("#5a5480"), V(0, DESK.h + 0.03, 0)); d.add(tampo);
      for (let k = 0; k < 14; k++) d.add(mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 8), new THREE.MeshBasicMaterial({ color: ["#ff5b5b", "#5fd8e8", "#ffd23a", "#4fd06a"][k % 4] }), V(0.18 - (k % 2) * 0.14, DESK.h + 0.075, -1.3 + k * 0.17), { cast: false, noink: true }));
      for (let k = 0; k < 6; k++) d.add(mesh(box(0.05, 0.03, 0.16), toon("#c8c8d8"), V(-0.15, DESK.h + 0.075, -1.4 + k * 0.2)));
      d.position.set(DESK.x, 0, DESK.z); P.add(d); }
    // a cadeira do prefeito (gira)
    { const ch = this.chair; ch.name = "cadeira do prefeito";
      ch.add(mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.2, 8), toon("#8a909b"), V(0, 0.1, 0)));
      for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; const p = mesh(box(0.34, 0.04, 0.05), toon("#2a2730"), V(Math.cos(a) * 0.17, 0.04, Math.sin(a) * 0.17)); p.rotation.y = -a; ch.add(p); }
      ch.add(mesh(box(0.56, 0.1, 0.4), toon("#e2453c"), V(0, 0.47 - SEAT, -0.1)));
      ch.add(mesh(box(0.56, 0.7, 0.1), toon("#c8352c"), V(0, 0.85 - SEAT, -0.36)));
      ch.position.copy(CHAIR); P.add(ch); }
    // o microfone (pedestal na mesa; o microfone sai na mão)
    { const st = this.micStand; st.name = "pedestal do microfone";
      st.add(mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.03, 12), toon("#2a2730"), V(0, 0.015, 0)), mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.3, 6), toon("#8a909b"), V(0, 0.16, 0)));
      st.position.copy(MIC); P.add(st);
      const m = this.mic; m.name = "microfone";
      m.add(mesh(new THREE.CylinderGeometry(0.022, 0.016, 0.17, 10), toon("#2a2730"), V(0, 0, 0)));
      const cab = mesh(new THREE.SphereGeometry(0.042, 12, 10), toon("#b8bcc8"), V(0, 0.1, 0)); m.add(cab);
      R.add(m); }
    // a câmera de TV no tripé
    { const cm = this.tvcam; cm.name = "câmera de TV";
      for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI * 2 + 0.4; const l = mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.3, 6), toon("#2a2730"), V(Math.cos(a) * 0.22, 0.62, Math.sin(a) * 0.22)); l.rotation.set(Math.sin(a) * 0.32, 0, -Math.cos(a) * 0.32); cm.add(l); }
      const head = new THREE.Group(); head.name = "câmera de TV"; head.position.y = 1.3;
      head.add(mesh(box(0.55, 0.36, 0.32), toon("#3a3a4a"), V(0, 0, 0)), mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.3, 14).rotateZ(Math.PI / 2), toon("#2a2730"), V(0.42, 0, 0)));
      head.add(mesh(new THREE.CircleGeometry(0.11, 14).rotateY(Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#5f7ab8" }), V(0.575, 0, 0), { cast: false, noink: true }));
      head.add(mesh(new THREE.SphereGeometry(0.035, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.8, 0.2, 0.2) }), V(0.1, 0.22, 0), { cast: false, noink: true }));
      cm.add(head); cm.userData.head = head; cm.position.copy(TRIPOD); P.add(cm); }
    // refletores de pé perto do pano
    for (const z of [33.2, 47.8]) { const g = new THREE.Group(); g.name = "refletor de pé";
      g.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.2, 6), toon("#2a2730"), V(0, 1.1, 0)), mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.03, 12), toon("#2a2730"), V(0, 0.015, 0)));
      const sp = mesh(new THREE.CylinderGeometry(0.2, 0.28, 0.45, 14), toon("#3a3a4a"), V(0, 2.3, 0)); sp.rotation.z = Math.PI / 2 - 0.3; g.add(sp);
      g.position.set(-172.6, 0, z); g.rotation.y = z < 40 ? 0.9 : -0.9; P.add(g); }
    // a mala de cada um
    for (const b of this.bags) { b.visible = false; R.add(b); }
    // estrelinhas (tontura) e poeira
    for (let i = 0; i < 5; i++) { const s = sprite(starTex, 0.12); s.visible = false; this.stars.push(s); R.add(s); }
    for (let i = 0; i < 8; i++) { const s = sprite(puffTex, 0.4); s.visible = false; this.puffs.push(s); R.add(s); }
    // capa: raios laranja
    const raysTex = canvasTex(512, 512, (g) => {
      const gr2 = g.createRadialGradient(256, 300, 20, 256, 300, 380); gr2.addColorStop(0, "#ffb347"); gr2.addColorStop(1, "#ff6a00"); g.fillStyle = gr2; g.fillRect(0, 0, 512, 512);
      g.fillStyle = "rgba(255,230,150,.28)";
      for (let k = 0; k < 18; k++) { const a = (k / 18) * Math.PI * 2; g.beginPath(); g.moveTo(256, 300); g.lineTo(256 + Math.cos(a) * 800, 300 + Math.sin(a) * 800); g.lineTo(256 + Math.cos(a + 0.12) * 800, 300 + Math.sin(a + 0.12) * 800); g.closePath(); g.fill(); }
    });
    this.rays = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: raysTex, fog: false }));
    this.rays.layers.set(NOINK); this.rays.visible = false; R.add(this.rays);
    this.liveRT.texture.colorSpace = THREE.LinearSRGBColorSpace;
  }

  /** o telão: "live" (a câmera de TV), "votos" (mãe na frente / prefeito disparando) ou "maldades" */
  drawBig(t: number) {
    const g = this.bigCanvas.getContext("2d")!, W = 512, H = 288;
    const blink = Math.floor(t * 2) % 2 === 0;
    if (t >= T.votava - 0.5 && t < T.pegou + 0.3 || t >= T.votos - 0.6) {
      // a votação: retratos e barras (sem texto)
      telaFundo(g, W, H, "#2a2f7a", "#151a48");
      const bentoIn = t >= T.votos - 0.6, ub = sm((t - T.votos) / 1.0);
      const cand: [Retrato, number, string][] = [
        [t > T.saia ? RET.maeTriste : RET.mae, lerp(lerp(0.25, 0.82, sm((t - T.votava + 0.3) / 1.4)), 0.12, ub), "#ff5b8a"],
        [RET.ze, lerp(lerp(0.2, 0.34, sm((t - T.votava) / 1.4)), 0.05, ub), "#5fb6e8"],
        [RET.rosa, lerp(lerp(0.15, 0.27, sm((t - T.votava) / 1.4)), 0.04, ub), "#4fd06a"],
      ];
      if (bentoIn) cand.push([ub > 0.5 ? RET.bentoChoque : RET.bento, lerp(0.02, 1.0, ub), "#ffd23a"]);
      const n = cand.length, cw = W / n;
      cand.forEach(([r, v, col], k) => {
        const cx = cw * (k + 0.5), base = H - 16, top = 112, bh = (base - top) * clamp01(v);
        g.fillStyle = "rgba(255,255,255,0.08)"; g.fillRect(cx - 34, top, 68, base - top);
        g.fillStyle = col; g.fillRect(cx - 34, base - bh, 68, bh);
        g.fillStyle = "rgba(255,255,255,0.35)"; g.fillRect(cx - 34, base - bh, 68, 6);
        // a mais votada ganha moldura piscando
        const lider = cand.reduce((a, c, i) => (c[1] > cand[a][1] ? i : a), 0) === k;
        g.fillStyle = lider && blink ? "#ffd23a" : "#3a3f8a"; g.beginPath(); g.arc(cx, 58, 50, 0, Math.PI * 2); g.fill();
        g.fillStyle = "#c4dcf2"; g.beginPath(); g.arc(cx, 58, 44, 0, Math.PI * 2); g.fill();
        g.save(); g.beginPath(); g.arc(cx, 58, 44, 0, Math.PI * 2); g.clip(); retrato(g, r, cx, 52, 104); g.restore();
      });
      ponto(g, 22, 20, 9, blink);
    } else if (t >= T.contou - 0.4 && t < T.votos - 0.6) {
      // as maldades: três "fotos" do prefeito, uma de cada vez
      const k = Math.min(2, Math.floor((t - T.contou + 0.4) / 0.75));
      telaFundo(g, W, H, ["#3f6a3a", "#6a3a3a", "#3a3f6a"][k], "#1d1a30");
      retrato(g, RET.bentoMau, 150, 120, 220);
      if (k === 0) { // o dinheiro da cidade no bolso: saco de moedas
        g.fillStyle = "#c8a24a"; g.beginPath(); g.ellipse(360, 180, 70, 64, 0, 0, Math.PI * 2); g.fill(); g.fillRect(338, 100, 44, 30);
        g.fillStyle = "#7a5a1a"; g.font = "bold 80px sans-serif"; g.textAlign = "center"; g.fillText("$", 360, 208);
        for (let i = 0; i < 5; i++) { g.fillStyle = "#ffd23a"; g.beginPath(); g.ellipse(300 + i * 30, 256, 16, 8, 0, 0, Math.PI * 2); g.fill(); }
      } else if (k === 1) { // multa pra criança: papelzinho e uma criança chorando
        g.fillStyle = "#fbfaf6"; g.save(); g.translate(330, 150); g.rotate(-0.2); g.fillRect(-50, -60, 100, 120); g.fillStyle = "#e2453c"; g.fillRect(-50, -60, 100, 22); g.fillStyle = "#9a9aa8"; for (let i = 0; i < 4; i++) g.fillRect(-36, -24 + i * 20, 72, 7); g.restore();
        retrato(g, { skin: "#f1c7a0", hair: "#c4622f", shirt: "#8a5ad8", face: "sad", hat: "hair" }, 440, 170, 120);
        g.fillStyle = "#5fb6e8"; g.beginPath(); g.arc(428, 186, 6, 0, Math.PI * 2); g.fill();
      } else { // rindo do tombo do Davi
        retrato(g, RET.daviCai, 400, 160, 150);
        g.strokeStyle = "#ffd23a"; g.lineWidth = 8; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(150, 120, 120 + i * 16, -0.6, 0.6); g.stroke(); }
      }
      ponto(g, 22, 20, 9, blink);
    } else {
      // sem sinal especial: o programa (uma vista da cidade)
      g.save(); g.scale(2, 2); SMALL_DRAW[6](g); g.restore(); ponto(g, 22, 20, 9, blink);
    }
    this.bigTex.needsUpdate = true;
  }

  /** o gancho (0-1,6 s) e a capa: o rosto do Davi espiando pelo rasgo do céu, visto de dentro do estúdio */
  gancho(cam: THREE.PerspectiveCamera, scene: THREE.Scene, u: number, capa = false) {
    this.update(29.4 * FPS, cam, scene);
    const D = this.davi;
    [this.bento, this.mae, this.cida, this.ze, ...this.figs].forEach((c) => (c.root.visible = false));
    const base = capa ? V(3000, 0, 0) : V(WX + 0.25, 0, ZR);
    D.root.position.copy(base); D.root.rotation.set(0, -Math.PI / 2, 0); D.root.visible = true;
    const st = sm(u / 0.3), hop = Math.max(0, Math.sin(clamp01(u / 0.35) * Math.PI));
    D.pose({ t: 29.4, face: "shock", blink: 0, nod: -0.04, tilt: 0.06 + Math.sin(u * 9) * 0.05, yaw: Math.sin(u * 5) * 0.12,
      fwdL: 0.9 + 0.5 * st, fwdR: 0.9 + 0.5 * st, elbowL: 1.2 + 0.5 * st, elbowR: 1.2 + 0.5 * st, armL: 0.25 + 0.3 * st, armR: 0.25 + 0.3 * st, hop: hop * 0.04, squash: Math.sin(u * 40) * 0.012 });
    D.root.updateMatrixWorld(true);
    const h = D.head.getWorldPosition(V(0, 0, 0));
    const fw = V(-1, 0, 0);
    const d = capa ? 0.82 : lerp(1.6, 1.4, sm(u));
    cam.position.copy(h).addScaledVector(fw, d).add(V(0, -0.02, capa ? 0 : -0.12)); cam.up.set(0, 1, 0);
    cam.lookAt(h.clone().add(V(0, 0.1, capa ? 0 : -0.05))); cam.fov = 48; cam.near = 0.05; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    if (capa) {
      this.c.sky.visible = false; this.wall.visible = false;
      const f = new THREE.Vector3(); cam.getWorldDirection(f);
      this.rays.visible = true; this.rays.position.copy(cam.position).addScaledVector(f, 6); this.rays.quaternion.copy(cam.quaternion);
      const hgt = 2 * 6 * Math.tan((cam.fov * Math.PI) / 360); this.rays.scale.set(hgt * 0.7, hgt * 1.05, 1);
      this.c.hemi.color.set("#fff4e6"); this.c.hemi.groundColor.set("#a08070"); this.c.hemi.intensity = 1.25;
      scene.fog = null;
    } else { this.c.sky.visible = true; this.rays.visible = false; }
    // luz no rosto: de frente (o brilho das telas), sombra fina
    this.sun.position.copy(h).addScaledVector(V(-0.6, 0.75, 0.3).normalize(), 120); this.sun.target.position.copy(h);
    const sc = this.sun.shadow.camera; sc.left = -1.3; sc.right = 1.3; sc.top = 1.3; sc.bottom = -1.3; sc.near = 50; sc.far = 600; sc.updateProjectionMatrix();
    this.sun.shadow.normalBias = 0.006;
    return h;
  }

  /** pose de tudo no tempo t (s) */
  update(f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = shotAt(f), id = s.id, C = this.c;
    const k = camAt(f);
    cam.position.copy(k.pos); cam.up.set(0, 1, 0); cam.lookAt(k.look); cam.rotateZ(k.roll);
    cam.fov = k.fov; cam.near = 0.05; cam.far = 2500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    cam.layers.enable(NOINK);

    // ---- luz e céu
    const estudio = id >= 15 && id <= 20;
    C.sky.visible = true; this.rays.visible = false;
    C.hemi.color.set(estudio ? "#c8c0ff" : "#dcecff"); C.hemi.groundColor.set(estudio ? "#6a5a8a" : "#b49a78"); C.hemi.intensity = estudio ? 1.15 : 1.05;
    this.sun.color.set(estudio ? "#e8e0ff" : "#fff3e0"); this.sun.intensity = estudio ? 1.6 : 2.3; this.sun.shadow.normalBias = 0.03;
    const focus = k.look.clone();
    const raio = id === 1 ? lerp(60, 14, sm((t - 0.2) / 3.0)) : id === 6 ? 28 : id === 8 ? 22 : id === 11 ? 18 : id === 2 || id === 3 ? 20 : id === 24 ? lerp(14, 30, sm((t - 55) / 4)) : 11;
    C.luz(focus, raio);
    C.ceu(cam, scene, id === 1 ? 160 : 80, id === 1 ? 900 : 480);
    C.carrosEm(t);
    C.carros.forEach((c) => (c.visible = id <= 5 || id >= 23));
    this.wall.visible = id >= 11 && id <= 20;
    this.studio.visible = id >= 12 && id <= 20;

    // ---- todo mundo escondido; cada cena mostra quem precisa
    const all = [this.davi, this.mae, this.cida, this.bento, this.ze, ...this.figs];
    all.forEach((ch) => { ch.root.visible = false; ch.root.position.set(0, -50, 0); ch.root.rotation.set(0, 0, 0); });
    this.bags.forEach((b) => (b.visible = false));
    this.stars.forEach((x) => (x.visible = false)); this.puffs.forEach((x) => (x.visible = false));
    this.paper.visible = false; this.pebble.visible = false;
    this.mic.visible = true; this.liveOn = false;
    const D = this.davi, M = this.mae, B = this.bento;
    const U = skyWallMat.uniforms;
    U.bump.value.set(1.15 * DAVI_SC + 0.05, ZR, 0, 0.6); U.rip.value.set(99, 0); U.hand.value.set(1.0, ZR, 0, 0.18); U.tear.value.set(ZR, 2.3, 2.3, 0);

    // ---- ajudas
    const blink = (i: number) => { const q = (Math.round(t * FPS) + i * 37) % 71; return q === 0 || q === 3 ? 0.5 : q === 1 || q === 2 ? 1 : 0; };
    const place = (ch: Char, p: THREE.Vector3, ry: number) => { ch.root.visible = true; ch.root.position.copy(p); ch.root.rotation.set(0, ry, 0); };
    const sway = (q: number, a = 1) => ({ tilt: Math.sin(t * 2.3 + q) * 0.08 * a, nod: Math.sin(t * 1.9 + q * 2) * 0.06 * a, yaw: Math.sin(t * 1.7 + q * 3) * 0.12 * a });
    const headOf = (ch: Char) => ch.head.getWorldPosition(V(0, 0, 0));
    const yawTo = (from: THREE.Vector3, to: THREE.Vector3) => Math.atan2(to.x - from.x, to.z - from.z);
    const pop = (t0: number, d = 0.3) => (t < t0 ? 0 : back((t - t0) / d));
    /** anda por uma linha de pontos a partir de t0 com velocidade v: posição, rumo, se está andando e a distância */
    const path = (pts: THREE.Vector3[], t0: number, v: number) => {
      let d = Math.max(0, (t - t0) * v); const dist = d;
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1], L = a.distanceTo(b);
        if (d <= L || i === pts.length - 2) { const u = Math.min(1, d / L); return { p: a.clone().lerp(b, u), ry: yawTo(a, b), moving: t > t0 && !(i === pts.length - 2 && u >= 1), dist }; }
        d -= L;
      }
      return { p: pts[pts.length - 1].clone(), ry: 0, moving: false, dist };
    };
    const lookUp = (ch: Char, extra: Parameters<Char["pose"]>[0] = {}) => ch.pose({ t, blink: blink(1), nod: -0.45, face: "worry", ...extra });
    /** sentado no chão depois do tombo (o root desce meia escala) */
    const tombo = (ch: Char, t0: number, after: Face) => {
      const u = (t - t0) / 0.28, sc = ch.root.scale.x;
      if (t < t0) return false;
      const fl = sm(u);
      ch.root.position.y = -0.5 * sc * fl * (1 + 0.08 * Math.sin(clamp01(u) * Math.PI));
      ch.pose({ t, floor: fl, face: t < t0 + 0.35 ? "shock" : after, blink: blink(2), armL: 0.5 + 0.4 * (1 - fl), armR: 0.5 + 0.4 * (1 - fl), fwdL: 0.3 * fl, fwdR: 0.3 * fl, elbowL: 0.5, elbowR: 0.5,
        lean: 0.18 * fl, nod: t > t0 + 0.6 ? -0.4 : -0.1, squash: 0.12 * Math.max(0, 1 - Math.abs(u - 1) * 3) });
      for (let i = 0; i < 4; i++) { const tt = t - t0 - 0.22; if (tt < 0 || tt > 0.7) continue; const p = this.puffs[i]; p.visible = true; const a = i * 1.7; p.position.copy(ch.root.position).add(V(Math.cos(a) * (0.25 + tt * 0.6), 0.08 + tt * 0.25, Math.sin(a) * (0.25 + tt * 0.6))); p.position.y = 0.08 + tt * 0.25; p.scale.setScalar(0.25 + tt * 0.5); p.material.opacity = 0.8 * (1 - tt / 0.7); }
      return true;
    };
    const stars = (ch: Char, t0: number, dur: number) => {
      if (t < t0 || t > t0 + dur) return; const h = headOf(ch), sc = ch.root.scale.x;
      this.stars.forEach((s, i) => { s.visible = true; const a = (t - t0) * 6 + (i / 5) * Math.PI * 2; s.position.copy(h).add(V(Math.cos(a) * 0.3 * sc, 0.32 * sc + Math.sin(a * 2) * 0.03, Math.sin(a) * 0.3 * sc)); s.material.rotation = a; });
    };
    /** mala na mão direita (de pé, pendurada) */
    const mala = (ch: Char, i: number) => { const b = this.bags[i]; b.visible = true; ch.root.updateMatrixWorld(true); ch.hold.getWorldPosition(b.position); b.rotation.set(0, ch.root.rotation.y + Math.PI / 2, 0); };
    const malaPose = { armR: 0.12, fwdR: 0.05, elbowR: 0.08 };
    /** a van: posição (z) e porta (0 fechada .. 1 aberta) */
    const vanAt = (z: number, porta: number) => {
      this.van.visible = true; this.van.position.set(VAN_X, 0, z); this.van.rotation.set(0, Math.PI / 2, 0);
      (this.van.userData.porta as THREE.Mesh).position.x = 0.25 - 1.36 * sm(porta);
    };
    /** chega devagar e para em z1 no tempo t1 (vindo de z0, de trás) */
    const vanChega = (z0: number, z1: number, t0: number, t1: number) => { const u = clamp01((t - t0) / (t1 - t0)); return lerp(z0, z1, 1 - (1 - u) * (1 - u)); };
    /** entrar na van: anda do portão até a porta, sobe o degrau e entra (some lá dentro) */
    const entra = (ch: Char, zPortao: number, vanZ: number, t0: number, v: number, face: Face, bag: number, inicio?: THREE.Vector3[]) => {
      const zp = vanZ - 0.25;
      const pts = [...(inicio ?? [V(-49.6, 0, zPortao), V(-48.3, 0, zPortao)]), V(-45.6, 0, lerp(zPortao, zp, 0.6)), V(-44.95, 0, zp), V(-43.45, 0, zp)];
      const w = path(pts, t0, v), x = w.p.x;
      const y = x > -44.62 ? (x > -44.32 ? VAN.Y : 0.38) : 0;
      place(ch, V(x, y, w.p.z), w.moving ? w.ry : Math.PI / 2);
      ch.pose({ t, walk: w.moving ? w.dist * 1.5 / ch.root.scale.x : undefined, face, blink: blink(3), ...malaPose, nod: x > -45.1 ? 0.35 : 0.12, fwdL: 0.1 });
      mala(ch, bag);
      return w;
    };
    this.van.visible = false;
    this.paper.visible = false;

    // ============================================================ cenas
    if (id <= 5 || id >= 23) {
      // ---------------- a praça (anel de pedra em volta da fonte; câmera olhando pro norte, prefeitura no fundo)
      // gente da praça: figurantes passando
      const walker = (ch: Char, i: number, x0: number, z: number, v: number) => { const x = -16 + ((((x0 + 16 + v * t) % 32) + 32) % 32); place(ch, V(x, 0, z), v > 0 ? Math.PI / 2 : -Math.PI / 2); ch.pose({ t, walk: Math.abs(v * t) * 1.45, face: rostoFigurante(i), blink: blink(i + 4), ...sway(i, 0.4) }); };
      if (id !== 5) { walker(this.figs[0], 1, -9, -5.4, 0.9); walker(this.figs[1], 2, 10, 0.5, -0.85); walker(this.figs[5], 6, -14, -1.9, 1.1); }
      if (id === 1 || id === 2) {
        // o Davi andando no anel da pedra e chutando uma pedrinha (o "faz algo")
        const x = lerp(-3.2, 0.6, clamp01((t - 0.3) / 3.1)), dp = V(x, 0, 12.3);
        const kick = Math.exp(-(((t - T.faz - 0.1) / 0.16) ** 2));
        place(D, dp, id === 2 && t > T.vozes - 0.15 ? lerp(Math.PI / 2, 0.25, sm((t - T.vozes + 0.15) / 0.35)) : Math.PI / 2);
        if (id === 1 || t < T.vozes - 0.15) {
          D.pose({ t, walk: t < 3.3 ? x * 1.85 : undefined, face: "smile", blink: blink(1), stride: 1 - 0.6 * kick, ...sway(1, 0.5) });
          D.legR.root.rotation.x -= 0.9 * kick;
        } else lookUp(D, { face: t > T.ceu - 0.1 ? "shock" : "worry", armL: 0.4, armR: 0.4, elbowL: 0.6, elbowR: 0.6, yaw: Math.sin(t * 3) * 0.25, tilt: 0.1 });
        // a pedrinha rolando
        this.pebble.visible = true; const pu = clamp01((t - T.faz - 0.05) / 1.2);
        this.pebble.position.set(lerp(0.3, 3.6, t < T.faz ? 0 : eo(pu)), 0.05 + 0.25 * Math.sin(Math.min(1, pu * 3) * Math.PI) * (pu < 0.33 ? 1 : 0), 12.45); this.pebble.rotation.set(0, 0, -pu * 20);
        if (t < T.faz) this.pebble.position.x = 0.5;
      } else if (id === 3) {
        // só ele ouve: o Guarda Zé passa apitando, gente andando; o Davi olha de um pro outro
        place(D, V(0.6, 0, 12.3), 0.15 + Math.sin((t - 4.6) * 3) * 0.45);
        D.pose({ t, face: "worry", blink: blink(1), yaw: Math.sin((t - 4.6) * 3.4) * 0.5, armL: 0.45, armR: 0.45, elbowL: 0.9, elbowR: 0.9, fwdL: 0.3, fwdR: 0.3, tilt: 0.12 });
        place(this.ze, V(2.3 - 0.95 * (t - 4.6), 0, 10.95), -Math.PI / 2);
        this.ze.pose({ t, walk: (t - 4.6) * 1.4, face: "proud", blink: blink(5), fwdR: 1.3, elbowR: 2.2, armR: 0.05, nod: -0.05 });
        place(this.figs[2], V(-2.6 + 0.8 * (t - 4.6), 0, 13.9), Math.PI / 2); this.figs[2].pose({ t, walk: (t - 4.6) * 1.3, face: "smile", blink: blink(7) });
      } else if (id === 4 || id === 23) {
        // o tombo: anda e cai sentado. No fim (23) ele ri junto e sorri pro céu
        const t0 = id === 4 ? TOMBO : TOMBO2, z = 12.3;
        const x = lerp(-2.4, 0.2, clamp01((t - (t0 - 1.1)) / 1.1));
        place(D, V(x, 0, z), Math.PI / 2);
        if (!tombo(D, t0, id === 4 ? "angry" : "laugh")) D.pose({ t, walk: x * 1.85, face: id === 4 ? "neutral" : "smile", blink: blink(1), ...sway(1, 0.5) });
        if (id === 4) {
          stars(D, t0 + 0.25, 0.9);
          if (t > T.ri - 0.1) D.pose({ t, floor: 1, face: "angry", blink: 0, nod: -0.5, armL: 0.5, armR: 0.9, fwdR: 1.2, elbowR: 0.3, elbowL: 0.5, lean: 0.2, squash: 0 });   // olha pro céu, braço sacudindo
          if (t > T.ri - 0.1) D.armR.root.rotation.z = 0.9 + Math.sin(t * 14) * 0.25;
        } else {
          // ri junto, levanta, e sorri pro céu
          const up = sm((t - 52.2) / 0.5);
          if (t > T.vozes2 - 0.4) {
            D.root.position.y = -0.5 * DAVI_SC * (1 - up);
            D.pose({ t, floor: 1 - up, face: t > T.sorri - 0.2 ? "grin" : "laugh", blink: 0, nod: -0.35 - 0.1 * up, lean: 0.18 * (1 - up), hop: Math.abs(Math.sin(t * 9)) * 0.01, armL: 0.5 + 1.6 * up, armR: 0.5, elbowL: 0.4, elbowR: 0.5, squash: -0.03 * Math.abs(Math.sin(t * 11)) });
          }
          place(this.ze, V(-4.5, 0, 14.6), 1.2); this.ze.pose({ t, face: "smile", blink: blink(5), ...sway(2, 0.5) });
        }
      } else if (id === 5) {
        // a bolinha de papel na lixeira: joga, entra, óóóh
        const dp = V(0.4, 0, 12.4), ry = yawTo(dp, LIXO);
        place(D, dp, ry);
        const wind = sm((t - (T.acerta - 0.55)) / 0.45), thr = t > T.acerta ? sm((t - T.acerta) / 0.12) : 0, after = t > CESTA;
        if (!after) D.pose({ t, face: t < T.acerta ? "proud" : "talk", blink: blink(1), fwdR: lerp(0.3, -0.2, wind) + 2.3 * thr, elbowR: lerp(0.5, 1.6, wind) * (1 - thr) + 0.2, armR: 0.15, nod: 0.1 * wind - 0.15, lean: -0.1 * wind + 0.1 * thr, ...{ fwdL: 0.4, elbowL: 0.6 } });
        else {
          const ch = sm((t - CESTA) / 0.25), up = t > T.ooh - 0.1;
          D.pose({ t, face: up ? "grin" : "cheer", blink: 0, armL: up ? 0.3 : 2.4 * ch, armR: up ? 0.3 : 2.4 * ch, elbowL: up ? 1.2 : 0.3, elbowR: up ? 1.2 : 0.3, hop: up ? 0 : Math.abs(Math.sin((t - CESTA) * 9)) * 0.06, nod: up ? -0.45 : -0.1, tilt: up ? 0.12 : 0 });
        }
        // a bolinha
        this.paper.visible = true;
        if (t < T.acerta) { D.root.updateMatrixWorld(true); D.hold.getWorldPosition(this.paper.position); }
        else {
          const u = clamp01((t - T.acerta) / (CESTA - T.acerta)); D.root.updateMatrixWorld(true);
          const a = V(dp.x + Math.sin(ry) * 0.25, 1.05, dp.z + Math.cos(ry) * 0.25), b = V(LIXO.x, 0.75, LIXO.z);
          this.paper.position.copy(a).lerp(b, u); this.paper.position.y = lerp(a.y, b.y, u) + 1.4 * Math.sin(u * Math.PI);
          if (u >= 1) this.paper.position.y = lerp(0.75, 0.4, clamp01((t - CESTA) / 0.15));
          this.paper.rotation.set(t * 8, t * 5, 0);
        }
        place(this.figs[3], V(-3.4, 0, 14.4), 2.2); this.figs[3].pose({ t, face: "talk", mouth: Math.abs(Math.sin(t * 8)), blink: blink(6), ...sway(4, 0.5) });
        place(this.figs[4], V(-4.2, 0, 13.6), 0.9); this.figs[4].pose({ t, face: "smile", blink: blink(8), ...sway(5, 0.5) });
      } else {
        // 24: famoso. Tchau pro céu, reverência, tchau de novo
        place(D, V(0.2, 0, 12.3), 0.12);
        const bow = Math.exp(-(((t - 55.2) / 0.45) ** 2)), wv = Math.sin(t * 9);
        D.pose({ t, face: bow > 0.4 ? "grin" : t > T.comenta ? "laugh" : "cheer", blink: blink(1), nod: -0.38 + 0.8 * bow, lean: -0.35 * bow, armR: 2.3 + 0.35 * wv * (1 - bow), elbowR: 0.35, armL: lerp(0.4, 1.4, sm((t - 56.2) / 0.4)), elbowL: 0.4, hop: Math.abs(Math.sin(t * 4.5)) * 0.025 * (1 - bow), tilt: 0.1 * Math.sin(t * 1.7) });
        place(this.ze, V(-4.5, 0, 14.6), 1.2); this.ze.pose({ t, face: "smile", blink: blink(5), ...sway(2, 0.5) });
      }
    } else if (id >= 6 && id <= 8 || id === 21 || id === 22) {
      // ---------------- o bairro: a rua x = -40, a van na pista oeste
      const viz = (ch: Char, i: number, p: THREE.Vector3, face: Face) => { place(ch, p, yawTo(p, this.van.position)); ch.pose({ t, face, blink: blink(i), fwdL: 0.5, elbowL: 1.9, armL: 0.1, ...sway(i, 0.5) }); };
      if (id === 6) {
        const z = lerp(26, -20.25, 1 - (1 - clamp01((t - 11.1) / 3.2)) ** 2);
        vanAt(z, 0);
        viz(this.figs[0], 1, V(-50.2, 0, -10.5), "worry"); viz(this.figs[2], 3, V(-35.8, 0, -12.5), "worry"); viz(this.figs[6], 5, V(-49.8, 0, 13.0), "shock");
        place(this.cida, V(-50.4, 0, CIDA_Z), Math.PI / 2); this.cida.pose({ t, face: "yuck", blink: blink(4), ...malaPose, armL: 0.15, elbowL: 0.4, ...sway(2, 0.4) }); mala(this.cida, 0);
      } else if (id === 7) {
        const dOpen = sm((t - 14.3) / 0.5), dClose = sm((t - 16.6) / 0.35);
        vanAt(-20.25, dOpen * (1 - dClose));
        entra(this.cida, CIDA_Z, -20.25, 14.45, 1.7, t > T.cida - 0.3 ? "sad" : "yuck", 0, [V(-47.0, 0, CIDA_Z)]);
        if (this.cida.root.position.x > -43.7 && dClose > 0.5) { this.cida.root.visible = false; this.bags[0].visible = false; }
        viz(this.figs[0], 1, V(-50.2, 0, -10.5), "sad"); viz(this.figs[2], 3, V(-35.8, 0, -12.5), "worry");
      } else if (id === 8) {
        const z = vanChega(18, CASA_Z + 0.25, 17.0, T.parou + 0.1);
        vanAt(z, sm((t - 18.6) / 0.6));
        viz(this.figs[2], 3, V(-35.8, 0, -9.5), "worry");
      } else if (id === 21) {
        // o prefeito entra na van; o Guarda Zé mostra o caminho
        const dClose = sm((t - 47.6) / 0.35);
        vanAt(CASA_Z + 0.25, 1 - dClose);
        const w = entra(B, CASA_Z + 0.6, CASA_Z + 0.25, 45.6, 1.6, t > T.entrou ? "sad" : "angry", 2, [V(-45.6, 0, -1.6)]);
        if (B.root.position.x > -43.7 && dClose > 0.5) { B.root.visible = false; this.bags[2].visible = false; }
        void w;
        const zp = V(-46.9, 0, lerp(3.0, CASA_Z + 1.9, sm((t - 45.6) / 1.5))); place(this.ze, zp, yawTo(zp, V(-44.5, 0, CASA_Z))); this.ze.pose({ t, face: "proud", blink: blink(5), armR: 1.0, fwdR: 1.0, elbowR: 0.2, ...sway(2, 0.3) });
        viz(this.figs[0], 1, V(-50.2, 0, -10.5), "grin"); viz(this.figs[2], 3, V(-35.8, 0, -9.5), "laugh");
      } else {
        // 22: a Mãe de volta, sem entender; o Davi corre e abraça; a van vai embora
        const vz = lerp(CASA_Z + 0.25, -46, clamp01((t - 48.1) / 2.6) ** 2);
        vanAt(vz, 0);
        const mp = V(-46.2, 0, CASA_Z - 0.4);
        const toD = yawTo(mp, V(-46.75, 0, CASA_Z - 0.4)); place(M, mp, t < 49.3 ? 0.6 * Math.sin((t - 48.0) * 2.2) : lerp(0.6 * Math.sin(1.3 * 2.2), toD + 0.75, sm((t - 49.3) / 0.35)));
        const hug = sm((t - 49.55) / 0.3);
        M.pose({ t, face: t < 49.5 ? "worry" : "love", blink: blink(2), armL: lerp(0.9, 0.5, hug), elbowL: lerp(1.5, 1.2, hug), fwdL: lerp(0.2, 1.0, hug), ...malaPose, tilt: 0.2 * (1 - hug) * Math.sin(t * 2), yaw: (1 - hug) * Math.sin(t * 2.6) * 0.5, nod: 0.15 * hug });
        mala(M, 1);
        const dw = path([V(-49.6, 0, CASA_Z), V(-48.3, 0, CASA_Z - 0.2), V(-46.75, 0, CASA_Z - 0.4)], 48.75, 3.0);
        if (t > 48.75) {
          place(D, dw.p, dw.moving ? dw.ry : yawTo(dw.p, mp) - 0.55);
          D.pose({ t, walk: dw.moving ? dw.dist * 1.2 / DAVI_SC : undefined, stride: 1.3, face: dw.moving ? "cheer" : "love", blink: 0, fwdL: dw.moving ? 0.4 : 1.2, fwdR: dw.moving ? 0.4 : 1.2, armL: dw.moving ? 0.3 : 0.5, armR: dw.moving ? 0.3 : 0.5, elbowL: dw.moving ? 1.0 : 1.3, elbowR: dw.moving ? 1.0 : 1.3, nod: 0.05 });
        }
      }
    } else if (id === 9) {
      // ---------------- a sala da casa: a Mãe com a mala na porta, o Davi em choque
      const mp = V(-53.25, 0, -3.0), dp = V(-57.0, 0, -5.0);
      place(M, mp, yawTo(mp, dp));
      M.pose({ t, face: "sad", blink: blink(2), ...malaPose, armL: 0.3, fwdL: 0.6, elbowL: 1.4, nod: 0.15, tilt: -0.1 + 0.05 * Math.sin(t * 2) });
      mala(M, 1);
      place(D, dp, yawTo(dp, mp));
      const sh = pop(T.mae - 0.1, 0.3);
      D.pose({ t, face: t > T.vez - 0.2 ? "shock" : "worry", blink: blink(1), squash: -0.05 * sh * (1 - clamp01((t - T.mae) / 0.4)), hop: 0.04 * Math.max(0, Math.sin(clamp01((t - T.mae + 0.1) / 0.3) * Math.PI)), fwdL: 0.6 * sh, fwdR: 0.6 * sh, elbowL: 1.5 * sh, elbowR: 1.5 * sh, armL: 0.3, armR: 0.3, nod: -0.05 });
      vanAt(CASA_Z + 0.25, 1);
    } else if (id === 10) {
      // ---------------- sai correndo pela porta, pelo portão, rua abaixo (pro sul)
      vanAt(CASA_Z + 0.25, 1);
      const w = path([V(-52.6, 0, -3.0), V(-48.3, 0, -3.0), V(-46.6, 0, 1.0), V(-46.6, 0, 16)], 21.05, 5.2);
      place(D, w.p, w.ry);
      D.pose({ t, walk: w.dist * 1.15 / DAVI_SC, stride: 1.45, face: "shock", blink: 0, lean: -0.22, fwdL: 0.2, fwdR: 0.2, elbowL: 1.5, elbowR: 1.5 });
      place(M, V(-50.7, 0, -1.75), Math.PI / 2 + 0.5 + 0.3 * Math.sin(t * 1.7)); M.pose({ t, face: "shock", blink: blink(2), ...malaPose, armL: 1.4 + 0.25 * Math.sin(t * 7), fwdL: 1.1, elbowL: 0.4, nod: -0.05, tilt: 0.1 * Math.sin(t * 2.3) }); mala(M, 1);
    } else if (id >= 11 && id <= 14) {
      // ---------------- o fim da cidade: a estrada z = 40 pro oeste, até o céu de pano
      const xs = WX + 0.36;
      if (id === 11 || t < BONK) {
        const x = lerp(-150.5, xs, clamp01((t - 22.35) / (BONK - 22.35)));
        place(D, V(x, 0, ZR), -Math.PI / 2);
        D.pose({ t, walk: (-x) * 1.15 / DAVI_SC, stride: 1.45, face: "shock", blink: 0, lean: -0.22, fwdL: 0.2, fwdR: 0.2, elbowL: 1.5, elbowR: 1.5 });
      } else if (id === 12) {
        // PÁ: o pano afunda, ele quica pra trás e cai sentado, tonto
        const u = (t - BONK) / 0.25, bx = xs + 0.55 * eo(u);
        place(D, V(bx, 0, ZR), -Math.PI / 2);
        U.bump.value.z = 0.45 * Math.max(0, Math.sin(clamp01(u * 0.9) * Math.PI)); U.rip.value.set(t - BONK, 0.12);
        if (!tombo(D, BONK + 0.12, "sleep")) D.pose({ t, face: "shock", blink: 0, squash: 0.18 * (1 - clamp01(u)), lean: 0.3, fwdL: 0.5, fwdR: 0.5, elbowL: 0.5, elbowR: 0.5 });
        stars(D, BONK + 0.3, 0.95);
      } else if (id === 13) {
        // de pé, a mão aperta o "céu": o pano afunda em volta da mão; belisca e puxa
        const dp = V(xs + 0.34, 0, ZR);
        const look = sm((t - 25.75) / 0.3);   // olha pra trás (pra câmera) com a mão no pano
        place(D, dp, -Math.PI / 2 - 0.35 * look);
        const up = sm((t - 25.1) / 0.35), push = sm((t - 25.5) / 0.3) * (1 - sm((t - 26.1) / 0.25)), pull = sm((t - 26.3) / 0.35);
        D.root.position.y = -0.5 * DAVI_SC * (1 - up);
        D.pose({ t, floor: 1 - up, face: t > T.pano - 0.3 ? "shock" : "worry", blink: blink(1), fwdR: 1.45 - 0.1 * pull, elbowR: 0.25 + 0.35 * (1 - push) + 0.5 * pull, armR: -0.05, fwdL: 0.3 + 0.5 * pull, elbowL: 1.2, nod: 0.02, lean: -0.05 * push + 0.08 * pull, yaw: 0.1 * Math.sin(t * 2) * (1 - look) + YAW13 * look });
        D.root.updateMatrixWorld(true);
        const hp = D.armR.tip.getWorldPosition(V(0, 0, 0));
        U.hand.value.set(hp.y, hp.z, 0.16 * push - 0.22 * pull, 0.16 + 0.1 * pull);
      } else {
        // rasga: as duas mãos no alto puxam pra baixo; o rasgo abre até o chão
        const dp = V(xs + 0.34, 0, ZR);
        place(D, dp, -Math.PI / 2);
        const r = sm((t - 27.15) / 0.55), pullOut = sm((t - 27.6) / 0.3);
        D.pose({ t, face: r > 0.1 ? "angry" : "proud", blink: 0, fwdL: lerp(2.5, 1.0, r), fwdR: lerp(2.5, 1.0, r), armL: 0.12 + 0.45 * pullOut, armR: 0.12 + 0.45 * pullOut, elbowL: 0.3, elbowR: 0.3, squash: 0.08 * r * (1 - pullOut), lean: 0.1 * r, nod: 0.1 * r });
        U.tear.value.set(ZR, 2.0, lerp(1.5, -0.45, r), lerp(0.06, 0.32, r) + 0.15 * pullOut);
        U.hand.value.set(lerp(1.5, 0.9, r), ZR, -0.12 * (1 - r), 0.3);
      }
    } else {
      // ---------------- o estúdio (15-20)
      const tearOpen = () => U.tear.value.set(ZR, 2.0, -0.45, 0.5);
      tearOpen();
      this.liveOn = id === 16 || (id === 19 && t < T.contou - 0.4);
      // a câmera de TV gira pra quem está "no ar"
      const head = this.tvcam.userData.head as THREE.Group;
      let bentoP = V(CHAIR.x, -SEAT, CHAIR.z), bentoRy = -Math.PI / 2;
      const chairSpin = sm((t - (T.prefeito - 0.5)) / 0.45);
      if (id === 15) {
        // o Davi entra pelo rasgo e para; o prefeito de costas, mexendo nos botões; vira na palavra "prefeito"
        const w = path([V(WX + 0.5, 0, ZR), V(-171.3, 0, 41.0), V(-175.6, 0, 42.6)], 28.25, 2.0);
        place(D, w.p, w.moving ? w.ry : -Math.PI / 2 + 0.1);
        D.pose({ t, walk: w.moving ? w.dist * 1.4 / DAVI_SC : undefined, face: t > 29.5 ? "shock" : "worry", blink: blink(1), yaw: Math.sin(t * 1.3) * 0.35, nod: -0.12, fwdL: 0.4, fwdR: 0.4, elbowL: 1.0, elbowR: 1.0, armL: 0.3, armR: 0.3 });
        bentoRy = lerp(-Math.PI / 2, Math.PI / 2, chairSpin);
        const pressing = 1 - chairSpin;
        place(B, bentoP, bentoRy);
        B.pose({ t, sit: 1, face: chairSpin > 0.6 ? "shock" : "grin", blink: blink(4), fwdL: 0.9 + 0.1 * Math.sin(t * 9) * pressing, fwdR: 0.9 + 0.1 * Math.sin(t * 7 + 1) * pressing, elbowL: 0.7, elbowR: 0.7, armL: 0.1, armR: 0.1, nod: 0.1 * pressing, squash: -0.05 * pop(T.prefeito, 0.3) * (1 - clamp01((t - T.prefeito) / 0.4)) });
      } else if (id === 16) {
        // o Davi chega perto e se vê no telão (ao vivo): abana a mão e a tela abana junto
        const w = path([V(-175.6, 0, 42.6), V(-178.0, 0, ZR + 0.6)], 31.95, 2.0);
        place(D, w.p, w.moving ? w.ry : -Math.PI / 2 + 0.05);
        const wave = t > 33.0 ? Math.sin((t - 33.0) * 10) : 0;
        D.pose({ t, walk: w.moving ? w.dist * 1.4 / DAVI_SC : undefined, face: t > T.tv - 0.2 ? "shock" : "worry", blink: blink(1), armR: t > 33.0 ? 2.2 + 0.3 * wave : 0.3, elbowR: t > 33.0 ? 0.4 : 0.6, armL: 0.3, elbowL: 0.6, nod: -0.18 });
        bentoRy = Math.PI / 2; place(B, bentoP, bentoRy);
        B.pose({ t, sit: 1, face: "shock", blink: blink(4), fwdL: 0.9 + 0.25 * Math.sin(t * 2.3), fwdR: 0.9 + 0.2 * Math.sin(t * 1.9 + 1), elbowL: 0.7 + 0.3 * Math.abs(Math.sin(t * 2.3)), elbowR: 0.7, armL: 0.3, armR: 0.3 + 0.15 * Math.sin(t * 1.5), ...sway(2, 0.5), yaw: 0.35 * Math.sin(t * 1.4), nod: -0.05 + 0.08 * Math.sin(t * 2.1) });
      } else if (id === 17) {
        place(D, V(-178.0, 0, ZR + 0.6), -Math.PI / 2 + 0.05);
        D.pose({ t, face: t > T.saia - 0.4 ? "sad" : "worry", blink: blink(1), armL: 0.25, armR: 0.25, elbowL: 0.8, elbowR: 0.8, fwdL: 0.3, fwdR: 0.3, ...sway(1, 0.3), nod: -0.15 });
        bentoRy = Math.PI / 2 - 0.4; place(B, bentoP, bentoRy);
        B.pose({ t, sit: 1, face: "grin", blink: blink(4), fwdL: 0.9 + 0.15 * Math.sin(t * 3), fwdR: 0.9, elbowL: 0.7, elbowR: 0.7 + 0.3 * Math.abs(Math.sin(t * 2)), armL: 0.6, armR: 0.6, ...sway(3, 0.6) });
      } else if (id === 18) {
        // o prefeito levanta e pula pra agarrar; o Davi abaixa e escapa pelo lado (pro microfone)
        const up = sm((t - 37.7) / 0.35), lunge = sm((t - T.tentou) / 0.35), stumble = sm((t - 38.75) / 0.4);
        bentoP = V(lerp(CHAIR.x + 0.5, -179.25, lunge), -SEAT * (1 - up), lerp(CHAIR.z, 40.6, lunge)); bentoRy = Math.PI / 2 + 0.15;
        place(B, bentoP, bentoRy);
        B.pose({ t, sit: 1 - up, face: "angry", blink: 0, fwdL: lerp(0.9, 1.55, lunge), fwdR: lerp(0.9, 1.55, lunge), elbowL: lerp(0.7, 0.15, lunge), elbowR: lerp(0.7, 0.15, lunge), armL: 0.25 * lunge, armR: 0.25 * lunge, lean: -0.35 * lunge + 0.2 * stumble, walk: lunge > 0 && lunge < 1 ? (t - T.tentou) * 3 : undefined, hop: 0.05 * Math.sin(lunge * Math.PI) });
        const duck = Math.exp(-(((t - 38.45) / 0.25) ** 2));
        const w = path([V(-178.0, 0, ZR + 0.6), V(-178.6, 0, 42.0), V(-180.6, 0, 42.0), V(-180.95, 0, 41.55)], 38.15, 2.6);
        place(D, w.p, w.moving ? w.ry : -Math.PI / 2);
        D.pose({ t, walk: w.moving ? w.dist * 1.25 / DAVI_SC : undefined, stride: 1.3, face: duck > 0.3 ? "shock" : "proud", blink: 0, squash: 0.22 * duck, lean: -0.2 * duck - 0.1, nod: 0.2 * duck, fwdL: 0.3, fwdR: 0.3, elbowL: 1.3, elbowR: 1.3 });
        if (up < 0.5) { B.root.position.set(CHAIR.x, -SEAT * (1 - up), CHAIR.z); }
      } else if (id === 19) {
        // pega o microfone e fala pra câmera de TV; o prefeito de mão na cabeça
        const dp = V(-180.95, 0, 41.55), toCam = yawTo(dp, TRIPOD);
        const grab = t > T.pegou + 0.1;
        place(D, dp, grab ? lerp(-Math.PI / 2, toCam, sm((t - T.pegou - 0.2) / 0.4)) : -Math.PI / 2);
        const talk = t > T.contou - 0.2;
        D.pose({ t, face: talk ? (Math.sin(t * 3) > 0.3 ? "angry" : "talk") : "proud", mouth: talk ? Math.abs(Math.sin(t * 11)) : 0, blink: blink(1),
          fwdR: grab ? 1.25 : 0.9 + 0.5 * sm((t - 39.7) / 0.4), elbowR: grab ? 1.55 : 0.4, armR: 0.05, fwdL: talk ? 0.6 + 0.4 * Math.max(0, Math.sin(t * 4)) : 0.2, elbowL: talk ? 0.8 : 0.3, armL: talk ? 0.5 + 0.3 * Math.sin(t * 4) : 0.2, nod: talk ? Math.sin(t * 6) * 0.06 : -0.05, lean: talk ? 0.05 : 0 });
        bentoP = V(-179.25, 0, 40.6); bentoRy = yawTo(bentoP, dp); place(B, bentoP, bentoRy);
        const horror = t > T.contou;
        B.pose({ t, face: horror ? "shock" : "angry", blink: blink(4), fwdL: horror ? 1.9 : 0.9, fwdR: horror ? 1.9 : 0.9, elbowL: horror ? 2.3 : 0.6, elbowR: horror ? 2.3 : 0.6, armL: horror ? 0.6 : 0.3, armR: horror ? 0.6 : 0.3, hop: horror ? Math.abs(Math.sin(t * 6)) * 0.03 : 0, tilt: horror ? Math.sin(t * 5) * 0.12 : Math.sin(t * 2.2) * 0.1, yaw: horror ? 0 : Math.sin(t * 1.6) * 0.25, lean: horror ? 0 : 0.05 * Math.sin(t * 3) });
        // o microfone: no pedestal até pegar; depois na mão
        if (grab) { D.root.updateMatrixWorld(true); D.hold.getWorldPosition(this.mic.position); this.mic.rotation.set(0, 0, 0); D.upright(this.mic); }
      } else {
        // 20: os votos vão todos pro prefeito: ele olha o telão (de costas pra nós), mãos na cabeça
        const dp = V(-180.95, 0, 41.55); place(D, dp, -Math.PI / 2 + 0.3);
        D.pose({ t, face: t > T.prefeito2 ? "grin" : "proud", blink: blink(1), fwdR: 1.25, elbowR: 1.55, armR: 0.05, armL: t > T.prefeito2 ? 2.3 + 0.2 * Math.sin(t * 9) : 0.3, elbowL: 0.4, ...sway(1, 0.6), nod: -0.1 + 0.05 * Math.sin(t * 3) });
        D.root.updateMatrixWorld(true); D.hold.getWorldPosition(this.mic.position); D.upright(this.mic);
        bentoP = V(-179.25, 0, 40.6); bentoRy = -Math.PI / 2 - 0.25; place(B, bentoP, bentoRy);
        B.pose({ t, face: "shock", blink: 0, fwdL: 1.9, fwdR: 1.9, elbowL: 2.3, elbowR: 2.3, armL: 0.6, armR: 0.6, squash: -0.06 * pop(T.prefeito2, 0.3) * (1 - clamp01((t - T.prefeito2) / 0.4)), nod: -0.12, tilt: Math.sin(t * 7) * 0.1 });
      }
      if (id !== 19 && id !== 20) { this.mic.position.copy(MIC).add(V(0, 0.38, 0)); this.mic.rotation.set(0, 0, 0); }
      this.chair.rotation.y = id <= 17 ? bentoRy : Math.PI / 2;
      // a câmera de TV aponta pro Davi
      D.root.updateMatrixWorld(true);
      const dh = headOf(D); const hp = head.getWorldPosition(V(0, 0, 0));
      head.rotation.y = Math.atan2(-(dh.z - hp.z), dh.x - hp.x) - this.tvcam.rotation.y;
      head.rotation.z = Math.atan2(dh.y - hp.y, Math.hypot(dh.x - hp.x, dh.z - hp.z));
      this.liveCam.position.copy(hp).addScaledVector(dh.clone().sub(hp).normalize(), 0.75).add(V(0, 0.05, 0)); this.liveCam.lookAt(dh.x, dh.y - 0.15, dh.z); this.liveCam.updateMatrixWorld(); this.liveCam.updateProjectionMatrix();
      this.recLamp.visible = Math.floor(t * 2) % 2 === 0;
      this.drawBig(t);
      this.bigMat.map = this.liveOn ? this.liveRT.texture : this.bigTex; this.bigMat.needsUpdate = true;
    }
    if (!(id >= 15 && id <= 20)) { this.mic.position.copy(MIC).add(V(0, 0.38, 0)); }
    return focus;
  }
}

// ------------------------------------------------------------------ câmera
type Cam = { pos: THREE.Vector3; look: THREE.Vector3; fov: number; roll: number };
type V3 = [number, number, number];
type Key = { t: number; pos: V3; look: V3; fov: number; roll?: number };
const KEYS = (id: number): Key[] => {
  switch (id) {
    case 1: return [{ t: 0, pos: [-14, 34, 52], look: [-1.0, 0.8, 10], fov: 46 }, { t: 3.55, pos: [-2.6, 1.55, 16.6], look: [0.3, 0.85, 12.3], fov: 44 }];
    case 2: return [{ t: 3.55, pos: [1.6, 0.45, 15.2], look: [0.2, 1.6, 11.2], fov: 50 }, { t: 4.6, pos: [1.7, 0.42, 15.4], look: [0.2, 2.1, 10.8], fov: 52 }];
    case 3: return [{ t: 4.6, pos: [0.9, 1.15, 16.4], look: [0.6, 0.85, 12.6], fov: 46 }, { t: 5.85, pos: [0.85, 1.1, 16.0], look: [0.6, 0.85, 12.6], fov: 44 }];
    case 4: return [{ t: 5.85, pos: [2.6, 1.0, 15.0], look: [-0.2, 0.7, 12.3], fov: 46 }, { t: 8.1, pos: [2.2, 0.8, 14.6], look: [-0.2, 0.5, 12.3], fov: 42 }];
    case 5: return [{ t: 8.1, pos: [2.4, 1.5, 19.8], look: [1.6, 0.8, 12.8], fov: 50 }, { t: 9.6, pos: [2.35, 1.8, 22.6], look: [2.35, 0.8, 12.9], fov: 50 }, { t: 10.5, pos: [2.35, 1.8, 22.6], look: [2.35, 0.8, 12.9], fov: 50 }, { t: 11.1, pos: [1.4, 1.0, 15.2], look: [0.6, 0.9, 12.4], fov: 44 }];
    case 6: return [{ t: 11.1, pos: [-36.6, 1.7, -30.5], look: [-44.5, 1.5, -6], fov: 46 }, { t: 14.3, pos: [-37.0, 1.6, -29.5], look: [-45.2, 1.3, -17.5], fov: 44 }];
    case 7: return [{ t: 14.3, pos: [-46.9, 1.5, -13.6], look: [-47.0, 1.0, -20.8], fov: 50 }, { t: 15.4, pos: [-46.8, 1.5, -13.7], look: [-45.8, 1.0, -20.8], fov: 50 }, { t: 17.0, pos: [-46.6, 1.5, -14.2], look: [-44.8, 1.15, -21.0], fov: 48 }];
    case 8: return [{ t: 17.0, pos: [-46.8, 1.5, 8.2], look: [-44.2, 1.6, 14.0], fov: 46 }, { t: 18.0, pos: [-46.8, 1.5, 7.8], look: [-44.6, 1.5, 0.0], fov: 46 }, { t: 19.35, pos: [-46.9, 1.5, 7.2], look: [-46.0, 1.4, -3.0], fov: 44 }];
    case 9: return [{ t: 19.35, pos: [-55.95, 1.05, -5.35], look: [-53.25, 1.4, -3.0], fov: 44 }, { t: 20.1, pos: [-55.8, 1.08, -5.2], look: [-53.25, 1.4, -3.0], fov: 42 }, { t: 20.1, pos: [-52.75, 1.45, -4.15], look: [-57.0, 0.9, -5.0], fov: 46 }, { t: 21.0, pos: [-52.85, 1.4, -4.2], look: [-57.0, 0.9, -5.0], fov: 42 }];
    case 10: return [{ t: 21.0, pos: [-45.0, 1.3, 9.0], look: [-49.0, 0.9, -2.0], fov: 46 }, { t: 22.35, pos: [-44.8, 1.2, 9.5], look: [-46.6, 0.7, 4.0], fov: 46 }];
    case 11: return [{ t: 22.35, pos: [-146.0, 1.15, 41.4], look: [-160, 1.3, 40.5], fov: 48 }, { t: 23.6, pos: [-158.0, 1.05, 41.3], look: [-172, 1.6, 40.4], fov: 48 }];
    case 12: return [{ t: 23.6, pos: [-166.2, 1.1, 44.2], look: [-170.2, 1.0, 40.2], fov: 48 }, { t: 25.1, pos: [-166.4, 1.0, 43.9], look: [-169.8, 0.6, 40.4], fov: 46 }];
    case 13: return [{ t: 25.1, pos: [-168.9, 1.1, 37.6], look: [-169.6, 0.95, 40.5], fov: 46 }, { t: 26.95, pos: [-168.95, 1.05, 37.9], look: [-169.65, 0.95, 40.5], fov: 44 }];
    case 14: return [{ t: 26.95, pos: [-166.9, 1.35, 41.6], look: [-170.0, 1.1, 40.5], fov: 50 }, { t: 27.9, pos: [-166.6, 1.3, 41.5], look: [-170.0, 1.0, 40.5], fov: 50 }];
    case 15: return [{ t: 27.9, pos: [-167.4, 1.55, 40.5], look: [-181.0, 1.3, 40.2], fov: 50 }, { t: 29.6, pos: [-168.0, 1.5, 40.5], look: [-181.0, 1.3, 40.2], fov: 48 }, { t: 29.6, pos: [-172.3, 2.1, 42.9], look: [-180.5, 1.0, 40.6], fov: 58 }, { t: 31.95, pos: [-172.6, 2.0, 42.8], look: [-180.5, 1.0, 40.7], fov: 54 }];
    case 16: return [{ t: 31.95, pos: [-173.0, 1.4, 42.6], look: [-186.5, 3.0, 40.0], fov: 46 }, { t: 34.4, pos: [-173.6, 1.35, 42.4], look: [-186.5, 3.2, 40.0], fov: 44 }];
    case 17: return [{ t: 34.4, pos: [-176.4, 2.0, 40.3], look: [-186.8, 3.15, 40.0], fov: 46 }, { t: 37.55, pos: [-177.1, 1.75, 40.2], look: [-186.8, 3.05, 40.0], fov: 46 }];
    case 18: return [{ t: 37.55, pos: [-174.6, 1.5, 38.4], look: [-179.6, 0.9, 41.4], fov: 54 }, { t: 39.45, pos: [-174.8, 1.45, 38.6], look: [-180.0, 0.9, 41.4], fov: 52 }];
    case 19: return [{ t: 39.45, pos: [-182.6, 1.25, 44.3], look: [-181.0, 1.05, 41.6], fov: 48 }, { t: T.contou - 0.4, pos: [-182.7, 1.25, 44.1], look: [-181.0, 1.1, 41.5], fov: 46 }, { t: T.contou - 0.4, pos: [-176.0, 1.6, 42.8], look: [-186.5, 3.0, 39.8], fov: 46 }, { t: 43.65, pos: [-176.3, 1.55, 43.0], look: [-186.5, 3.1, 39.6], fov: 48 }];
    case 20: return [{ t: 43.65, pos: [-176.3, 1.55, 43.0], look: [-186.5, 3.1, 39.6], fov: 48 }, { t: 45.7, pos: [-176.7, 1.5, 42.8], look: [-186.5, 3.25, 39.6], fov: 46 }];
    case 21: return [{ t: 45.7, pos: [-46.9, 1.45, -7.5], look: [-45.6, 1.1, -1.5], fov: 48 }, { t: 48.0, pos: [-46.9, 1.4, -7.3], look: [-45.0, 1.1, -2.6], fov: 46 }];
    case 22: return [{ t: 48.0, pos: [-46.6, 1.3, 1.3], look: [-46.4, 0.95, -3.4], fov: 46 }, { t: 50.2, pos: [-46.6, 1.2, 0.8], look: [-46.4, 0.95, -3.4], fov: 42 }];
    case 23: return [{ t: 50.2, pos: [2.4, 1.0, 15.0], look: [-0.2, 0.6, 12.3], fov: 46 }, { t: 53.3, pos: [1.6, 0.75, 14.8], look: [0.1, 0.7, 12.3], fov: 42 }];
    default: return [{ t: 53.3, pos: [0.3, 0.55, 14.1], look: [0.2, 1.0, 12.3], fov: 46 }, { t: 55.6, pos: [0.6, 1.0, 14.6], look: [0.2, 0.9, 12.3], fov: 46 }, { t: 60.0, pos: [2.5, 9.5, 21.5], look: [0.2, 0.6, 12.3], fov: 46 }];
  }
};
const KICKS = [BONK, TOMBO + 0.22, T.tentou + 0.3];
export const camAt = (f: number): Cam => {
  const t = f / FPS, s = shotAt(f), ks = KEYS(s.id);
  let i = 0;
  while (i < ks.length - 1 && t >= ks[i + 1].t) i++;
  const a = ks[i], b = ks[Math.min(i + 1, ks.length - 1)];
  const u = b.t > a.t ? (t - a.t) / (b.t - a.t) : 0;
  const w = ks.length > 2 ? sm(u) : lerp(u, sm(u), 0.6);
  const L = (x: V3, y: V3) => V(lerp(x[0], y[0], w), lerp(x[1], y[1], w), lerp(x[2], y[2], w));
  const kick = KICKS.reduce((acc, k) => { const d = t - k; return d >= 0 && d < 0.23 ? acc + (1 - d / 0.23) * 0.025 * (Math.round(d * FPS) % 2 ? 1 : -1) : acc; }, 0);
  const pos = L(a.pos, b.pos); pos.x += kick; pos.y += kick * 0.5;
  return { pos, look: L(a.look, b.look), fov: lerp(a.fov, b.fov, w), roll: lerp(a.roll ?? 0, b.roll ?? 0, w) };
};
/** foco da lente por cena */
export const focusAt = (f: number, w: ProgramaWorld): THREE.Vector3 => {
  const id = shotAt(f).id;
  const head = (c: Char) => c.head.getWorldPosition(V(0, 0, 0));
  switch (id) {
    case 1: return V(-0.6, 0.85, 12.3);
    case 6: return w.van.position.clone().add(V(0, 1.2, 0));
    case 7: return head(w.cida);
    case 8: return w.van.position.clone().add(V(0, 1.2, 0));
    case 17: case 20: return V(SCREEN_X, BIG.y, BIG.z);
    case 21: return w.bento.root.visible ? head(w.bento) : w.van.position.clone();
    case 22: return head(w.mae);
    default: return head(w.davi);
  }
};
/** tamanho do desfoque (px a 1080): 0 no gancho e nos planos abertos, 2-3 nos médios, no máximo 4 nos closes */
export const lensAt = (f: number) => {
  const id = shotAt(f).id, t = f / FPS;
  if (t < 12 || [1, 6, 8, 11, 15, 17, 20, 24].includes(id)) return 0;
  if ([13].includes(id)) return 4;
  return 3;
};
