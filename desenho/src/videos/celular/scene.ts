// "Nessa cidade, o celular mostra o seu futuro, dez segundos antes." — short de 60 s em 3D, na CIDADE PRONTA com o
// ELENCO PRONTO. A protagonista nova é a Nina: o celular dela só mostra um "?". Ninguém leva bolada nem susto, menos
// ela. Na sorveteria todos os celulares mostram a casquinha gigante caindo no Kadu e ninguém se mexe; a Nina, que não
// sabe o futuro, joga a bola, tira o Kadu do lugar, e os celulares erram pela primeira vez. No outro dia o Kadu escolhe
// a Nina pro time, e o celular dele vira "?".
// O celular: capinha colorida, tela clara (nunca preta) com um desenho (miniatura do futuro) ou o "?". Sem texto.
// Tempos = voz-guia (voz/celular/words_guia.json); a voz do ElevenLabs é encaixada nesses mesmos tempos.
import * as THREE from "three";
import { Char, toon, Face } from "../cidadepronta/chars";
import { Cidade, V, mesh, box, canvasTex, ball } from "../cidadepronta/cidade";
import { pessoa, figurante } from "../cidadepronta/elenco";
import { NOINK } from "../pisa/ink";

export const FPS = 30;
export const TOTAL = 60 * FPS;

// palavras (s) — voz/celular/words_guia.json
export const T = {
  celular: 1.30, futuro: 2.42, antes: 3.64, nunca: 4.53, erra: 4.78, ninguem: 5.71, bolada: 6.36, susto: 7.59, menos: 8.36, nina: 8.78,
  dela: 9.99, interrogacao: 11.00, queimada: 12.46, desviava: 13.62, menosEla: 14.52, kadu: 15.66, mirava: 15.92, nela: 16.30,
  dia: 17.38, escondeu: 18.10, porta: 19.03, turma: 19.96, riu: 21.34, antes2: 22.20, entrou: 23.45, caiu: 24.64, sentada: 24.83,
  bia: 26.21, naoRiu: 26.38, sorveteria: 27.58, vibraram: 29.26, mostravam: 30.44, casquinha: 31.05, caindo: 31.98, kadu2: 32.44,
  mexeu: 33.71, nuncaErra: 35.10, ninaNao: 36.52, futuro2: 37.36, tentou: 38.51, mudar: 38.81, jogou: 39.54, acertou: 40.37,
  kadu3: 40.86, casquinha2: 41.68, caiu2: 42.11, estava: 42.96, erraram: 44.75, primeira: 45.42, ninaNunca: 46.64, quebrado: 47.50,
  futuroDela: 48.42, escrito: 49.70, outroDia: 50.90, escolheu: 51.83, nina3: 52.39, time: 52.82, mostrou: 54.42, interrogacao2: 54.93,
  comenta: 56.25,
};

export type Shot = { id: number; a: number; b: number };
const S = (id: number, a: number, b: number): Shot => ({ id, a: Math.round(a * FPS), b: Math.round(b * FPS) });
export const SHOTS: Shot[] = [
  S(1, 0, 4.3),        // (gancho no 0-1,6) a praça: um homem olha o celular e desvia da bola antes dela chegar
  S(2, 4.3, 5.6),      // "E nunca erra": a tela dele, a miniatura igual
  S(3, 5.6, 8.2),      // a praça: todo mundo desvia antes
  S(4, 8.2, 9.4),      // "Menos a Nina": a bola na cabeça dela
  S(5, 9.4, 12.2),     // a tela dela: só o "?"; ela sacode o celular
  S(6, 12.2, 14.45),   // a queimada: todos desviam antes
  S(7, 14.45, 15.5),   // "Menos ela": a bola nela
  S(8, 15.5, 17.2),    // o Kadu mira nela
  S(9, 17.2, 19.75),   // a sala: o Kadu escondido do lado de dentro da porta
  S(10, 19.75, 22.95), // a turma ri dos celulares, antes; a Bia séria
  S(11, 22.95, 24.55), // a Nina entra sem saber
  S(12, 24.55, 25.8),  // o susto: ela cai sentada
  S(13, 25.8, 27.4),   // a Bia devolve a bola
  S(14, 27.4, 30.1),   // fim de tarde, a sorveteria: todos os celulares vibram
  S(15, 30.1, 33.15),  // as telas: a casquinha caindo no Kadu; todos olham pra cima
  S(16, 33.15, 34.45), // ninguém se mexe
  S(17, 34.45, 36.3),  // a tela do Kadu
  S(18, 36.3, 38.15),  // a tela da Nina: "?"; ela olha pro Kadu
  S(19, 38.15, 39.45), // ela guarda o celular e pega a bola
  S(20, 39.45, 41.5),  // joga; a bola acerta o Kadu, ele cai sentado pro lado
  S(21, 41.5, 44.05),  // a casquinha bate na calçada vazia
  S(22, 44.05, 46.3),  // as telas erraram; todos olham de verdade
  S(23, 46.3, 48.2),   // a Nina olha o "?" e sorri
  S(24, 48.2, 50.7),   // contraluz: ela ergue o celular
  S(25, 50.7, 53.45),  // outro dia, a quadra: o Kadu escolhe a Nina
  S(26, 53.45, 56.2),  // a tela do Kadu vira "?"
  S(27, 56.2, 60.01),  // a câmera sobe (Comenta INTERROGAÇÃO)
];
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const sm = (x: number) => { const u = clamp01(x); return u * u * u * (u * (6 * u - 15) + 10); };
const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
const yawTo = (from: THREE.Vector3, to: THREE.Vector3) => Math.atan2(to.x - from.x, to.z - from.z);
const sentaY = (s: number) => 0.12 + 0.62 * (0.76 - s);
const pulse = (t: number, c: number, w: number) => Math.exp(-(((t - c) / w) ** 2));

// ------------------------------------------------------------------ lugares
const NINA_SC = 0.76;
// a praça (gancho, cenas 1-5): o lado leste da fonte
const HOMEM = V(6.4, 0, 6.6);
const NINA_P = V(4.9, 0, 9.5);
// a quadra roxa (-6, -75), 19 x 27 m: a turma do lado sul, quem arremessa do lado norte
const QUADRA = V(-6, 0, -72.5);
const KADU_Q = V(-6.3, 0, -79.0);
// a sala (porta em x = 14, vão z -75,5..-74,3)
const PORTA = V(14, 0, -74.9);
const KADU_S = V(14.42, 0, -73.55);                // encostado na parede oeste, do lado de dentro da porta
const NINA_S = V(15.2, 0, -74.9);                  // onde ela para depois de entrar
const carteira = (r: number, c: number) => V(17.4 + r * 2.4, 0, -87 + c * 5);
// a sorveteria (frente em x = 48, z = -12): a casquinha gigante pendurada num braço de ferro em cima do toldo
const CASQ = V(46.15, 4.25, -12.0);                // centro da casquinha pendurada
const KADU_L = V(46.15, 0, -12.0);
const KADU_CAI = V(46.2, 0, -10.85);
const NINA_L = V(46.2, 0, -17.5);
const BIA_L = V(46.95, 0, -16.75);
const LARA_L = V(46.75, 0, -8.7);
const PIPO_L = V(44.9, 0, -9.3);
const CHAO_CASQ = V(46.15, 0, -12.0);

