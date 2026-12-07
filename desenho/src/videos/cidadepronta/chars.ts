// Bonecos 3D no padrão dos bonecos da Torre de Pisa (23/11, v3 depois do "ficou robótico"):
// cabeça redonda COR DE PELE com cabelo, corpo de FEIJÃO inteiro na cor da roupa (sem pescoço), braços e pernas de
// palito com COTOVELO e JOELHO (dobram), mãozinha e sapato redondos. Rosto desenhado em canvas na frente da cabeça
// (camada NOINK). Sombreado em degraus + contorno preto do InkPass. Respiração, ginga na caminhada, chapéu que balança.
import * as THREE from "three";
import { NOINK } from "../pisa/ink";

const GRAD = (() => {
  const d = new Uint8Array([170, 225, 255]);
  const t = new THREE.DataTexture(d, 3, 1, THREE.RedFormat);
  t.minFilter = THREE.NearestFilter; t.magFilter = THREE.NearestFilter; t.needsUpdate = true;
  return t;
})();
const mats = new Map<string, THREE.MeshToonMaterial>();
export const toon = (c: string) => {
  let m = mats.get(c);
  if (!m) { m = new THREE.MeshToonMaterial({ color: c, gradientMap: GRAD }); mats.set(c, m); }
  return m;
};
export const GRADMAP = GRAD;
const shadeHex = (hex: string, k: number) => { const c = new THREE.Color(hex); c.multiplyScalar(k); return "#" + c.getHexString(); };
const box3 = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);

