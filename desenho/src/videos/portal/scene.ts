// "Nessa cidade, uma vez na vida, você ouve sussurros chamando seu nome. E um portal aparece." — short de 60 s em 3D,
// na CIDADE PRONTA com o ELENCO PRONTO (Pipo, Mãe, figurantes). O protagonista novo é o Juca.
// O portal é um disco com espiral roxa (shader, nunca preto). Quem passa por ele some atrás do disco: o disco é opaco,
// então a parte do corpo que já passou fica escondida pela câmera que está do lado de cá (não precisa de corte).
// O outro lado é a mesma praça, com luz dourada e céu rosa. Tempos = a voz do ElevenLabs encaixada (voz/portal/words.json).
import * as THREE from "three";
import { Char, toon, faceTex, Face, Look } from "../cidadepronta/chars";
import { Cidade, V, mesh, box, canvasTex, ball, toonMap } from "../cidadepronta/cidade";
import { pessoa, figurante, rostoFigurante } from "../cidadepronta/elenco";
import { NOINK } from "../pisa/ink";

export const FPS = 30;
export const TOTAL = 60 * FPS;

// palavras (s) — voz/portal/words.json
export const T = {
  sussurros: 3.11, nome: 4.53, portal: 5.32, entra: 6.81, foge: 7.42, quem: 8.0, volta: 9.13,
  juca: 9.99, pipo: 10.85, chutou: 13.01, longe: 13.39, pipo2: 14.41, buscar: 14.93, ouviu: 15.45, nome2: 16.31,
  fugiu: 16.83, tropecou: 17.46, cadarco: 18.1, caiu: 18.86, costas: 19.25, portal2: 19.83,
  juca2: 20.79, culpado: 21.59, prometeu: 22.75, portal3: 23.97, busco: 24.7,
  noite: 26.51, sussurros2: 27.15, chamaram: 27.87, juca3: 28.84, escreveu: 29.41, carta: 30.11, mae: 30.53, entrou: 30.92,
  outro: 31.84, mesma: 32.76, todos: 33.85, perfeita: 35.57, briga: 36.91, falta: 37.82, ninguem: 39.02, quer: 40.17,
  pipo3: 41.34, jogando: 42.21, so: 43.41, carta2: 43.97, entrega: 44.34, mae2: 45.12,
  juca4: 46.23, nunca: 47.65, voltou: 48.63, entregou: 49.68, carta3: 50.25,
  agora: 51.27, portal4: 52.53, sabe: 53.34, ficar: 54.02, aqui: 54.74, esperando: 55.8, ele: 56.41, comenta: 57.09,
};
/** clarões brancos quando alguém atravessa o portal */
export const FLASHES = [19.1, 31.55, 48.6];

export type Shot = { id: number; a: number; b: number };
const S = (id: number, a: number, b: number): Shot => ({ id, a: Math.round(a * FPS), b: Math.round(b * FPS) });
export const SHOTS: Shot[] = [
  S(1, 0, 5.25),        // o bairro de cima, descendo: uma moça na calçada ouve os sussurros
  S(2, 5.25, 8.05),     // o portal abre na frente dela; ela quase entra e foge
  S(3, 8.05, 8.8),      // o portal fecha (calçada vazia)
  S(4, 8.8, 9.95),      // o mural dos que entraram: o Juca encosta numa foto
  S(5, 9.95, 12.95),    // o campo: Juca e Pipo tocando bola
  S(6, 12.95, 14.4),    // o chutão: a bola voa por cima do Pipo até a arquibancada
  S(7, 14.4, 16.55),    // o Pipo vai buscar e ouve o próprio nome
  S(8, 16.55, 17.6),    // o portal abre atrás dele; ele tenta fugir
  S(9, 17.6, 18.7),     // close: o pé pisa no cadarço
  S(10, 18.7, 20.75),   // cai de costas no portal; clarão; fecha; sobra a bola
  S(11, 20.75, 22.6),   // o Juca pega a bola (culpa)
  S(12, 22.6, 26.1),    // o quarto, de tardinha: a promessa
  S(13, 26.1, 29.35),   // a noite: sentado na cama, os sussurros, luz roxa
  S(14, 29.35, 30.75),  // escreve a carta pra mãe
  S(15, 30.75, 31.95),  // o quintal: entra no portal
  S(16, 31.95, 35.1),   // o outro lado: a mesma praça, dourada, cheia de gente
  S(17, 35.1, 36.45),   // a fonte e as flores
  S(18, 36.45, 37.35),  // ninguém briga: dois meninos dividem o sorvete
  S(19, 37.35, 38.5),   // nada falta: o padeiro dá pão
  S(20, 38.5, 41.25),   // o Juca olha o portal dele encolhendo
  S(21, 41.25, 43.3),   // o Pipo jogando bola, acena
  S(22, 43.3, 46.1),    // balança a cabeça e dá a carta
  S(23, 46.1, 47.9),    // o Juca corre pro portal (todo mundo em choque)
  S(24, 47.9, 48.75),   // pula no portal pequeno
  S(25, 48.75, 49.65),  // cai no quintal de manhã
  S(26, 49.65, 51.25),  // entrega a carta pra mãe do Pipo
  S(27, 51.25, 54.7),   // olha o portal pequeno e vira pra casa
  S(28, 54.7, 60.01),   // a Mãe com a carta dele; o abraço; o portal fecha (Comenta CARTA)
];
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const sm = (x: number) => { const u = clamp01(x); return u * u * u * (u * (6 * u - 15) + 10); };
const eo = (x: number) => 1 - (1 - clamp01(x)) ** 3;
const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
const back = (x: number) => { const u = clamp01(x), c1 = 1.9, c3 = c1 + 1; return 1 + c3 * (u - 1) ** 3 + c1 * (u - 1) ** 2; };

// ------------------------------------------------------------------ lugares
const JUCA_SC = 0.76;
// bairro (rua x = -40, calçada oeste x -48..-45, cerca x = -48,3, quintais x -52..-48)
const MOCA_X = -46.4, MOCA_Z = -14.06;
const PORTAL_A = V(-46.4, 1.05, -12.4);            // o portal da moça (de frente pro eixo z)
const MURAL = V(-47.55, 0, 13.0);                  // o mural (de frente pra rua, +x)
// campo
const JK = V(-88.6, 0, 83.0), PK = V(-85.6, 0, 81.0);
const BOLA_FIM = V(-80.0, 0.11, 76.55);
const PIPO_B = V(-80.35, 0, 76.95);                // onde o Pipo para (a bola fica do lado direito dele)
const PORTAL_B = V(-80.3, 0.95, 78.3);             // atrás dele
// a casa do Juca (CASA, porta da rua em (-52, -3)) e o quintal
const PORTAL_Q = V(-49.6, 1.05, 3.0);              // no quintal, de frente pra casa (eixo x); a janela do quarto dá pra ele
const CAMA_PE = V(-61.8, 0.29, 3.6);               // sentado no pé da cama, de frente pra janela (+x)
const CADEIRA = V(-53.22, 0.12, 3.75);              // a cadeira da escrivaninha
const QUARTO = V(-57.6, 0, 3.4);                   // a promessa
const PIPO_CASA_Z = -20.5;                         // a casa do Pipo (porta na frente, x = -52)
// a praça do outro lado
const PORTAL_C = V(-3.4, 1.05, 12.4);              // eixo x; o Juca sai andando pra +x
const JUCA_C = V(-1.9, 0, 12.4);
const PIPO_C = V(3.3, 0, 13.3), JUCA_P = V(2.3, 0, 13.1);
const KID_A = V(4.6, 0, 11.4), KID_B = V(5.3, 0, 11.0);
const PADEIRO = V(-5.6, 0, 13.6), FREGUES = V(-4.9, 0, 13.9);

