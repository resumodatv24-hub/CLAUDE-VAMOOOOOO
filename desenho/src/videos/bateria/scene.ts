// "Nessa cidade, todo mundo nasce com uma bateria em cima da cabeça." — short de 60 s em 3D, na CIDADE PRONTA com o
// ELENCO PRONTO. O protagonista novo é o Theo (a bateria dele vive em 1 %). Toda noite ele passa a carga pra Vó Lurdes;
// a Dona Cida vê pela janela e conta pra cidade; de manhã tem uma fila na porta dele e a bateria dele vai a 100 %.
// A bateria: pilha de 10 gomos (sem número nem texto), boia em cima da cabeça, segue a cabeça e fica sempre de pé,
// virada pra câmera. Tempos = a voz do ElevenLabs encaixada (voz/bateria/words.json).
import * as THREE from "three";
import { Char, toon, Face } from "../cidadepronta/chars";
import { Cidade, V, mesh, box, canvasTex, toonMap } from "../cidadepronta/cidade";
import { pessoa, figurante, rostoFigurante } from "../cidadepronta/elenco";
import { NOINK } from "../pisa/ink";

export const FPS = 30;
export const TOTAL = 60 * FPS;

// palavras (s) — voz/bateria/words.json
export const T = {
  bateria: 2.82, vazia: 4.40, cama: 6.71, theo: 7.73, um: 8.49, nunca: 9.59, subia: 9.98,
  quadra: 11.27, parava: 11.62, corrida: 12.65, aula: 13.72, dormia: 14.07, caderno: 15.11, kadu: 16.21, apelido: 16.68, umPor: 17.38,
  primeiro: 18.31, riu: 18.99, turma: 19.45, escola: 20.61, rua: 22.12, mas: 23.65, sabia: 24.30, toda: 25.12, escondido: 25.97,
  visitava: 27.03, vo: 27.81, ela: 28.53, doente: 29.22, zerada: 30.65, ele: 31.51, segurava: 31.77, mao: 32.43, passava: 32.95,
  carga: 33.48, quase: 34.52, toda2: 34.83, pra: 35.60, sobrava: 36.14, um2: 36.97, uma: 38.27, cida: 39.03, viu: 39.64, janela: 40.39,
  contou: 41.37, inteira: 42.33, manha: 43.61, fila: 45.01, porta: 45.47, ninguem: 46.47, riu2: 46.96, cada: 47.65, encostou: 48.07,
  mao2: 48.62, dez: 49.48, cinquenta: 50.77, noventa: 51.78, ultima: 53.31, kadu2: 54.33, cem: 55.11, cento3: 55.57, comenta: 56.70,
};

export type Shot = { id: number; a: number; b: number };
const S = (id: number, a: number, b: number): Shot => ({ id, a: Math.round(a * FPS), b: Math.round(b * FPS) });
export const SHOTS: Shot[] = [
  S(1, 0, 4.35),       // (gancho no 0-1,6) aérea descendo no pátio: criançada com bateria verde
  S(2, 4.35, 7.25),    // o quarto da Vó: deitada, a bateria vazia
  S(3, 7.25, 9.35),    // o Theo no pátio: a dele é um fiapo vermelho
  S(4, 9.35, 11.0),    // tapinhas na bateria: não sobe
  S(5, 11.0, 13.45),   // a quadra: para no meio da corrida
  S(6, 13.45, 16.0),   // a sala: dorme no caderno, a Neide para
  S(7, 16.0, 18.2),    // o Kadu aponta: "Um Por Cento"
  S(8, 18.2, 20.05),   // a turma ri
  S(9, 20.05, 21.4),   // o pátio ri
  S(10, 21.4, 23.55),  // a rua ri (a Dona Cida no portão)
  S(11, 23.55, 25.0),  // noite: sai de casa na ponta dos pés
  S(12, 25.0, 26.85),  // entra na casa da Vó
  S(13, 26.85, 28.45), // o quarto: ele entra
  S(14, 28.45, 31.4),  // a Vó doente; ele chega na cama
  S(15, 31.4, 34.45),  // a mão na mão; a carga passando
  S(16, 34.45, 35.5),  // close das duas baterias
  S(17, 35.5, 36.85),  // ajeita o cobertor e sai
  S(18, 36.85, 38.2),  // a rua escura, bocejando
  S(19, 38.2, 41.1),   // a Dona Cida na janela
  S(20, 41.1, 42.3),   // manhã: a fofoca na cerca
  S(21, 42.3, 43.4),   // aérea: a cidade vindo
  S(22, 43.4, 46.4),   // a porta do Theo; a fila
  S(23, 46.4, 47.6),   // ninguém riu (a Lara séria; o Kadu de braços cruzados)
  S(24, 47.6, 49.4),   // a mão do Pipo; a onda de luz na fila
  S(25, 49.4, 50.7),   // close: dez
  S(26, 50.7, 51.7),   // close: cinquenta
  S(27, 51.7, 53.1),   // aérea: noventa e nove
  S(28, 53.1, 55.05),  // a mão do Kadu
  S(29, 55.05, 56.65), // cem por cento
  S(30, 56.65, 60.01), // a câmera sobe; a Vó acena (Comenta CARREGA)
];
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const sm = (x: number) => { const u = clamp01(x); return u * u * u * (u * (6 * u - 15) + 10); };
const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
const yawTo = (from: THREE.Vector3, to: THREE.Vector3) => Math.atan2(to.x - from.x, to.z - from.z);
/** altura de quem está sentado numa cadeira (assento 0,48), pela escala */
const sentaY = (s: number) => 0.12 + 0.62 * (0.76 - s);

// ------------------------------------------------------------------ lugares
const THEO_SC = 0.76;
const THEO_P = V(8, 0, -62);                       // o Theo no pátio (gancho, cenas 3 e 4)
const carteira = (r: number, c: number) => V(17.4 + r * 2.4, 0, -87 + c * 5);   // as 12 carteiras da sala
const NEIDE = V(28.45, 0, -81.3);
// o bairro: a casa do Theo é a da frente z = -20,5 (porta em x = -52); a da Vó é a CASA (porta em (-52, -3))
const PORTA_THEO = V(-51.55, 0, -20.5);
const THEO_F = V(-46.6, 0, -21.4);                 // onde ele fica de manhã, na calçada, virado pra fila (+z)
const FILA_X = -46.6, FILA_Z0 = -20.75, FILA_DZ = 0.75;
const KADU_F = V(-45.3, 0, -23.0);                // o Kadu à parte, de braços cruzados
// o quarto da Vó (cama em (-62.75, 3.6), cabeceira a oeste)
const VO_CABECA = V(-63.3, 0.9, 3.6);
const THEO_CAMA = V(-62.2, 0, 4.47);               // em pé do lado da cama, virado pra ela (-z)
const MAO_VO = V(-62.5, 0.99, 4.05);              // a mão dela em cima do cobertor (a altura sai do cobertor: cobre())
const CIDA_J = V(-61.25, 0, 7.58);                 // lá fora, atrás da janela sul do quarto

// ------------------------------------------------------------------ a bateria
const COR = {
  red: new THREE.MeshBasicMaterial({ color: "#ff3b30" }), yel: new THREE.MeshBasicMaterial({ color: "#ffcf2a" }),
  grn: new THREE.MeshBasicMaterial({ color: "#3ee05a" }), hot: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.55, 2.6, 0.75) }),
};
const shellMat = toon("#fbfaf6"), panelMat = toon("#3a4566");
/** quanto o topo da cabeça (com chapéu) passa do raio da cabeça, em unidades do boneco */
const TOPO: Record<string, number> = { none: 0.02, hair: 0.04, cap: 0.04, curly: 0.08, bun: 0.1, spiky: 0.14, ponytail: 0.04, long: 0.05, bald: 0.0, beanie: 0.17,
  panama: 0.14, top: 0.44, bowler: 0.22, chef: 0.58, helmet: 0.27, police: 0.22, nightcap: 0.42 };
class Bateria {
  g = new THREE.Group();
  gomos: THREE.Mesh[] = [];
  constructor() {
    const g = this.g; g.name = "bateria";
    const add = (m: THREE.Mesh) => { m.name = "bateria"; m.castShadow = false; g.add(m); return m; };
    for (const y of [-0.052, 0.052]) add(new THREE.Mesh(box(0.26, 0.016, 0.08), shellMat)).position.y = y;
    for (const x of [-0.122, 0.122]) add(new THREE.Mesh(box(0.016, 0.12, 0.08), shellMat)).position.x = x;
    add(new THREE.Mesh(box(0.018, 0.05, 0.05), shellMat)).position.x = 0.139;   // o polo, do lado direito
    add(new THREE.Mesh(box(0.228, 0.088, 0.066), panelMat));
    for (let i = 0; i < 10; i++) { const m = add(new THREE.Mesh(box(0.0185, 0.074, 0.082), COR.grn)); m.position.x = -0.1035 + i * 0.023; m.layers.set(NOINK); this.gomos.push(m); }
  }
  /** nível 0..1; 1 % = um fiapo vermelho piscando 2x por segundo; 99 % = dez gomos, o último piscando; cheia = brilha */
  nivel(n: number, t: number, brilho = false) {
    const pisca = Math.floor(t * 4) % 2 === 0;
    const cor = n < 0.25 ? COR.red : n < 0.65 ? COR.yel : brilho && n >= 0.999 ? COR.hot : COR.grn;
    this.gomos.forEach((m, i) => { m.material = cor; m.scale.x = 1; m.position.x = -0.1035 + i * 0.023; });
    if (n <= 0.02) {
      this.gomos.forEach((m, i) => (m.visible = i === 0 && pisca));
      const m = this.gomos[0]; m.scale.x = 0.32; m.position.x = -0.1035 - 0.0185 * 0.34;
      return;
    }
    const k = Math.min(10, Math.ceil(n * 10 - 0.05));
    this.gomos.forEach((m, i) => (m.visible = i < k && !(i === k - 1 && n > 0.95 && n < 0.999 && !pisca)));
  }
}