const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
export type Face = "smile" | "grin" | "laugh" | "shock" | "proud" | "neutral" | "cheer" | "talk" | "yuck" | "sleep" | "worry" | "sad" | "love" | "dream" | "puff" | "ahh" | "sneeze" | "angry";
const INKC = "#241726";
const faceCache = new Map<string, THREE.CanvasTexture>();
/** rosto no estilo dos bonecos da Pisa: olhos ovais pretos com brilho, sobrancelha grossa, boca expressiva */
export const faceTex = (expr: Face, mustache: boolean, blink: number, mouth = 0) => {
  const key = `${expr}|${mustache ? 1 : 0}|${blink}|${mouth}`;
  const hit = faceCache.get(key);
  if (hit) return hit;
  const cv = document.createElement("canvas");
  cv.width = cv.height = 512;
  const g = cv.getContext("2d")!;
  g.fillStyle = INKC; g.strokeStyle = INKC; g.lineCap = "round"; g.lineJoin = "round"; g.lineWidth = 17;
  const shut = blink >= 1 || expr === "laugh" || expr === "cheer" || expr === "puff";
  const ahh = expr === "ahh";
  const eye = (x: number, y: number, rx: number, ry: number) => {
    if (shut) { g.beginPath(); g.moveTo(x - rx - 4, y + 6); g.quadraticCurveTo(x, y - ry * 1.0, x + rx + 4, y + 6); g.stroke(); return; }
    const ryy = blink > 0 ? ry * 0.45 : ry;
    g.beginPath(); g.ellipse(x, y, rx, ryy, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#ffffff"; g.beginPath(); g.arc(x + rx * 0.3, y - ryy * 0.35, rx * 0.34, 0, Math.PI * 2); g.fill(); g.fillStyle = INKC;
  };
  const big = expr === "shock";
  const ey = 232;
  if (expr === "yuck") {
    g.lineWidth = 18;
    for (const [x, d] of [[190, 1], [322, -1]] as [number, number][]) { g.beginPath(); g.moveTo(x - 26 * d, ey - 24); g.lineTo(x + 22 * d, ey); g.lineTo(x - 26 * d, ey + 24); g.stroke(); }
  } else if (expr === "love") {
    for (const x of [190, 322]) {
      g.fillStyle = "#ff3f66"; g.lineWidth = 9; g.beginPath(); const y = ey + 4, k = 1.25;
      g.moveTo(x, y + 30 * k); g.bezierCurveTo(x - 46 * k, y + 2 * k, x - 34 * k, y - 34 * k, x - 14 * k, y - 30 * k); g.bezierCurveTo(x - 6 * k, y - 28 * k, x, y - 20 * k, x, y - 14 * k);
      g.bezierCurveTo(x, y - 20 * k, x + 6 * k, y - 28 * k, x + 14 * k, y - 30 * k); g.bezierCurveTo(x + 34 * k, y - 34 * k, x + 46 * k, y + 2 * k, x, y + 30 * k); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = "#ffffff"; g.beginPath(); g.ellipse(x - 16, y - 18, 8, 6, -0.5, 0, Math.PI * 2); g.fill();
    }
    g.fillStyle = INKC;
  } else if (expr === "sleep" || expr === "dream") {
    g.lineWidth = 15;
    for (const x of [190, 322]) { g.beginPath(); g.moveTo(x - 28, ey); g.quadraticCurveTo(x, ey + 26, x + 28, ey); g.stroke(); }
  } else if (expr === "sneeze") {
    // espirro: olhos apertados em ><
    g.lineWidth = 18;
    for (const [x, d] of [[190, 1], [322, -1]] as [number, number][]) { g.beginPath(); g.moveTo(x - 26 * d, ey - 22); g.lineTo(x + 22 * d, ey); g.lineTo(x - 26 * d, ey + 22); g.stroke(); }
  } else if (ahh) {
    // quase espirrando: olhos meio fechados, tremendo
    for (const x of [190, 322]) { g.beginPath(); g.ellipse(x, ey + 10, 24, 14, 0, 0, Math.PI * 2); g.fill(); g.lineWidth = 14; g.beginPath(); g.moveTo(x - 30, ey - 2); g.lineTo(x + 30, ey - 2); g.stroke(); }
  } else if (expr === "proud") {
    for (const x of [190, 322]) { g.beginPath(); g.ellipse(x, ey + 8, 24, 22, 0, 0, Math.PI); g.fill(); g.beginPath(); g.moveTo(x - 30, ey + 2); g.lineTo(x + 30, ey + 2); g.stroke(); }
  } else {
    eye(190, ey, big ? 32 : 24, big ? 46 : 34);
    eye(322, ey, big ? 32 : 24, big ? 46 : 34);
  }
  g.lineWidth = 20;
  const bro = (x1: number, y1: number, x2: number, y2: number) => { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };
  if (big) { bro(152, 138, 222, 124); bro(290, 124, 360, 138); }
  else if (expr === "proud") { bro(156, 182, 222, 174); bro(290, 164, 358, 152); }
  else if (expr === "laugh" || expr === "cheer") { bro(156, 162, 222, 150); bro(290, 150, 356, 162); }
  else if (expr === "angry") { bro(152, 140, 222, 176); bro(290, 176, 360, 140); }
  else if (expr === "sneeze") { bro(150, 150, 222, 168); bro(290, 168, 362, 150); }
  else if (ahh) { bro(150, 128, 222, 116); bro(290, 116, 362, 128); }
  else if (expr === "worry" || expr === "puff") { bro(156, 160, 222, 146); bro(290, 146, 356, 160); }
  else if (expr === "sad") { bro(152, 176, 222, 142); bro(290, 142, 360, 176); }
  else if (expr === "love") { bro(156, 150, 222, 138); bro(290, 138, 356, 150); }
  else if (expr === "dream") { bro(160, 180, 222, 176); bro(290, 176, 352, 180); }
  else if (expr === "yuck") { bro(152, 166, 222, 184); bro(290, 184, 360, 166); }
  else if (expr === "sleep") { bro(160, 182, 222, 182); bro(290, 182, 352, 182); }
  else { bro(156, 172, 222, 166); bro(290, 166, 356, 172); }
  g.lineWidth = 16;
  const my = 352;
  const open = expr === "talk" ? mouth : 0;
  if (expr === "shock") { g.beginPath(); g.ellipse(256, my + 12, 30, 44, 0, 0, Math.PI * 2); g.fill(); }
  else if (expr === "yuck") {
    g.beginPath(); g.moveTo(196, my + 6); for (let k = 0; k <= 6; k++) g.lineTo(196 + k * 20, my + 6 + (k % 2 ? -14 : 8)); g.stroke();
    g.fillStyle = "#e05a62"; g.beginPath(); g.ellipse(262, my + 34, 26, 30, 0.15, 0, Math.PI * 2); g.fill(); g.stroke(); g.fillStyle = INKC;
    g.beginPath(); g.moveTo(262, my + 14); g.lineTo(264, my + 46); g.lineWidth = 6; g.stroke(); g.lineWidth = 16;
  } else if (expr === "sleep") { g.beginPath(); g.ellipse(256, my + 10, 16, 20, 0, 0, Math.PI * 2); g.fill(); }
  else if (expr === "sad") {
    g.beginPath(); g.moveTo(206, my + 28); g.quadraticCurveTo(256, my - 18, 306, my + 28); g.stroke();
    g.fillStyle = "#7fc4ff"; g.beginPath(); g.moveTo(176, ey + 40); g.quadraticCurveTo(160, ey + 72, 176, ey + 80); g.quadraticCurveTo(192, ey + 72, 176, ey + 40); g.fill(); g.fillStyle = INKC;
  } else if (expr === "puff") {
    // segurando a risada: boca apertada tremendo e bochecha vermelha
    g.beginPath(); g.moveTo(206, my + 4); for (let k = 0; k <= 5; k++) g.lineTo(206 + k * 20, my + 4 + (k % 2 ? -9 : 5)); g.stroke();
    g.fillStyle = "rgba(240,90,110,.55)"; for (const x of [150, 362]) { g.beginPath(); g.ellipse(x, my - 34, 34, 22, 0, 0, Math.PI * 2); g.fill(); } g.fillStyle = INKC;
  } else if (expr === "dream") { g.beginPath(); g.moveTo(214, my - 6); g.quadraticCurveTo(256, my + 34, 298, my - 6); g.stroke(); }
  else if (expr === "worry") { g.beginPath(); g.moveTo(214, my + 22); g.quadraticCurveTo(256, my - 8, 298, my + 22); g.stroke(); }
  else if (expr === "laugh" || expr === "cheer" || expr === "love") {
    g.beginPath(); g.moveTo(188, my - 16); g.quadraticCurveTo(256, my + 118, 324, my - 16); g.closePath(); g.fill();
    g.fillStyle = "#e05a62"; g.beginPath(); g.ellipse(256, my + 44, 32, 18, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = INKC;
  } else if (open > 0) {
    g.beginPath(); g.ellipse(256, my + 6, 34, 10 + 30 * open, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#e05a62"; g.beginPath(); g.ellipse(256, my + 10 + 12 * open, 20, 6 + 10 * open, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = INKC;
  } else if (expr === "proud") { g.beginPath(); g.moveTo(212, my + 2); g.quadraticCurveTo(270, my + 34, 316, my - 18); g.stroke(); }
  else if (expr === "neutral") { g.beginPath(); g.moveTo(226, my + 6); g.lineTo(288, my + 6); g.stroke(); }
  else { g.beginPath(); g.moveTo(200, my - 10); g.quadraticCurveTo(256, expr === "grin" ? my + 64 : my + 44, 312, my - 10); g.stroke(); }
  if (mustache) {
    g.beginPath();
    g.moveTo(256, my - 42);
    g.bezierCurveTo(224, my - 66, 180, my - 50, 160, my - 16);
    g.bezierCurveTo(192, my - 26, 226, my - 22, 256, my - 30);
    g.bezierCurveTo(286, my - 22, 320, my - 26, 352, my - 16);
    g.bezierCurveTo(332, my - 50, 288, my - 66, 256, my - 42);
    g.fill();
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  faceCache.set(key, t);
  return t;
};

export type Hat = "none" | "panama" | "cap" | "top" | "bowler" | "bun" | "hair" | "curly" | "chef" | "nightcap" | "long"
  | "spiky" | "ponytail" | "bald" | "beanie" | "police" | "helmet";
/** beard: cor da barba; coat: jaleco aberto na frente (médico, cientista); wide: corpo mais largo (1 = normal) */
export type Look = { beard?: string; coat?: string; wide?: number; glasses?: boolean; apron?: string; shirt: string; skin?: string; hat?: Hat; hatCol?: string; hair?: string; mustache?: boolean; tie?: string; skirt?: boolean; scale?: number; pants?: string; collar?: boolean; flower?: string; nose?: string };

const LIMB = "#241726";
// corpo de feijão: mais largo embaixo, ombro arredondado
const BEAN = (() => {
  const pts = [[0.0, 0.0], [0.13, 0.015], [0.2, 0.08], [0.225, 0.2], [0.22, 0.34], [0.2, 0.46], [0.165, 0.56], [0.1, 0.62], [0.0, 0.645]].map(([x, y]) => new THREE.Vector2(x, y));
  const g = new THREE.LatheGeometry(pts, 40);
  g.scale(1, 1, 0.82);
  return g;
})();
const DRESS = (() => {
  const pts = [[0.0, 0.0], [0.33, 0.01], [0.3, 0.2], [0.24, 0.4], [0.19, 0.56], [0.12, 0.64], [0.0, 0.66]].map(([x, y]) => new THREE.Vector2(x, y));
  return new THREE.LatheGeometry(pts, 40);
})();
const seg = (len: number, r: number) => { const g = new THREE.CapsuleGeometry(r, len, 4, 10); g.translate(0, -len / 2, 0); return g; };
const G = {
  head: new THREE.SphereGeometry(0.3, 48, 32),
  upperArm: seg(0.22, 0.026), lowerArm: seg(0.22, 0.026),
  thigh: seg(0.27, 0.03), shin: seg(0.27, 0.03),
  hand: new THREE.SphereGeometry(0.058, 16, 12),
  shoe: new THREE.SphereGeometry(0.085, 18, 12),
  face: new THREE.PlaneGeometry(0.52, 0.52),
};

/** braço ou perna de dois pedaços: pivô no ombro/quadril, joelho/cotovelo no meio */
class Limb {
  root = new THREE.Group(); mid = new THREE.Group(); tip = new THREE.Group();
  constructor(parent: THREE.Object3D, a: THREE.BufferGeometry, b: THREE.BufferGeometry, la: number, lb: number, mat: THREE.Material) {
    const m1 = new THREE.Mesh(a, mat), m2 = new THREE.Mesh(b, mat);
    m1.castShadow = m2.castShadow = true;
    this.root.add(m1); this.mid.position.y = -la; this.root.add(this.mid); this.mid.add(m2);
    this.tip.position.y = -lb; this.mid.add(this.tip);
    parent.add(this.root);
  }
}

export type Pose = {
  t?: number;           // tempo (respiração, balanço)
  walk?: number;        // fase da caminhada (ciclos), undefined = parado
  stride?: number;
  armL?: number; armR?: number;   // abrir o braço pro lado (rad)
  fwdL?: number; fwdR?: number;   // levantar o braço pra frente (rad)
  elbowL?: number; elbowR?: number;
  lean?: number;        // + inclina pra trás
  hop?: number; squash?: number;  // pulinho (m) e amassada (+ achata, - estica)
  tilt?: number; nod?: number;    // cabeça de lado / pra frente
  yaw?: number;                   // cabeça vira pro lado
  face?: Face; blink?: number; mouth?: number;
  sit?: number;         // 0..1 sentado (coxa pra frente, joelho dobrado)
  fly?: number;         // 0..1 voando (pernas pra trás, juntas)
  floor?: number;       // 0..1 sentado no chão (pernas quase esticadas pra frente; root em y = -0,5 x escala)
};

export class Char {
  root = new THREE.Group();
  hips = new THREE.Group();   // tudo que sobe e desce (corpo + cabeça + braços)
  body = new THREE.Group();
  head = new THREE.Group();
  hat = new THREE.Group();
  armL: Limb; armR: Limb; legL: Limb; legR: Limb;
  hold = new THREE.Group();
  holdL = new THREE.Group();
  faceMat: THREE.MeshBasicMaterial;
  look: Look;
  constructor(look: Look) {
    this.look = look;
    const skin = look.skin ?? "#ffe0bf";
    const add = <T extends THREE.Mesh>(m: T, parent: THREE.Object3D) => { m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; };
    // corpo
    if (look.skirt) add(new THREE.Mesh(DRESS, toon(look.shirt)), this.body);
    else add(new THREE.Mesh(BEAN, toon(look.shirt)), this.body);
    if (look.collar) {
      for (const s of [-1, 1]) {
        const c = add(new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.12, 3), toon("#fbf8f0")), this.body);
        c.position.set(0.05 * s, 0.6, 0.12); c.rotation.set(Math.PI, 0, s * 0.5);
      }
    }
    if (look.tie) {
      const tie = add(new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.26, 4), toon(look.tie)), this.body);
      tie.position.set(0, 0.47, 0.17); tie.rotation.x = Math.PI + 0.12;
    }
    this.body.position.y = 0.6;
    this.hips.add(this.body);
    // cabeça (cor de pele) + rosto + cabelo
    const head = add(new THREE.Mesh(G.head, toon(skin)), this.head);
    head.scale.set(1, 0.95, 0.94);
    // a pele da cabeça não recebe sombra: no close, cabelo, nariz e braços viravam manchas no rosto (mapa de sombra grosso)
    head.receiveShadow = false;
    this.faceMat = new THREE.MeshBasicMaterial({ map: faceTex("smile", !!look.mustache, 0), transparent: true, depthWrite: false });
    const face = new THREE.Mesh(G.face, this.faceMat);
    face.position.set(0, -0.015, 0.286); face.layers.set(NOINK); face.renderOrder = 2;
    this.head.add(face);
    // nariz vermelho de alérgico (preso na cabeça)
    if (look.nose) { const n = add(new THREE.Mesh(new THREE.SphereGeometry(0.055, 16, 12), toon(look.nose)), this.head); n.position.set(0, -0.045, 0.29); n.scale.set(1.1, 0.9, 0.8); n.name = "nariz"; n.castShadow = false; }
    const hair = look.hair ?? "#3a2418";
    const hc = look.hatCol ?? "#2a2730";
    const cap = (col: string, theta: number, tilt = -0.2) => { const m = add(new THREE.Mesh(new THREE.SphereGeometry(0.31, 40, 20, 0, Math.PI * 2, 0, theta), toon(col)), this.head); m.position.y = 0.04; m.rotation.x = tilt; return m; };
    if (look.hat && look.hat !== "none") {
      // quase todo mundo tem cabelo por baixo
      if (look.hat !== "cap" && look.hat !== "bald") cap(hair, Math.PI * 0.42, -0.28);
    }
    switch (look.hat) {
      case "panama": {
        const crown = add(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.235, 0.2, 32), toon(hc)), this.hat);
        crown.position.y = 0.09;
        const band = add(new THREE.Mesh(new THREE.CylinderGeometry(0.238, 0.24, 0.06, 32), toon("#2b2330")), this.hat);
        band.position.y = 0.03;
        const brim = add(new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.44, 0.028, 40), toon(hc)), this.hat);
        brim.rotation.x = 0.1;
        this.hat.position.y = 0.24;
        break;
      }
      case "top": {
        const crown = add(new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.4, 32), toon(hc)), this.hat); crown.position.y = 0.21;
        add(new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.028, 32), toon(hc)), this.hat);
        this.hat.position.y = 0.23;
        break;
      }
      case "bowler": {
        const crown = add(new THREE.Mesh(new THREE.SphereGeometry(0.235, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), toon(hc)), this.hat);
        crown.position.y = 0.0;
        add(new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.028, 32), toon(hc)), this.hat);
        this.hat.position.y = 0.23;
        break;
      }
      case "cap": {
        cap(hc, Math.PI * 0.44, -0.1);
        const visor = add(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.03, 32, 1, false, -Math.PI / 2, Math.PI), toon("#1d1a22")), this.head);
        visor.position.set(0, 0.11, 0.2); visor.scale.set(1, 1, 0.9);
        break;
      }
      case "chef": {
        const band = add(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.26, 32), toon("#fbfaf6")), this.hat); band.position.y = 0.1;
        const puff = add(new THREE.Mesh(new THREE.SphereGeometry(0.29, 28, 18), toon("#fbfaf6")), this.hat); puff.position.y = 0.33; puff.scale.set(1, 0.72, 1);
        this.hat.position.y = 0.2;
        break;
      }
      case "nightcap": {
        const cone = add(new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.62, 28), toon(hc)), this.hat); cone.position.set(0, 0.24, -0.04); cone.rotation.x = -0.55;
        const pom = add(new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 10), toon("#fbfaf6")), this.hat); pom.position.set(0, 0.44, -0.33);
        const rim = add(new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.05, 10, 32), toon("#fbfaf6")), this.hat); rim.rotation.x = Math.PI / 2 - 0.2; rim.position.y = -0.03;
        this.hat.position.y = 0.17;
        break;
      }
      case "bun": {
        cap(hair, Math.PI * 0.47, -0.32);
        const bun = add(new THREE.Mesh(new THREE.SphereGeometry(0.12, 20, 14), toon(hair)), this.head);
        bun.position.set(0, 0.28, -0.17);
        break;
      }
      case "curly": {
        cap(hair, Math.PI * 0.45, -0.25);
        for (let i = 0; i < 9; i++) {
          const a = (i / 9) * Math.PI * 2;
          const b = add(new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), toon(hair)), this.head);
          b.position.set(Math.cos(a) * 0.2, 0.25 + (i % 2) * 0.03, Math.sin(a) * 0.2 - 0.03);
        }
        break;
      }
      case "long": {
        cap(hair, Math.PI * 0.5, -0.3);
        const back = add(new THREE.Mesh(new THREE.SphereGeometry(0.3, 28, 20), toon(hair)), this.head);
        back.position.set(0, -0.1, -0.11); back.scale.set(1.12, 1.45, 0.85);
        for (const sx of [-1, 1]) { const lock = add(new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.32, 4, 10), toon(hair)), this.head); lock.position.set(0.25 * sx, -0.16, 0.06); lock.rotation.z = -0.12 * sx; }
        const fr = add(new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 10), toon(hair)), this.head); fr.position.set(-0.06, 0.2, 0.2); fr.scale.set(2.0, 0.55, 0.8); fr.rotation.z = 0.25;
        if (look.flower) {
          for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; const p = add(new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), toon(look.flower)), this.head); p.position.set(0.21 + Math.cos(a) * 0.05, 0.2 + Math.sin(a) * 0.05, 0.17); }
          const c = add(new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), toon("#fffaf0")), this.head); c.position.set(0.21, 0.2, 0.2);
        }
        break;
      }
      case "spiky": {   // cabelo espetado (pontas pra cima e pra trás)
        cap(hair, Math.PI * 0.44, -0.25);
        for (let i = 0; i < 11; i++) {
          const a = (i / 11) * Math.PI * 2, r = i % 2 ? 0.16 : 0.08;
          const sp = add(new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.2, 8), toon(hair)), this.head);
          sp.position.set(Math.sin(a) * r, 0.3, Math.cos(a) * r - 0.04); sp.rotation.set(Math.cos(a) * 0.5 - 0.15, 0, -Math.sin(a) * 0.5);
        }
        const fr = add(new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.16, 8), toon(hair)), this.head); fr.position.set(0.06, 0.24, 0.22); fr.rotation.set(1.1, 0, -0.3);
        break;
      }
      case "ponytail": {  // rabo de cavalo (pendurado: aponta pra baixo, atrás)
        cap(hair, Math.PI * 0.48, -0.3);
        const fr = add(new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 10), toon(hair)), this.head); fr.position.set(-0.08, 0.22, 0.2); fr.scale.set(1.7, 0.5, 0.8);
        const band = add(new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), toon(hc)), this.head); band.position.set(0, 0.2, -0.29);
        const tail = add(new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.3, 4, 10), toon(hair)), this.head); tail.position.set(0, 0.02, -0.36); tail.rotation.x = 0.35;
        break;
      }
      case "bald": {      // careca com cabelo dos lados e atrás
        const ring = add(new THREE.Mesh(new THREE.TorusGeometry(0.275, 0.055, 10, 32, Math.PI), toon(hair)), this.head);
        ring.rotation.set(Math.PI / 2, 0, Math.PI); ring.position.y = 0.03;   // meia-volta atrás, de orelha a orelha
        break;
      }
      case "beanie": {    // touca de lã com pompom
        cap(hc, Math.PI * 0.4, -0.12);
        const rim = add(new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.045, 10, 32), toon(shadeHex(hc, 0.8))), this.head); rim.rotation.x = Math.PI / 2 - 0.12; rim.position.y = 0.12;
        const pom = add(new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 10), toon("#fbfaf6")), this.head); pom.position.y = 0.36;
        break;
      }
      case "police": {    // quepe de guarda (preso: segue a cabeça)
        const crown = add(new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.25, 0.14, 32), toon(hc)), this.hat); crown.position.y = 0.08;
        add(new THREE.Mesh(new THREE.CylinderGeometry(0.255, 0.255, 0.05, 32), toon("#1d1a22")), this.hat).position.y = 0.02;
        const visor = add(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.025, 32, 1, false, -Math.PI / 2, Math.PI), toon("#1d1a22")), this.hat); visor.position.set(0, 0.0, 0.1); visor.rotation.x = 0.15;
        const badge = add(new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), toon("#ffd23a")), this.hat); badge.position.set(0, 0.09, 0.27); badge.scale.z = 0.4;
        this.hat.position.y = 0.2;
        break;
      }
      case "helmet": {    // capacete de bombeiro (aba comprida atrás)
        const dome = add(new THREE.Mesh(new THREE.SphereGeometry(0.33, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), toon(hc)), this.hat); dome.scale.y = 0.85;
        const brim = add(new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.42, 0.03, 36), toon(hc)), this.hat); brim.position.set(0, 0, -0.06); brim.scale.set(1, 1, 1.15);
        const crest = add(new THREE.Mesh(box3(0.05, 0.08, 0.5), toon(shadeHex(hc, 0.8))), this.hat); crest.position.set(0, 0.27, -0.02);
        const badge = add(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.02, 16), toon("#ffd23a")), this.hat); badge.position.set(0, 0.12, 0.3); badge.rotation.x = Math.PI / 2 - 0.4;
        this.hat.position.y = 0.06;
        break;
      }
      case "hair": default: {
        cap(hair, Math.PI * 0.4, -0.22);
        const fringe = add(new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 10), toon(hair)), this.head);
        fringe.position.set(0.1, 0.22, 0.2); fringe.scale.set(1.6, 0.55, 0.8);
      }
    }
    this.head.add(this.hat);
    if (look.glasses) {
      for (const sx of [-1, 1]) { const r = add(new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.014, 8, 24), toon("#2a2230")), this.head); r.position.set(0.085 * sx, 0.02, 0.29); }
      const br = add(new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.04, 6), toon("#2a2230")), this.head); br.rotation.z = Math.PI / 2; br.position.set(0, 0.03, 0.3);
    }
    if (look.beard) {   // barba: meia-lua no queixo, embaixo da boca
      const b = add(new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.07, 10, 28, Math.PI), toon(look.beard)), this.head);
      b.rotation.set(0.35, 0, Math.PI); b.position.set(0, -0.07, 0.07); b.scale.set(1, 0.9, 1.1);
    }
    if (look.coat) {    // jaleco: aberto na frente (a camisa aparece no meio)
      const c = add(new THREE.Mesh(new THREE.CylinderGeometry(0.215, 0.255, 0.56, 32, 1, true, 0.42, Math.PI * 2 - 0.84), toon(look.coat)), this.body);
      c.position.y = 0.3; (c.material as THREE.Material).side = THREE.DoubleSide;
    }
    if (look.apron) {
      const ap = add(new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.235, 0.46, 32, 1, true, -1.1, 2.2), toon(look.apron)), this.body);
      ap.position.y = 0.25; (ap.material as THREE.Material).side = THREE.DoubleSide;
    }
    this.head.position.y = 0.6 + 0.62 + 0.24;
    this.hips.add(this.head);
    // braços (ombro, cotovelo, mão)
    const lm = toon(LIMB);
    this.armL = new Limb(this.hips, G.upperArm, G.lowerArm, 0.22, 0.22, lm);
    this.armR = new Limb(this.hips, G.upperArm, G.lowerArm, 0.22, 0.22, lm);
    const wd = look.wide ?? 1;
    this.body.scale.set(wd, 1, 0.5 + 0.5 * wd);
    for (const [a, s] of [[this.armL, -1], [this.armR, 1]] as [Limb, number][]) {
      a.root.position.set(0.19 * s * wd, 1.1, 0);
      const hand = add(new THREE.Mesh(G.hand, toon(skin)), a.tip);
      hand.position.y = -0.02;
    }
    this.hold.position.y = -0.04;
    this.armR.tip.add(this.hold);
    this.holdL.position.y = -0.04;
    this.armL.tip.add(this.holdL);
    // pernas (quadril, joelho, sapato)
    this.legL = new Limb(this.hips, G.thigh, G.shin, 0.27, 0.27, lm);
    this.legR = new Limb(this.hips, G.thigh, G.shin, 0.27, 0.27, lm);
    for (const [l, s] of [[this.legL, -1], [this.legR, 1]] as [Limb, number][]) {
      l.root.position.set(0.085 * s * (0.6 + 0.4 * wd), 0.62, 0);
      const shoe = add(new THREE.Mesh(G.shoe, toon("#1d1820")), l.tip);
      shoe.position.set(0, -0.03, 0.05); shoe.scale.set(1, 0.6, 1.55);
    }
    this.root.add(this.hips);
    this.root.scale.setScalar(look.scale ?? 1);
  }

  /** materiais próprios, pra poder ficar transparente (sumindo) */
  fadeMats: THREE.Material[] = [];
  makeFadeable() {
    this.root.traverse((o) => {
      const m = o as THREE.Mesh; if (!m.isMesh) return;
      if (m.material === this.faceMat) { this.fadeMats.push(this.faceMat); return; }
      m.material = (m.material as THREE.Material).clone(); this.fadeMats.push(m.material as THREE.Material);
    });
  }
  setAlpha(a: number) {
    for (const m of this.fadeMats) { const tr = a < 0.999 || m === this.faceMat; if (m.transparent !== tr) { m.transparent = tr; m.needsUpdate = true; } m.opacity = a; }
  }
  /** tudo na camada sem contorno do mundo (bonecos miniatura dentro das bolhas) */
  noInk() { this.root.traverse((o) => o.layers.set(NOINK)); }
  /** deixa o objeto da mão de pé no mundo (girado só pelo yaw dado) */
  upright(g: THREE.Object3D, yaw = 0, pitch = 0) {
    this.root.updateMatrixWorld(true);
    const q = new THREE.Quaternion(); g.parent!.getWorldQuaternion(q);
    const want = new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, 0, "YXZ"));
    g.quaternion.copy(q.invert().multiply(want));
  }
  pose(p: Pose) {
    const t = p.t ?? 0, w = p.walk, st = p.stride ?? 1;
    const ph = w === undefined ? 0 : w * Math.PI * 2;
    const swing = w === undefined ? 0 : Math.sin(ph) * 0.5 * st;
    // pernas: coxa balança, joelho dobra quando a perna vai pra frente
    const knee = (s: number) => (w === undefined ? 0.04 : Math.max(0, Math.sin(ph * 1 + s * Math.PI / 2 + Math.PI / 2)) * 0.75 * st + 0.05);
    this.legL.root.rotation.x = -swing; this.legL.mid.rotation.x = knee(-1);
    this.legR.root.rotation.x = swing; this.legR.mid.rotation.x = knee(1);
    const sit = p.sit ?? 0, fly = p.fly ?? 0;
    if (sit > 0) { this.legL.root.rotation.x = -1.45 * sit; this.legR.root.rotation.x = -1.45 * sit; this.legL.mid.rotation.x = 1.45 * sit; this.legR.mid.rotation.x = 1.45 * sit; }
    const fl = p.floor ?? 0;
    if (fl > 0) { for (const l of [this.legL, this.legR]) { l.root.rotation.x = lerp(l.root.rotation.x, -1.35, fl); l.mid.rotation.x = lerp(l.mid.rotation.x, 0.06, fl); } }
    if (fly > 0) { const k = Math.sin((t) * 9) * 0.12; this.legL.root.rotation.x = 0.25 * fly + k; this.legR.root.rotation.x = 0.15 * fly - k; this.legL.mid.rotation.x = 0.5 * fly; this.legR.mid.rotation.x = 0.35 * fly; }
    // ginga: sobe e desce 2x por ciclo, balança de lado
    const bob = w === undefined ? Math.sin(t * 2.4) * 0.006 : Math.abs(Math.cos(ph)) * 0.05 * st;
    const hop = p.hop ?? 0;
    this.hips.position.y = bob + hop;
    this.hips.rotation.z = w === undefined ? Math.sin(t * 1.3) * 0.015 : Math.sin(ph) * 0.06 * st;
    this.hips.rotation.y = w === undefined ? 0 : Math.sin(ph) * 0.08 * st;
    if (hop > 0.001) { this.legL.root.rotation.x -= 0.4; this.legR.root.rotation.x -= 0.4; this.legL.mid.rotation.x += 0.8; this.legR.mid.rotation.x += 0.8; }
    // respiração + amassada
    const sq = p.squash ?? 0, br = 1 + Math.sin(t * 2.4) * 0.012;
    const wd = this.look.wide ?? 1;
    this.body.scale.set((1 + sq * 0.5) * wd, br * (1 - sq), (1 + sq * 0.5) * (0.5 + 0.5 * wd));
    // corpo inclina
    this.hips.rotation.x = -(p.lean ?? 0);
    // braços: balanço da caminhada + gesto; cotovelo sempre um pouco dobrado (nada de braço de robô)
    const aw = swing * 0.9;
    this.armL.root.rotation.set(-(p.fwdL ?? 0) + aw, 0, -(p.armL ?? 0.18));
    this.armR.root.rotation.set(-(p.fwdR ?? 0) - aw, 0, p.armR ?? 0.18);
    this.armL.mid.rotation.x = -(p.elbowL ?? 0.25) - (w === undefined ? 0 : Math.max(0, -Math.sin(ph)) * 0.4);
    this.armR.mid.rotation.x = -(p.elbowR ?? 0.25) - (w === undefined ? 0 : Math.max(0, Math.sin(ph)) * 0.4);
    // cabeça: inclina, acena
    this.head.rotation.z = (p.tilt ?? 0) + Math.sin(t * 1.7 + 1) * 0.02;
    this.head.rotation.y = p.yaw ?? 0;
    this.head.rotation.x = (p.nod ?? 0) + (w === undefined ? 0 : Math.cos(ph * 2) * 0.03);
    // o chapéu (e todo acessório preso) segue a cabeça: não balança sozinho nem fica torto
    this.faceMat.map = faceTex(p.face ?? "smile", !!this.look.mustache, p.blink ?? 0, Math.round((p.mouth ?? 0) * 3) / 3);
  }
}

/** mala velha de couro (pra mão) */
export const suitcase = (col = "#8a5a33") => {
  const g = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.32, 0.15), toon(col));
  box.position.y = -0.2; box.castShadow = true;
  const strap = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.045, 0.16), toon("#4a3020"));
  strap.position.y = -0.14;
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.016, 8, 16, Math.PI), toon("#3a2418"));
  handle.position.y = -0.03;
  g.add(box, strap, handle);
  return g;
};
/** mala de rodinha (figurantes) */
export const roller = (col: string) => {
  const g = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.6, 0.24), toon(col)); box.position.y = 0.36; box.castShadow = true;
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.5, 0.04), toon("#2a2730")); bar.position.set(0, 0.85, -0.08);
  for (const x of [-0.14, 0.14]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.04, 12), toon("#1d1820")); w.rotation.z = Math.PI / 2; w.position.set(x, 0.05, -0.08); g.add(w); }
  g.add(box, bar);
  return g;
};