// ------------------------------------------------------------------ o portal
const portalMat = new THREE.ShaderMaterial({
  side: THREE.DoubleSide, fog: false,
  uniforms: { time: { value: 0 } },
  vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform float time; varying vec2 vUv;
    vec3 L(vec3 c){ return pow(c, vec3(2.2)); }
    void main(){
      vec2 p = vUv * 2.0 - 1.0; float r = length(p); float a = atan(p.y, p.x);
      float s = sin(a * 3.0 + r * 9.0 - time * 5.0) * 0.5 + 0.5;
      float s2 = sin(a * 5.0 - r * 14.0 - time * 3.0) * 0.5 + 0.5;
      vec3 col = mix(L(vec3(0.46, 0.26, 0.8)), L(vec3(0.38, 0.55, 1.0)), s);
      col = mix(col, L(vec3(0.88, 0.55, 1.0)), s2 * 0.35);
      col = mix(col, L(vec3(0.96, 0.92, 1.0)), smoothstep(0.5, 0.0, r));
      col = mix(col, L(vec3(0.98, 0.9, 1.0)), smoothstep(0.86, 0.98, r));
      gl_FragColor = vec4(col * 1.2, 1.0);
      #include <colorspace_fragment>
    }`,
});
const dotTex = canvasTex(64, 64, (g) => {
  const gr = g.createRadialGradient(32, 32, 2, 32, 32, 30); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.35, "rgba(220,190,255,0.9)"); gr.addColorStop(1, "rgba(160,110,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
});
const wispTex = canvasTex(64, 64, (g) => {
  const gr = g.createRadialGradient(32, 32, 2, 32, 32, 30); gr.addColorStop(0, "rgba(235,215,255,0.95)"); gr.addColorStop(0.5, "rgba(176,122,255,0.55)"); gr.addColorStop(1, "rgba(140,90,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  g.strokeStyle = "rgba(255,255,255,0.9)"; g.lineWidth = 3; g.beginPath();
  for (let k = 0; k < 40; k++) { const a = k * 0.32, r = 3 + k * 0.6; g.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); }
  g.stroke();
});
const sprite = (tex: THREE.Texture, size: number) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false })); s.scale.setScalar(size); s.layers.set(NOINK); return s; };

class Portal {
  g = new THREE.Group();
  disc: THREE.Mesh; rim: THREE.Mesh;
  sparks: THREE.Sprite[] = [];
  light = new THREE.PointLight("#b48cff", 0, 14, 1.6);
  constructor(R: THREE.Object3D) {
    this.g.name = "portal";
    this.disc = new THREE.Mesh(new THREE.CircleGeometry(1, 64), portalMat); this.disc.name = "portal";
    // o disco fica FORA do NOINK: assim ele tapa, no contorno também, o pedaço do boneco que já passou
    this.disc.castShadow = false; this.disc.receiveShadow = false;
    this.rim = new THREE.Mesh(new THREE.TorusGeometry(1, 0.045, 10, 72), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.7, 1.25, 2.6) })); this.rim.name = "portal";
    this.rim.layers.set(NOINK);
    this.g.add(this.disc, this.rim);
    for (let i = 0; i < 12; i++) { const s = sprite(dotTex, 0.12); this.sparks.push(s); R.add(s); }
    R.add(this.g, this.light);
    this.hide();
  }
  hide() { this.g.visible = false; this.sparks.forEach((s) => (s.visible = false)); this.light.intensity = 0; }
  /** centro, eixo da frente ("x" ou "z"), raio, tempo e força da luz */
  show(c: THREE.Vector3, eixo: "x" | "z", r: number, t: number, luz = 6) {
    if (r < 0.01) { this.hide(); return; }
    this.g.visible = true; this.g.position.copy(c); this.g.rotation.set(0, eixo === "x" ? Math.PI / 2 : 0, 0); this.g.scale.setScalar(r);
    this.disc.rotation.z = -t * 0.8;
    portalMat.uniforms.time.value = t;
    const ax = eixo === "x" ? V(0, 0, 1) : V(1, 0, 0);
    this.sparks.forEach((s, i) => {
      s.visible = true; const a = t * (1.2 + (i % 3) * 0.35) + (i / 12) * Math.PI * 2, rr = r * (1.08 + 0.12 * Math.sin(t * 3 + i));
      s.position.copy(c).addScaledVector(ax, Math.cos(a) * rr).add(V(0, Math.sin(a) * rr, 0));
      s.scale.setScalar((0.07 + 0.05 * Math.abs(Math.sin(t * 5 + i * 1.7))) * Math.min(1, r + 0.3));
    });
    this.light.position.copy(c); this.light.intensity = luz * Math.min(1, r);
  }
}

// ------------------------------------------------------------------ retratos (mural)
const retrato = (g: CanvasRenderingContext2D, l: Look, face: Face, cx: number, cy: number, s: number) => {
  const R = s * 0.28;
  g.fillStyle = l.shirt; g.beginPath(); g.ellipse(cx, cy + s * 0.5, s * 0.36, s * 0.3, 0, Math.PI, 0); g.fill();
  if (l.hat === "long") { g.fillStyle = l.hair ?? "#3a2418"; g.beginPath(); g.ellipse(cx, cy + R * 0.35, R * 1.18, R * 1.35, 0, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = l.skin ?? "#ffe0bf"; g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.fill();
  g.drawImage(faceTex(face, false, 0).image as HTMLCanvasElement, cx - R * 0.9, cy - R * 0.92, R * 1.8, R * 1.8);
  if (l.hat !== "bald") { g.fillStyle = l.hair ?? "#3a2418"; g.beginPath(); g.arc(cx, cy - R * 0.08, R * 1.04, Math.PI * 1.08, Math.PI * 1.92); g.fill(); }
};
const envTex = canvasTex(128, 84, (g) => {
  g.fillStyle = "#fbfaf6"; g.fillRect(0, 0, 128, 84);
  g.strokeStyle = "#d8d2c4"; g.lineWidth = 3; g.beginPath(); g.moveTo(2, 2); g.lineTo(64, 46); g.lineTo(126, 2); g.stroke();
  g.fillStyle = "#e2453c"; g.beginPath(); g.moveTo(64, 70); g.bezierCurveTo(40, 54, 46, 34, 64, 46); g.bezierCurveTo(82, 34, 88, 54, 64, 70); g.fill();
});
const envelope = (nome: string) => { const e = mesh(box(0.16, 0.006, 0.105), toonMap(envTex), V(0, -20, 0)); e.name = nome; return e; };

// ------------------------------------------------------------------ o mundo
export class PortalWorld {
  c = new Cidade();
  root: THREE.Group;
  sun: THREE.DirectionalLight;
  juca: Char; pipo: Char; mae: Char; maePipo: Char;
  moca: Char; padeiro: Char; fregues: Char; kidA: Char; kidB: Char;
  figs: Char[] = [];
  portal: Portal;
  glow = new THREE.PointLight("#b48cff", 0, 9, 1.4);
  bola = ball(); bolaC = ball("bola do Pipo");
  env1 = envelope("carta do Juca"); env2 = envelope("carta do Pipo");
  papel: THREE.Mesh; lapis: THREE.Mesh;
  sorvete = new THREE.Group(); cesta = new THREE.Group(); pao: THREE.Mesh;
  cadarco = new THREE.Group(); laco: THREE.Mesh;
  mural = new THREE.Group(); flores = new THREE.Group();
  wisps: THREE.Sprite[] = [];
  rays: THREE.Mesh;

  constructor() {
    const C = this.c; this.root = C.root; this.sun = C.sun;
    const R = this.root;
    // ---- gente
    this.juca = new Char({ shirt: "#e2453c", pants: "#3f4f7a", skin: "#f1c7a0", hat: "hair", hair: "#6a3a22", scale: JUCA_SC });
    this.pipo = new Char(pessoa("pipo").look); this.mae = new Char(pessoa("mae").look);
    this.maePipo = new Char({ ...figurante(78), skin: "#8a5a3c", shirt: "#3f8f6a", hat: "curly", hair: "#1d1612", skirt: true, glasses: false });
    this.moca = new Char(figurante(23));
    this.padeiro = new Char({ ...figurante(45), apron: "#fbfaf6", hat: "chef", hatCol: "#fbfaf6" });
    this.fregues = new Char(figurante(46));
    this.kidA = new Char(figurante(40, true)); this.kidB = new Char(figurante(43, true));
    for (let i = 0; i < 8; i++) this.figs.push(new Char(figurante(30 + i * 3, i === 6)));
    for (const ch of this.todos()) R.add(ch.root);
    // ---- o portal e a luz roxa que entra pela janela
    this.portal = new Portal(R);
    R.add(this.glow);
    // ---- objetos
    R.add(this.bola, this.bolaC, this.env1, this.env2);
    this.papel = mesh(box(0.15, 0.004, 0.2), toon("#fbfaf6"), V(0, -20, 0)); this.papel.name = "papel";
    this.lapis = mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.13, 6), toon("#ffd23a"), V(0, -20, 0)); this.lapis.name = "lápis";
    R.add(this.papel, this.lapis);
    { const s = this.sorvete; s.name = "sorvete";
      const cone = mesh(new THREE.ConeGeometry(0.04, 0.12, 10), toon("#e2b96a"), V(0, -0.02, 0)); cone.rotation.x = Math.PI; s.add(cone);
      s.add(mesh(new THREE.SphereGeometry(0.048, 12, 10), toon("#f6a6c8"), V(0, 0.055, 0))); R.add(s); }
    { const b = this.cesta; b.name = "cesta de pão";
      b.add(mesh(new THREE.CylinderGeometry(0.17, 0.13, 0.14, 14), toon("#c08a52"), V(0, -0.17, 0)));
      const al = mesh(new THREE.TorusGeometry(0.15, 0.012, 6, 20, Math.PI), toon("#a8703a"), V(0, -0.1, 0)); b.add(al);
      for (const [x, z] of [[-0.06, 0.02], [0.05, -0.03], [0.0, 0.06]]) { const p = mesh(new THREE.CapsuleGeometry(0.035, 0.09, 4, 8), toon("#d8954a"), V(x, -0.08, z)); p.rotation.z = Math.PI / 2; b.add(p); }
      R.add(b); }
    this.pao = mesh(new THREE.CapsuleGeometry(0.035, 0.09, 4, 8), toon("#d8954a"), V(0, -20, 0)); this.pao.name = "pão"; R.add(this.pao);
    // o cadarço solto do tênis direito do Pipo (preso no pé: anda junto)
    { const pts = [V(0.03, -0.02, 0.07), V(0.07, -0.07, 0.14), V(0.06, -0.1, 0.24), V(0.03, -0.105, 0.31)];
      const tube = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, 0.012, 5), toon("#fbfaf6"), V(0, 0, 0)); tube.name = "cadarço";
      const pts2 = [V(-0.02, -0.02, 0.07), V(-0.05, -0.07, 0.12), V(-0.03, -0.1, 0.19)];
      const tube2 = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts2), 10, 0.009, 5), toon("#fbfaf6"), V(0, 0, 0)); tube2.name = "cadarço";
      this.cadarco.add(tube, tube2); this.pipo.legR.tip.add(this.cadarco); }
    // o mesmo cadarço no mundo (cena 9): sai do tênis direito e fica preso debaixo do pé esquerdo
    this.laco = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0, 0, 0), V(0, 0, 0.1)]), 4, 0.01, 5), toon("#fbfaf6"), V(0, 0, 0), { cast: false });
    this.laco.name = "cadarço"; this.laco.visible = false; R.add(this.laco);
    // o mural dos que entraram (na calçada, de frente pra rua)
    { const M = this.mural; M.name = "mural";
      for (const dz of [-1.0, 1.0]) M.add(mesh(box(0.08, 1.6, 0.08), toon("#8a5a32"), V(0, 0.8, dz)));
      M.add(mesh(box(0.06, 1.0, 2.2), toon("#a8703a"), V(0.02, 1.05, 0)));
      const looks = [figurante(50), figurante(51, true), figurante(52), figurante(53), figurante(54, true), figurante(55)];
      const tex = canvasTex(384, 176, (g) => {
        g.fillStyle = "#c8955a"; g.fillRect(0, 0, 384, 176);
        g.fillStyle = "rgba(90,50,20,0.25)"; for (let k = 0; k < 140; k++) g.fillRect((k * 53) % 384, (k * 31) % 176, 3, 3);
        looks.forEach((l, k) => {
          const cx = 46 + (k % 3) * 146, cy = 46 + Math.floor(k / 3) * 86, rot = ((k * 37) % 11 - 5) * 0.02;
          g.save(); g.translate(cx, cy); g.rotate(rot);
          g.fillStyle = "#fbfaf6"; g.fillRect(-34, -34, 68, 74); g.fillStyle = "#a9d3f0"; g.fillRect(-29, -29, 58, 56);
          g.save(); g.beginPath(); g.rect(-29, -29, 58, 56); g.clip(); retrato(g, l, "smile", 0, -4, 62); g.restore();
          g.fillStyle = "#e2453c"; g.beginPath(); g.arc(0, -36, 4, 0, Math.PI * 2); g.fill();
          g.restore();
        });
      });
      const front = mesh(new THREE.PlaneGeometry(2.1, 0.92), toonMap(tex), V(0.055, 1.05, 0), { cast: false }); front.rotation.y = Math.PI / 2; front.name = "mural"; M.add(front);
      // flores e velas no pé do mural
      const cores = ["#e2453c", "#ffd23a", "#f6a6c8", "#fbfaf6", "#8a5ad8"];
      [-0.7, -0.15, 0.45].forEach((dz, k) => {
        const b = new THREE.Group(); b.name = "flores";
        for (let i = 0; i < 5; i++) { const a = i * 1.3 + k; b.add(mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.32, 4), toon("#3f8f3a"), V(Math.cos(a) * 0.03, 0.16, Math.sin(a) * 0.03)));
          b.add(mesh(new THREE.SphereGeometry(0.045, 8, 6), toon(cores[(i + k) % 5]), V(Math.cos(a) * 0.06, 0.33 + (i % 2) * 0.04, Math.sin(a) * 0.06))); }
        b.position.set(0.25, 0, dz); M.add(b);
      });
      for (const dz of [0.15, 0.8]) { M.add(mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.14, 10), toon("#fbf6ea"), V(0.25, 0.07, dz)));
        M.add(mesh(new THREE.SphereGeometry(0.022, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.0, 1.5, 0.5) }), V(0.25, 0.17, dz), { cast: false, noink: true })); }
      M.position.copy(MURAL); R.add(M); }
    // as flores do outro lado (anel em volta da fonte)
    { const F = this.flores; F.name = "canteiro de flores"; const cores = ["#ff7aa8", "#ffd23a", "#fbfaf6", "#e85fd8", "#ff9a5a"];
      for (let k = 0; k < 44; k++) { const a = (k / 44) * Math.PI * 2, r = 4.62;
        const b = new THREE.Group(); b.add(mesh(new THREE.SphereGeometry(0.13, 8, 6), toon("#4f9a3a"), V(0, 0.06, 0)));
        for (let i = 0; i < 3; i++) b.add(mesh(new THREE.SphereGeometry(0.05, 8, 6), toon(cores[(k + i) % 5]), V(Math.cos(i * 2.1) * 0.08, 0.17, Math.sin(i * 2.1) * 0.08)));
        b.position.set(Math.cos(a) * r, 0, 6 + Math.sin(a) * r); F.add(b); }
      R.add(F); }
    // sussurros (bolinhas roxas girando em volta da cabeça)
    for (let i = 0; i < 7; i++) { const s = sprite(wispTex, 0.16); s.visible = false; this.wisps.push(s); R.add(s); }
    // capa: raios laranja
    const raysTex = canvasTex(512, 512, (g) => {
      const gr2 = g.createRadialGradient(256, 300, 20, 256, 300, 380); gr2.addColorStop(0, "#ffb347"); gr2.addColorStop(1, "#ff6a00"); g.fillStyle = gr2; g.fillRect(0, 0, 512, 512);
      g.fillStyle = "rgba(255,230,150,.28)";
      for (let k = 0; k < 18; k++) { const a = (k / 18) * Math.PI * 2; g.beginPath(); g.moveTo(256, 300); g.lineTo(256 + Math.cos(a) * 800, 300 + Math.sin(a) * 800); g.lineTo(256 + Math.cos(a + 0.12) * 800, 300 + Math.sin(a + 0.12) * 800); g.closePath(); g.fill(); }
    });
    this.rays = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: raysTex, fog: false }));
    this.rays.layers.set(NOINK); this.rays.visible = false; R.add(this.rays);
  }
  todos() { return [this.juca, this.pipo, this.mae, this.maePipo, this.moca, this.padeiro, this.fregues, this.kidA, this.kidB, ...this.figs]; }

  /** o gancho (0-1,6 s) e a capa: o rosto do Juca, de noite, com a luz roxa dos sussurros */
  gancho(cam: THREE.PerspectiveCamera, scene: THREE.Scene, u: number, capa = false) {
    this.update(28.9 * FPS, cam, scene);
    const J = this.juca;
    if (capa) {
      this.todos().forEach((c) => (c.root.visible = false));
      J.root.visible = true; J.root.position.set(3000, 0, 0); J.root.rotation.set(0, Math.PI / 2, 0);
      this.wisps.forEach((w) => (w.visible = false));
    }
    const st = sm(u / 0.3);
    J.pose({ t: 28.9, face: "shock", blink: 0, nod: -0.04, tilt: 0.06 + Math.sin(u * 9) * 0.05, yaw: Math.sin(u * 5) * 0.1, sit: capa ? 0 : 1,
      fwdL: 0.9 + 0.5 * st, fwdR: 0.9 + 0.5 * st, elbowL: 1.3 + 0.5 * st, elbowR: 1.3 + 0.5 * st, armL: 0.25 + 0.3 * st, armR: 0.25 + 0.3 * st, squash: Math.sin(u * 40) * 0.012 });
    J.root.updateMatrixWorld(true);
    const h = J.head.getWorldPosition(V(0, 0, 0));
    const fw = V(1, 0, 0);
    const d = capa ? 0.8 : lerp(1.45, 1.25, sm(u));
    cam.position.copy(h).addScaledVector(fw, d).add(V(0, -0.02, capa ? 0 : -0.1)); cam.up.set(0, 1, 0);
    cam.lookAt(h.clone().add(V(0, 0.1, capa ? 0 : -0.04))); cam.fov = 48; cam.near = 0.05; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    if (capa) {
      this.c.sky.visible = false;
      const f = new THREE.Vector3(); cam.getWorldDirection(f);
      this.rays.visible = true; this.rays.position.copy(cam.position).addScaledVector(f, 6); this.rays.quaternion.copy(cam.quaternion);
      const hgt = 2 * 6 * Math.tan((cam.fov * Math.PI) / 360); this.rays.scale.set(hgt * 0.7, hgt * 1.05, 1);
      this.c.hemi.color.set("#fff4e6"); this.c.hemi.groundColor.set("#a08070"); this.c.hemi.intensity = 1.25;
      this.glow.position.copy(h).add(V(0.7, 0.1, 0.5)); this.glow.intensity = 0.35; this.sun.color.set("#fff3e0"); this.sun.intensity = 2.2;
      scene.fog = null;
    } else { this.c.sky.visible = true; this.rays.visible = false; this.glow.position.copy(h).add(V(0.9, 0.15, 0.45)); this.glow.intensity = 2.2; }
    this.sun.position.copy(h).addScaledVector(V(0.6, 0.75, 0.3).normalize(), 120); this.sun.target.position.copy(h);
    const sc = this.sun.shadow.camera; sc.left = -1.3; sc.right = 1.3; sc.top = 1.3; sc.bottom = -1.3; sc.near = 50; sc.far = 600; sc.updateProjectionMatrix();
    this.sun.shadow.normalBias = 0.006;
    return h;
  }

  /** pose de tudo no tempo t (s) */
  update(f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = shotAt(f), id = s.id, C = this.c;
    const k = camAt(f);
    cam.position.copy(k.pos); cam.up.set(0, 1, 0); cam.lookAt(k.look); cam.rotateZ(k.roll);
    cam.fov = k.fov; cam.near = 0.15; cam.far = 2500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    cam.layers.enable(NOINK);

    // ---- luz e céu: dia, tardinha, noite, o outro lado (dourado) e manhã
    const humor = id <= 11 ? "dia" : id === 12 ? "tarde" : id <= 15 ? "noite" : id <= 24 ? "ouro" : "manha";
    const L = {
      dia: { top: "#3f86d8", hor: "#c4dcf2", hc: "#dcecff", hg: "#b49a78", hi: 1.05, sc: "#fff3e0", si: 2.3 },
      tarde: { top: "#5a7ad8", hor: "#ffc08a", hc: "#ffe0c0", hg: "#9a7a6a", hi: 1.05, sc: "#ffb878", si: 1.9 },
      noite: { top: "#26306e", hor: "#4f5ca0", hc: "#7a88d0", hg: "#3a3a5a", hi: 0.95, sc: "#aab8ff", si: 0.8 },
      ouro: { top: "#ff8fbf", hor: "#ffd39a", hc: "#ffe6c0", hg: "#c08a6a", hi: 1.15, sc: "#ffc27a", si: 2.4 },
      manha: { top: "#4f92e0", hor: "#d8e8f4", hc: "#e6f0ff", hg: "#b49a78", hi: 1.08, sc: "#fff0d0", si: 2.3 },
    }[humor];
    const sky = (C.sky.material as THREE.ShaderMaterial).uniforms;
    (sky.top.value as THREE.Color).set(L.top); (sky.hor.value as THREE.Color).set(L.hor); C.fog.color.set(L.hor);
    C.sky.visible = true; this.rays.visible = false;
    C.hemi.color.set(L.hc); C.hemi.groundColor.set(L.hg); C.hemi.intensity = L.hi;
    this.sun.color.set(L.sc); this.sun.intensity = L.si; this.sun.shadow.normalBias = 0.03;
    const focus = k.look.clone();
    const raio = id === 1 ? lerp(40, 12, sm((t - 1.6) / 3.4)) : [5, 16, 17, 23].includes(id) ? 16 : id === 28 ? lerp(12, 22, sm((t - 57.3) / 2.7)) : 10;
    C.luz(focus, raio);
    C.ceu(cam, scene, id === 1 ? 120 : humor === "noite" ? 40 : 80, id === 1 ? 700 : humor === "noite" ? 260 : 480);
    C.carros.forEach((c) => (c.visible = false));
    this.flores.visible = humor === "ouro";
    this.mural.visible = id <= 4;

    // ---- todo mundo escondido; cada cena mostra quem precisa
    this.todos().forEach((ch) => { ch.root.visible = false; ch.root.position.set(0, -50, 0); ch.root.rotation.set(0, 0, 0); });
    for (const o of [this.bola, this.bolaC, this.env1, this.env2, this.papel, this.lapis, this.sorvete, this.cesta, this.pao]) o.visible = false;
    this.wisps.forEach((w) => (w.visible = false));
    this.portal.hide(); this.glow.intensity = 0;
    this.cadarco.visible = id >= 5 && id <= 10 && id !== 9; this.laco.visible = false;
    const J = this.juca, P = this.pipo;

    // ---- ajudas
    const blink = (i: number) => { const q = (Math.round(t * FPS) + i * 37) % 71; return q === 0 || q === 3 ? 0.5 : q === 1 || q === 2 ? 1 : 0; };
    const place = (ch: Char, p: THREE.Vector3, ry: number) => { ch.root.visible = true; ch.root.position.copy(p); ch.root.rotation.set(0, ry, 0); };
    const sway = (q: number, a = 1) => ({ tilt: Math.sin(t * 2.3 + q) * 0.08 * a, nod: Math.sin(t * 1.9 + q * 2) * 0.06 * a, yaw: Math.sin(t * 1.7 + q * 3) * 0.12 * a });
    const headOf = (ch: Char) => ch.head.getWorldPosition(V(0, 0, 0));
    const yawTo = (from: THREE.Vector3, to: THREE.Vector3) => Math.atan2(to.x - from.x, to.z - from.z);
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
    // a fuga do Pipo: corre até TS e para com o pé esquerdo na frente (fase da caminhada terminando em ,25)
    const TS = 18.0, kFuga = (0.8 * 1.45) / P.root.scale.x;
    const wFuga = Math.round(kFuga * 0.7 * (TS - T.fugiu) - 0.25) + 0.25, vFuga = wFuga / (kFuga * (TS - T.fugiu)), zFuga = PIPO_B.z - vFuga * (TS - T.fugiu);
    /** objeto na mão direita (ou esquerda) */
    const naMao = (ch: Char, o: THREE.Object3D, esq = false, dy = 0) => { o.visible = true; ch.root.updateMatrixWorld(true); (esq ? ch.holdL : ch.hold).getWorldPosition(o.position); o.position.y += dy; };
    const carta = (ch: Char, o: THREE.Object3D, esq = false) => { naMao(ch, o, esq); o.rotation.set(Math.PI / 2 - 0.25, ch.root.rotation.y, 0, "YXZ"); };
    const bolaNasMaos = (ch: Char, o: THREE.Object3D) => { o.visible = true; ch.root.updateMatrixWorld(true); const a = ch.hold.getWorldPosition(V(0, 0, 0)), b = ch.holdL.getWorldPosition(V(0, 0, 0)); o.position.copy(a).add(b).multiplyScalar(0.5); o.position.y += 0.02; };
    const segura = { fwdL: 1.05, fwdR: 1.05, elbowL: 1.15, elbowR: 1.15, armL: -0.12, armR: -0.12 };
    /** sussurros: bolinhas girando em volta da cabeça entre t0 e t1 */
    const sussurros = (ch: Char, t0: number, t1: number) => {
      if (t < t0 || t > t1) return; ch.root.updateMatrixWorld(true); const h = headOf(ch), sc = ch.root.scale.x;
      const op = Math.min(1, (t - t0) / 0.3, (t1 - t) / 0.3);
      this.wisps.forEach((w, i) => { w.visible = true; const a = (t - t0) * (2.2 + i * 0.15) + (i / 7) * Math.PI * 2, r = (0.42 + 0.08 * Math.sin(t * 3 + i)) * sc;
        w.position.copy(h).add(V(Math.cos(a) * r, 0.05 * sc + Math.sin(a * 1.7 + i) * 0.12 * sc, Math.sin(a) * r)); w.material.opacity = 0.9 * op; w.material.rotation = -a * 2; w.scale.setScalar((0.1 + 0.05 * Math.sin(t * 4 + i)) * (sc + 0.3)); });
    };
    /** abre (0 -> r) em t0, fecha (r -> 0) em t1 */
    const abre = (t0: number, t1: number, r: number, d = 0.45) => (t < t0 ? 0 : t < t1 ? r * back((t - t0) / d) : r * (1 - sm((t - t1) / 0.5)));
    const ft = (i: number) => rostoFigurante(i);

    // ============================================================ cenas
    if (id <= 3) {
      // ---------------- a regra: a moça na calçada
      const M = this.moca;
      const z = Math.min(MOCA_Z, lerp(-15.6, MOCA_Z, (t - 1.6) / 1.4));
      const foge = t > T.foge;
      if (!foge) {
        place(M, V(MOCA_X, 0, t < 3.0 ? z : MOCA_Z), 0);
        if (t < 3.0) M.pose({ t, walk: passo(M, (t - 1.6) * 1.1), face: "smile", blink: blink(4), ...sway(1, 0.4) });
        else if (t < T.portal) M.pose({ t, face: "worry", blink: blink(4), yaw: Math.sin((t - 3.0) * 3.2) * 0.7, tilt: 0.1, armL: 0.35, armR: 0.35, elbowL: 0.8, elbowR: 0.8, fwdL: 0.3, fwdR: 0.3 });
        else if (t < T.entra - 0.2) { const k2 = sm((t - T.portal) / 0.25); M.pose({ t, face: "shock", blink: 0, lean: 0.14 * k2, armL: 0.3 + 0.9 * k2, armR: 0.3 + 0.9 * k2, elbowL: 1.2, elbowR: 1.2, fwdL: 0.6, fwdR: 0.6, nod: -0.12 }); }
        else { const k2 = sm((t - T.entra + 0.2) / 0.4); M.pose({ t, face: "dream", blink: blink(4), lean: lerp(0.14, -0.1, k2), fwdR: lerp(0.6, 1.25, k2), elbowR: lerp(1.2, 0.35, k2), armR: 0.2, armL: 0.4, fwdL: 0.3, elbowL: 0.8, nod: -0.05 }); }
      } else {
        const turn = sm((t - T.foge) / 0.22);
        const w = path([V(MOCA_X, 0, MOCA_Z), V(MOCA_X - 0.1, 0, -26)], T.foge + 0.12, 3.2);
        place(M, w.p, lerp(0, Math.PI, turn));
        M.pose({ t, walk: w.moving ? passo(M, w.dist) * 0.8 : undefined, stride: 1.3, face: "shock", blink: 0, armL: 0.5, armR: 0.5, fwdL: 0.6, fwdR: 0.6, elbowL: 1.4, elbowR: 1.4, lean: -0.12 });
      }
      sussurros(M, T.sussurros - 0.1, T.portal + 0.4);
      this.portal.show(PORTAL_A, "z", abre(T.portal - 0.05, 8.12, 1.05), t);
    } else if (id === 4) {
      // ---------------- o mural: o Juca encosta numa foto
      place(J, V(MURAL.x + 0.5, 0, MURAL.z - 0.35), -Math.PI / 2);
      const reach = sm((t - 9.0) / 0.45);
      J.pose({ t, face: "sad", blink: blink(1), fwdR: lerp(0.3, 1.75, reach), elbowR: lerp(0.5, 0.35, reach), armR: 0.1, armL: 0.15, nod: -0.12, tilt: 0.08 });
    } else if (id <= 11) {
      // ---------------- o campo
      const pernaDir = (ch: Char, chute: number) => { ch.legR.root.rotation.x -= 1.1 * chute; ch.legR.mid.rotation.x = Math.max(ch.legR.mid.rotation.x - 0.3 * chute, 0.05); };
      const chuteK = (t0: number) => Math.exp(-(((t - t0) / 0.13) ** 2));
      // a bola: toques curtos entre os dois e o chutão
      const pe = (ch: Vec, alvo: Vec) => { const d = alvo.clone().sub(ch).setY(0).normalize(); return ch.clone().addScaledVector(d, 0.28).setY(0.11); };
      const toques: [number, number, THREE.Vector3, THREE.Vector3, number][] = [
        [10.2, 11.1, pe(JK, PK), pe(PK, JK), 0.25], [11.4, 12.3, pe(PK, JK), pe(JK, PK), 0.25],
      ];
      let bp = pe(JK, PK);
      if (t < 10.2) bp = pe(JK, PK);
      else if (t < 13.05) {
        for (const [a, b, p0, p1, hh] of toques) { if (t >= a) { const u = clamp01((t - a) / (b - a)); bp = p0.clone().lerp(p1, u); bp.y = 0.11 + hh * Math.sin(u * Math.PI); } }
      } else {
        const p0 = pe(JK, PK), land = V(-80.4, 0.11, 77.3);
        const u = clamp01((t - 13.05) / 0.85);
        if (u < 1) { bp = p0.clone().lerp(land, u); bp.y = 0.11 + 4.2 * Math.sin(u * Math.PI); }
        else { const r = eo((t - 13.9) / 0.55); bp = land.clone().lerp(BOLA_FIM, r); bp.y = 0.11 + 0.18 * Math.abs(Math.sin(r * Math.PI * 2)) * (1 - r); }
      }
      if (id === 11 && t > 21.7) bolaNasMaos(J, this.bola); else { this.bola.visible = true; this.bola.position.copy(bp); this.bola.rotation.set(t * 6, 0, t * 4); }
      // o Juca (até a cena 6) e o Pipo (até a 10)
      if (id <= 6) {
        place(J, JK, yawTo(JK, id === 6 && t > 12.6 ? V(-80, 0, 76.5) : PK));
        const kk = Math.max(chuteK(10.15), chuteK(12.98) * 1.25);
        if (t > 13.4) J.pose({ t, face: "shock", blink: 0, fwdL: 2.6, fwdR: 2.6, elbowL: 1.9, elbowR: 1.9, armL: 0.5, armR: 0.5, nod: -0.15, hop: Math.max(0, Math.sin((t - 13.4) * 7)) * 0.03 });
        else J.pose({ t, face: t > 12.9 ? "proud" : "laugh", blink: blink(1), lean: -0.05 + 0.18 * kk, armL: 0.35 + 0.3 * kk, armR: 0.35 + 0.3 * kk, elbowL: 0.6, elbowR: 0.6, ...sway(1, 0.4) });
        pernaDir(J, Math.min(1, kk));
      }
      if (id <= 10) {
        if (t < 13.6) {
          place(P, PK, yawTo(PK, JK));
          const kk = chuteK(11.35);
          P.pose({ t, ...sway(2, 0.6), face: t > 13.1 ? "shock" : "laugh", blink: blink(2), lean: 0.15 * kk + (t > 13.1 ? 0.1 : 0) + Math.sin(t * 2.2) * 0.04, nod: t > 13.1 ? -0.5 : 0, hop: t > 11.9 && t < 13.0 ? Math.max(0, Math.sin(t * 7)) * 0.025 : 0, armL: 0.35 + 0.3 * kk, armR: 0.35 + 0.3 * kk, elbowL: 0.6, elbowR: 0.6 });
          pernaDir(P, kk);
        } else if (t < 16.83) {
          // corre até a bola, abaixa pra pegar... e congela com o próprio nome
          const w = path([PK, V(-83.0, 0, 78.6), PIPO_B], 13.6, 3.8);
          const fim = !w.moving && t > 14.6;
          place(P, w.p, fim ? lerp(w.ry, Math.PI, sm((t - 15.2) / 0.3)) : w.ry);
          if (!fim) P.pose({ t, walk: passo(P, w.dist) * 0.75, stride: 1.3, face: "grin", blink: blink(2), lean: -0.08 });
          else {
            const bend = sm((t - 15.25) / 0.3) * (1 - sm((t - 15.75) / 0.25)), frozen = t > T.ouviu;
            P.pose({ t, face: frozen ? "worry" : "smile", blink: frozen ? 0 : blink(2), nod: 0.35 * bend + (frozen ? 0.1 : 0), lean: -0.25 * bend, fwdR: 0.7 * bend + (frozen ? 0.3 : 0), elbowR: 0.4, armL: 0.3, armR: 0.2,
              yaw: t > 16.45 ? lerp(0, -1.3, sm((t - 16.45) / 0.2)) : frozen ? Math.sin((t - T.ouviu) * 5) * 0.15 : 0, tilt: frozen ? 0.1 : 0 });
            if (t > 16.45) P.pose({ t, face: "shock", blink: 0, yaw: lerp(0, -1.3, sm((t - 16.45) / 0.2)), armL: 0.8, armR: 0.8, elbowL: 1.3, elbowR: 1.3, fwdL: 0.5, fwdR: 0.5, lean: 0.12, tilt: 0.12 });
          }
        } else if (t < 18.75) {
          // foge (pra frente, de costas pro portal)... e em TS o pé esquerdo pisa no cadarço do pé direito
          const run = Math.min(t, TS) - T.fugiu, z = PIPO_B.z - vFuga * run, stuck = t > TS, ts = t - TS;
          const wob = stuck ? Math.sin(ts * 14) * Math.exp(-ts * 2) : 0, puxa = stuck ? Math.max(0, Math.sin(ts * 9)) * Math.exp(-ts * 1.5) : 0;
          const corre = { t, stride: 1.2, face: "shock" as const, blink: 0, elbowL: 1.0, elbowR: 1.0 };
          const pose = (tt: number) => P.pose({ ...corre, walk: tt > TS ? wFuga : kFuga * vFuga * (Math.min(tt, TS) - T.fugiu), yaw: tt > TS ? 0.4 * sm((tt - TS) / 0.2) : 0,
            armL: tt > TS ? 1.4 + wob * 0.6 : 0.5, armR: tt > TS ? 1.4 - wob * 0.6 : 0.5, fwdL: tt > TS ? 0.6 : 0.5, fwdR: tt > TS ? 0.6 : 0.5, lean: tt > TS ? -0.18 + wob * 0.15 : -0.15 });
          // onde o pé esquerdo pisa (a pose parada no lugar final)
          place(P, V(PIPO_B.x, 0, zFuga), Math.PI); pose(TS + 1); P.root.updateMatrixWorld(true);
          const G = P.legL.tip.getWorldPosition(V(0, 0, 0)); G.y = 0.012;
          place(P, V(PIPO_B.x, 0, z), Math.PI); pose(t);
          if (stuck) { P.legR.root.rotation.x -= 0.35 * puxa; P.legR.mid.rotation.x += 0.25 * puxa; }
          if (id === 9) {
            P.root.updateMatrixWorld(true);
            const A = P.legR.tip.localToWorld(V(0.03, -0.02, 0.07)), Rg = V(A.x, 0.012, A.z);
            const solto = Rg.clone().add(V(0.04, 0, -0.2)), u = sm((t - (TS - 0.18)) / 0.18);
            const fim = solto.lerp(G, u), ponta = fim.clone().add(V(0.015, 0, -0.11));
            const meio = Rg.clone().lerp(fim, 0.5); meio.y = 0.012 + 0.03 * (1 - u) + 0.015 * puxa;
            this.laco.geometry.dispose();
            this.laco.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([A, V(A.x, (A.y + 0.012) * 0.45, A.z - 0.02), meio, fim, ponta]), 24, 0.013, 6);
            this.laco.geometry.computeBoundingBox(); this.laco.geometry.computeBoundingSphere();
            this.laco.visible = true;
          }
        } else if (t < 19.4) {
          // cai de costas pra dentro do portal (o disco esconde o que já passou)
          const u = sm((t - 18.75) / 0.6), z0 = zFuga;
          P.root.visible = true; P.root.position.set(PIPO_B.x, 0.28 * Math.sin(u * Math.PI) + 0.1 * u, lerp(z0, 78.75, u));
          P.root.rotation.set(-1.25 * u, Math.PI, 0, "YXZ");
          P.pose({ t, face: "shock", blink: 0, armL: 2.4, armR: 2.4, elbowL: 0.6 + Math.sin(t * 30) * 0.3, elbowR: 0.6 - Math.sin(t * 30) * 0.3, floor: 0.6 * u, nod: -0.3 });
          if (P.root.position.z > 78.0) P.root.visible = false;
        }
        this.portal.show(PORTAL_B, "z", abre(16.42, 19.55, 1.05), t);
      }
      if (id === 11) {
        // o Juca chega correndo, pega a bola e olha pro lugar vazio
        const w = path([V(-81.7, 0, 78.7), V(-80.05, 0, 77.0)], 20.4, 2.6);
        place(J, w.p, w.moving ? w.ry : Math.PI);
        if (w.moving) J.pose({ t, walk: passo(J, w.dist) * 0.75, stride: 1.3, face: "worry", blink: blink(1), lean: -0.1 });
        else {
          const bend = sm((t - 21.45) / 0.25) * (1 - sm((t - 21.75) / 0.3)), hold = t > 21.7;
          J.pose({ t, face: hold ? "sad" : "worry", blink: blink(1), nod: 0.4 * bend + (hold ? 0.12 : 0), lean: -0.3 * bend, ...(hold ? segura : { fwdL: 0.8 * bend, fwdR: 0.8 * bend, elbowL: 0.3, elbowR: 0.3 }), yaw: hold && t > 22.15 ? 0.35 : 0 });
          if (hold) bolaNasMaos(J, this.bola);
        }
      }
    } else if (id === 12) {
      // ---------------- o quarto, de tardinha: a promessa (segura a bola do Pipo, fecha o punho)
      place(J, QUARTO, Math.PI - 0.3);
      const up = t > T.portal3 - 0.15, ergue = sm((t - (T.busco - 0.2)) / 0.35);
      const sw = sway(1, 0.5);
      J.pose({ t, ...sw, face: up ? (t > T.busco - 0.1 ? "angry" : "worry") : "sad", blink: blink(1), nod: up ? -0.1 - (t > T.busco ? 0.12 * Math.exp(-(((t - T.busco - 0.15) / 0.12) ** 2)) : 0) : 0.3 + sw.nod,
        tilt: up ? sw.tilt * 0.5 : 0.1 + Math.sin(t * 0.9) * 0.08, yaw: up ? 0 : Math.sin(t * 0.7) * 0.25,
        ...segura, fwdL: 1.05 + 0.12 * ergue, fwdR: 1.05 + 0.12 * ergue, elbowL: lerp(1.15, 0.8, ergue), elbowR: lerp(1.15, 0.8, ergue), lean: Math.sin(t * 1.1) * 0.03 });
      J.root.rotation.y += up ? 0 : Math.sin(t * 0.8) * 0.12;
      bolaNasMaos(J, this.bola);
    } else if (id === 13) {
      // ---------------- a noite: sentado no pé da cama, os sussurros, a luz roxa entrando
      J.root.visible = true; J.root.position.copy(CAMA_PE); J.root.rotation.set(0, Math.PI / 2, 0);
      const ouviu = t > T.sussurros2 - 0.1, viu = t > T.chamaram;
      J.pose({ t, sit: 1, face: viu ? "shock" : ouviu ? "worry" : "sleep", blink: ouviu ? blink(1) : 0, nod: ouviu ? -0.05 : 0.25, tilt: ouviu ? Math.sin(t * 2.6) * 0.1 : 0.15,
        yaw: ouviu && !viu ? Math.sin((t - T.sussurros2) * 3.4) * 0.7 : 0, armL: 0.25, armR: 0.25, fwdL: viu ? 0.9 : 0.35, fwdR: viu ? 0.9 : 0.35, elbowL: viu ? 1.6 : 0.6, elbowR: viu ? 1.6 : 0.6, lean: viu ? 0.08 : 0 });
      sussurros(J, T.sussurros2 - 0.15, 29.5);
      this.glow.position.set(-59.9, 1.15, 3.2); this.glow.intensity = 2.6 * sm((t - 27.4) / 0.9);
      this.portal.show(PORTAL_Q, "x", abre(27.75, 99, 1.05), t, 5);
    } else if (id === 14) {
      // ---------------- escreve a carta pra mãe (na escrivaninha, a luz roxa na janela)
      J.root.visible = true; J.root.position.copy(CADEIRA); J.root.rotation.set(0, Math.PI / 2, 0);
      const dobra = t > 30.2, deixa = sm((t - 30.35) / 0.3);
      // escreve: corpo pra frente, a mão direita na mesa riscando o papel (o papel fica debaixo da mão)
      const risca = dobra ? 0 : 1;
      J.pose({ t, sit: 1, face: "sad", blink: blink(1), nod: 0.4 - 0.25 * deixa, lean: -0.2 * risca, fwdR: dobra ? 1.05 : 1.45, elbowR: dobra ? 0.7 : 0.25 + Math.sin(t * 11) * 0.06, armR: -0.1 + (dobra ? 0 : Math.sin(t * 7) * 0.05), fwdL: dobra ? 0.95 : 1.35, elbowL: dobra ? 0.9 : 0.35, armL: -0.05 });
      if (!dobra) {
        J.root.updateMatrixWorld(true); const m = J.hold.getWorldPosition(V(0, 0, 0));
        this.papel.visible = true; this.papel.position.set(Math.max(-52.72, Math.min(m.x + 0.02, -52.5)), 0.775, m.z - 0.04); this.papel.rotation.set(0, 0.15, 0);
        naMao(J, this.lapis); this.lapis.position.y = Math.max(this.lapis.position.y, 0.775 + 0.062); this.lapis.rotation.set(0.25, 0, 0.35);
      }
      else if (deixa < 1) carta(J, this.env1);
      if (deixa >= 1 || (dobra && deixa > 0.95)) { this.env1.visible = true; this.env1.position.set(-52.55, 0.775, 3.7); this.env1.rotation.set(0, 0.2, 0); }
      this.glow.position.set(-52.7, 1.5, 3.75); this.glow.intensity = 2.4;
      this.portal.show(PORTAL_Q, "x", 1.05, t, 5);
    } else if (id === 15) {
      // ---------------- o quintal de noite: entra no portal (de costas pra câmera)
      const w = path([V(-50.6, 0, 3.0), V(-48.6, 0, 3.0)], 30.75, 1.35);
      place(J, w.p, Math.PI / 2);
      J.pose({ t, walk: passo(J, w.dist), face: "worry", blink: blink(1), ...sway(1, 0.3) });
      if (w.p.x > -49.5) J.root.visible = false;
      this.portal.show(PORTAL_Q, "x", 1.05, t, 6);
    } else if (id <= 24) {
      // ---------------- o outro lado: a mesma praça, perfeita
      // gente andando em volta da fonte (anel de 5,6 m), gente conversando, todo mundo sorrindo
      const choque = id === 23 && t > 46.7;
      this.figs.forEach((ch, i) => {
        if (i < 4) {
          const a = -1.2 + i * (Math.PI / 2) + t * 0.13, r = 5.6, p = V(Math.cos(a) * r, 0, 6 + Math.sin(a) * r);
          place(ch, p, Math.atan2(-Math.sin(a), Math.cos(a)));
          ch.pose({ t, walk: (t * 0.13 * r * 1.45) / ch.root.scale.x, face: choque ? "shock" : ft(i + 3), blink: blink(i + 4), ...sway(i, 0.4), ...(choque ? { yaw: 0.6 } : {}) });
        } else {
          const spot = [V(-7.6, 0, 8.0), V(-7.5, 0, 7.1), V(7.5, 0, 7.3), V(7.7, 0, 8.25)][i - 4], other = [V(-7.5, 0, 7.1), V(-7.6, 0, 8.0), V(7.7, 0, 8.25), V(7.5, 0, 7.3)][i - 4];
          place(ch, spot, yawTo(spot, other));
          const wave = id === 16 && t > 33.0 && t < 34.6;
          ch.pose({ t, face: choque ? "shock" : i % 2 ? "laugh" : "talk", blink: blink(i + 4), ...sway(i, 0.7), armR: wave ? 2.5 + Math.sin(t * 10) * 0.3 : 0.3, elbowR: wave ? 0.4 : 0.6, armL: 0.3 });
        }
      });
      // os meninos do sorvete e o padeiro
      const A = this.kidA, B = this.kidB, deu = t > 36.75;
      place(A, KID_A, yawTo(KID_A, KID_B)); place(B, KID_B, yawTo(KID_B, KID_A));
      const hop = (q: number) => Math.max(0, Math.sin(t * 8 + q)) * 0.04;
      A.pose({ t, face: "laugh", blink: blink(11), fwdR: deu ? 0.4 : 1.1, elbowR: deu ? 0.5 : 0.7, armL: deu ? 2.2 : 0.3, elbowL: 0.4, hop: deu ? hop(0) : 0 });
      B.pose({ t, face: deu ? "laugh" : "love", blink: blink(12), fwdR: deu ? 1.2 : 0.4, elbowR: deu ? 1.4 : 0.5, armL: 0.3, hop: deu ? hop(1.5) : 0 });
      naMao(deu ? B : A, this.sorvete); this.sorvete.rotation.set(0, 0, 0);
      const D = this.padeiro, F = this.fregues, dado = t > 37.95;
      place(D, PADEIRO, yawTo(PADEIRO, FREGUES)); place(F, FREGUES, yawTo(FREGUES, PADEIRO));
      const est = sm((t - 37.5) / 0.4) * (1 - sm((t - 38.05) / 0.3));
      D.pose({ t, face: "grin", blink: blink(13), fwdR: 0.3 + 1.0 * est, elbowR: 0.6 - 0.3 * est, armL: 0.12, fwdL: 0.05, elbowL: 0.1, ...sway(5, 0.4) });
      F.pose({ t, face: dado ? "love" : "smile", blink: blink(14), fwdR: dado ? 1.0 : 0.3 + 0.8 * est, elbowR: dado ? 1.3 : 0.5, ...sway(6, 0.4) });
      naMao(D, this.cesta, true); this.cesta.rotation.set(0, D.root.rotation.y, 0);
      if (dado) naMao(F, this.pao); else if (est > 0.2) naMao(D, this.pao);
      this.pao.rotation.set(0, F.root.rotation.y, Math.PI / 2);

      // o portal do Juca: aberto, encolhendo devagar
      const rC = id <= 19 ? 1.05 : lerp(1.05, 0.55, sm((t - 38.5) / 8.5)), cC = V(PORTAL_C.x, lerp(1.05, 0.75, sm((t - 38.5) / 8.5)), PORTAL_C.z);
      this.portal.show(cC, "x", id <= 19 ? 1.05 : rC, t, 4);
      // o Juca
      if (id === 16 || id === 17 || id === 20) {
        const w = path([V(-3.9, 0, 12.4), JUCA_C], 31.95, 1.0);
        place(J, w.p, w.moving ? w.ry : id === 20 ? lerp(Math.PI / 2, -Math.PI / 2 + 0.3, sm((t - 39.0) / 0.6)) * (t > 40.4 ? 0 : 1) + (t > 40.4 ? lerp(-Math.PI / 2 + 0.3, Math.PI / 2, sm((t - 40.4) / 0.5)) : 0) : Math.PI / 2);
        if (w.p.x < -3.45) J.root.visible = false;
        J.pose({ t, walk: w.moving ? passo(J, w.dist) : undefined, face: id === 20 ? (t > T.quer - 0.2 ? "smile" : "worry") : "ahh", blink: blink(1),
          yaw: id === 16 && !w.moving ? Math.sin((t - 33.9) * 1.6) * 0.7 : 0, nod: id === 16 ? -0.1 : 0, armL: 0.3, armR: 0.3, ...(id === 16 && !w.moving ? { fwdL: 0.4, fwdR: 0.4, elbowL: 0.9, elbowR: 0.9 } : {}) });
      }
      // o Pipo
      if (id >= 21 && id <= 23) {
        const viu = t > 42.0;
        place(P, PIPO_C, viu ? lerp(-0.9, yawTo(PIPO_C, JUCA_P), sm((t - 42.0) / 0.4)) : -0.9);
        if (id === 21 && !viu) {
          const ph = (t - 41.25) * 1.8, k2 = Math.abs(Math.sin(ph * Math.PI));
          P.pose({ t, face: "laugh", blink: blink(2), nod: 0.25, armL: 0.5, armR: 0.5, elbowL: 0.5, elbowR: 0.5, hop: 0.0 });
          P.legR.root.rotation.x -= 0.6 * (1 - k2); P.legR.mid.rotation.x += 0.2;
          this.bolaC.visible = true; this.bolaC.position.copy(PIPO_C).add(V(Math.sin(-0.9) * 0.25, 0.25 + 0.6 * k2, Math.cos(-0.9) * 0.25)); this.bolaC.rotation.set(t * 5, 0, 0);
        } else {
          const wave = id === 21 && t < 43.3, nao = id === 22 && t > T.so - 0.1 && t < 44.0;
          const da = id === 22 && t > T.carta2 - 0.2 && t < 45.0, est = sm((t - T.entrega + 0.15) / 0.3);
          P.pose({ t, face: nao ? "smile" : id === 23 ? "smile" : "laugh", blink: blink(2), yaw: nao ? Math.sin((t - T.so) * 9) * 0.45 : 0, nod: id === 22 ? 0.05 : 0,
            armR: wave ? 2.5 + Math.sin(t * 11) * 0.3 : 0.25, elbowR: wave ? 0.4 : da ? 0.5 : 0.5, fwdR: da ? lerp(0.6, 1.25, est) : 0.2,
            armL: 0.05, fwdL: 0.6, elbowL: 1.5, hop: wave ? Math.max(0, Math.sin(t * 9)) * 0.04 : 0 });
          naMao(P, this.bolaC, true, -0.15); this.bolaC.rotation.set(0, 0, 0);
          if (da && t < 44.75) carta(P, this.env2);
        }
      }
      if (id >= 21) {
        // o Juca: chega no Pipo, pega a carta, corre pro portal e pula
        if (t < 46.55) {
          const w = path([V(-1.0, 0, 12.6), JUCA_P], 41.25, 1.7);
          place(J, w.p, w.moving ? w.ry : yawTo(JUCA_P, PIPO_C));
          const pega = t > 44.75, est = sm((t - 44.45) / 0.3);
          J.pose({ t, walk: w.moving ? passo(J, w.dist) : undefined, face: t > 46.2 ? "angry" : id === 22 && t > T.so ? "sad" : "laugh", blink: blink(1),
            fwdR: pega ? lerp(1.25, 0.9, sm((t - 44.8) / 0.4)) : id === 22 ? lerp(0.3, 1.2, est) : 0.3, elbowR: pega ? 1.1 : 0.4, armL: 0.25 + Math.sin(t * 1.6) * 0.12, elbowL: 0.5 + Math.sin(t * 1.3) * 0.2, ...(w.moving ? {} : sway(1, 0.7)), nod: pega ? 0.2 : Math.sin(t * 1.9) * 0.08, lean: w.moving ? 0 : Math.sin(t * 1.4) * 0.04 });
          if (pega) carta(J, this.env2);
        } else {
          const w = path([JUCA_P, V(-1.2, 0, 12.5), V(-4.2, 0, 12.4)], 46.55, 2.7);
          const pulo = clamp01((t - 48.05) / 0.5);
          place(J, V(w.p.x, Math.sin(pulo * Math.PI) * 0.32 + 0.25 * pulo, w.p.z), -Math.PI / 2 + (w.ry + Math.PI / 2) * 0);
          J.root.rotation.set(-0.9 * sm(pulo * 1.6), w.ry, 0, "YXZ");
          J.pose({ t, walk: pulo > 0 ? undefined : passo(J, w.dist) * 0.7, stride: 1.35, face: "angry", blink: 0, lean: -0.18, fwdR: pulo > 0 ? 2.6 : 0.9, elbowR: pulo > 0 ? 0.2 : 1.2, fwdL: pulo > 0 ? 2.6 : 0.4, elbowL: pulo > 0 ? 0.2 : 0.8, fly: pulo });
          if (w.p.x < -3.5) J.root.visible = false;
          if (J.root.visible) carta(J, this.env2);
        }
      }
    } else {
      // ---------------- de volta: manhã no bairro
      this.portal.show(PORTAL_Q, "x", id < 28 ? 0.55 : abre(-1, T.ele + 0.05, 0.55), t, 3);
      if (id >= 25) this.portal.g.position.y = 0.75;
      if (id === 25) {
        // sai voando do portal e cai no quintal (de joelhos), com a carta do Pipo
        const u = clamp01((t - 48.78) / 0.35), x = lerp(-49.4, -50.85, eo(u));
        place(J, V(x, 0.3 * Math.sin(u * Math.PI) + (u < 1 ? 0.15 * (1 - u) : 0), 3.0), -Math.PI / 2);
        const land = sm((t - 49.12) / 0.15) * (1 - sm((t - 49.35) / 0.25));
        J.pose({ t, face: t > 49.3 ? "proud" : "shock", blink: blink(1), fly: 1 - sm((t - 49.05) / 0.1), squash: 0.25 * land, hop: 0, lean: -0.2 * land, fwdL: 0.8, fwdR: 1.0, elbowL: 0.8, elbowR: 1.0, armL: 0.5 });
        if (t < 48.95 && x > -49.75) J.root.visible = x < -49.7;
        carta(J, this.env2);
      } else if (id === 26) {
        // entrega a carta pra mãe do Pipo, na porta da casa dele
        const MP = this.maePipo, pM = V(-51.45, 0, PIPO_CASA_Z), pJ = V(-50.55, 0, PIPO_CASA_Z);
        place(MP, pM, Math.PI / 2); place(J, pJ, -Math.PI / 2);
        const est = sm((t - 50.0) / 0.3), pegou = t > 50.45, peito = sm((t - 50.75) / 0.35);
        J.pose({ t, face: "smile", blink: blink(1), fwdR: pegou ? lerp(1.2, 0.3, sm((t - 50.5) / 0.4)) : lerp(0.6, 1.2, est), elbowR: 0.5, armL: 0.2, nod: -0.15 });
        MP.pose({ t, face: peito > 0.5 ? "love" : pegou ? "sad" : "worry", blink: blink(5), fwdR: pegou ? lerp(0.9, 1.15, peito) : lerp(0.2, 0.9, sm((t - 50.15) / 0.3)), elbowR: pegou ? lerp(0.4, 2.15, peito) : 0.4, armR: lerp(0.15, -0.25, peito),
          fwdL: 1.0 * peito, elbowL: 2.0 * peito, armL: lerp(0.18, -0.3, peito), nod: 0.15 + 0.15 * peito, tilt: 0.15 * peito });
        carta(pegou ? MP : J, this.env2);
      } else if (id === 27) {
        // na calçada da casa dele: olha o portal pequeno e vira pra casa
        const w = path([V(-46.6, 0, -4.4), V(-46.7, 0, -3.1)], 51.25, 1.0);
        const olha = sm((t - T.portal4 + 0.2) / 0.4), vira = sm((t - T.sabe) / 0.5);
        const ryP = yawTo(w.p, PORTAL_Q), ryCasa = -Math.PI / 2;
        place(J, w.p, w.moving ? w.ry : lerp(lerp(w.ry, ryP, olha), ryCasa, vira));
        J.pose({ t, walk: w.moving ? passo(J, w.dist) : undefined, face: vira > 0.5 ? "smile" : olha > 0.5 ? "neutral" : "smile", blink: blink(1), ...sway(1, 0.3), nod: vira > 0.5 ? 0.05 + 0.1 * Math.sin(t * 2) : -0.05 });
      } else {
        // a Mãe sai com a carta dele; ele corre e abraça; o portal fecha
        const M = this.mae;
        const wm = path([V(-52.7, 0, -3.0), V(-51.4, 0, -3.0)], 54.75, 1.2);
        place(M, wm.p, Math.PI / 2);
        const wj = path([V(-46.7, 0, -3.1), V(-48.3, 0, -3.0), V(-50.62, 0, -3.0)], 55.0, 2.8);
        place(J, wj.p, wj.moving ? wj.ry : -Math.PI / 2);
        const ab = sm((t - 56.2) / 0.3);
        M.root.rotation.y += 0.7 * sm((t - 55.6) / 0.5); if (!wj.moving) J.root.rotation.y -= 0.7 * sm((t - 56.1) / 0.35);
        M.pose({ t, walk: wm.moving ? passo(M, wm.dist) : undefined, face: ab > 0.3 ? "love" : "sad", blink: blink(5), fwdR: lerp(0.9, 1.15, ab), elbowR: lerp(0.9, 1.4, ab), armR: lerp(0.1, -0.1, ab), fwdL: lerp(0.2, 1.1, ab), elbowL: lerp(0.3, 1.3, ab), armL: lerp(0.18, -0.1, ab), nod: 0.25 * ab });
        J.pose({ t, walk: wj.moving ? passo(J, wj.dist) * 0.75 : undefined, stride: 1.3, face: ab > 0.3 ? "love" : "cheer", blink: blink(1), fwdL: lerp(0.4, 1.35, ab), fwdR: lerp(0.4, 1.35, ab), elbowL: lerp(0.5, 0.7, ab), elbowR: lerp(0.5, 0.7, ab), armL: lerp(0.3, -0.25, ab), armR: lerp(0.3, -0.25, ab), nod: -0.25 * ab });
        if (ab > 0.9) { const rk = Math.sin((t - 56.5) * 1.7) * 0.07; M.root.rotation.y += rk; J.root.rotation.y += rk; M.head.rotation.z += rk * 1.5; J.head.rotation.z -= rk * 1.5; M.hips.rotation.z += rk * 0.4; J.hips.rotation.z -= rk * 0.4;  const tap = Math.max(0, Math.sin((t - 56.5) * 7)) * 0.25;
          M.armL.mid.rotation.x -= tap; M.head.rotation.x += Math.sin((t - 56.5) * 1.3) * 0.08; J.head.rotation.x += Math.sin((t - 56.5) * 1.1 + 1) * 0.1; J.head.rotation.y += Math.sin((t - 56.5) * 0.9) * 0.15;
          J.armL.mid.rotation.x -= Math.max(0, Math.sin((t - 56.5) * 5 + 2)) * 0.2; J.hips.position.y += Math.abs(Math.sin((t - 56.5) * 2.2)) * 0.012; }
        carta(M, this.env1);
      }
    }
  }
}

type Vec = THREE.Vector3;
type V3 = [number, number, number];
type Key = { t: number; pos: V3; look: V3; fov: number; roll?: number };
type Cam = { pos: THREE.Vector3; look: THREE.Vector3; fov: number; roll: number };
const KEYS = (id: number): Key[] => {
  switch (id) {
    case 1: return [{ t: 1.6, pos: [-30.0, 13.0, -30.0], look: [-46.4, 1.0, -14.5], fov: 46 }, { t: 5.25, pos: [-42.6, 1.6, -9.4], look: [-46.4, 1.0, -14.2], fov: 46 }];
    case 2: return [{ t: 5.25, pos: [-42.4, 1.3, -10.6], look: [-46.4, 1.0, -13.3], fov: 48 }, { t: 8.05, pos: [-42.65, 1.27, -10.95], look: [-46.4, 1.0, -13.3], fov: 46 }];
    case 3: return [{ t: 8.05, pos: [-43.6, 1.15, -10.2], look: [-46.4, 1.0, -12.6], fov: 46 }, { t: 8.8, pos: [-43.8, 1.15, -10.6], look: [-46.4, 1.0, -12.6], fov: 44 }];
    case 4: return [{ t: 8.8, pos: [-46.8, 1.0, 10.5], look: [-47.15, 0.9, 12.7], fov: 46 }, { t: 9.95, pos: [-46.85, 0.98, 10.75], look: [-47.15, 0.9, 12.7], fov: 42 }];
    case 5: return [{ t: 9.95, pos: [-82.2, 2.4, 89.5], look: [-87.1, 0.55, 82.0], fov: 56 }, { t: 12.95, pos: [-82.6, 2.2, 89.0], look: [-87.1, 0.55, 82.0], fov: 55 }];
    case 6: return [{ t: 12.95, pos: [-91.4, 1.35, 86.4], look: [-86.5, 0.9, 80.6], fov: 48 }, { t: 14.4, pos: [-90.8, 1.6, 86.0], look: [-81.0, 0.6, 77.0], fov: 48 }];
    case 7: return [{ t: 14.4, pos: [-78.1, 1.05, 74.3], look: [-80.2, 0.8, 76.8], fov: 46 }, { t: 16.55, pos: [-78.4, 1.0, 74.6], look: [-80.25, 0.82, 76.9], fov: 42 }];
    case 8: return [{ t: 16.55, pos: [-75.2, 1.05, 77.2], look: [-80.2, 0.95, 77.35], fov: 50 }, { t: 17.6, pos: [-75.5, 1.0, 77.1], look: [-80.2, 0.95, 77.2], fov: 48 }];
    case 9: return [{ t: 17.6, pos: [-79.15, 0.34, 75.95], look: [-80.35, 0.14, 76.35], fov: 46 }, { t: 18.7, pos: [-79.2, 0.32, 75.95], look: [-80.35, 0.12, 76.2], fov: 44 }];
    case 10: return [{ t: 18.7, pos: [-80.4, 1.15, 74.1], look: [-80.3, 0.85, 77.4], fov: 50 }, { t: 20.75, pos: [-80.4, 1.0, 74.6], look: [-80.1, 0.6, 77.0], fov: 46 }];
    case 11: return [{ t: 20.75, pos: [-77.8, 1.0, 75.0], look: [-80.0, 0.65, 76.9], fov: 48 }, { t: 22.6, pos: [-78.2, 0.95, 75.4], look: [-80.0, 0.75, 76.9], fov: 44 }];
    case 12: return [{ t: 22.6, pos: [-58.7, 1.0, 0.75], look: [-57.6, 0.72, 3.4], fov: 48 }, { t: 26.1, pos: [-58.5, 0.95, 1.3], look: [-57.6, 0.78, 3.4], fov: 44 }];
    case 13: return [{ t: 26.1, pos: [-59.0, 1.25, 2.7], look: [-61.8, 0.95, 3.6], fov: 50 }, { t: 29.35, pos: [-59.9, 1.15, 3.3], look: [-61.8, 1.02, 3.6], fov: 46 }];
    case 14: return [{ t: 29.35, pos: [-52.45, 1.12, 2.15], look: [-53.1, 0.88, 3.75], fov: 50 }, { t: 30.75, pos: [-52.45, 1.08, 2.35], look: [-53.1, 0.88, 3.75], fov: 46 }];
    case 15: return [{ t: 30.75, pos: [-51.6, 0.95, 3.75], look: [-49.6, 1.0, 3.0], fov: 50 }, { t: 31.95, pos: [-51.4, 0.95, 3.6], look: [-49.6, 1.0, 3.0], fov: 48 }];
    case 16: return [{ t: 31.95, pos: [1.8, 1.2, 13.7], look: [-3.0, 1.0, 12.4], fov: 48 }, { t: 33.6, pos: [1.4, 1.15, 13.6], look: [-2.0, 0.9, 12.4], fov: 48 }, { t: 33.6, pos: [7.5, 3.2, 20.5], look: [-0.5, 1.2, 10.0], fov: 50 }, { t: 35.1, pos: [6.8, 3.0, 19.6], look: [-0.5, 1.2, 10.0], fov: 50 }];
    case 17: return [{ t: 35.1, pos: [3.9, 1.0, 12.9], look: [0, 1.0, 6.5], fov: 50 }, { t: 36.45, pos: [2.9, 1.2, 13.3], look: [0, 1.1, 6.3], fov: 50 }];
    case 18: return [{ t: 36.45, pos: [6.0, 0.92, 14.1], look: [4.95, 0.62, 11.2], fov: 46 }, { t: 37.35, pos: [5.9, 0.88, 13.8], look: [4.95, 0.62, 11.2], fov: 44 }];
    case 19: return [{ t: 37.35, pos: [-5.2, 1.35, 18.3], look: [-5.25, 1.0, 13.75], fov: 46 }, { t: 38.5, pos: [-5.2, 1.3, 17.9], look: [-5.25, 1.0, 13.75], fov: 44 }];
    case 20: return [{ t: 38.5, pos: [0.4, 1.05, 13.4], look: [-3.4, 0.95, 12.3], fov: 48 }, { t: 41.25, pos: [0.0, 1.0, 13.2], look: [-3.4, 0.9, 12.3], fov: 44 }];
    case 21: return [{ t: 41.25, pos: [0.3, 1.0, 14.6], look: [3.0, 0.8, 13.3], fov: 46 }, { t: 43.3, pos: [0.45, 1.0, 14.6], look: [2.9, 0.8, 13.3], fov: 44 }];
    case 22: return [{ t: 43.3, pos: [0.9, 1.1, 15.4], look: [2.9, 0.85, 13.2], fov: 46 }, { t: 46.1, pos: [0.95, 1.09, 15.3], look: [2.95, 0.85, 13.2], fov: 46 }];
    case 23: return [{ t: 46.1, pos: [4.6, 1.7, 17.6], look: [0.4, 0.9, 12.8], fov: 48 }, { t: 47.9, pos: [3.6, 1.6, 17.0], look: [-1.4, 0.9, 12.6], fov: 48 }];
    case 24: return [{ t: 47.9, pos: [0.9, 0.95, 13.1], look: [-3.4, 0.75, 12.4], fov: 48 }, { t: 48.75, pos: [0.5, 0.9, 13.0], look: [-3.4, 0.75, 12.4], fov: 46 }];
    case 25: return [{ t: 48.75, pos: [-51.55, 0.95, -0.4], look: [-50.3, 0.7, 3.0], fov: 50 }, { t: 49.65, pos: [-51.5, 0.93, -0.25], look: [-50.3, 0.7, 3.0], fov: 48 }];
    case 26: return [{ t: 49.65, pos: [-49.0, 1.3, -17.7], look: [-51.0, 1.05, -20.5], fov: 46 }, { t: 51.25, pos: [-49.2, 1.25, -18.0], look: [-51.0, 1.05, -20.5], fov: 44 }];
    case 27: return [{ t: 51.25, pos: [-42.6, 1.3, -8.0], look: [-47.9, 0.9, -1.2], fov: 46 }, { t: 54.7, pos: [-42.85, 1.27, -7.6], look: [-48.0, 0.9, -1.0], fov: 45 }];
    default: return [{ t: 54.7, pos: [-47.4, 1.6, -10.5], look: [-50.3, 0.9, -1.98], fov: 50 }, { t: 57.3, pos: [-47.5, 1.55, -10.0], look: [-50.35, 0.9, -1.8], fov: 48 }, { t: 60.0, pos: [-46.0, 6.0, -13.5], look: [-50.3, 0.6, -0.5], fov: 50 }];
  }
};
const KICKS = [FLASHES[0], FLASHES[1], 49.12];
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
export const focusAt = (f: number, w: PortalWorld): THREE.Vector3 => {
  const id = shotAt(f).id;
  const head = (c: Char) => (c.root.visible ? c.head.getWorldPosition(V(0, 0, 0)) : camAt(f).look);
  switch (id) {
    case 1: case 2: return head(w.moca);
    case 22: return head(w.pipo);
    case 3: return PORTAL_A.clone();
    case 7: case 8: case 10: return head(w.pipo);
    case 9: return V(-80.35, 0.1, 76.2);
    case 17: return V(0, 1.2, 6);
    case 18: return head(w.kidA);
    case 19: return head(w.padeiro);
    case 21: return head(w.pipo);
    case 26: return head(w.maePipo);
    case 28: return head(w.mae);
    default: return head(w.juca);
  }
};
/** tamanho do desfoque (px a 1080): 0 no gancho e nos planos abertos, 2-3 nos médios, no máximo 4 nos closes */
export const lensAt = (f: number) => {
  const id = shotAt(f).id, t = f / FPS;
  if (t < 12 || [1, 5, 6, 16, 17, 23, 28].includes(id)) return 0;
  if ([9, 18].includes(id)) return 4;
  return 3;
};