// ------------------------------------------------------------------ luzinhas (a carga passando, a onda da fila)
const dotTex = canvasTex(64, 64, (g) => {
  const gr = g.createRadialGradient(32, 32, 2, 32, 32, 30); gr.addColorStop(0, "rgba(255,255,240,1)"); gr.addColorStop(0.35, "rgba(170,255,140,0.9)"); gr.addColorStop(1, "rgba(80,230,90,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
});
const sprite = (size: number) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, transparent: true, depthWrite: false, color: new THREE.Color(1.6, 1.8, 1.4) })); s.scale.setScalar(size); s.layers.set(NOINK); s.visible = false; return s; };

// ------------------------------------------------------------------ o mundo
type Ent = { c: Char; b: Bateria; nome: string; deitada?: boolean };
export class BateriaWorld {
  c = new Cidade();
  root: THREE.Group;
  sun: THREE.DirectionalLight;
  theo: Char; kadu: Char; lurdes: Char; cida: Char; lara: Char; neide: Char; pipo: Char; bia: Char; teco: Char; mae: Char; pai: Char;
  jorge: Char; rosa: Char; ze: Char; rita: Char; julia: Char; osvaldo: Char;
  kids: Char[] = []; adults: Char[] = [];
  ents: Ent[] = [];
  fila: Char[] = [];
  orbs: THREE.Sprite[] = []; halos: THREE.Sprite[] = [];
  cobertor: THREE.Mesh; dobra: THREE.Mesh; coberto = false;
  abajur = new THREE.PointLight("#ffcf8a", 0, 6, 1.6);
  brilho = new THREE.PointLight("#8aff7a", 0, 4, 1.6);
  rays: THREE.Mesh;

  constructor() {
    const C = this.c; this.root = C.root; this.sun = C.sun;
    const R = this.root;
    const P = (id: string) => new Char(pessoa(id).look);
    this.theo = new Char({ shirt: "#5fb6e8", pants: "#3f4f7a", skin: "#f6d2b0", hat: "hair", hair: "#3a2418", scale: THEO_SC });
    this.kadu = P("kadu"); this.lurdes = P("lurdes"); this.cida = P("cida"); this.lara = P("lara"); this.neide = P("neide");
    this.pipo = P("pipo"); this.bia = P("bia"); this.teco = P("teco"); this.mae = P("mae"); this.pai = P("pai");
    this.jorge = P("jorge"); this.rosa = P("rosa"); this.ze = P("ze"); this.rita = P("rita"); this.julia = P("julia"); this.osvaldo = P("osvaldo");
    for (let i = 0; i < 8; i++) this.kids.push(new Char(figurante(60 + i * 3, true)));
    for (let i = 0; i < 18; i++) this.adults.push(new Char(figurante(90 + i * 4)));
    const nomes: [Char, string][] = [[this.theo, "Theo"], [this.kadu, "Kadu"], [this.lurdes, "Vó Lurdes"], [this.cida, "Dona Cida"], [this.lara, "Lara"], [this.neide, "Neide"],
      [this.pipo, "Pipo"], [this.bia, "Bia"], [this.teco, "Teco"], [this.mae, "Mãe"], [this.pai, "Pai"], [this.jorge, "Seu Jorge"], [this.rosa, "Dona Rosa"], [this.ze, "Guarda Zé"],
      [this.rita, "Bombeira Rita"], [this.julia, "Doutora Júlia"], [this.osvaldo, "Diretor Osvaldo"],
      ...this.kids.map((c, i) => [c, `criança ${i + 1}`] as [Char, string]), ...this.adults.map((c, i) => [c, `vizinho ${i + 1}`] as [Char, string])];
    for (const [c, nome] of nomes) { R.add(c.root); const b = new Bateria(); R.add(b.g); this.ents.push({ c, b, nome, deitada: c === this.lurdes }); }
    // a fila (da frente pro fim): os amigos, a escola, a cidade e os vizinhos
    this.fila = [this.pipo, this.bia, this.teco, this.lara, this.neide, this.jorge, this.kids[0], this.rosa, this.ze, this.kids[1], this.rita, this.julia, this.osvaldo, this.cida,
      ...this.adults.slice(0, 6), this.kids[2], ...this.adults.slice(6, 12), this.kids[3], ...this.adults.slice(12, 18)];
    // o quarto da Vó: o cobertor por cima dela, remédios no criado-mudo
    const quilt = canvasTex(128, 128, (g) => { g.fillStyle = "#e27aa0"; g.fillRect(0, 0, 128, 128); g.fillStyle = "#f6a6c8"; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) if ((x + y) % 2) g.fillRect(x * 32, y * 32, 32, 32); g.strokeStyle = "#fbfaf6"; g.lineWidth = 3; for (let k = 0; k <= 4; k++) { g.beginPath(); g.moveTo(k * 32, 0); g.lineTo(k * 32, 128); g.stroke(); g.beginPath(); g.moveTo(0, k * 32); g.lineTo(128, k * 32); g.stroke(); } }, [2, 2]);
    const qm = toonMap(quilt); qm.side = THREE.DoubleSide;
    this.cobertor = mesh(new THREE.PlaneGeometry(1, 1, 48, 50).rotateX(-Math.PI / 2), qm, V(0, 0, 0), { cast: false });
    this.cobertor.name = "cobertor"; R.add(this.cobertor);
    this.dobra = mesh(new THREE.SphereGeometry(0.01), qm, V(0, 0, 0), { cast: false }); this.dobra.name = "cobertor"; R.add(this.dobra);
    // a colcha azul da cama da cidade some: o cobertor rosa é o único em cima do colchão
    R.traverse((o) => { if (o.name === "cama" && Math.abs(o.position.x + 62.75) < 0.01) o.children.forEach((m) => { if (Math.abs(m.position.x - 0.33) < 0.01 && Math.abs(m.position.y - 0.6) < 0.01) m.visible = false; }); });
    for (const [x, z, h, cor] of [[-63.62, 4.86, 0.13, "#fbfaf6"], [-63.42, 4.9, 0.1, "#e2853a"], [-63.55, 5.18, 0.16, "#3f8fd2"]] as [number, number, number, string][]) {
      const m = mesh(new THREE.CylinderGeometry(0.03, 0.03, h, 10), toon(cor), V(x, 0.555 + h / 2, z)); m.name = "remédio"; R.add(m);
    }
    R.add(this.abajur, this.brilho);
    for (let i = 0; i < 12; i++) { const s = sprite(0.06); this.orbs.push(s); R.add(s); }
    for (let i = 0; i < this.fila.length + 1; i++) { const s = sprite(0.5); this.halos.push(s); R.add(s); }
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