// ------------------------------------------------------------------ o celular
export type Tela = { k: "q" } | { k: "bola"; u: number; cor: string } | { k: "casq"; u: number; erro?: number } | { k: "time"; u: number } | { k: "glitch"; u: number };
const SW = 200, SH = 356;
const telaCache = new Map<string, THREE.CanvasTexture>();
const stick = (g: CanvasRenderingContext2D, x: number, y: number, s: number, cor: string, cabelo: "liso" | "espeto" | "nada", passo = 0) => {
  g.lineCap = "round"; g.strokeStyle = "#241726"; g.lineWidth = 7 * s;
  g.beginPath(); g.moveTo(x - 12 * s, y); g.lineTo(x - 4 * s + passo * 8 * s, y - 40 * s); g.lineTo(x + 12 * s + passo * 10 * s, y); g.stroke();
  g.fillStyle = cor; g.beginPath(); g.ellipse(x, y - 62 * s, 20 * s, 28 * s, 0, 0, Math.PI * 2); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(x - 18 * s, y - 70 * s); g.lineTo(x - 34 * s, y - 50 * s); g.moveTo(x + 18 * s, y - 70 * s); g.lineTo(x + 34 * s, y - 50 * s); g.stroke();
  g.fillStyle = "#f1c7a0"; g.beginPath(); g.arc(x, y - 108 * s, 22 * s, 0, Math.PI * 2); g.fill(); g.stroke();
  g.fillStyle = "#241726"; g.beginPath(); g.arc(x - 7 * s, y - 110 * s, 3 * s, 0, 7); g.arc(x + 7 * s, y - 110 * s, 3 * s, 0, 7); g.fill();
  if (cabelo === "espeto") { g.fillStyle = "#1d1612"; g.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI + (i / 5) * Math.PI; g.lineTo(x + Math.cos(a) * 34 * s, y - 112 * s + Math.sin(a) * 34 * s); g.lineTo(x + Math.cos(a + 0.3) * 20 * s, y - 112 * s + Math.sin(a + 0.3) * 20 * s); } g.fill(); }
  if (cabelo === "liso") { g.fillStyle = "#5a3b2a"; g.beginPath(); g.arc(x, y - 114 * s, 23 * s, Math.PI, 0); g.fill(); }
};
const casqDraw = (g: CanvasRenderingContext2D, x: number, y: number, s: number, rot = 0) => {
  g.save(); g.translate(x, y); g.rotate(rot); g.lineWidth = 5; g.strokeStyle = "#241726";
  g.fillStyle = "#d89a4a"; g.beginPath(); g.moveTo(-26 * s, -6 * s); g.lineTo(26 * s, -6 * s); g.lineTo(0, 56 * s); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = "#ff8ab8"; g.beginPath(); g.arc(0, -16 * s, 30 * s, 0, Math.PI * 2); g.fill(); g.stroke();
  g.fillStyle = "#e2453c"; g.beginPath(); g.arc(6 * s, -46 * s, 9 * s, 0, Math.PI * 2); g.fill(); g.stroke();
  g.restore();
};
/** desenha a tela (200x356) e guarda na memória pelo estado */
export const telaTex = (s: Tela) => {
  const q = (u: number) => Math.round(clamp01(u) * 16) / 16;
  const key = s.k === "q" ? "q" : s.k === "bola" ? `b${q(s.u)}${s.cor}` : s.k === "casq" ? `c${q(s.u)}${Math.round((s.erro ?? 0) * 8)}` : s.k === "time" ? `t${q(s.u)}` : `g${q(s.u)}`;
  const hit = telaCache.get(key); if (hit) return hit;
  const tex = canvasTex(SW, SH, (g) => {
    const fundo = (a: string, b: string) => { const gr = g.createLinearGradient(0, 0, 0, SH); gr.addColorStop(0, a); gr.addColorStop(1, b); g.fillStyle = gr; g.fillRect(0, 0, SW, SH); };
    const interroga = (cor: string, dx = 0) => {
      fundo("#f2fbfa", "#c9eeea");
      g.font = "900 250px Inter, Arial, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
      g.lineWidth = 14; g.strokeStyle = "#ffffff"; g.strokeText("?", SW / 2 + dx, SH / 2 + 12); g.fillStyle = cor; g.fillText("?", SW / 2 + dx, SH / 2 + 12);
    };
    if (s.k === "q") interroga("#14a89a");
    else if (s.k === "bola") {
      fundo("#dff3ff", "#bfe8a8"); g.fillStyle = "#8ccf6a"; g.fillRect(0, 262, SW, SH - 262);
      const u = s.u, desvia = sm((u - 0.45) / 0.3);
      stick(g, 100 + desvia * 46, 270, 1, s.cor, "nada", desvia > 0.05 && desvia < 0.95 ? 1 : 0);
      const bx = lerp(-20, 230, u); g.fillStyle = "#fbfaf6"; g.strokeStyle = "#241726"; g.lineWidth = 5;
      g.beginPath(); g.arc(bx, 250 - Math.abs(Math.sin(u * 9)) * 30, 16, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = "#e2453c"; g.beginPath(); g.arc(bx, 250 - Math.abs(Math.sin(u * 9)) * 30, 6, 0, Math.PI * 2); g.fill();
    } else if (s.k === "casq") {
      fundo("#ffe3c0", "#ffc89a"); g.fillStyle = "#e8cfa8"; g.fillRect(0, 280, SW, SH - 280);
      // a vitrine e o braço de ferro
      g.fillStyle = "#f4a99a"; g.fillRect(120, 0, 80, 280); g.fillStyle = "#3a4566"; g.fillRect(70, 26, 130, 8);
      stick(g, 92, 290, 0.95, "#3a3442", "espeto");
      const y = lerp(80, 196, sm(s.u)); casqDraw(g, 92, y, 1.05, s.u > 0.1 ? 0.06 * Math.sin(s.u * 30) : 0);
      const e = s.erro ?? 0;
      if (e > 0) { g.save(); g.globalAlpha = Math.min(1, e); g.fillStyle = "#ff3b30"; g.translate(SW / 2, SH / 2); g.rotate(-0.5); g.fillRect(-170, -22, 340, 44); g.fillStyle = "#ffffff"; g.fillRect(-170, -5, 340, 10); g.restore(); }
    } else if (s.k === "time") {
      fundo("#e6dcff", "#c8b6f2"); g.fillStyle = "#8a5ad8"; g.fillRect(0, 262, SW, SH - 262);
      stick(g, 70, 270, 0.9, "#3a3442", "espeto"); stick(g, 140, 270, 0.85, "#3f8fd2", "nada");
      g.fillStyle = "#fbfaf6"; g.strokeStyle = "#241726"; g.lineWidth = 5; g.beginPath(); g.arc(104, 150 - Math.abs(Math.sin(s.u * 7)) * 40, 15, 0, 7); g.fill(); g.stroke();
    } else {
      // a miniatura treme, quebra em faixas e vira "?"
      const u = s.u;
      if (u < 0.55) {
        fundo("#e6dcff", "#c8b6f2"); g.fillStyle = "#8a5ad8"; g.fillRect(0, 262, SW, SH - 262);
        const j = Math.sin(u * 90) * 14 * u; stick(g, 70 + j, 270, 0.9, "#3a3442", "espeto"); stick(g, 140 - j, 270, 0.85, "#3f8fd2", "nada");
        for (let i = 0; i < 6; i++) { g.fillStyle = `rgba(255,255,255,${0.5 * u})`; g.fillRect(0, ((i * 67 + u * 900) % SH), SW, 10 + 20 * u); }
      } else interroga("#14a89a", Math.sin(u * 80) * 10 * (1 - sm((u - 0.55) / 0.35)));
    }
  });
  tex.colorSpace = THREE.SRGBColorSpace;
  telaCache.set(key, tex); return tex;
};
class Celular {
  g = new THREE.Group();
  tela: THREE.Mesh;
  constructor(cor: string) {
    this.g.name = "celular";
    const caixa = mesh(box(0.082, 0.146, 0.014), toon(cor), V(0, 0, 0)); caixa.name = "celular"; caixa.castShadow = false; this.g.add(caixa);
    this.tela = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.126), new THREE.MeshBasicMaterial({ map: telaTex({ k: "q" }), toneMapped: false }));
    this.tela.position.z = 0.0075; this.tela.name = "celular"; this.tela.layers.set(NOINK); this.g.add(this.tela);
  }
  mostra(s: Tela) { (this.tela.material as THREE.MeshBasicMaterial).map = telaTex(s); }
}

// ------------------------------------------------------------------ a casquinha gigante e o braço de ferro
const casquinha = () => {
  const g = new THREE.Group(); g.name = "casquinha gigante";
  const cone = mesh(new THREE.ConeGeometry(0.42, 1.05, 24), toon("#d89a4a"), V(0, -0.36, 0)); cone.rotation.x = Math.PI; g.add(cone);
  for (let k = 0; k < 4; k++) { const r = mesh(new THREE.TorusGeometry(0.4 - k * 0.09, 0.012, 6, 24), toon("#b8783a"), V(0, -0.05 - k * 0.2, 0)); r.rotation.x = Math.PI / 2; g.add(r); }
  const bola = mesh(new THREE.SphereGeometry(0.47, 24, 16), toon("#ff8ab8"), V(0, 0.2, 0)); bola.scale.y = 0.88; g.add(bola);
  g.add(mesh(new THREE.SphereGeometry(0.11, 14, 10), toon("#e2453c"), V(0.06, 0.66, 0.02)));
  g.add(mesh(new THREE.TorusGeometry(0.06, 0.015, 6, 14), toon("#5a5a62"), V(0, 0.79, 0)));
  return g;
};

// ------------------------------------------------------------------ o mundo
type Ent = { c: Char; nome: string; cel?: Celular };
export class CelularWorld {
  c = new Cidade();
  root: THREE.Group;
  sun: THREE.DirectionalLight;
  nina: Char; kadu: Char; bia: Char; lara: Char; pipo: Char;
  homem: Char; senhora: Char; menino: Char; kids: Char[] = [];
  ents: Ent[] = [];
  bolas: THREE.Mesh[] = [];
  casq = casquinha();
  braco = new THREE.Group();
  rays: THREE.Mesh;