  /** põe cada bateria em cima da cabeça do dono (de pé, virada pra câmera) */
  baterias(cam: THREE.Camera, t: number, nivel: (c: Char) => number, brilho: (c: Char) => boolean) {
    for (const e of this.ents) {
      const ch = e.c, b = e.b;
      b.g.visible = ch.root.visible;
      if (!b.g.visible) continue;
      ch.root.updateMatrixWorld(true);
      const h = ch.head.getWorldPosition(V(0, 0, 0)), s = ch.root.scale.x;
      const up = e.deitada ? 0.48 : (0.3 + (TOPO[ch.look.hat ?? "none"] ?? 0.04) + 0.12 + 0.06) * s;
      b.g.position.copy(h).add(V(0, up, 0));
      b.g.scale.setScalar(s * (e.deitada ? 1.1 : 1));
      b.g.rotation.set(0, Math.atan2(cam.position.x - b.g.position.x, cam.position.z - b.g.position.z), 0);
      b.nivel(nivel(ch), t, brilho(ch));
    }
  }
  /** molda o cobertor: deitado no colchão, um volume por cima do corpo da Vó, as beiradas caindo pelos lados da cama */
  cobre(V0: Char) {
    V0.root.updateMatrixWorld(true);
    const caixas = [V0.body, V0.legL.root, V0.legR.root].map((o) => new THREE.Box3().setFromObject(o));
    const X0 = -62.9, X1 = -61.68, Z0 = 2.98, Z1 = 4.22, BASE = 0.6, CAI = 0.4, M = 0.12;  // cama: x -63,8..-61,7, z 3,0..4,2, colchão até 0,57
    const sm = (x: number) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };
    // por cima de cada parte (tronco, cada perna) o cobertor sobe até 4 cm acima dela e desce suave nos lados
    const topo = (x: number, z: number) => caixas.reduce((h, bb) => {
      const d = Math.hypot(Math.max(bb.min.x - x, 0, x - bb.max.x), Math.max(bb.min.z - z, 0, z - bb.max.z));
      const k = 1 - sm((d - 0.04) / 0.2);
      return Math.max(h, BASE + (bb.max.y + 0.03 - BASE) * k);
    }, BASE) + 0.006 * Math.sin(x * 23) * Math.sin(z * 17);
    const alt = (x: number, z: number) => {
      const fora = Math.max(x - X1, Z0 - z, z - Z1, 0);
      const h = topo(Math.min(x, X1), Math.min(Math.max(z, Z0), Z1));
      return fora > 0 ? h + (CAI - h) * sm(fora / 0.06) : h;
    };
    const g = this.cobertor.geometry, pos = g.attributes.position as THREE.BufferAttribute, uv = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = X0 + uv.getX(i) * (X1 + M - X0), z = Z0 - M + (1 - uv.getY(i)) * (Z1 + M - (Z0 - M));
      pos.setXYZ(i, x, alt(x, z), z);
    }
    pos.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingBox(); g.computeBoundingSphere();
    // a dobra na beirada de cima (no peito dela): fecha a boca do cobertor
    const pts: THREE.Vector3[] = []; for (let k = 0; k <= 30; k++) { const z = Z0 - M + (k / 30) * (Z1 + M - (Z0 - M)); pts.push(V(X0 + 0.01, alt(X0, z) + 0.005, z)); }
    this.dobra.geometry.dispose(); this.dobra.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.035, 8, false);
    // a mão dela descansa em cima do cobertor
    MAO_VO.y = alt(MAO_VO.x, MAO_VO.z) + 0.035;
  }
  batPos(c: Char) { return this.ent(c).b.g.position.clone(); }

  /** o gancho (0-1,6 s) e a capa: o rosto do Theo no pátio, a bateria vermelha piscando */
  gancho(cam: THREE.PerspectiveCamera, scene: THREE.Scene, u: number, capa = false) {
    this.update(7.6 * FPS, cam, scene);
    const J = this.theo, t = u * 1.6;
    if (capa) {
      this.todos().forEach((c) => (c.root.visible = false));
      J.root.visible = true; J.root.position.set(3000, 0, 0); J.root.rotation.set(0, 0, 0);
      const K = this.kadu; K.root.visible = true; K.root.position.set(3000.42, 0, -1.3); K.root.rotation.set(0, -0.35, 0);
      K.pose({ t: 1.2, face: "laugh", blink: 0, fwdR: 1.55, elbowR: 0.15, armR: -0.15, fwdL: 0.9, elbowL: 1.8, armL: 0.1, lean: 0.12, tilt: 0.15 });
    } else J.root.rotation.set(0, 0, 0);
    const st = sm(u / 0.3);
    J.pose({ t, face: "shock", blink: 0, nod: -0.06, tilt: 0.05 + Math.sin(u * 9) * 0.04, yaw: Math.sin(u * 5) * 0.08,
      fwdL: 0.9 + 0.5 * st, fwdR: 0.9 + 0.5 * st, elbowL: 1.3 + 0.5 * st, elbowR: 1.3 + 0.5 * st, armL: 0.25 + 0.3 * st, armR: 0.25 + 0.3 * st, squash: Math.sin(u * 40) * 0.012 });
    J.root.updateMatrixWorld(true);
    const h = J.head.getWorldPosition(V(0, 0, 0));
    const d = capa ? 1.3 : lerp(1.45, 1.3, sm(u));
    cam.position.copy(h).add(V(capa ? 0.05 : 0.12, capa ? 0.0 : -0.02, d)); cam.up.set(0, 1, 0);
    cam.lookAt(h.clone().add(V(0, capa ? 0.2 : 0.13, 0))); cam.fov = 48; cam.near = 0.05; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    if (capa) {
      this.c.sky.visible = false;
      const f = new THREE.Vector3(); cam.getWorldDirection(f);
      this.rays.visible = true; this.rays.position.copy(cam.position).addScaledVector(f, 6); this.rays.quaternion.copy(cam.quaternion);
      const hgt = 2 * 6 * Math.tan((cam.fov * Math.PI) / 360); this.rays.scale.set(hgt * 0.7, hgt * 1.05, 1);
      this.c.hemi.color.set("#fff4e6"); this.c.hemi.groundColor.set("#a08070"); this.c.hemi.intensity = 1.25;
      this.sun.color.set("#fff3e0"); this.sun.intensity = 2.2;
      scene.fog = null;
    } else { this.c.sky.visible = true; this.rays.visible = false; }
    this.sun.position.copy(h).addScaledVector(V(0.45, 0.8, 0.6).normalize(), 120); this.sun.target.position.copy(h);
    const sc = this.sun.shadow.camera; sc.left = -2.5; sc.right = 2.5; sc.top = 2.5; sc.bottom = -2.5; sc.near = 50; sc.far = 600; sc.updateProjectionMatrix();
    this.baterias(cam, capa ? 0.1 : t, (c) => (c === this.theo ? 0.01 : 1), () => false); // na capa, o risquinho vermelho aceso
    return h;
  }

  /** pose de tudo no tempo t (s) */
  update(f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = shotAt(f), id = s.id, C = this.c;
    const k = camAt(f);
    cam.position.copy(k.pos); cam.up.set(0, 1, 0); cam.lookAt(k.look); cam.rotateZ(k.roll);
    cam.fov = k.fov; cam.near = 0.1; cam.far = 2500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    cam.layers.enable(NOINK);

    // ---- luz e céu: dia, noite (azul-arroxeada, nunca preta) e manhã
    const humor = id <= 10 ? "dia" : id <= 19 ? "noite" : "manha";
    const L = {
      dia: { top: "#3f86d8", hor: "#c4dcf2", hc: "#dcecff", hg: "#b49a78", hi: 1.05, sc: "#fff3e0", si: 2.3 },
      noite: { top: "#2c3478", hor: "#5662a8", hc: "#8492d8", hg: "#3e3e60", hi: 1.0, sc: "#aab8ff", si: 0.85 },
      manha: { top: "#4f92e0", hor: "#ffe2c0", hc: "#fff0dc", hg: "#b49a78", hi: 1.1, sc: "#ffe6bc", si: 2.3 },
    }[humor];
    const sky = (C.sky.material as THREE.ShaderMaterial).uniforms;
    (sky.top.value as THREE.Color).set(L.top); (sky.hor.value as THREE.Color).set(L.hor); C.fog.color.set(L.hor);
    C.sky.visible = true; this.rays.visible = false;
    C.hemi.color.set(L.hc); C.hemi.groundColor.set(L.hg); C.hemi.intensity = L.hi;
    this.sun.color.set(L.sc); this.sun.intensity = L.si; this.sun.shadow.normalBias = 0.03;
    const aberto = [1, 21, 27, 30].includes(id);
    const raio = id === 1 ? lerp(30, 12, sm((t - 1.6) / 2.7)) : aberto ? 20 : [5, 9, 10, 22, 24].includes(id) ? 14 : 9;
    C.luz(k.look.clone(), raio);
    C.ceu(cam, scene, aberto ? 120 : humor === "noite" ? 45 : 80, aberto ? 700 : humor === "noite" ? 280 : 480);
    C.carros.forEach((c) => (c.visible = false));

    // ---- todo mundo escondido; cada cena mostra quem precisa
    this.todos().forEach((ch) => { ch.root.visible = false; ch.root.position.set(0, -50, 0); ch.root.rotation.set(0, 0, 0); ch.legL.tip.visible = true; ch.legR.tip.visible = true; });
    this.orbs.forEach((o) => (o.visible = false)); this.halos.forEach((o) => (o.visible = false));
    this.abajur.intensity = 0; this.brilho.intensity = 0;
    this.cobertor.visible = true; this.dobra.visible = true;
    const J = this.theo;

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
    const ri = (ch: Char, q: number, forte = 1) => ch.pose({ t, face: "laugh", blink: 0, lean: 0.12 * forte + Math.abs(Math.sin(t * 9 + q)) * 0.06 * forte, hop: Math.max(0, Math.sin(t * 8 + q)) * 0.03 * forte,
      fwdL: 0.6, fwdR: 0.6, elbowL: 1.7, elbowR: 1.7, armL: 0.1, armR: 0.1, nod: -0.12, tilt: Math.sin(t * 6 + q) * 0.1 });
    const aponta = (ch: Char, q: number) => ch.pose({ t, face: "laugh", blink: 0, fwdR: 1.45, elbowR: 0.12, armR: -0.05, fwdL: 0.7, elbowL: 1.8, armL: 0.1, lean: 0.1 + Math.abs(Math.sin(t * 9 + q)) * 0.05, nod: -0.08, hop: Math.max(0, Math.sin(t * 8 + q)) * 0.02 });
    const sentado = (ch: Char, p: THREE.Vector3) => place(ch, V(p.x - 0.57, sentaY(ch.root.scale.x), p.z), Math.PI / 2);
    const fala = (a: number, b: number) => (t > a && t < b ? Math.abs(Math.sin(t * 17)) : 0);
    /** leva a mão (R ou L) de ch até o alvo: procura o braço (pra frente e pro lado) que chega mais perto; mover: empurra o boneco no chão o que faltar */
    const alcanca = (ch: Char, lado: "R" | "L", alvo: THREE.Vector3, base: Parameters<Char["pose"]>[0], mover = true) => {
      const kf = lado === "R" ? "fwdR" : "fwdL", ka = lado === "R" ? "armR" : "armL", tip = () => (lado === "R" ? ch.armR.tip : ch.armL.tip).getWorldPosition(V(0, 0, 0));
      let bf = 1.2, ba = 0.1, be = 9;
      for (let f = -0.2; f <= 2.6; f += 0.1) for (let a = -0.4; a <= 1.3; a += 0.1) {
        ch.pose({ ...base, [kf]: f, [ka]: a }); ch.root.updateMatrixWorld(true);
        const e = tip().distanceTo(alvo) + (mover ? Math.abs(tip().y - alvo.y) * 3 : 0); if (e < be) { be = e; bf = f; ba = a; }
      }
      ch.pose({ ...base, [kf]: bf, [ka]: ba }); ch.root.updateMatrixWorld(true);
      if (mover) { const p = tip(); ch.root.position.x += alvo.x - p.x; ch.root.position.z += alvo.z - p.z; ch.root.updateMatrixWorld(true); }
      return [bf, ba] as const;
    };
    const maoNoOmbro = (ch: Char, lado: "R" | "L", alvo: THREE.Vector3, base: Parameters<Char["pose"]>[0]) => alcanca(ch, lado, alvo, base, true);
    const ombro = (ch: Char, lado: "R" | "L") => { ch.root.updateMatrixWorld(true); return (lado === "R" ? ch.armR.root : ch.armL.root).getWorldPosition(V(0, 0, 0)).add(V(0, 0.15 * ch.root.scale.x, 0)); };
    /** bolinhas de luz num arco da bateria A pra B */
    const carga = (A: THREE.Vector3, B: THREE.Vector3, op: number) => {
      if (op <= 0.01) return;
      this.orbs.forEach((o, i) => {
        const u = (t * 0.9 + i / this.orbs.length) % 1, p = A.clone().lerp(B, u); p.y += Math.sin(u * Math.PI) * 0.32;
        o.visible = true; o.position.copy(p); o.material.opacity = op * Math.min(1, Math.sin(u * Math.PI) * 3); o.scale.setScalar(0.05 + 0.03 * Math.sin(t * 7 + i));
      });
      this.brilho.position.copy(A).lerp(B, 0.5).add(V(0, 0.2, 0)); this.brilho.intensity = 2.2 * op;
    };

    /** a Vó deitada de costas na cama (cabeça na cabeceira, a oeste), debaixo do cobertor, a mão esquerda em cima dele */
    const deitaVo = (face: Face) => {
      const V0 = this.lurdes;
      V0.root.visible = true; V0.root.position.set(VO_CABECA.x + 1.46 * V0.root.scale.x, 0.64, VO_CABECA.z); V0.root.rotation.set(-Math.PI / 2, Math.PI / 2, 0, "YXZ");
      // deitada de verdade no colchão: os pés lá embaixo, o tronco um pouco erguido e a cabeça no travesseiro (y 0,9)
      V0.root.rotateOnWorldAxis(V(0, 0, 1), -Math.asin((VO_CABECA.y - 0.04 - 0.64) / (1.46 * V0.root.scale.x)));
      const poseVo = () => {
        alcanca(V0, "L", MAO_VO, { t, face, blink: 1, nod: -0.1, tilt: 0.15, elbowL: 0.15, fwdR: 0.05, elbowR: 0.2, armR: 0.05 }, false);
        V0.body.scale.z *= 0.42; V0.legL.root.rotation.x = 0; V0.legR.root.rotation.x = 0;
      };
      poseVo();
      if (!this.coberto) { this.cobre(V0); this.coberto = true; poseVo(); }
      V0.legL.tip.visible = false; V0.legR.tip.visible = false;
    };

    // níveis das baterias
    const nivTheo = (): number => {
      if (t < 23.55) return 0.01;
      if (t < 31.4) return 0.8;                                         // de noite ele chega carregado
      if (t < 35.5) return lerp(0.8, 0.01, clamp01((t - 32.9) / 2.4)); // e passa quase tudo
      if (t < 38.2) return 0.01;
      if (t < 41.1) return lerp(0.8, 0.01, clamp01((t - 38.6) / 2.3)); // a noite em que a Dona Cida viu
      if (t < 48.3) return 0.01;
      if (t < 49.48) return lerp(0.01, 0.1, clamp01((t - 48.3) / 1.0));
      if (t < 50.77) return lerp(0.1, 0.5, clamp01((t - 50.2) / 0.55));
      if (t < 51.78) return lerp(0.5, 0.99, clamp01((t - 51.3) / 0.45));
      if (t < 55.11) return 0.99;
      return 1;
    };
    const nivVo = (): number => {
      if (t < 31.4) return 0.01;
      if (t < 35.5) return lerp(0.01, 0.8, clamp01((t - 32.9) / 2.4));
      if (t < 38.2) return 0.8;
      if (t < 41.1) return lerp(0.01, 0.8, clamp01((t - 38.6) / 2.3));
      return 1;
    };

    // ============================================================ cenas
    if (id <= 4 && id !== 2) {
      // ---------------- o pátio da escola: criançada correndo com baterias verdes
      const kidsP: THREE.Vector3[] = [V(5.2, 0, -65.5), V(10.8, 0, -66.2), V(3.2, 0, -62.8), V(12.4, 0, -63.0), V(7.6, 0, -68.4), V(1.8, 0, -66.8), V(14.0, 0, -67.4), V(9.6, 0, -70.0)];
      const amigos = [this.pipo, this.bia, this.teco, this.lara];
      [...this.kids, ...amigos].forEach((ch, i) => {
        const c0 = i < 8 ? kidsP[i] : [V(4.2, 0, -71.5), V(11.5, 0, -72.0), V(15.2, 0, -64.6), V(0.6, 0, -63.6)][i - 8];
        if (i % 3 === 0) {
          // corre em roda
          const r = 1.3 + (i % 2) * 0.5, a = t * (1.3 + (i % 4) * 0.12) * (i % 2 ? 1 : -1) + i, p = c0.clone().add(V(Math.cos(a) * r, 0, Math.sin(a) * r));
          place(ch, p, Math.atan2(-Math.sin(a), Math.cos(a)) + (i % 2 ? 0 : Math.PI));
          ch.pose({ t, walk: (t * (1.3 + (i % 4) * 0.12) * r * 1.45) / ch.root.scale.x, stride: 1.2, face: "laugh", blink: blink(i + 3) });
        } else {
          place(ch, c0, yawTo(c0, THEO_P) + Math.sin(t * 0.7 + i) * 0.5);
          const pula = i % 3 === 1;
          ch.pose({ t, face: pula ? "laugh" : rostoFigurante(i), blink: blink(i + 3), ...sway(i, 0.6), hop: pula ? Math.max(0, Math.sin(t * 7 + i)) * 0.06 : 0, armL: pula ? 2.2 : 0.3, armR: pula ? 2.4 : 0.3, elbowL: 0.5, elbowR: 0.5 });
        }
      });
      {
        place(J, THEO_P, id === 4 ? 0.2 : 0);
        if (id === 4) {
          // tapinhas na bateria, como num controle remoto
          const bate = Math.abs(Math.sin((t - 9.45) * 11)), sobe = sm((t - 9.4) / 0.3) * (1 - sm((t - 10.55) / 0.3));
          J.pose({ t, face: t > 10.3 ? "sad" : "worry", blink: blink(1), nod: -0.28 * sobe, yaw: 0.1, fwdR: lerp(0.3, 2.75, sobe), elbowR: lerp(0.4, 1.55 + 0.25 * bate, sobe), armR: lerp(0.18, 0.12, sobe), armL: 0.2, fwdL: 0.2, elbowL: 0.5 });
        } else J.pose({ t, face: t > T.um - 0.2 ? "sad" : "worry", blink: blink(1), ...sway(1, 0.3), nod: 0.15 + Math.sin(t * 1.9) * 0.03, tilt: 0.1, armL: 0.12, armR: 0.12, fwdL: 0.1, fwdR: 0.1 });
      }
    } else if (id === 2) {
      // ---------------- de passagem: uma senhora na cama, a bateria vazia (é a Vó Lurdes)
      deitaVo("sleep");
    } else if (id === 5) {
      // ---------------- a quadra: correm; o Theo para, mãos nos joelhos
      const corredores: [Char, number, number][] = [[this.pipo, -4.8, 0.0], [this.bia, -7.8, 0.3], [this.teco, -5.7, 1.2], [this.kadu, -8.8, -0.4], [this.lara, -3.6, 0.7], [this.kids[4], -9.8, 1.5], [this.kids[5], -2.6, 1.9]];
      corredores.forEach(([ch, x, dz], i) => anda(ch, [V(x, 0, -63.5 + dz), V(x, 0, -86)], 11.0, 3.6, Math.PI, { stride: 1.35, face: ch === this.kadu ? "grin" : "laugh", blink: blink(i + 2), lean: -0.12 }));
      const w = path([V(-6.5, 0, -64.8), V(-6.5, 0, -69.6)], 11.0, 3.4);
      place(J, w.p, Math.PI);
      if (w.moving) J.pose({ t, walk: passo(J, w.dist), stride: 1.3, face: "worry", blink: blink(1), lean: -0.1 });
      else { const k2 = sm((t - 12.45) / 0.35), ar = Math.sin(t * 9) * 0.5 + 0.5;
        // ofegando: as costas sobem e descem, a boca abre e fecha; as mãos apoiadas nos joelhos
        const base = { t, face: "puff" as Face, blink: 0, mouth: ar, lean: (-0.4 + 0.04 * ar) * k2, nod: (-0.18 + 0.06 * ar) * k2, sit: 0.24 * k2, elbowL: 0.25, elbowR: 0.25, armL: 0.12, armR: 0.12, squash: 0.03 * ar * k2 };
        const pe = () => { J.root.updateMatrixWorld(true); return Math.min(J.legL.tip.getWorldPosition(V(0, 0, 0)).y, J.legR.tip.getWorldPosition(V(0, 0, 0)).y); };
        J.pose({ t }); const pe0 = pe(); J.pose(base); J.root.position.y -= pe() - pe0;   // joelho dobrado: o corpo desce, o pé fica no chão
        if (k2 > 0.02) {
          J.root.updateMatrixWorld(true);
          const frente = J.root.getWorldDirection(V(0, 0, 0)).setY(0).normalize();
          const joelho = (l: typeof J.legR) => l.mid.getWorldPosition(V(0, 0, 0)).addScaledVector(frente, 0.05 * THEO_SC).add(V(0, 0.04 * THEO_SC, 0));
          const mR = J.armR.tip.getWorldPosition(V(0, 0, 0)).lerp(joelho(J.legR), k2), mL = J.armL.tip.getWorldPosition(V(0, 0, 0)).lerp(joelho(J.legL), k2);
          const [fR, aR] = alcanca(J, "R", mR, base, false);
          alcanca(J, "L", mL, { ...base, fwdR: fR, armR: aR }, false);
        } }
    } else if (id <= 8) {
      // ---------------- a sala de aula
      sentado(J, carteira(1, 1)); J.root.position.x -= 0.1; sentado(this.kadu, carteira(0, 1)); sentado(this.pipo, carteira(1, 0)); sentado(this.bia, carteira(2, 2));
      sentado(this.teco, carteira(1, 2)); sentado(this.lara, carteira(2, 0));
      const resto: [number, number][] = [[0, 0], [0, 2], [3, 0], [3, 2]];
      resto.forEach(([r, c], i) => sentado(this.kids[i], carteira(r, c)));
      const turma = [this.pipo, this.bia, this.teco, this.lara, ...this.kids.slice(0, 4)];
      const rindo = t > T.primeiro - 0.1;
      turma.forEach((ch, i) => {
        if (rindo) ch.pose({ t, sit: 1, face: "laugh", blink: 0, lean: 0.12 + Math.abs(Math.sin(t * 9 + i)) * 0.07, fwdL: 0.7, fwdR: 0.7, elbowL: 1.7, elbowR: 1.7, armL: 0.1, armR: 0.1, nod: -0.12, tilt: Math.sin(t * 6 + i) * 0.1, yaw: (i % 2 ? 0.3 : -0.3) });
        else ch.pose({ t, sit: 1, face: id === 7 ? "grin" : rostoFigurante(i), blink: blink(i + 3), fwdL: 0.9, fwdR: 0.95 + Math.sin(t * 4 + i) * 0.05, elbowL: 0.7, elbowR: 0.8, armL: 0.05, armR: 0.05, ...sway(i, 0.5), yaw: id === 7 ? -0.4 : 0 });
      });
      // o Theo dormindo no caderno; acorda com a risada e afunda
      const acorda = sm((t - 18.6) / 0.3);
      const sono = (e: number) => J.pose({ t, sit: 1, face: acorda > 0.5 ? "sad" : "sleep", blink: acorda > 0.5 ? blink(1) : 1, lean: lerp(-0.62, 0.05, acorda), nod: lerp(0.55, 0.32, acorda), tilt: lerp(0.35, 0.05, acorda),
        fwdL: lerp(1.25, 0.6, acorda) + e, fwdR: lerp(1.25, 0.6, acorda) + e, elbowL: lerp(2.05, 1.2, acorda), elbowR: lerp(2.05, 1.2, acorda), armL: lerp(-0.32, 0.05, acorda), armR: lerp(-0.32, 0.05, acorda),
        squash: (acorda > 0.5 ? 0.1 * sm((t - 19.0) / 0.4) : 0) + Math.sin(t * 2.2) * 0.012 * (1 - acorda) });
      // cotovelos e mãos em cima do tampo da carteira (0,745 m), nunca dentro: levanta o braço até sair
      const mesa = carteira(1, 1);
      const dentro = (p: THREE.Vector3) => Math.abs(p.x - mesa.x) < 0.33 && Math.abs(p.z - mesa.z) < 0.56 && p.y < 0.79;
      const pontos = () => [J.armL, J.armR].flatMap((a) => { const r = a.root.getWorldPosition(V(0, 0, 0)), m = a.mid.getWorldPosition(V(0, 0, 0)), p = a.tip.getWorldPosition(V(0, 0, 0)); return [r.clone().lerp(m, 0.5), m, m.clone().lerp(p, 0.5), p]; });
      for (let e = 0; e <= 1.5; e += 0.04) { sono(e); J.root.updateMatrixWorld(true); if (!pontos().some(dentro)) break; }
      if (acorda > 0.5) J.hips.position.y -= 0.04 * sm((t - 19.0) / 0.4);
      // o Kadu aponta e fala
      if (id === 7) { const k2 = sm((t - 16.15) / 0.3);
        this.kadu.pose({ t, sit: 1, face: t > T.umPor - 0.2 ? "laugh" : "grin", blink: blink(5), mouth: fala(16.2, 18.0), fwdR: lerp(0.9, 1.5, k2), elbowR: lerp(0.8, 0.1, k2), armR: -0.08, fwdL: 0.9, elbowL: 0.8, lean: 0.05, nod: -0.05, tilt: 0.12 });
      } else if (rindo) this.kadu.pose({ t, sit: 1, face: "laugh", blink: 0, lean: 0.15 + Math.abs(Math.sin(t * 9)) * 0.08, fwdR: 1.45, elbowR: 0.12, fwdL: 0.7, elbowL: 1.8, nod: -0.12 });
      else this.kadu.pose({ t, sit: 1, face: "grin", blink: blink(5), fwdL: 0.9, fwdR: 0.9, elbowL: 0.8, elbowR: 0.8, ...sway(5, 0.5) });
      // a Professora Neide: fala na lousa, para e olha pro Theo
      place(this.neide, NEIDE, -Math.PI / 2 + (t > 14.6 ? -0.25 : 0.35));
      const olha = t > 14.6;
      this.neide.pose({ t, face: rindo ? "worry" : olha ? "neutral" : "talk", blink: blink(6), mouth: olha ? 0 : fala(13.4, 14.6), fwdR: olha ? 0.5 : 1.2 + Math.sin(t * 3) * 0.2, elbowR: olha ? 1.4 : 0.6, armL: 0.75, elbowL: -1.5, lean: olha ? 0.05 : 0, nod: olha ? 0.08 : 0, ...(olha ? {} : sway(6, 0.4)) });
    } else if (id === 9) {
      // ---------------- o pátio: as crianças apontam e riem quando ele passa
      const w = path([V(11.6, 0, -60.5), V(11.4, 0, -55.6)], 20.05, 1.1);
      place(J, w.p, w.ry);
      J.pose({ t, walk: passo(J, w.dist), face: "sad", blink: blink(1), nod: 0.3, armL: 0.12, armR: 0.12 });
      const lados: [Char, THREE.Vector3][] = [[this.kids[0], V(10.3, 0, -58.2)], [this.kids[1], V(12.7, 0, -57.6)], [this.kids[2], V(10.6, 0, -60.6)], [this.kids[3], V(12.6, 0, -60.0)],
        [this.lara, V(9.9, 0, -56.6)], [this.bia, V(13.1, 0, -55.9)], [this.kids[4], V(11.8, 0, -62.0)]];
      lados.forEach(([ch, p], i) => { place(ch, p, yawTo(p, J.root.position)); if (i % 2) ri(ch, i); else aponta(ch, i); });
    } else if (id === 10) {
      // ---------------- a rua: ele volta pra casa; os vizinhos riem nas cercas; a Dona Cida no portão
      const w = path([V(-46.8, 0, -33.4), V(-46.8, 0, -31.0)], 21.4, 1.1);
      place(J, w.p, w.ry);
      J.pose({ t, walk: passo(J, w.dist), face: "sad", blink: blink(1), nod: 0.3, armL: 0.12, armR: 0.12 });
      place(this.cida, V(-48.95, 0, -30.0), Math.PI / 2 - 0.35); aponta(this.cida, 2);
      const viz: [Char, THREE.Vector3][] = [[this.adults[0], V(-49.0, 0, -34.6)], [this.adults[1], V(-49.05, 0, -31.7)], [this.adults[2], V(-45.9, 0, -36.2)], [this.kids[5], V(-45.7, 0, -34.0)]];
      viz.forEach(([ch, p], i) => { place(ch, p, yawTo(p, J.root.position)); ri(ch, i + 3); });
    } else if (id === 11) {
      // ---------------- noite: sai de casa na ponta dos pés
      anda(J, [PORTA_THEO, V(-48.6, 0, -20.5), V(-47.4, 0, -19.6)], 23.6, 1.25, 0, { stride: 1.35, face: "worry", blink: blink(1), lean: -0.18, fwdL: 0.5, fwdR: 0.5, elbowL: 1.3, elbowR: 1.3, armL: 0.3, armR: 0.3, nod: -0.05, yaw: Math.sin(t * 2.4) * 0.5 });
    } else if (id === 12) {
      // ---------------- entra na casa da Vó
      const w = anda(J, [V(-47.3, 0, -4.4), V(-48.0, 0, -3.05), V(-51.3, 0, -3.0)], 25.0, 2.4, -Math.PI / 2, { stride: 1.35, face: "worry", blink: blink(1), lean: -0.16, fwdL: 0.5, fwdR: 0.5, elbowL: 1.3, elbowR: 1.3, armL: 0.3, armR: 0.3, yaw: Math.sin(t * 2.6) * 0.4 });
      if (!w.moving && t > 26.4) J.root.visible = false;
    } else if (id <= 19) {
      // ---------------- o quarto da Vó (e a rua escura na cena 18)
      const V0 = this.lurdes;
      const melhora = id >= 16 && id !== 19 ? sm((t - 33.8) / 1.5) : id === 19 ? sm((t - 39.4) / 1.5) : 0;
      deitaVo(melhora > 0.5 ? "smile" : "sleep");
      this.abajur.position.set(-63.5, 1.05, 5.0); this.abajur.intensity = 1.6;
      const vo = this.batPos(V0);
      if (id === 13) {
        const w = path([V(-56.1, 0, 0.75), V(-59.3, 0, 5.0)], 26.85, 1.9);
        place(J, w.p, w.ry); J.pose({ t, walk: passo(J, w.dist), stride: 1.2, face: "worry", blink: blink(1), lean: -0.08, nod: 0.05 });
      } else if (id === 14) {
        const w = path([V(-59.3, 0, 5.0), V(-61.2, 0, 4.85), V(THEO_CAMA.x, 0, THEO_CAMA.z)], 28.45, 1.1);
        place(J, w.p, w.moving ? w.ry : Math.PI);
        J.pose({ t, walk: w.moving ? passo(J, w.dist) : undefined, face: "sad", blink: blink(1), nod: 0.32, tilt: 0.12, ...(w.moving ? {} : { fwdR: 0.4, elbowR: 0.6 }) });
      } else if (id === 15 || id === 16 || id === 19) {
        place(J, THEO_CAMA, Math.PI);
        const t0 = id === 19 ? 38.2 : 31.55, k2 = sm((t - t0) / 0.5);
        const base = { t, face: (t > 33.8 && id !== 19 ? "smile" : "sad") as Face, blink: blink(1), nod: 0.35, tilt: 0.08, lean: -0.22 * k2, fwdL: 0.2, elbowL: 0.5, armL: 0.15, elbowR: 0.3 };
        if (k2 > 0.02) alcanca(J, "R", MAO_VO.clone().add(V(0.02, 0.075, 0.03)).lerp(V(-62.35, 0.62, 4.35), 1 - k2), base, false);
        else J.pose(base);
        const passando = id === 19 ? clamp01((t - 38.6) / 0.3) * (1 - clamp01((t - 40.9) / 0.3)) : clamp01((t - 32.9) / 0.3) * (1 - clamp01((t - 35.3) / 0.3));
        this.baterias(cam, t, () => 0, () => false);
        if (id === 16) {
          // close das duas baterias: a câmera fica de lado pro arco, do lado do quarto (longe da parede)
          const A = this.batPos(J), B = this.batPos(V0), mid = A.clone().add(B).multiplyScalar(0.5), d = B.clone().sub(A).setY(0).normalize();
          let n = V(-d.z, 0, d.x); if (n.z > 0) n.negate();
          // atrás da bateria do Theo, olhando pra da Vó: as duas cabem no quadro em pé (lado a lado não cabem)
          const u = sm((t - 34.45) / 1.05);
          cam.position.copy(A).addScaledVector(d, -lerp(0.95, 0.85, u)).addScaledVector(n, 0.4).add(V(0, 0.2, 0)); cam.lookAt(mid.clone().add(V(0, -0.05, 0))); cam.fov = 50; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
          this.baterias(cam, t, () => 0, () => false);
        }
        carga(this.batPos(J), this.batPos(V0), passando);
        if (id === 19) {
          // a Dona Cida, lá fora, vê pela janela (boca aberta)
          const viu = t > T.viu - 0.2;
          place(this.cida, CIDA_J, Math.PI + 0.12);
          this.cida.pose({ t, face: viu ? "shock" : "neutral", blink: viu ? 0 : blink(4), lean: viu ? -0.06 : 0, nod: -0.05, fwdL: viu ? 0.9 : 0.3, fwdR: viu ? 0.9 : 0.3, elbowL: viu ? 2.0 : 0.5, elbowR: viu ? 2.0 : 0.5, armL: -0.12, armR: -0.12, ...(viu ? {} : sway(4, 0.4)) });
        }
      } else if (id === 17) {
        // ajeita o cobertor e vai embora, bocejando
        const ajeita = t < 36.2;
        if (ajeita) { place(J, THEO_CAMA, Math.PI); const mx = Math.sin((t - 35.5) * 7) * 0.5 + 0.5;
          J.pose({ t, face: "smile", blink: blink(1), lean: -0.16, nod: 0.4, fwdL: 1.05, fwdR: 1.05, elbowL: 0.3 + 0.2 * mx, elbowR: 0.3 + 0.2 * (1 - mx), armL: -0.05, armR: -0.05 }); }
        else anda(J, [THEO_CAMA, V(-60.0, 0, 5.0), V(-57.0, 0, 2.6)], 36.2, 1.6, 0, { face: "sleep", blink: 1, nod: 0.15, mouth: 1 });
      } else {
        // a rua escura: volta pra casa bocejando, a bateria vermelha piscando
        V0.root.visible = false;
        anda(J, [V(-46.95, 0, -7.4), V(-46.95, 0, -10.2)], 36.85, 1.05, Math.PI, { face: t > 37.2 && t < 38.0 ? "ahh" : "sleep", blink: t > 37.2 && t < 38.0 ? 1 : blink(1),
          nod: -0.1, fwdL: t > 37.2 && t < 38.0 ? 1.35 : 0.1, elbowL: t > 37.2 && t < 38.0 ? 2.1 : 0.3, armL: -0.2, lean: 0.05 });
        this.abajur.intensity = 0;
      }
    } else if (id === 20) {
      // ---------------- manhã: a Dona Cida cochicha na cerca; o vizinho cochicha pro próximo
      const A = this.adults[3], B = this.adults[4];
      place(this.cida, V(-48.95, 0, -26.1), Math.PI / 2); place(A, V(-47.75, 0, -26.1), -Math.PI / 2 - (t > 41.75 ? 1.1 * sm((t - 41.75) / 0.3) : 0)); place(B, V(-47.35, 0, -27.25), yawTo(V(-47.35, 0, -27.25), V(-47.75, 0, -26.1)));
      const cochicha = { fwdR: 1.55, elbowR: 2.35, armR: -0.2, lean: -0.12, nod: 0.1 };
      this.cida.pose({ t, face: "grin", blink: blink(4), ...(t < 41.8 ? cochicha : { fwdL: 1.05, fwdR: 1.05, elbowL: 2.1, elbowR: 2.1, armL: -0.1, armR: -0.1 }) });
      A.pose({ t, face: t < 41.8 ? "shock" : "talk", blink: blink(7), ...(t > 41.85 ? cochicha : { lean: -0.05, nod: 0.08 }) });
      B.pose({ t, face: t > 42.0 ? "shock" : "smile", blink: blink(8), ...sway(8, 0.4) });
    } else {
      // ---------------- a fila na porta do Theo (cenas 21 a 30)
      // a fila: cada um virado pro Theo (-z), uns 75 cm um do outro; quem está longe só aparece na aérea
      const chega = id === 21 ? clamp01((t - 42.3) / 1.1) : 1;
      this.fila.forEach((ch, i) => {
        const p = V(FILA_X + Math.sin(i * 1.7) * 0.12, 0, FILA_Z0 + i * FILA_DZ);
        if (id === 21) { // a cidade vindo: os do fim da fila ainda andando
          const falta = (1 - chega) * (2.0 + (i - 7) * 0.2) * (i > 6 ? 1 : 0); // cresce com i: ninguém alcança o da frente
          place(ch, p.clone().add(V(0, 0, falta)), Math.PI);
          ch.pose({ t, walk: falta > 0.01 ? passo(ch, (t - 42.3) * 1.3) : undefined, face: rostoFigurante(i), blink: blink(i + 3), ...sway(i, 0.4) });
          return;
        }
        place(ch, p, Math.PI);
        const festa = id >= 29 && t > T.cem + 0.1;
        if (festa) { const pula = Math.max(0, Math.sin(t * 8 + i)) ; ch.pose({ t, face: i % 3 ? "cheer" : "laugh", blink: 0, hop: pula * 0.06, armL: 2.3 + 0.2 * Math.sin(t * 9 + i), armR: 2.5 + 0.2 * Math.sin(t * 8 + i), elbowL: 0.4, elbowR: 0.4 }); }
        else ch.pose({ t, face: (id === 23 || id === 24 ? "neutral" : id >= 27 ? "smile" : rostoFigurante(i)) as Face, blink: blink(i + 3), ...sway(i, 0.7) });
      });
      // a Mãe e o Pai na porta, atrás dele
      if (id === 22 || id === 24 || id === 28 || id === 29 || id === 30) {
        place(this.mae, V(-51.2, 0, -21.05), Math.PI / 2 - 0.3); place(this.pai, V(-51.2, 0, -19.95), Math.PI / 2 + 0.3);
        const feliz = t > T.cem;
        this.mae.pose({ t, face: feliz ? "love" : "shock", blink: blink(5), fwdL: feliz ? 1.2 : 0.4, fwdR: feliz ? 1.2 : 0.4, elbowL: feliz ? 2.0 : 0.9, elbowR: feliz ? 2.0 : 0.9, ...sway(5, 0.3) });
        this.pai.pose({ t, face: feliz ? "laugh" : "shock", blink: blink(6), armL: feliz ? 2.3 : 0.25, armR: 0.25, elbowL: 0.4, ...sway(6, 0.3) });
      }
      // a Vó, no portão da casa dela, no fim
      if (id === 30) { const p = V(-47.9, 0, -18.3); place(this.lurdes, p, yawTo(p, THEO_F));
        this.lurdes.pose({ t, face: "laugh", blink: blink(9), armR: 2.6 + Math.sin(t * 9) * 0.3, elbowR: 0.4, armL: 0.2, fwdL: 0.5, elbowL: 1.3, ...sway(9, 0.3) }); }
      // o Theo: sai de casa sonolento, vai pra calçada e fica de frente pra fila
      if (id >= 22) {
        if (id === 22) anda(J, [V(-49.6, 0, -20.55), V(-48.3, 0, -20.6), V(-47.3, 0, -21.35), THEO_F], 43.55, 1.75, 0, { face: t > T.fila ? "shock" : "sleep", blink: t > T.fila ? 0 : 1, nod: t > T.fila ? -0.05 : 0.15 });
        else {
          place(J, THEO_F, 0);
          const cheio = t > T.cem, k2 = sm((t - T.cem) / 0.35);
          const base = { t, face: (cheio ? "cheer" : id >= 25 ? "shock" : "worry") as Face, blink: cheio ? 0 : blink(1), nod: lerp(id >= 25 ? -0.08 : 0.1, -0.15, k2), lean: lerp(0, 0.1, k2) + (cheio ? 0 : -0.02), hop: cheio ? Math.max(0, Math.sin((t - T.cem) * 7)) * 0.03 * (1 - clamp01((t - 56.6) / 0.8)) : 0,
            armL: lerp(0.15, 0.25, k2), armR: lerp(0.15, 0.25, k2), fwdL: 0.1, fwdR: 0.1, elbowL: lerp(0.4, 1.4, k2), elbowR: lerp(0.4, 1.4, k2), squash: cheio ? -0.04 * k2 : 0.02 };
          J.pose(base);
        }
      }
      // o Pipo: a primeira mão (no ombro do Theo); depois o Kadu põe a mão no outro
      const P0 = this.pipo, K = this.kadu;
      if (id >= 24) {
        const k2 = sm((t - 47.8) / 0.45);
        const pBase = { t, face: (t > T.cem ? "cheer" : "smile") as Face, blink: blink(2), armR: -0.05, elbowR: 0.4, fwdL: 0.2, armL: 0.2, elbowL: 0.4, nod: 0.05 };
        // o Pipo fica do lado esquerdo do Theo (de frente, a cabeça dele entrava na do Theo pra alcançar o ombro)
        if (id >= 24) { const pp = V(-47.1, 0, -21.95); place(P0, pp, yawTo(pp, THEO_F)); } else place(P0, V(FILA_X, 0, FILA_Z0), Math.PI);
        if (k2 > 0.01) { const alvo = ombro(J, "L").add(V(-0.03, 0, -0.1)); const p0 = P0.root.position.clone(); maoNoOmbro(P0, "R", alvo.clone().lerp(V(alvo.x, 0.6, alvo.z - 0.25), 1 - k2), pBase); P0.root.position.lerp(p0, 1 - k2);
          // nunca colado: a cabeça do Pipo fica a mais de 0,6 m da do Theo
          const dv = P0.root.position.clone().sub(THEO_F).setY(0); if (dv.length() < 0.64) { const y = P0.root.position.y; P0.root.position.copy(THEO_F).add(dv.setLength(0.64)); P0.root.position.y = y; } }
        else P0.pose(pBase);
      }
      if (id >= 22) {
        const vem = id >= 28 ? sm((t - 53.25) / 1.0) : 0, poe = id >= 28 ? sm((t - 54.5) / 0.4) : 0; // a mão só sai depois que ele chega (54,49 s): sem pulo
        const kBase = { t, face: (t > T.cem ? "smile" : vem > 0 ? "neutral" : "angry") as Face, blink: blink(5), fwdL: lerp(1.05, 0.25, vem), elbowL: lerp(2.1, 0.5, vem), armL: lerp(-0.1, 0.18, vem), elbowR: lerp(2.1, 0.35, vem), armR: lerp(-0.1, 0.05, vem), nod: 0.05 };
        if (poe > 0.01) {
          const alvo = ombro(J, "R");
          place(K, V(-45.95, 0, -21.65), -Math.PI / 2);
          maoNoOmbro(K, "R", alvo.clone().lerp(V(alvo.x + 0.25, 0.75, alvo.z - 0.05), 1 - poe), kBase);
          K.root.position.lerp(V(-45.95, 0, -21.65), 1 - poe);
        } else {
          const fim = V(-45.95, 0, -21.65), w = id >= 28 ? path([KADU_F, fim], 53.25, 1.2) : { p: KADU_F.clone(), moving: false, ry: 0, dist: 0 };
          place(K, w.p, id >= 28 ? lerp(yawTo(KADU_F, THEO_F), -Math.PI / 2, vem) : yawTo(KADU_F, THEO_F));
          K.pose({ ...kBase, walk: w.moving ? passo(K, w.dist) : undefined, fwdR: lerp(1.05, 0.25, vem) });
        }
      }
      // a onda de luz: corre do fim da fila até o Theo (49,3 s), cada bateria acende quando ela passa
      this.baterias(cam, t, () => 0, () => false);
      if (id >= 24 && id <= 27) {
        const n = this.fila.length, frente = lerp(n + 2, -1, clamp01((t - 47.75) / 1.6));
        this.fila.forEach((ch, i) => { const a = Math.exp(-((i - frente) ** 2) / 1.2); if (a < 0.03) return; const h = this.halos[i]; h.visible = true; h.position.copy(this.batPos(ch)); h.material.opacity = a; h.scale.setScalar(0.45 * ch.root.scale.x); });
        if (id === 24 && t > 48.2) carga(this.batPos(P0), this.batPos(J), clamp01((t - 48.2) / 0.3));
      }
      if (id === 28 && t > 54.6) carga(this.batPos(K), this.batPos(J), clamp01((t - 54.6) / 0.2) * (1 - clamp01((t - 55.15) / 0.15)));
      if (id >= 29) { const h = this.halos[this.fila.length]; const a = Math.exp(-((t - 55.3) ** 2) / 0.15); if (a > 0.03) { h.visible = true; h.position.copy(this.batPos(J)); h.material.opacity = a; h.scale.setScalar(0.9); } }
    }

    // ---- as baterias (por último: as poses já estão no lugar)
    this.baterias(cam, t, (c) => (c === J ? nivTheo() : c === this.lurdes ? nivVo() : 1), (c) => c === J && t > T.cem);
  }
}