  constructor() {
    const C = this.c; this.root = C.root; this.sun = C.sun;
    const R = this.root;
    const P = (id: string) => new Char(pessoa(id).look);
    this.nina = new Char({ shirt: "#2f9a8a", pants: "#3f4f7a", skin: "#e9b98e", hat: "long", hair: "#6a3a22", scale: NINA_SC });
    this.kadu = P("kadu"); this.bia = P("bia"); this.lara = P("lara"); this.pipo = P("pipo");
    this.homem = new Char(figurante(7)); this.senhora = new Char({ ...figurante(12), skirt: true, hat: "bun", hair: "#c8c8d0" }); this.menino = new Char(figurante(21, true));
    for (let i = 0; i < 6; i++) this.kids.push(new Char(figurante(40 + i * 3, true)));
    const cel: Record<string, string> = { Nina: "#2f9a8a", Kadu: "#2f3a5a", Lara: "#ff8ab8", Bia: "#ffd23a", Pipo: "#4fb06a" };
    const nomes: [Char, string][] = [[this.nina, "Nina"], [this.kadu, "Kadu"], [this.bia, "Bia"], [this.lara, "Lara"], [this.pipo, "Pipo"],
      [this.homem, "homem"], [this.senhora, "senhora"], [this.menino, "menino da bola"], ...this.kids.map((c, i) => [c, `criança ${i + 1}`] as [Char, string])];
    const cores = ["#e2453c", "#3f6fb5", "#8a5ad8", "#e2853a", "#3f8f6a", "#c46a2f"];
    nomes.forEach(([c, nome], i) => { R.add(c.root); const cl = new Celular(cel[nome] ?? cores[i % cores.length]); R.add(cl.g); this.ents.push({ c, nome, cel: cl }); });
    for (let i = 0; i < 3; i++) { const b = ball(); b.visible = false; this.bolas.push(b); R.add(b); }
    // a casquinha pendurada num braço de ferro preso na fachada da sorveteria, acima do toldo
    const ferro = toon("#3a4566");
    this.braco.add(mesh(box(2.05, 0.08, 0.08), ferro, V(47.0, 4.95, -12.0)), mesh(box(0.1, 0.6, 0.3), ferro, V(47.98, 4.95, -12.0)),
      mesh(box(0.05, 0.06, 0.05), ferro, V(46.15, 4.9, -12.0)));
    const diag = mesh(box(1.1, 0.06, 0.06), ferro, V(47.55, 4.6, -12.0)); diag.rotation.z = 0.62; this.braco.add(diag);
    this.braco.name = "braço da casquinha"; R.add(this.braco, this.casq);
    R.children.forEach((o) => { if (o.name === "lixeira" && Math.abs(o.position.x - 45.6) < 0.2 && Math.abs(o.position.z + 12) < 0.2) { o.position.z = -30.5; o.visible = false; }
      // o poste da calçada em (45.6, -16) fica no meio dos planos da sorveteria: some
      if (Math.abs(o.position.x - 45.6) < 0.2 && Math.abs(o.position.z + 16) < 0.2) o.visible = false; });
    // capa: raios laranja
    const raysTex = canvasTex(512, 512, (g) => {
      const gr2 = g.createRadialGradient(256, 300, 20, 256, 300, 380); gr2.addColorStop(0, "#ffb347"); gr2.addColorStop(1, "#ff6a00"); g.fillStyle = gr2; g.fillRect(0, 0, 512, 512);
      g.fillStyle = "rgba(255,230,150,.28)";
      for (let k = 0; k < 18; k++) { const a = (k / 18) * Math.PI * 2; g.beginPath(); g.moveTo(256, 300); g.lineTo(256 + Math.cos(a) * 800, 300 + Math.sin(a) * 800); g.lineTo(256 + Math.cos(a + 0.12) * 800, 300 + Math.sin(a + 0.12) * 800); g.closePath(); g.fill(); }
    });
    this.rays = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: raysTex, fog: false }));
    this.rays.layers.set(NOINK); this.rays.visible = false; R.add(this.rays);
  }
  todos() { return this.ents.map((e) => e.c); }
  ent(c: Char) { return this.ents.find((e) => e.c === c)!; }

  /** o celular na mão direita, a tela virada pra cabeça do dono (ou pro alvo dado); treme = vibrando */
  segura(c: Char, tela: Tela, treme = 0, alvo?: THREE.Vector3, lado: "R" | "L" = "R") {
    const cl = this.ent(c).cel!; cl.g.visible = true; cl.mostra(tela);
    c.root.updateMatrixWorld(true);
    const mao = (lado === "R" ? c.hold : c.holdL).getWorldPosition(V(0, 0, 0));
    const cab = c.head.getWorldPosition(V(0, 0, 0));
    const s = c.root.scale.x, up = V(0, 1, 0);
    cl.g.scale.setScalar(Math.max(0.85, s * 1.15));
    const al = alvo ?? cab;
    cl.g.position.copy(mao).add(up.multiplyScalar(0.08 * cl.g.scale.x)).addScaledVector(al.clone().sub(mao).normalize(), 0.035 * cl.g.scale.x);
    cl.g.lookAt(al);
    if (treme > 0) { cl.g.position.x += Math.sin(treme * 113) * 0.004; cl.g.position.z += Math.cos(treme * 97) * 0.004; cl.g.rotateZ(Math.sin(treme * 131) * 0.08); }
  }
  /** pose de quem olha o celular na mão direita */
  static olha = { fwdR: 1.2, elbowR: 1.55, armR: -0.12, nod: 0.22 };

  /** o gancho (0-1,6 s) e a capa: a Nina em choque, o "?" brilhando do lado do rosto */
  gancho(cam: THREE.PerspectiveCamera, scene: THREE.Scene, u: number, capa = false) {
    this.update(capa ? 33.5 * FPS : 10.0 * FPS, cam, scene);
    const J = this.nina, t = u * 1.6;
    this.todos().forEach((c) => { c.root.visible = false; this.ent(c).cel!.g.visible = false; });
    const P0 = capa ? V(44.6, 0, -14.4) : NINA_P;
    J.root.visible = true; J.root.position.copy(P0); J.root.rotation.set(0, capa ? -Math.PI / 2 + 0.25 : 0, 0);
    const st = sm(u / 0.25);
    J.pose({ t, face: "shock", blink: 0, nod: -0.05, tilt: 0.06 + Math.sin(u * 9) * 0.04, yaw: Math.sin(u * 5) * 0.06, fwdR: 1.75, elbowR: 1.35, armR: 0.35,
      fwdL: 0.7 + 0.4 * st, elbowL: 1.4 + 0.4 * st, armL: 0.35, lean: 0.06 * st, squash: Math.sin(u * 40) * 0.01 });
    J.root.updateMatrixWorld(true);
    const h = J.head.getWorldPosition(V(0, 0, 0));
    const fwd = V(Math.sin(J.root.rotation.y), 0, Math.cos(J.root.rotation.y));
    const side = V(fwd.z, 0, -fwd.x);
    const d = capa ? 1.35 : lerp(1.3, 1.15, sm(u));
    cam.position.copy(h).addScaledVector(fwd, d).addScaledVector(side, capa ? 0.04 : 0.06).add(V(0, capa ? 0.05 : -0.02, 0)); cam.up.set(0, 1, 0);
    cam.lookAt(h.clone().add(V(0, capa ? 0.42 : 0.1, 0)).addScaledVector(side, capa ? 0.02 : 0.06)); cam.fov = 48; cam.near = 0.05; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    this.segura(J, { k: "q" }, capa ? 0 : t * 2, cam.position);
    if (capa) {
      // o Kadu atrás da Nina (à esquerda no quadro), olhando pra cima; a casquinha gigante inclinada em cima dele
      const K = this.kadu, kp = P0.clone().addScaledVector(fwd, -1.4).addScaledVector(side, -0.62);
      K.root.visible = true; K.root.position.copy(kp); K.root.rotation.set(0, J.root.rotation.y + 0.35, 0);
      K.pose({ t: 1.2, face: "shock", blink: 0, fwdR: 1.2, elbowR: 1.55, armR: -0.12, nod: -0.45, lean: -0.08 });
      this.segura(K, { k: "casq", u: 0.5 });
      this.braco.visible = false;
      this.casq.position.copy(kp).add(V(0, 2.3, 0)).addScaledVector(side, 0.25); this.casq.rotation.set(0.15, 0, 0.28);
      this.c.sky.visible = false;
      const f = new THREE.Vector3(); cam.getWorldDirection(f);
      // os raios logo na frente da fachada das lojas (x = 48), atrás do Kadu e da casquinha
      const dr = 3.5; this.rays.visible = true; this.rays.position.copy(cam.position).addScaledVector(f, dr); this.rays.quaternion.copy(cam.quaternion);
      const hgt = 2 * dr * Math.tan((cam.fov * Math.PI) / 360); this.rays.scale.set(hgt * 0.7, hgt * 1.05, 1);
      this.c.hemi.color.set("#fff4e6"); this.c.hemi.groundColor.set("#a08070"); this.c.hemi.intensity = 1.25;
      this.sun.color.set("#fff3e0"); this.sun.intensity = 2.2;
      scene.fog = null;
    } else { this.c.sky.visible = true; this.rays.visible = false; this.braco.visible = true; }
    this.sun.position.copy(h).addScaledVector(V(0.45, 0.8, 0.6).normalize(), 120); this.sun.target.position.copy(h);
    const sc = this.sun.shadow.camera; sc.left = -3; sc.right = 3; sc.top = 3; sc.bottom = -3; sc.near = 50; sc.far = 600; sc.updateProjectionMatrix();
    return h;
  }

  /** pose de tudo no tempo t (s) */
  update(f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = shotAt(f), id = s.id, C = this.c;
    const k = camAt(f);
    cam.position.copy(k.pos); cam.up.set(0, 1, 0); cam.lookAt(k.look); cam.rotateZ(k.roll);
    cam.fov = k.fov; cam.near = 0.05; cam.far = 2500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    cam.layers.enable(NOINK);

    // ---- luz: dia, ou fim de tarde na sorveteria (cenas 14-24)
    const tarde = id >= 14 && id <= 24;
    const L = tarde
      ? { top: "#4f6fc8", hor: "#ffc690", hc: "#ffe2c4", hg: "#a08070", hi: 1.0, sc: "#ffc68a", si: 2.4 }
      : { top: "#3f86d8", hor: "#c4dcf2", hc: "#dcecff", hg: "#b49a78", hi: 1.05, sc: "#fff3e0", si: 2.3 };
    const sky = (C.sky.material as THREE.ShaderMaterial).uniforms;
    (sky.top.value as THREE.Color).set(L.top); (sky.hor.value as THREE.Color).set(L.hor); C.fog.color.set(L.hor);
    C.sky.visible = true; this.rays.visible = false;
    C.hemi.color.set(L.hc); C.hemi.groundColor.set(L.hg); C.hemi.intensity = L.hi;
    this.sun.color.set(L.sc); this.sun.intensity = L.si; this.sun.shadow.normalBias = 0.03;
    const aberto = [1, 3, 6, 14, 16, 25, 27].includes(id);
    C.luz(k.look.clone(), aberto ? 16 : 9, tarde ? V(-0.75, 0.42, 0.3) : undefined);
    C.ceu(cam, scene, aberto ? 100 : 70, aberto ? 600 : 420);
    C.carros.forEach((c) => (c.visible = false));

    // ---- todo mundo escondido; cada cena mostra quem precisa
    this.todos().forEach((ch) => { ch.root.visible = false; ch.root.position.set(0, -50, 0); ch.root.rotation.set(0, 0, 0); this.ent(ch).cel!.g.visible = false; });
    this.bolas.forEach((b) => (b.visible = false));
    this.casq.position.copy(CASQ); this.casq.rotation.set(0, 0, 0);
    const J = this.nina, K = this.kadu, B = this.bia, La = this.lara, Pi = this.pipo;

    // ---- ajudas
    const blink = (i: number) => { const q = (Math.round(t * FPS) + i * 37) % 71; return q === 0 || q === 3 ? 0.5 : q === 1 || q === 2 ? 1 : 0; };
    const place = (ch: Char, p: THREE.Vector3, ry: number) => { ch.root.visible = true; ch.root.position.copy(p); ch.root.rotation.set(0, ry, 0); };
    const sway = (q: number, a = 1) => ({ tilt: Math.sin(t * 2.3 + q) * 0.08 * a, nod: Math.sin(t * 1.9 + q * 2) * 0.06 * a, yaw: Math.sin(t * 1.7 + q * 3) * 0.12 * a });
    const path = (pts: THREE.Vector3[], t0: number, v: number) => {
      let d = Math.max(0, (t - t0) * v); const dist = d;
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1], Ln = a.distanceTo(b);
        if (d <= Ln || i === pts.length - 2) { const u = Math.min(1, d / Ln); return { p: a.clone().lerp(b, u), ry: yawTo(a, b), moving: t > t0 && !(i === pts.length - 2 && u >= 1), dist }; }
        d -= Ln;
      }
      return { p: pts[pts.length - 1].clone(), ry: 0, moving: false, dist };
    };
    const passo = (ch: Char, dist: number) => (dist * 1.45) / ch.root.scale.x;
    const anda = (ch: Char, pts: THREE.Vector3[], t0: number, v: number, ryFim: number, extra: Parameters<Char["pose"]>[0] = {}) => {
      const w = path(pts, t0, v); place(ch, w.p, w.moving ? w.ry : ryFim);
      ch.pose({ t, walk: w.moving ? passo(ch, w.dist) : undefined, ...extra }); return w;
    };
    const ri = (ch: Char, q: number, forte = 1, extra: Parameters<Char["pose"]>[0] = {}) => ch.pose({ t, face: "laugh", blink: 0, lean: 0.12 * forte + Math.abs(Math.sin(t * 9 + q)) * 0.06 * forte, hop: Math.max(0, Math.sin(t * 8 + q)) * 0.02 * forte,
      fwdL: 0.6, elbowL: 1.7, armL: 0.1, nod: -0.12, tilt: Math.sin(t * 6 + q) * 0.1, ...extra });
    const sentado = (ch: Char, p: THREE.Vector3) => place(ch, V(p.x - 0.57, sentaY(ch.root.scale.x), p.z), Math.PI / 2);
    const noChao = (ch: Char, p: THREE.Vector3, ry: number) => place(ch, p.clone().add(V(0, -0.45 * ch.root.scale.x, 0)), ry);
    const cabeca = (ch: Char) => { ch.root.updateMatrixWorld(true); return ch.head.getWorldPosition(V(0, 0, 0)); };
    const olha = (extra: Parameters<Char["pose"]>[0] = {}) => ({ t, ...CelularWorld.olha, ...extra });
    /** bola em arco de A até B entre t0 e t1 (altura h no meio) */
    const arco = (b: THREE.Mesh, A: THREE.Vector3, Bp: THREE.Vector3, t0: number, t1: number, h: number) => {
      const u = clamp01((t - t0) / (t1 - t0)); b.visible = true; b.position.copy(A).lerp(Bp, u); b.position.y += Math.sin(u * Math.PI) * h; b.rotation.set(u * 12, 0, u * 7); return u;
    };
    /** bola rolando no chão de A até B */
    const rola = (b: THREE.Mesh, A: THREE.Vector3, Bp: THREE.Vector3, t0: number, t1: number) => {
      const u = sm((t - t0) / (t1 - t0)); b.visible = true; b.position.copy(A).lerp(Bp, u); b.position.y = 0.11; b.rotation.set(0, yawTo(A, Bp), 0); b.rotateX(u * A.distanceTo(Bp) / 0.11); return u;
    };
    const ball0 = this.bolas[0], ball1 = this.bolas[1];
    const tf = (t - (shotAt(f).a / FPS)) / ((s.b - s.a) / FPS);   // 0..1 dentro da cena
    void tf;

    // ================= a praça
    if (id === 1 || id === 2) {
      // o homem olhando o celular: a bola (do menino) rola na direção dele; ele dá um passo pro lado sem tirar o olho da tela
      const H = this.homem, desvia = sm((t - 2.8) / 0.45);
      place(H, HOMEM.clone().add(V(0.65 * desvia, 0, 0)), -Math.PI / 2 - 0.3);
      H.pose(olha({ walk: desvia > 0.02 && desvia < 0.98 ? desvia * 0.9 : undefined, blink: blink(1), face: "smile", ...sway(1, 0.3), nod: 0.22 }));
      const u = id === 1 ? (t - 1.6) / 2.7 : 1;
      if (id === 2 && t > 5.48) H.pose(olha({ fwdR: lerp(1.2, 0.3, sm((t - 5.25) / 0.3)), elbowR: lerp(1.55, 0.5, sm((t - 5.25) / 0.3)), face: "smile", blink: blink(1) }));
      this.segura(H, { k: "bola", u: id === 1 ? clamp01(u + 0.35) : clamp01((t - 4.3) / 1.0), cor: "#3f8f6a" });
      const MP = V(6.3, 0, 11.2), M = this.menino; place(M, MP, Math.PI); M.pose({ t, face: "grin", blink: blink(2), fwdR: lerp(0.9, 0.2, sm((t - 2.1) / 0.4)), elbowR: 0.6, ...sway(2, 0.5) });
      if (id === 1) rola(ball0, V(6.35, 0, 10.6), V(6.35, 0, 1.6), 2.2, 4.3);
    }
    if (id === 3) {
      // todo mundo desvia antes: o homem dá um passo, o menino se abaixa (outra bola voando), a senhora pula a bola
      const H = this.homem, Sh = this.senhora, M = this.menino;
      const d2 = sm((t - 5.95) / 0.35);
      place(H, V(6.2 + 0.6 * d2, 0, 7.7), yawTo(V(6.2, 0, 7.7), V(8.4, 0, -0.2)) + 0.7); H.pose(olha({ walk: d2 > 0.02 && d2 < 0.98 ? d2 : undefined, face: "smile", blink: blink(1) })); this.segura(H, { k: "bola", u: clamp01((t - 5.6) / 1.2), cor: "#3f8f6a" });
      const ab = pulse(t, 6.95, 0.25);
      place(M, V(7.3, 0, 5.5), yawTo(V(7.3, 0, 5.5), V(8.4, 0, -0.2)) + 0.7); M.pose(olha({ lean: -0.2 * ab, nod: 0.22 + 0.25 * ab, sit: 0.4 * ab, face: "grin", blink: blink(2) }));
      M.root.position.y -= 0.05 * ab; this.segura(M, { k: "bola", u: clamp01((t - 6.0) / 1.4), cor: "#e2853a" });
      const p1 = sm((t - 6.95) / 0.2) - sm((t - 7.55) / 0.25);
      place(Sh, V(5.9, 0, 3.6), yawTo(V(5.9, 0, 3.6), V(8.4, 0, -0.2)) + 0.8); Sh.pose(olha({ hop: 0.26 * p1, face: "smile", blink: blink(3), nod: 0.24 }));
      this.segura(Sh, { k: "bola", u: clamp01((t - 6.4) / 1.6), cor: "#8a5ad8" });
      rola(ball0, V(6.0, 0, 10.4), V(6.0, 0, 0.9), 5.6, 8.2);
      if (t > 6.55 && t < 7.4) { ball1.visible = true; const u = clamp01((t - 6.6) / 0.7); ball1.position.set(lerp(10.0, 5.2, u), 1.25 + Math.sin(u * Math.PI) * 0.35, lerp(5.2, 5.6, u)); }
    }
    if (id === 4) {
      // a Nina andando com o celular na mão; a bola do menino acerta a cabeça dela
      const w = anda(J, [NINA_P.clone().add(V(-0.9, 0, 0.2)), NINA_P.clone().add(V(0.4, 0, 0.0))], 8.2, 1.0, Math.PI / 2 + 0.2, {});
      const bonk = pulse(t, 8.85, 0.12), atras = sm((t - 8.8) / 0.25);
      J.pose({ t, walk: t < 8.8 ? passo(J, w.dist) : undefined, ...CelularWorld.olha, face: t > 8.8 ? "shock" : "neutral", blink: blink(4), nod: lerp(0.22, -0.12, atras), tilt: 0.18 * bonk + 0.08 * atras, lean: 0.12 * atras, squash: 0.06 * bonk });
      this.segura(J, { k: "q" });
      const hc = cabeca(J);
      if (t < 8.86) arco(ball0, V(8.6, 0.3, 6.6), hc.clone().add(V(0.05, 0.16, 0)), 8.25, 8.86, 0.9);
      else { const u = clamp01((t - 8.86) / 0.5); ball0.visible = true; ball0.position.copy(hc).add(V(-0.8 * u, 0.2 + Math.sin(u * Math.PI) * 0.6 - u * 1.2, 0.9 * u)); ball0.position.y = Math.max(0.11, ball0.position.y); }
      const M = this.menino; place(M, V(8.9, 0, 6.3), yawTo(V(8.9, 0, 6.3), NINA_P)); M.pose({ t, face: t > 8.9 ? "laugh" : "grin", blink: blink(2), fwdR: lerp(1.8, 0.6, sm((t - 8.25) / 0.3)), elbowR: 0.3, lean: 0.05 });
    }
    if (id === 5) {
      // a tela dela: só o "?". Depois ela sacode o celular e nada muda
      place(J, NINA_P.clone().add(V(0.4, 0, 0.0)), Math.PI / 2 + 0.2);
      const sac = t > 10.55 ? Math.sin((t - 10.55) * 26) * Math.min(1, (t - 10.55) * 3) * (1 - sm((t - 11.7) / 0.3)) : 0;
      J.pose(olha({ face: t > 10.4 ? "worry" : "neutral", blink: blink(4), fwdR: 1.2 + sac * 0.25, elbowR: 1.55 - sac * 0.2, nod: 0.26, tilt: 0.06 + sac * 0.05 }));
      this.segura(J, { k: "q" });
    }

    // ================= a quadra (queimada)
    const fila = [Pi, La, B, this.kids[0], this.kids[1]];
    const filaP = (i: number) => QUADRA.clone().add(V(-2.2 + i * 1.15, 0, (i % 2) * 0.7));
    if (id === 6 || id === 7 || id === 8) {
      const des = (i: number) => sm((t - 13.45 - i * 0.03) / 0.22) - sm((t - 13.95 - i * 0.03) / 0.3);
      fila.forEach((c, i) => {
        const p = filaP(i), lado = i % 2 ? 1 : -1;
        place(c, p.clone().add(V(0.45 * lado * des(i), 0, 0)), Math.PI + (i - 2) * 0.12);
        c.pose(olha({ face: id >= 7 && t > 14.7 ? "laugh" : "grin", blink: blink(5 + i), hop: 0.14 * des(i), lean: 0.06 * des(i), tilt: 0.25 * lado * des(i), ...(id >= 7 && t > 14.7 ? { lean: 0.1, nod: -0.1 } : {}) }));
        this.segura(c, { k: "bola", u: clamp01((t - 12.3) / 2.0), cor: ["#4fb06a", "#ff8ab8", "#ffd23a", "#e2453c", "#3f6fb5"][i] });
      });
      // a Nina no meio da fila, olhando o "?"
      const NP = QUADRA.clone().add(V(0.75, 0, -0.9));
      place(J, NP, Math.PI);
      const hit = id === 7 ? pulse(t, 14.72, 0.12) : 0, abraca = sm((t - 14.72) / 0.25);
      if (id === 6) { J.pose(olha({ face: "worry", blink: blink(4), ...sway(4, 0.3), nod: 0.26 })); this.segura(J, { k: "q" }); }
      else J.pose({ t, face: t > 14.7 ? "shock" : "worry", blink: 0, fwdL: lerp(0.4, 1.25, abraca), fwdR: lerp(1.2, 1.25, abraca), elbowL: lerp(0.5, 1.9, abraca), elbowR: lerp(1.55, 1.9, abraca), armL: -0.2 * abraca, armR: -0.2 * abraca, lean: -0.12 * hit + 0.06 * abraca, squash: 0.08 * hit, nod: 0.12 });
      if (id === 7 && t < 14.6) this.segura(J, { k: "q" });
      // o Kadu do outro lado
      place(K, KADU_Q, yawTo(KADU_Q, NP));
      const lanca = (t0: number) => sm((t - t0) / 0.18);
      if (id === 8) {
        const prep = sm((t - 15.55) / 0.5), sol = lanca(16.25);
        K.pose({ t, face: "angry", blink: blink(7), fwdR: lerp(lerp(0.3, -0.9, prep), 1.6, sol), elbowR: lerp(0.4, 1.4, prep * (1 - sol)), armR: 0.2, fwdL: lerp(0.3, 1.0, prep) * (1 - sol * 0.6), elbowL: 0.8, lean: lerp(0, 0.12, prep) - 0.2 * sol, yaw: 0.05, nod: 0.05, tilt: -0.08 });
        if (t < 16.3) { K.root.updateMatrixWorld(true); ball0.visible = true; ball0.position.copy(K.hold.getWorldPosition(V(0, 0, 0))); }
        else arco(ball0, K.hold.getWorldPosition(V(0, 0, 0)), cabeca(J).add(V(0, -0.35, 0)), 16.3, 16.9, 0.5);
      } else {
        K.pose({ t, face: "grin", blink: blink(7), fwdR: lerp(-0.6, 1.5, lanca(13.15)), elbowR: 0.4, fwdL: 0.5, elbowL: 0.6, lean: -0.1 * lanca(13.15) });
        if (id === 6) { if (t > 13.2) arco(ball0, KADU_Q.clone().add(V(0.2, 1.2, 0)), QUADRA.clone().add(V(0.2, 1.0, 6)), 13.2, 14.1, 0.6); else { K.root.updateMatrixWorld(true); ball0.visible = true; ball0.position.copy(K.hold.getWorldPosition(V(0, 0, 0))); } }
        if (id === 7) {
          if (t < 14.72) arco(ball0, KADU_Q.clone().add(V(0.2, 1.3, 0)), cabeca(J).add(V(0, -0.4, 0.12)), 14.2, 14.72, 0.4);
          else { J.root.updateMatrixWorld(true); ball0.visible = true; ball0.position.copy(cabeca(J).add(V(0, -0.42, -0.18 * J.root.scale.x))); }
        }
      }
    }

    // ================= a sala de aula
    const turma: [Char, number, number][] = [[La, 2, 2], [Pi, 3, 2], [B, 2, 1], [this.kids[2], 3, 1], [this.kids[3], 1, 2], [this.kids[4], 1, 1], [this.kids[5], 3, 0]];
    if (id >= 9 && id <= 13) {
      const riem = id === 10 || id >= 12;
      turma.forEach(([c, r, cc], i) => {
        if (c === B && id === 13) return;
        sentado(c, carteira(r, cc));
        if (c === B) { c.pose({ t, sit: 1, face: id >= 12 ? "sad" : "neutral", blink: blink(9), fwdR: 0.9, elbowR: 1.5, armR: -0.1, fwdL: 0.5, elbowL: 1.2, ...sway(9, 0.25), yaw: id >= 11 ? -0.6 : -0.2 }); this.segura(c, { k: "bola", u: 0.5, cor: "#ffd23a" }); return; }
        if (riem && !(id === 11)) { ri(c, i, c === La ? 1.4 : 1, { sit: 1, fwdR: 1.1, elbowR: 1.5, armR: -0.1 }); this.segura(c, { k: "bola", u: 0.6, cor: "#3f6fb5" }); }
        else { c.pose(olha({ sit: 1, face: id === 11 ? "grin" : "smile", blink: blink(10 + i), ...sway(i, 0.3), nod: 0.25, yaw: id === 11 ? -0.5 : 0 })); this.segura(c, { k: "bola", u: 0.4, cor: "#3f6fb5" }); }
      });
      // o Kadu encostado na parede, do lado de dentro da porta; pede silêncio
      if (id <= 11) {
        place(K, KADU_S, Math.PI / 2 + 0.25);
        const shh = id === 9 ? sm((t - 18.1) / 0.3) : 1;
        K.pose({ t, face: "grin", blink: blink(7), fwdR: lerp(0.3, 2.35, shh), elbowR: lerp(0.4, 2.1, shh), armR: lerp(0.15, -0.35, shh), fwdL: 0.2, elbowL: 0.3, lean: -0.04, yaw: id === 9 ? 0.5 : -0.75, nod: 0.05 });
      }
      if (id === 11) {
        // a Nina entra pela porta, com a bola debaixo do braço, olhando a turma rindo sem entender
        anda(J, [V(12.4, 0, -74.9), NINA_S], 22.95, 1.15, Math.PI / 2, { face: "worry", blink: blink(4), yaw: 0.25, fwdL: 0.35, elbowL: 1.6, armL: 0.1 });
        J.root.updateMatrixWorld(true); ball1.visible = true; ball1.position.copy(J.holdL.getWorldPosition(V(0, 0, 0))).add(V(0, 0.02, 0));
      }
      if (id === 12) {
        // o Kadu pula na frente dela, braços abertos (sem encostar); ela cai sentada; a bola rola
        const pula = sm((t - 24.55) / 0.2);
        place(K, KADU_S.clone().lerp(V(15.35, 0, -73.55), pula), lerp(Math.PI / 2, Math.PI * 0.92, pula));
        K.pose({ t, face: "angry", blink: 0, mouth: 1, armL: lerp(0.15, 1.0, pula), armR: lerp(0.15, 1.0, pula), elbowL: -0.6 * pula, elbowR: -0.6 * pula, fwdL: 0.15, fwdR: 0.15, hop: 0.12 * Math.sin(Math.PI * clamp01((t - 24.55) / 0.3)), lean: -0.08 });
        const cai = sm((t - 24.68) / 0.22);
        if (cai < 0.5) place(J, NINA_S, Math.PI / 2 - 0.25); else noChao(J, NINA_S.clone().add(V(-0.15, 0, 0)), Math.PI / 2 - 0.25);
        J.pose({ t, face: "shock", blink: 0, floor: cai > 0.5 ? 1 : 0, sit: cai < 0.5 ? cai * 1.2 : 0, armL: 0.6 * cai, armR: 0.6 * cai, fwdL: 0.5 * cai, fwdR: 0.5 * cai, elbowL: 0.4, elbowR: 0.4, lean: 0.12 * cai, nod: -0.1 });
        if (cai < 0.5) J.root.position.y -= 0.25 * cai;
        if (t < 24.7) { J.root.updateMatrixWorld(true); ball1.visible = true; ball1.position.copy(J.holdL.getWorldPosition(V(0, 0, 0))); }
        else rola(ball1, NINA_S.clone().add(V(0.25, 0, 0.2)), V(16.15, 0, -75.6), 24.7, 25.6);
      }
      if (id === 13) {
        // a Bia (de pé) pega a bola do chão e entrega pra Nina, que ainda está sentada
        noChao(J, NINA_S.clone().add(V(-0.15, 0, 0)), Math.PI / 2 - 0.25);
        const pega = sm((t - 25.85) / 0.45), da = sm((t - 26.45) / 0.5);
        const BP = V(16.45, 0, -75.25);
        place(B, BP, yawTo(BP, NINA_S) );
        B.pose({ t, face: "smile", blink: blink(9), lean: -0.35 * pega * (1 - da) - 0.1 * da, nod: 0.3 * (1 - da), fwdR: lerp(0.8, 1.2, da) + 0.4 * pega * (1 - da), fwdL: lerp(0.8, 1.2, da) + 0.4 * pega * (1 - da), elbowR: 0.5, elbowL: 0.5, armR: -0.15, armL: -0.15 });
        const recebe = sm((t - 26.7) / 0.4);
        J.pose({ t, floor: 1, face: t > 26.9 ? "smile" : "sad", blink: blink(4), fwdR: lerp(0.4, 1.35, recebe), fwdL: lerp(0.4, 1.35, recebe), elbowR: 0.6, elbowL: 0.6, armR: -0.1, armL: -0.1, nod: -0.15, yaw: 0.25 });
        B.root.updateMatrixWorld(true); J.root.updateMatrixWorld(true);
        const mB = B.hold.getWorldPosition(V(0, 0, 0)).lerp(B.holdL.getWorldPosition(V(0, 0, 0)), 0.5);
        const mJ = J.hold.getWorldPosition(V(0, 0, 0)).lerp(J.holdL.getWorldPosition(V(0, 0, 0)), 0.5);
        ball1.visible = true;
        if (t < 26.0) ball1.position.set(16.15, 0.11, -75.6);
        else if (t < 27.0) ball1.position.copy(mB).add(V(0, -0.06, 0));
        else ball1.position.copy(mJ).add(V(0, -0.04, 0));
        if (t > 26.0 && t < 26.35) ball1.position.lerp(V(16.15, 0.11, -75.6), 1 - sm((t - 26.0) / 0.35));
      }
    }

    // ================= a sorveteria (fim de tarde)
    if (id >= 14 && id <= 24) {
      const vibra = t > 29.2 && t < 30.4 ? t * 40 : 0;
      const queda = (t2: number) => clamp01((t2 - 40.75) / 1.36);     // solta e cai devagar (câmera lenta)
      const solta = t > 38.9;
      const Kcai = sm((t - 40.4) / 0.35);
      // a casquinha: balança e range de 29 a 39 s, solta, cai até 42,11 s, quica, deita e rola meio metro
      const bal = t > 29.6 && !solta ? Math.sin(t * 5.3) * 0.05 * sm((t - 29.6) / 1.5) : 0;
      if (t < 40.75) { this.casq.position.copy(CASQ).add(V(0, solta ? -0.04 : 0, 0)); this.casq.rotation.set(bal * 0.4, 0, bal + (solta ? 0.12 : 0)); }
      else if (t < 42.11) { const u = queda(t); this.casq.position.copy(CASQ).lerp(V(CHAO_CASQ.x, 0.88, CHAO_CASQ.z), u * u); this.casq.rotation.set(0, 0, 0.12 + 0.1 * u); }
      else {
        const u = clamp01((t - 42.11) / 0.35), r = sm((t - 42.3) / 0.9);
        const deita = sm((t - 42.11) / 0.45);
        this.casq.rotation.set(-r * 4.0, 0, lerp(0.22, Math.PI / 2, deita));
        this.casq.position.set(lerp(CHAO_CASQ.x, CHAO_CASQ.x - 0.55, r), lerp(0.88, 0.47, deita) + Math.sin(u * Math.PI) * 0.22, CHAO_CASQ.z);
      }
      // a Nina e a Bia (de um lado), o Kadu embaixo da casquinha, a Lara e o Pipo do outro lado
      place(J, NINA_L, yawTo(NINA_L, KADU_L) - 0.1);
      place(B, BIA_L, yawTo(BIA_L, KADU_L) + 0.15);
      place(La, LARA_L, yawTo(LARA_L, KADU_L) + 0.2);
      place(Pi, PIPO_L, yawTo(PIPO_L, KADU_L) - 0.1);
      const olhaCima = (ch: Char, a: number) => ({ nod: lerp(0.24, -0.45, a) });
      const cimaT = sm((t - 32.0) / 0.5) * (1 - sm((t - 34.4) / 0.3));
      // ---- o Kadu
      if (t < 40.4) {
        place(K, KADU_L, -Math.PI / 2 - 0.35);
        const panico = sm((t - 33.4) / 0.4);
        K.pose(olha({ face: t > 33.0 ? "shock" : t > 29.3 ? "worry" : "grin", blink: t > 33 ? 0 : blink(7), ...olhaCima(K, cimaT), tilt: 0.05 * Math.sin(t * 13) * panico, squash: 0.02 * Math.sin(t * 20) * panico, fwdL: 0.5 * panico, elbowL: 1.2 * panico }));
        this.segura(K, { k: "casq", u: clamp01((t - 29.3) / 9.5) }, vibra);
      } else {
        // levou a bolada no ombro: cai sentado pro lado, ao longo da calçada
        const p = KADU_L.clone().lerp(KADU_CAI, Kcai);
        // cai sentado de frente pra rua (o rosto pra câmera de lado da cena 21); a casquinha cai do lado
        const ky = -Math.PI / 2 - 0.35 + 0.95 * Math.min(1, Kcai / 0.6);
        if (Kcai < 0.6) place(K, p, ky); else noChao(K, p, ky);
        K.pose({ t, face: "shock", blink: 0, floor: Kcai >= 0.6 ? 1 : 0, sit: Kcai < 0.6 ? Kcai : 0, armL: 0.9 * Kcai, armR: 0.5, fwdR: 0.3, fwdL: 0.4, elbowL: 0.4, elbowR: 0.4, tilt: 0.25 * (1 - Kcai), lean: 0.1, yaw: t > 41.6 ? -0.55 : 0.2, nod: t > 41.6 ? 0.1 : -0.05 });
        if (Kcai < 0.6) K.root.position.y -= 0.3 * Kcai;
        if (id >= 22) { const v = sm((t - 44.6) / 0.4); K.pose({ t, floor: 1, face: v > 0.5 ? "worry" : "shock", blink: blink(7), fwdR: 1.2, elbowR: 1.5, armR: -0.1, yaw: lerp(-0.55, 0.2, v), nod: lerp(0.25, 0.0, v), armL: 0.5, elbowL: 0.4 }); if (t < 46.0) this.segura(K, { k: "casq", u: 1, erro: clamp01((t - 44.2) / 0.3) }); }
      }
      // ---- Lara, Pipo e Bia: olham o celular; olham pra cima; ficam parados; depois olham de verdade
      const parados = (ch: Char, i: number, face: Face) => {
        const real = sm((t - 45.0) / 0.45);
        const tela: Tela = t > 44.2 ? { k: "casq", u: 1, erro: clamp01((t - 44.2) / 0.3) } : { k: "casq", u: clamp01((t - 29.3) / 9.5) };
        if (t < 39.5) { ch.pose(olha({ face, blink: t > 33.1 && t < 38 ? 0 : blink(i), ...olhaCima(ch, cimaT), ...(t > 33.1 && t < 39 ? {} : sway(i, 0.3)) })); this.segura(ch, tela, vibra + i); }
        else if (t < 41.6) { const a = sm((t - 39.6) / 0.25); ch.pose({ t, face: "shock", blink: 0, fwdL: 1.6 * a, fwdR: 1.6 * a, elbowL: 2.2 * a, elbowR: 2.2 * a, armL: -0.2, armR: -0.2, lean: 0.08 * a, nod: -0.05 }); }
        else if (t < 44.0) ch.pose({ t, face: "shock", blink: blink(i), fwdL: 1.2, elbowL: 1.9, armL: -0.1, fwdR: 0.4, elbowR: 0.5, ...sway(i, 0.3), nod: -0.02 });
        else { ch.pose(olha({ face: real > 0.5 ? "shock" : "worry", blink: blink(i), nod: lerp(0.24, -0.02, real), fwdR: lerp(1.2, 0.8, real), elbowR: lerp(1.55, 1.2, real) })); this.segura(ch, tela); }
      };
      parados(La, 11, t > 32 ? "shock" : "worry"); parados(Pi, 12, t > 32 ? "shock" : "worry");
      // ---- a Bia, do lado da Nina
      if (t < 46.3) parados(B, 13, t > 32 ? "shock" : "worry");
      else { B.pose({ t, face: "smile", blink: blink(13), ...sway(13, 0.4), yaw: -0.5, fwdR: 0.3, elbowR: 0.5 }); }
      // ---- a Nina
      if (t < 38.6) {
        const olhaK = id === 18 && t > 37.25 ? sm((t - 37.25) / 0.35) : 0;
        J.pose(olha({ face: t > 37.2 ? "worry" : t > 32 ? "shock" : "neutral", blink: blink(4), ...olhaCima(J, cimaT), ...(olhaK > 0 ? { nod: lerp(0.24, 0, olhaK), yaw: 0.15 * olhaK } : {}) }));
        this.segura(J, { k: "q" }, t > 29.2 && t < 30.4 ? 0 : 0);
      } else if (t < 39.75) {
        // guarda o celular (a mão vai pro bolso) e pega a bola com as duas mãos
        const g1 = sm((t - 38.6) / 0.3), g2 = sm((t - 39.05) / 0.35);
        J.pose({ t, face: "angry", blink: blink(4), fwdR: lerp(1.2, 0.1, g1) + lerp(0, 1.0, g2), elbowR: lerp(1.55, 0.3, g1) + 0.4 * g2, armR: lerp(-0.12, 0.1, g1) - 0.25 * g2, fwdL: lerp(0.4, 1.0, g2), elbowL: lerp(1.6, 0.7, g2), armL: -0.25 * g2, nod: 0.05, lean: 0.04 });
        if (g1 < 0.9) this.segura(J, { k: "q" });
      } else if (t < 40.4) {
        const sw = sm((t - 39.55) / 0.3);
        J.pose({ t, face: "angry", blink: 0, fwdR: lerp(-1.0, 1.6, sw), elbowR: lerp(1.2, 0.2, sw), armR: 0.15, fwdL: lerp(1.0, 0.4, sw), elbowL: 0.6, lean: lerp(0.12, -0.18, sw), nod: 0.05 });
      } else if (t < 46.3) {
        J.pose({ t, face: t > 41.8 && t < 44 ? "shock" : "worry", blink: blink(4), fwdR: 0.6, elbowR: 0.6, fwdL: 0.3, elbowL: 0.5, ...sway(4, 0.3), lean: -0.04 });
      } else if (t < 48.2) {
        // tira o celular e olha o "?": sorri pela primeira vez
        const sai = sm((t - 46.35) / 0.35), sorri = t > 47.2;
        J.pose(olha({ face: sorri ? "grin" : "neutral", blink: blink(4), fwdR: lerp(0.2, 0.85, sai), elbowR: lerp(0.3, 1.45, sai), nod: 0.3 }));
        this.segura(J, { k: "q" });
      } else {
        // ergue o celular com o "?" pro céu (a tela virada pra câmera)
        const ergue = sm((t - 48.3) / 0.6);
        J.pose({ t, face: "grin", blink: blink(4), fwdR: lerp(1.2, 2.55, ergue), elbowR: lerp(1.55, 0.35, ergue), armR: lerp(-0.12, 0.15, ergue), nod: lerp(0.2, -0.3, ergue), lean: 0.06 * ergue, fwdL: 0.3, elbowL: 0.5 });
        this.segura(J, { k: "q" }, 0, cam.position);
      }
      // a bola: na mão da Nina até o arremesso, voa até o ombro do Kadu e quica pra rua
      J.root.updateMatrixWorld(true);
      const mao = J.hold.getWorldPosition(V(0, 0, 0)).lerp(J.holdL.getWorldPosition(V(0, 0, 0)), t < 39.5 ? 0.5 : 0);
      if (t <= 39.05) { ball1.visible = true; ball1.position.copy(J.holdL.getWorldPosition(V(0, 0, 0))).add(V(0, 0.02, 0)); }
      else if (t < 39.72) { ball1.visible = true; ball1.position.copy(mao).add(V(0, 0.04, 0)); }
      else if (t >= 39.72 && t < 40.37) { K.root.updateMatrixWorld(true); const ombroK = K.armL.root.getWorldPosition(V(0, 0, 0)); arco(ball1, mao, ombroK, 39.72, 40.37, 0.45); }
      else if (t >= 40.37 && t < 41.6) { const u = clamp01((t - 40.37) / 1.1); ball1.visible = true; ball1.position.set(lerp(46.0, 44.4, u), Math.max(0.11, 1.0 + Math.sin(u * Math.PI) * 0.5 - u * 1.2), lerp(-12.2, -13.4, u)); }
      else if (t >= 41.6 && t < 46.3) { ball1.visible = true; ball1.position.set(44.4, 0.11, -13.4); }
    }

    // ================= outro dia, a quadra: o Kadu escolhe a Nina
    if (id >= 25) {
      const F = (i: number) => V(-8.2 + i * 1.05, 0, -73.2);
      const linha = [J, La, B, this.kids[0], this.kids[1], this.kids[2]];
      const KP = V(-6.0, 0, -76.2), PP = V(-4.4, 0, -76.0);
      const vai = id === 27 ? 1 : sm((t - 52.45) / 0.6);
      linha.forEach((c, i) => {
        const p = c === J ? F(i).lerp(KP.clone().add(V(-0.9, 0, -0.1)), sm((t - 52.6) / 1.4)) : F(i);
        if (c === J && t > 52.6 && t < 54.0) anda(c, [F(i), KP.clone().add(V(-0.9, 0, -0.1))], 52.6, 1.3, yawTo(F(i), KP), { face: "grin", blink: blink(4) });
        else place(c, p, c === J && t > 53.9 ? Math.PI * 0.95 : yawTo(p, KP));
        if (c === J) { if (!(t > 52.6 && t < 54.0)) J.pose({ t, face: t > 51.9 ? "shock" : "neutral", blink: blink(4), ...sway(4, 0.4), fwdR: t > 51.9 && t < 52.6 ? 1.6 : 0.2, elbowR: t > 51.9 && t < 52.6 ? 2.3 : 0.4, armR: -0.2 }); if (id === 27) J.pose({ t, face: "laugh", blink: blink(4), armL: 2.4, elbowL: 0.3, fwdR: 0.4, elbowR: 0.5, hop: Math.max(0, Math.sin(t * 8)) * 0.04 }); }
        else if (c === La) La.pose({ t, face: t > 52.0 ? "shock" : "proud", blink: blink(11), fwdR: 1.2, elbowR: 1.6, fwdL: 1.2, elbowL: 1.6, armL: 0.2, armR: 0.2, nod: -0.1, tilt: 0.12 });
        else if (c === B) B.pose({ t, face: t > 52.0 ? "laugh" : "smile", blink: blink(13), armR: t > 52.1 ? 2.3 : 0.2, elbowR: 0.4, ...sway(13, 0.4) });
        else c.pose({ t, face: t > 52.0 ? "shock" : "smile", blink: blink(20 + i), ...sway(20 + i, 0.4) });
      });
      // os capitães
      place(Pi, PP, yawTo(PP, F(2))); Pi.pose({ t, face: "grin", blink: blink(12), fwdL: 0.5, elbowL: 1.4, ...sway(12, 0.4) });
      place(K, KP, yawTo(KP, F(0)) * (1 - vai) + (id === 27 ? yawTo(KP, F(2)) : yawTo(KP, F(0))) * vai);
      if (id === 25) {
        const ap = sm((t - 51.7) / 0.25);
        K.pose({ t, face: t > 51.7 ? "grin" : "neutral", blink: blink(7), fwdR: lerp(0.3, 1.55, ap), elbowR: lerp(0.4, 0.12, ap), armR: -0.05, fwdL: 0.6, elbowL: 1.6, ...sway(7, 0.3) });
      } else if (id === 26) {
        K.pose(olha({ face: t > 55.2 ? "grin" : t > 54.9 ? "shock" : "smile", blink: blink(7), nod: t > 55.3 ? 0.05 : 0.24 }));
        const u = clamp01((t - 54.35) / 0.9);
        this.segura(K, t < 54.35 ? { k: "time", u: (t - 53.45) / 1.0 } : { k: "glitch", u });
      } else {
        K.pose({ t, face: "laugh", blink: blink(7), armR: 2.3, elbowR: 0.3, fwdL: 0.4, elbowL: 0.6, hop: Math.max(0, Math.sin(t * 8 + 1)) * 0.04 });
      }
      if (id === 25) { ball0.visible = true; ball0.position.set(-5.3, 0.11, -76.6); }
    }

    // ================= câmeras que seguem os bonecos (closes de tela e de rosto)
    const ov = (pos: THREE.Vector3, look: THREE.Vector3, fov: number) => {
      cam.position.copy(pos); cam.up.set(0, 1, 0); cam.lookAt(look); cam.fov = fov; cam.near = 0.02; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    };
    /** por cima do ombro direito, olhando a tela do celular */
    const tela = (ch: Char, fov = 42, zoom = 0) => {
      const g = this.ent(ch).cel!.g; if (!g.visible) return; g.updateMatrixWorld(true);
      const ph = g.getWorldPosition(V(0, 0, 0)), hd = cabeca(ch);
      const v = hd.clone().sub(ph).normalize(), up = V(0, 1, 0), side = v.clone().cross(up).normalize();
      // ponto de vista do dono: entre o rosto e a tela, o celular enche ~70 % do quadro
      const r = Math.min((0.27 - 0.06 * zoom) * g.scale.x / 0.76, hd.distanceTo(ph) * 0.65);
      ov(ph.clone().addScaledVector(v, Math.cos(0.22) * r).addScaledVector(side, -Math.sin(0.22) * r).add(V(0, 0.012, 0)), ph.clone().add(V(0, 0.008, 0)), fov - 2 * zoom);
    };
    /** de frente pro rosto: d na frente, lado (+ = direita do boneco), dy acima dos olhos */
    const frente = (ch: Char, d: number, lado: number, dy: number, fov: number, olhaDy = -0.06) => {
      const hd = cabeca(ch), ry = ch.root.rotation.y, fw = V(Math.sin(ry), 0, Math.cos(ry)), rt = V(-fw.z, 0, fw.x);
      ov(hd.clone().addScaledVector(fw, d).addScaledVector(rt, lado).add(V(0, dy, 0)), hd.clone().add(V(0, olhaDy, 0)).addScaledVector(rt, lado * 0.3), fov);
    };
    const zz = (a: number, b: number) => clamp01((t - a) / (b - a));
    // no ponto de vista do homem, a mão e os óculos dele (adulto, de perto) tapam a tela: o corpo dele some só nesse close, fora do quadro
    this.homem.root.visible = id === 1 || id === 3;
    if (id === 2) tela(this.homem, 42, zz(4.3, 5.6));
    if (id === 5) { if (t < 10.5) tela(J, 42, zz(9.4, 10.5)); else frente(J, 0.95, -0.25, 0.11, 44, -0.08); }
    if (id === 7) frente(J, 1.5, 0.35, 0.05, 48, -0.25);
    if (id === 8) frente(K, 1.35, 0.45, 0.0, 46, -0.15);
    if (id === 15 && t < 31.95) tela(t < 31.05 ? La : Pi, 42, t < 31.05 ? zz(30.1, 31.05) : zz(31.05, 31.95));
    if (id === 17) { if (t < 35.4) tela(K, 42, zz(34.45, 35.4)); else frente(K, 1.15, 0.2, 0.02, 46); }
    if (id === 18) { if (t < 37.25) tela(J, 42, zz(36.3, 37.25)); else frente(J, 0.95, -0.3, 0.11, 44, -0.08); }
    if (id === 19) frente(J, 1.35, 0.55, 0.05, 48, -0.2);
    if (id === 22 && t < 45.0) tela(La, 42, zz(44.05, 45.0));
    if (id === 23) frente(J, 1.15 - 0.12 * zz(46.3, 48.2), -0.25, 0.11, 44, -0.1);
    if (id === 26) { if (t < 55.3) tela(K, 42, zz(53.45, 55.3)); else frente(K, 1.25, 0.25, 0.02, 44, -0.12); }
  }
}

type V3 = [number, number, number];
type Key = { t: number; pos: V3; look: V3; fov: number; roll?: number };
type Cam = { pos: THREE.Vector3; look: THREE.Vector3; fov: number; roll: number };
const KEYS = (id: number): Key[] => {
  switch (id) {
    case 1: return [{ t: 1.6, pos: [11.2, 2.2, 9.6], look: [6.4, 0.9, 6.2], fov: 50 }, { t: 4.3, pos: [10.6, 1.7, 8.9], look: [6.6, 0.9, 6.0], fov: 46 }];
    case 2: return [{ t: 4.3, pos: [7.45, 1.95, 13.55], look: [6.75, 1.15, 13.2], fov: 44 }, { t: 5.6, pos: [7.42, 1.92, 13.5], look: [6.75, 1.15, 13.2], fov: 40 }];
    case 3: return [{ t: 5.6, pos: [8.6, 2.1, -0.9], look: [6.4, 0.8, 5.6], fov: 58 }, { t: 8.2, pos: [8.4, 1.95, -0.4], look: [6.4, 0.8, 5.6], fov: 56 }];
    case 4: return [{ t: 8.2, pos: [8.3, 1.4, 11.9], look: [5.0, 0.95, 9.4], fov: 48 }, { t: 9.4, pos: [8.2, 1.36, 11.8], look: [5.2, 1.0, 9.45], fov: 46 }];
    case 5: return [{ t: 9.4, pos: [4.55, 1.45, 14.7], look: [5.25, 0.98, 15.15], fov: 46 }, { t: 10.5, pos: [4.6, 1.43, 14.75], look: [5.25, 0.98, 15.15], fov: 40 }, { t: 10.5, pos: [6.0, 1.22, 15.6], look: [4.8, 1.05, 15.1], fov: 44 }, { t: 12.2, pos: [5.85, 1.2, 15.55], look: [4.8, 1.05, 15.1], fov: 40 }];
    case 6: return [{ t: 12.2, pos: [-2.4, 1.8, -77.6], look: [-5.8, 0.9, -72.6], fov: 52 }, { t: 14.45, pos: [-2.7, 1.7, -77.2], look: [-5.8, 0.9, -72.6], fov: 50 }];
    case 7: return [{ t: 14.45, pos: [-4.6, 1.3, -69.8], look: [-5.85, 0.9, -72.85], fov: 46 }, { t: 15.5, pos: [-4.65, 1.3, -70.0], look: [-5.85, 0.9, -72.85], fov: 44 }];
    case 8: return [{ t: 15.5, pos: [-5.0, 1.3, -76.6], look: [-6.3, 1.05, -79.0], fov: 46 }, { t: 17.2, pos: [-5.15, 1.28, -76.85], look: [-6.3, 1.05, -79.0], fov: 44 }];
    case 9: return [{ t: 17.2, pos: [16.6, 1.45, -75.8], look: [14.4, 1.05, -73.8], fov: 50 }, { t: 19.75, pos: [16.4, 1.42, -75.5], look: [14.4, 1.05, -73.7], fov: 46 }];
    case 10: return [{ t: 19.75, pos: [29.0, 2.0, -73.2], look: [22.1, 0.8, -78.95], fov: 54 }, { t: 22.95, pos: [28.85, 1.95, -73.4], look: [22.1, 0.8, -78.95], fov: 50 }];
    case 11: return [{ t: 22.95, pos: [17.6, 1.4, -76.3], look: [14.2, 1.0, -74.9], fov: 50 }, { t: 24.55, pos: [17.4, 1.38, -76.2], look: [14.6, 1.0, -74.8], fov: 48 }];
    case 12: return [{ t: 24.55, pos: [16.9, 1.3, -76.6], look: [15.0, 0.8, -74.6], fov: 52 }, { t: 25.8, pos: [16.85, 1.28, -76.5], look: [15.0, 0.75, -74.7], fov: 50 }];
    case 13: return [{ t: 25.8, pos: [14.75, 1.45, -77.5], look: [15.9, 0.65, -75.1], fov: 60 }, { t: 27.4, pos: [14.8, 1.42, -77.3], look: [15.9, 0.65, -75.1], fov: 58 }];
    case 14: return [{ t: 27.4, pos: [39.5, 3.4, -20.5], look: [46.3, 1.6, -14.8], fov: 60 }, { t: 30.1, pos: [40.6, 2.6, -21.0], look: [46.3, 1.5, -14.6], fov: 58 }];
    case 15: return [{ t: 30.1, pos: [46.6, 1.35, -8.25], look: [46.6, 0.85, -8.95], fov: 44 }, { t: 31.05, pos: [46.6, 1.33, -8.25], look: [46.6, 0.85, -8.95], fov: 40 }, { t: 31.05, pos: [45.5, 1.32, -8.5], look: [45.6, 0.85, -9.2], fov: 44 }, { t: 31.95, pos: [45.5, 1.3, -8.5], look: [45.6, 0.85, -9.2], fov: 40 }, { t: 31.95, pos: [44.2, 0.9, -14.2], look: [46.15, 3.4, -12.0], fov: 54 }, { t: 33.15, pos: [44.35, 0.9, -14.0], look: [46.15, 3.6, -12.0], fov: 52 }];
    case 16: return [{ t: 33.15, pos: [44.6, 1.8, -21.8], look: [46.1, 2.4, -12.0], fov: 52 }, { t: 34.45, pos: [44.6, 1.78, -21.4], look: [46.1, 2.4, -12.0], fov: 50 }];
    case 17: return [{ t: 34.45, pos: [46.15, 1.5, -11.75], look: [45.75, 1.0, -12.2], fov: 46 }, { t: 35.4, pos: [46.15, 1.48, -11.75], look: [45.75, 1.0, -12.2], fov: 40 }, { t: 35.4, pos: [45.0, 1.35, -12.55], look: [46.15, 1.25, -12.0], fov: 44 }, { t: 36.3, pos: [45.05, 1.35, -12.5], look: [46.15, 1.25, -12.0], fov: 42 }];
    case 18: return [{ t: 36.3, pos: [45.85, 1.32, -17.25], look: [46.05, 0.9, -16.6], fov: 44 }, { t: 37.25, pos: [45.85, 1.3, -17.25], look: [46.05, 0.9, -16.6], fov: 40 }, { t: 37.25, pos: [45.3, 1.15, -15.6], look: [46.0, 1.05, -16.9], fov: 46 }, { t: 38.15, pos: [45.35, 1.15, -15.65], look: [46.0, 1.05, -16.9], fov: 44 }];
    case 19: return [{ t: 38.15, pos: [44.9, 1.25, -15.4], look: [46.05, 0.95, -16.9], fov: 48 }, { t: 39.45, pos: [44.95, 1.22, -15.5], look: [46.05, 0.95, -16.9], fov: 46 }];
    case 20: return [{ t: 39.45, pos: [44.6, 1.7, -21.6], look: [46.1, 1.9, -13.0], fov: 56 }, { t: 41.5, pos: [44.65, 1.7, -21.2], look: [46.1, 1.7, -12.5], fov: 54 }];
    case 21: return [{ t: 41.5, pos: [43.3, 1.3, -11.4], look: [46.2, 0.9, -11.4], fov: 58 }, { t: 44.05, pos: [43.45, 1.28, -11.4], look: [46.2, 0.6, -11.4], fov: 56 }];
    case 22: return [{ t: 44.05, pos: [46.6, 1.35, -8.25], look: [46.6, 0.85, -8.95], fov: 44 }, { t: 45.0, pos: [46.6, 1.33, -8.25], look: [46.6, 0.85, -8.95], fov: 40 }, { t: 45.0, pos: [42.4, 1.6, -12.6], look: [45.95, 0.8, -10.2], fov: 60 }, { t: 46.3, pos: [42.5, 1.58, -12.5], look: [45.95, 0.8, -10.2], fov: 58 }];
    case 23: return [{ t: 46.3, pos: [45.25, 1.15, -15.55], look: [46.0, 1.0, -16.9], fov: 46 }, { t: 48.2, pos: [45.35, 1.12, -15.75], look: [46.0, 1.0, -16.9], fov: 42 }];
    case 24: return [{ t: 48.2, pos: [47.0, 0.55, -15.5], look: [46.2, 1.2, -17.5], fov: 52 }, { t: 50.7, pos: [47.05, 0.5, -15.2], look: [46.2, 1.3, -17.5], fov: 50 }];
    case 25: return [{ t: 50.7, pos: [-6.05, 1.3, -74.6], look: [-6.0, 1.1, -76.2], fov: 50 }, { t: 51.95, pos: [-6.05, 1.3, -74.75], look: [-6.0, 1.1, -76.2], fov: 48 }, { t: 51.95, pos: [-6.2, 1.4, -75.7], look: [-7.4, 1.0, -73.2], fov: 58 }, { t: 53.45, pos: [-6.25, 1.38, -75.8], look: [-7.2, 1.0, -73.4], fov: 56 }];
    case 26: return [{ t: 53.45, pos: [-6.1, 1.55, -76.65], look: [-6.05, 1.0, -75.85], fov: 44 }, { t: 55.3, pos: [-6.1, 1.53, -76.62], look: [-6.05, 1.0, -75.85], fov: 40 }, { t: 55.3, pos: [-6.6, 1.3, -74.6], look: [-6.0, 1.2, -76.2], fov: 46 }, { t: 56.2, pos: [-6.55, 1.3, -74.7], look: [-6.0, 1.2, -76.2], fov: 44 }];
    default: return [{ t: 56.2, pos: [-4.4, 1.9, -70.6], look: [-6.2, 1.0, -74.8], fov: 52 }, { t: 58.0, pos: [-4.6, 3.2, -70.2], look: [-6.4, 0.8, -75.2], fov: 52 }, { t: 60.0, pos: [-3.0, 8.5, -66.0], look: [-6.4, 0.5, -76.0], fov: 52 }];
  }
};
const KICKS = [8.85, 14.72, 24.7, 40.37, 42.11];
export const camAt = (f: number): Cam => {
  const t = f / FPS, s = shotAt(f), ks = KEYS(s.id);
  let i = 0;
  while (i < ks.length - 1 && t >= ks[i + 1].t) i++;
  const a = ks[i], b = ks[Math.min(i + 1, ks.length - 1)];
  const u = b.t > a.t ? (t - a.t) / (b.t - a.t) : 0;
  const w = ks.length > 2 ? sm(u) : lerp(u, sm(u), 0.6);
  const L = (x: V3, y: V3) => V(lerp(x[0], y[0], w), lerp(x[1], y[1], w), lerp(x[2], y[2], w));
  const kick = KICKS.reduce((acc, k) => { const d = t - k; return d >= 0 && d < 0.23 ? acc + (1 - d / 0.23) * 0.02 * (Math.round(d * FPS) % 2 ? 1 : -1) : acc; }, 0);
  const pos = L(a.pos, b.pos); pos.x += kick; pos.y += kick * 0.5;
  return { pos, look: L(a.look, b.look), fov: lerp(a.fov, b.fov, w), roll: lerp(a.roll ?? 0, b.roll ?? 0, w) };
};
/** foco da lente por cena */
export const focusAt = (f: number, w: CelularWorld): THREE.Vector3 => {
  const id = shotAt(f).id, t = f / FPS;
  const head = (c: Char) => (c.root.visible ? c.head.getWorldPosition(V(0, 0, 0)) : camAt(f).look);
  const tela = (c: Char) => (w.ent(c).cel!.g.visible ? w.ent(c).cel!.g.getWorldPosition(V(0, 0, 0)) : head(c));
  switch (id) {
    case 1: case 2: case 3: return head(w.homem);
    case 5: return t < 10.5 ? tela(w.nina) : head(w.nina);
    case 6: return head(w.bia);
    case 8: return head(w.kadu);
    case 9: return head(w.kadu);
    case 10: return head(w.lara);
    case 13: return head(w.bia);
    case 15: return t < 31.05 ? tela(w.lara) : t < 31.95 ? tela(w.pipo) : head(w.kadu);
    case 16: return head(w.kadu);
    case 17: return t < 35.4 ? tela(w.kadu) : head(w.kadu);
    case 18: return t < 37.25 ? tela(w.nina) : head(w.nina);
    case 21: return w.casq.position.clone();
    case 22: return t < 45.0 ? tela(w.lara) : head(w.pipo);
    case 26: return t < 55.3 ? tela(w.kadu) : head(w.kadu);
    default: return head(w.nina);
  }
};
/** desfoque (px a 1080): 0 no gancho e nos planos abertos, 2-3 nos médios, no máximo 4 nos closes de tela */
export const lensAt = (f: number) => {
  const id = shotAt(f).id, t = f / FPS;
  if (t < 12 || [1, 3, 6, 14, 16, 20, 25, 27].includes(id)) return 0;
  if ((id === 15 && t < 31.95) || (id === 17 && t < 35.4) || (id === 18 && t < 37.25) || (id === 22 && t < 45.0) || (id === 26 && t < 55.3)) return 4;
  return 2.5;
};