type V3 = [number, number, number];
type Key = { t: number; pos: V3; look: V3; fov: number; roll?: number };
type Cam = { pos: THREE.Vector3; look: THREE.Vector3; fov: number; roll: number };
const KEYS = (id: number): Key[] => {
  switch (id) {
    case 1: return [{ t: 1.6, pos: [24.0, 15.0, -42.0], look: [7.0, 0.5, -65.0], fov: 46 }, { t: 4.35, pos: [13.5, 3.4, -53.5], look: [7.6, 0.9, -64.0], fov: 46 }];
    case 2: return [{ t: 4.35, pos: [-60.3, 2.0, 2.3], look: [-62.95, 0.9, 3.6], fov: 46 }, { t: 7.25, pos: [-60.55, 1.95, 2.45], look: [-63.05, 0.9, 3.6], fov: 44 }];
    case 3: return [{ t: 7.25, pos: [9.2, 1.45, -58.6], look: [8.0, 1.05, -62.0], fov: 46 }, { t: 9.35, pos: [8.95, 1.38, -59.3], look: [8.0, 1.15, -62.0], fov: 44 }];
    case 4: return [{ t: 9.35, pos: [8.75, 1.4, -60.35], look: [8.05, 1.2, -62.0], fov: 46 }, { t: 11.0, pos: [8.7, 1.42, -60.55], look: [8.05, 1.25, -62.0], fov: 44 }];
    case 5: return [{ t: 11.0, pos: [-2.2, 1.35, -75.2], look: [-6.3, 0.8, -67.5], fov: 50 }, { t: 13.45, pos: [-3.0, 1.2, -73.4], look: [-6.4, 0.75, -69.8], fov: 46 }];
    case 6: return [{ t: 13.45, pos: [21.2, 1.35, -79.6], look: [19.6, 0.88, -82.0], fov: 46 }, { t: 14.6, pos: [21.1, 1.33, -79.75], look: [19.6, 0.88, -82.0], fov: 44 }, { t: 14.6, pos: [18.45, 1.35, -82.75], look: [26.5, 1.25, -81.2], fov: 44 }, { t: 16.0, pos: [18.6, 1.33, -82.7], look: [26.5, 1.25, -81.2], fov: 40 }];
    case 7: return [{ t: 16.0, pos: [18.35, 1.22, -84.0], look: [17.0, 0.95, -82.0], fov: 46 }, { t: 18.2, pos: [18.25, 1.2, -83.8], look: [17.0, 0.97, -82.0], fov: 44 }];
    case 8: return [{ t: 18.2, pos: [24.2, 1.35, -85.6], look: [20.4, 0.85, -87.0], fov: 50 }, { t: 19.0, pos: [24.1, 1.35, -85.65], look: [20.4, 0.85, -87.0], fov: 48 }, { t: 19.0, pos: [22.4, 1.4, -84.3], look: [19.4, 0.85, -81.7], fov: 52 }, { t: 20.05, pos: [22.3, 1.38, -84.1], look: [19.4, 0.85, -81.8], fov: 50 }];
    case 9: return [{ t: 20.05, pos: [11.8, 1.45, -54.0], look: [11.5, 0.95, -58.6], fov: 50 }, { t: 21.4, pos: [11.75, 1.42, -53.6], look: [11.45, 0.95, -57.6], fov: 48 }];
    case 10: return [{ t: 21.4, pos: [-44.9, 1.6, -24.0], look: [-47.6, 1.0, -31.0], fov: 50 }, { t: 23.55, pos: [-45.0, 1.55, -24.4], look: [-47.4, 1.0, -31.0], fov: 48 }];
    case 11: return [{ t: 23.55, pos: [-45.6, 1.35, -17.6], look: [-50.2, 0.85, -20.4], fov: 48 }, { t: 25.0, pos: [-45.7, 1.3, -17.9], look: [-49.0, 0.85, -20.0], fov: 46 }];
    case 12: return [{ t: 25.0, pos: [-45.3, 1.5, 0.9], look: [-48.6, 0.9, -3.4], fov: 48 }, { t: 26.85, pos: [-45.6, 1.45, 0.6], look: [-50.4, 0.95, -3.1], fov: 46 }];
    case 13: return [{ t: 26.85, pos: [-61.0, 1.4, 5.75], look: [-56.5, 1.0, 0.8], fov: 50 }, { t: 28.45, pos: [-61.05, 1.35, 5.85], look: [-58.4, 0.95, 3.5], fov: 50 }];
    case 14: return [{ t: 28.45, pos: [-58.6, 1.85, 2.6], look: [-62.6, 0.9, 4.0], fov: 48 }, { t: 31.4, pos: [-58.75, 1.82, 2.7], look: [-62.6, 0.9, 4.0], fov: 46 }];
    case 15: return [{ t: 31.4, pos: [-62.75, 1.5, 1.1], look: [-62.75, 1.1, 4.0], fov: 54 }, { t: 34.45, pos: [-62.75, 1.48, 1.35], look: [-62.75, 1.12, 4.0], fov: 52 }];
    case 16: return [{ t: 34.45, pos: [-61.45, 1.6, 3.05], look: [-62.75, 1.42, 4.05], fov: 46 }, { t: 35.5, pos: [-61.5, 1.6, 3.15], look: [-62.75, 1.42, 4.05], fov: 44 }];
    case 17: return [{ t: 35.5, pos: [-60.0, 1.5, 2.0], look: [-62.2, 1.05, 4.3], fov: 46 }, { t: 36.85, pos: [-60.05, 1.5, 2.05], look: [-60.6, 1.0, 4.0], fov: 48 }];
    case 18: return [{ t: 36.85, pos: [-46.1, 1.3, -12.9], look: [-46.95, 1.0, -8.5], fov: 48 }, { t: 38.2, pos: [-46.15, 1.28, -13.2], look: [-46.95, 1.0, -9.8], fov: 46 }];
    case 19: return [{ t: 38.2, pos: [-61.9, 1.5, 1.1], look: [-61.9, 1.35, 6.5], fov: 54 }, { t: 41.1, pos: [-61.9, 1.48, 1.4], look: [-61.8, 1.4, 6.5], fov: 50 }];
    case 20: return [{ t: 41.1, pos: [-44.6, 1.45, -23.6], look: [-47.6, 1.1, -26.25], fov: 48 }, { t: 42.3, pos: [-44.7, 1.43, -23.75], look: [-47.6, 1.1, -26.25], fov: 46 }];
    case 21: return [{ t: 42.3, pos: [-37.0, 13.0, 4.0], look: [-46.6, 0.5, -13.0], fov: 50 }, { t: 43.4, pos: [-38.0, 11.0, 0.0], look: [-46.8, 0.5, -15.0], fov: 50 }];
    case 22: return [{ t: 43.4, pos: [-50.55, 1.45, -22.35], look: [-47.2, 1.0, -19.2], fov: 50 }, { t: 45.1, pos: [-50.5, 1.55, -22.45], look: [-47.0, 1.0, -18.9], fov: 50 }, { t: 45.1, pos: [-45.7, 1.2, -20.3], look: [-47.0, 1.0, -21.5], fov: 48 }, { t: 46.4, pos: [-45.75, 1.2, -20.35], look: [-47.0, 1.0, -21.5], fov: 46 }];
    case 23: return [{ t: 46.4, pos: [-45.6, 1.0, -19.5], look: [-46.7, 0.98, -18.5], fov: 44 }, { t: 47.0, pos: [-45.65, 1.0, -19.55], look: [-46.7, 0.98, -18.5], fov: 42 }, { t: 47.0, pos: [-46.9, 1.2, -22.4], look: [-45.3, 1.05, -23.0], fov: 46 }, { t: 47.6, pos: [-46.92, 1.2, -22.45], look: [-45.3, 1.05, -23.0], fov: 44 }];
    case 24: return [{ t: 47.6, pos: [-47.7, 1.8, -23.6], look: [-46.4, 0.95, -20.2], fov: 52 }, { t: 49.4, pos: [-47.65, 1.75, -23.4], look: [-46.4, 0.95, -20.1], fov: 50 }];
    case 25: return [{ t: 49.4, pos: [-45.7, 1.45, -20.95], look: [-46.6, 1.38, -21.4], fov: 42 }, { t: 50.7, pos: [-45.75, 1.45, -21.0], look: [-46.6, 1.38, -21.4], fov: 38 }];
    case 26: return [{ t: 50.7, pos: [-47.45, 1.45, -20.95], look: [-46.6, 1.38, -21.4], fov: 42 }, { t: 51.7, pos: [-47.4, 1.45, -21.0], look: [-46.6, 1.38, -21.4], fov: 38 }];
    case 27: return [{ t: 51.7, pos: [-40.5, 9.0, -28.5], look: [-46.6, 0.5, -12.0], fov: 50 }, { t: 53.1, pos: [-41.0, 8.0, -27.5], look: [-46.6, 0.5, -13.0], fov: 50 }];
    case 28: return [{ t: 53.1, pos: [-47.6, 1.35, -22.65], look: [-45.3, 1.15, -23.0], fov: 50 }, { t: 55.0, pos: [-47.55, 1.35, -22.55], look: [-46.22, 1.15, -21.44], fov: 48 }, { t: 55.05, pos: [-47.55, 1.35, -22.55], look: [-46.22, 1.15, -21.44], fov: 48 }];
    case 29: return [{ t: 55.05, pos: [-45.3, 1.5, -20.1], look: [-46.55, 1.22, -21.4], fov: 50 }, { t: 56.65, pos: [-45.45, 1.47, -20.25], look: [-46.55, 1.24, -21.4], fov: 47 }];
    default: return [{ t: 56.65, pos: [-45.2, 1.5, -19.6], look: [-46.6, 1.15, -21.3], fov: 50 }, { t: 58.0, pos: [-44.6, 2.4, -20.6], look: [-46.6, 1.0, -21.2], fov: 52 }, { t: 60.0, pos: [-44.0, 5.5, -27.0], look: [-47.0, 0.8, -14.0], fov: 52 }];
  }
};
const KICKS = [T.uma, T.cem];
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
export const focusAt = (f: number, w: BateriaWorld): THREE.Vector3 => {
  const id = shotAt(f).id, t = f / FPS;
  const head = (c: Char) => (c.root.visible ? c.head.getWorldPosition(V(0, 0, 0)) : camAt(f).look);
  switch (id) {
    case 2: return head(w.lurdes);
    case 7: return head(w.kadu);
    case 16: case 25: case 26: return w.batPos(w.theo);
    case 19: return t > 39.2 ? head(w.cida) : head(w.theo);
    case 20: return head(w.cida);
    case 23: return t < 47.0 ? head(w.lara) : head(w.kadu);
    default: return head(w.theo);
  }
};
/** tamanho do desfoque (px a 1080): 0 no gancho e nos planos abertos, 2-3 nos médios, no máximo 4 nos closes */
export const lensAt = (f: number) => {
  const id = shotAt(f).id, t = f / FPS;
  if (t < 12 || [1, 5, 8, 21, 22, 24, 27, 30].includes(id)) return 0;
  if ([16, 23, 25, 26].includes(id)) return 4;
  return 2.5;
};
