// Revisão antes do render: passa por todos os quadros do vídeo (sem desenhar nada) e procura os erros que só aparecem
// depois de 40 minutos de render:
//   atravessando  - cabeça/corpo/mão/pé de um boneco dentro de um objeto, ou dois bonecos um dentro do outro
//   flutuando / afundado - boneco com o pé no ar ou enterrado no chão
//   sem-sombra    - boneco em quadro fora da área da sombra do sol (ou com a sombra desligada)
//   tapado        - boneco em quadro escondido atrás de um objeto (a câmera não vê o rosto)
//   cabeça-cortada - corpo no quadro e a cabeça fora
//   parado        - boneco em quadro sem mexer nada por mais de 1,2 s (parece estátua) / braço reto de robô
//   câmera-dentro / câmera-colada / câmera-parada - câmera dentro de objeto, a < 0,8 m de uma cabeça, sem andar ≥ 4 quadros
//   câmera-raspando - câmera a menos de 30 cm de uma parede que está na frente dela (corta a parede na lente)
//   faltando      - boneco que a cena devia mostrar (opção `elenco`) e não aparece
//   acessório-torto / acessório-solto - chapéu, óculos, relógio, colar... girado ou descolado de onde está preso
//                   (acessório preso não balança: segue a cabeça/o pulso; pendurado, como pingente, aponta pra baixo)
//   acessório-atravessando - acessório (ou objeto na mão) dentro de parede, móvel, outro boneco ou do próprio corpo
//   fundo-preto   - pedaço da tela sem nada desenhado (o fundo vazio sai preto) ou objeto preto grande tapando o fundo
// Braços e pernas são conferidos inteiros (ombro→cotovelo→mão, quadril→joelho→pé): braço que passa pela parede com a
// mão do outro lado também aparece em "atravessando".
// Uso (no componente da composição, com a prop {"revisao": {"passo": 1}}):
//   revisar({ raiz: world.root, cam, atualiza: (f) => world.update(f, cam, scene), total: TOTAL, fps: FPS, cenaDe: (f) => shotAt(f).id,
//             atores: [atorDeChar("Caio", world.caio), ...], sol: world.sun })
// Cada problema sai no console do navegador como uma linha "REVISAO|{json}"; o scripts/revisao.mjs junta tudo.
import * as THREE from "three";

export type Esfera = { parte: string; c: THREE.Vector3; r: number };
/** acessório: `preso` segue a peça onde está (chapéu na cabeça, relógio no pulso, óculos), sem girar nem escorregar;
 *  `pendurado` cai pra baixo pela gravidade (pingente, chaveiro); `segurado` é objeto na mão (só confere se atravessa). */
export type Acessorio = { nome: string; obj: THREE.Object3D; preso: THREE.Object3D; modo?: "preso" | "pendurado" | "segurado"; graus?: number };
export type Ator = {
  nome: string;
  obj: THREE.Object3D;
  esferas: () => Esfera[];          // partes do corpo em coordenadas do mundo
  juntas?: () => number[];          // ângulos das juntas (pra achar boneco duro)
  cotovelos?: () => number[];
  voa?: boolean;                    // não procura pé no chão (boneco voando / dentro de bolha)
  fundo?: boolean;                  // figurante: não acusa parado/tapado
  junto?: THREE.Object3D[];         // o que o boneco carrega fora do root (mala de rodinha...): não conta como obstáculo dele
  ossos?: () => [THREE.Vector3, THREE.Vector3, string][];   // braços e pernas (ombro→cotovelo, cotovelo→mão...)
  acessorios?: () => Acessorio[];
};
export type Problema = { tipo: string; quem: string; oque: string; onde: string; cena: number; de: number; ate: number; pior: number; medida: number };

type CharLike = {
  root: THREE.Object3D; hips: THREE.Object3D; body: THREE.Object3D; head: THREE.Object3D; hat?: THREE.Object3D; hold?: THREE.Object3D; holdL?: THREE.Object3D;
  armL: { root: THREE.Object3D; mid: THREE.Object3D; tip: THREE.Object3D }; armR: { root: THREE.Object3D; mid: THREE.Object3D; tip: THREE.Object3D };
  legL: { root: THREE.Object3D; mid: THREE.Object3D; tip: THREE.Object3D }; legR: { root: THREE.Object3D; mid: THREE.Object3D; tip: THREE.Object3D };
};
const v = () => new THREE.Vector3();
const escala = (o: THREE.Object3D) => { const s = v(); o.getWorldScale(s); return (Math.abs(s.x) + Math.abs(s.y) + Math.abs(s.z)) / 3; };

/** cápsula de esferas ao longo do eixo mais comprido da malha (corpo de feijão, vestido...) */
const capsula = (m: THREE.Mesh, parte: string, encolhe = 0.85): Esfera[] => {
  const g = m.geometry; if (!g.boundingBox) g.computeBoundingBox();
  const b = g.boundingBox!, size = b.getSize(v()), cen = b.getCenter(v());
  const ax = size.x >= size.y && size.x >= size.z ? "x" : size.y >= size.z ? "y" : "z";
  const others = (["x", "y", "z"] as const).filter((k) => k !== ax).map((k) => size[k] / 2);
  const rl = Math.min(...others) * encolhe, half = size[ax] / 2 - rl;
  const out: Esfera[] = [];
  const n = Math.max(1, Math.ceil((half * 2) / Math.max(rl, 1e-3)) + 1);
  const s = escala(m);
  for (let i = 0; i < n; i++) {
    const p = cen.clone(); p[ax] += n === 1 ? 0 : -half + (2 * half * i) / (n - 1);
    out.push({ parte, c: m.localToWorld(p), r: rl * s });
  }
  return out;
};
const primeiraMalha = (o: THREE.Object3D) => { let r: THREE.Mesh | null = null; o.traverse((x) => { if (!r && (x as THREE.Mesh).isMesh) r = x as THREE.Mesh; }); return r as THREE.Mesh | null; };

const temMalhaVisivel = (o: THREE.Object3D) => { let r = false; o.traverseVisible((x) => { if ((x as THREE.Mesh).isMesh) r = true; }); return r; };

/** boneco 3D da skill (Char): cabeça, corpo, mãos e pés; o chapéu e o que está nas mãos entram como acessórios.
 *  Acessórios a mais (relógio, colar, óculos em grupo...): op.acessorios = [{ nome: "relógio", obj, preso: c.armL.mid }] */
export const atorDeChar = (nome: string, c: CharLike, op: { voa?: boolean; fundo?: boolean; junto?: THREE.Object3D[]; acessorios?: Acessorio[] } = {}): Ator => {
  const corpo = primeiraMalha(c.body), cabeca = primeiraMalha(c.head);
  const { acessorios: extra = [], ...resto } = op;
  return {
    nome, obj: c.root, ...resto,
    ossos: () => {
      const out: [THREE.Vector3, THREE.Vector3, string][] = [];
      for (const [l, n] of [[c.armL, "braço esquerdo"], [c.armR, "braço direito"], [c.legL, "perna esquerda"], [c.legR, "perna direita"]] as const) {
        const a = l.root.getWorldPosition(v()), m = l.mid.getWorldPosition(v()), t = l.tip.getWorldPosition(v());
        out.push([a, m, n], [m, t, n]);
      }
      return out;
    },
    acessorios: () => {
      const out: Acessorio[] = [];
      if (c.hat && c.hat.visible && temMalhaVisivel(c.hat)) out.push({ nome: "chapéu", obj: c.hat, preso: c.head, modo: "preso" });
      for (const [h, lado] of [[c.hold, "direita"], [c.holdL, "esquerda"]] as const)
        if (h) for (const o of h.children) if (o.visible && temMalhaVisivel(o)) out.push({ nome: o.name || `objeto na mão ${lado}`, obj: o, preso: h, modo: "segurado" });
      return out.concat(extra.filter((x) => x.obj.visible));
    },
    esferas: () => {
      const s = escala(c.root), out: Esfera[] = [];
      if (cabeca) { cabeca.geometry.computeBoundingSphere(); out.push({ parte: "cabeça", c: cabeca.localToWorld(cabeca.geometry.boundingSphere!.center.clone()), r: cabeca.geometry.boundingSphere!.radius * escala(cabeca) * 0.88 }); }
      if (corpo) out.push(...capsula(corpo, "corpo", 0.8));
      out.push({ parte: "mão esquerda", c: c.armL.tip.getWorldPosition(v()), r: 0.05 * s }, { parte: "mão direita", c: c.armR.tip.getWorldPosition(v()), r: 0.05 * s });
      out.push({ parte: "pé esquerdo", c: c.legL.tip.getWorldPosition(v()), r: 0.05 * s }, { parte: "pé direito", c: c.legR.tip.getWorldPosition(v()), r: 0.05 * s });
      out.push({ parte: "cotovelo esquerdo", c: c.armL.mid.getWorldPosition(v()), r: 0.035 * s }, { parte: "cotovelo direito", c: c.armR.mid.getWorldPosition(v()), r: 0.035 * s });
      out.push({ parte: "joelho esquerdo", c: c.legL.mid.getWorldPosition(v()), r: 0.04 * s }, { parte: "joelho direito", c: c.legR.mid.getWorldPosition(v()), r: 0.04 * s });
      return out;
    },
    juntas: () => {
      const j: number[] = [];
      for (const l of [c.armL, c.armR, c.legL, c.legR]) j.push(l.root.rotation.x, l.root.rotation.z, l.mid.rotation.x);
      j.push(c.hips.rotation.x, c.hips.position.y * 4, c.head.rotation.x, c.head.rotation.y, c.head.rotation.z);
      const p = c.root.getWorldPosition(v()); j.push(p.x * 2, p.z * 2, c.root.rotation.y);
      return j;
    },
    cotovelos: () => [c.armL.mid.rotation.x, c.armR.mid.rotation.x, c.armL.mid.rotation.z, c.armR.mid.rotation.z],
  };
};

/** boneco 2D (cartão virado pra câmera): cabeça no alto do cartão, corpo no meio, pé na base. `altura` em metros */
export const atorDeCartao = (nome: string, obj: THREE.Object3D, altura = 1.75, op: { voa?: boolean; fundo?: boolean; junto?: THREE.Object3D[] } = {}): Ator => ({
  nome, obj, ...op,
  esferas: () => {
    const p = obj.getWorldPosition(v()), s = escala(obj), h = altura * s;
    return [{ parte: "cabeça", c: p.clone().setY(p.y + h * 0.82), r: h * 0.12 }, { parte: "corpo", c: p.clone().setY(p.y + h * 0.48), r: h * 0.13 },
      { parte: "pé esquerdo", c: p.clone().setY(p.y + 0.05), r: 0.05 }];
  },
  juntas: () => { const p = obj.getWorldPosition(v()); return [p.x * 2, p.y * 4, p.z * 2, obj.rotation.z * 2, obj.scale.y * 4]; },
});

/** nome legível de um objeto: o primeiro pai com `name` (dê nome aos grupos em scene.ts!) ou o tipo e o tamanho */
export const nomeDe = (m: THREE.Object3D, raiz: THREE.Object3D) => {
  let o: THREE.Object3D | null = m, nome = "";
  while (o && o !== raiz && !nome) { nome = o.name; o = o.parent; }
  if (nome) return nome;
  const g = (m as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
  if (!g) return "objeto";
  if (!g.boundingBox) g.computeBoundingBox();
  const sz = g.boundingBox!.getSize(v()).multiply(m.getWorldScale(v()));
  return `${g.type.replace("Geometry", "")} ${sz.x.toFixed(1)}×${sz.y.toFixed(1)}×${sz.z.toFixed(1)} m`;
};
const ondeDe = (m: THREE.Object3D) => { const p = m.getWorldPosition(v()); return `(${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)})`; };

// ---------------------------------------------------------------- distância de um ponto do mundo até a malha
const _inv = new THREE.Matrix4(), _p = v(), _q = v();
/** quanto a esfera entra na malha (m); negativo = não encosta */
const penetra = (m: THREE.Mesh, c: THREE.Vector3, r: number) => {
  const g = m.geometry; if (!g.boundingBox) g.computeBoundingBox();
  _inv.copy(m.matrixWorld).invert(); _p.copy(c).applyMatrix4(_inv);
  const b = g.boundingBox!;
  const prm = (g as unknown as { parameters?: Record<string, number> }).parameters;
  let dentro = false, prof = 0;
  if (g.type === "CylinderGeometry" || g.type === "ConeGeometry") {
    const R = Math.max(prm?.radiusTop ?? prm?.radius ?? 0, prm?.radiusBottom ?? prm?.radius ?? 0), h = (prm?.height ?? 1) / 2;
    const rad = Math.hypot(_p.x, _p.z), y = THREE.MathUtils.clamp(_p.y, -h, h);
    if (rad <= R && Math.abs(_p.y) <= h) { dentro = true; prof = Math.min(R - rad, h - Math.abs(_p.y)); _q.copy(_p); }
    else { const k = rad > R ? R / rad : 1; _q.set(_p.x * k, y, _p.z * k); }
  } else if (g.type === "SphereGeometry" && prm && (prm.thetaLength ?? Math.PI) >= Math.PI - 1e-3) {
    const R = prm.radius ?? 1, d = _p.length();
    if (d <= R) { dentro = true; prof = R - d; _q.copy(_p); } else _q.copy(_p).multiplyScalar(R / d);
  } else {
    _q.copy(_p).clamp(b.min, b.max);
    if (_q.equals(_p)) {
      const thin = Math.min(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z);
      dentro = thin > 0.02;
      prof = Math.min(_p.x - b.min.x, b.max.x - _p.x, _p.y - b.min.y, b.max.y - _p.y, _p.z - b.min.z, b.max.z - _p.z);
    }
  }
  const s = escala(m);
  if (dentro) return r + prof * s;
  _q.applyMatrix4(m.matrixWorld);
  return r - _q.distanceTo(c);
};

// ---------------------------------------------------------------- a revisão
export const revisar = (o: {
  raiz: THREE.Object3D; cam: THREE.PerspectiveCamera; atualiza: (f: number) => void; total: number; fps: number;
  cenaDe: (f: number) => number; atores: Ator[]; sol?: THREE.DirectionalLight; passo?: number;
  ignorar?: (m: THREE.Mesh) => boolean;           // objetos que podem ser atravessados (fumaça, brilho, bolha...)
  elenco?: Record<number, string[]>;              // quem tem que aparecer em cada cena
  tolerancia?: number;                            // m de penetração aceitos (padrão 0,03)
  fundo?: boolean;                                // procura fundo preto (padrão: sim)
}) => {
  const { raiz, cam, atualiza, total, fps, cenaDe, atores, sol } = o;
  const passo = o.passo ?? 1, tol = o.tolerancia ?? 0.03;
  const dosAtores = new Set<THREE.Object3D>(); atores.forEach((a) => [a.obj, ...(a.junto ?? [])].forEach((o) => o.traverse((x) => dosAtores.add(x))));
  // malhas sólidas do mundo (fora dos bonecos)
  const solidos: THREE.Mesh[] = [];
  raiz.traverse((x) => {
    const m = x as THREE.Mesh;
    if (!m.isMesh || dosAtores.has(m) || (x as unknown as THREE.Sprite).isSprite) return;
    const mat = (Array.isArray(m.material) ? m.material[0] : m.material) as THREE.Material;
    if (!mat || mat.side === THREE.BackSide || (mat.transparent && mat.opacity < 0.6) || !mat.depthWrite) return;
    if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
    if (m.geometry.boundingSphere!.radius * escala(m) > 60) return;   // céu, chão gigante
    if (o.ignorar?.(m)) return;
    solidos.push(m);
  });
  const hits = new Map<string, { tipo: string; quem: string; oque: string; fr: number[]; med: number[]; onde: string[] }>();
  const marca = (tipo: string, quem: string, oque: string, f: number, med: number, onde = "") => {
    const k = `${tipo}|${quem}|${oque}`; let h = hits.get(k);
    if (!h) { h = { tipo, quem, oque, fr: [], med: [], onde: [] }; hits.set(k, h); }
    h.fr.push(f); h.med.push(med); h.onde.push(onde);
  };
  const frustum = new THREE.Frustum(), pm = new THREE.Matrix4(), ray = new THREE.Raycaster(), ws = new THREE.Sphere();
  const poses = new Map<string, { f: number; j: number[]; cot: number[]; cena: number }[]>();
  const naCena = new Map<number, Map<string, number>>(), quadrosCena = new Map<number, number>();
  ray.layers.enableAll();
  let camAnt: THREE.Vector3 | null = null, quatAnt: THREE.Quaternion | null = null;
  // todas as malhas visíveis (céu e chão inclusive), pro teste de fundo preto
  let cenaRaiz: THREE.Object3D = raiz; while (cenaRaiz.parent) cenaRaiz = cenaRaiz.parent;
  const bg = (cenaRaiz as THREE.Scene).background, nevoa = (cenaRaiz as THREE.Scene).fog as THREE.Fog | null;
  const lum = (c: THREE.Color) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
  const vazioPreto = !bg || ((bg as THREE.Color).isColor && lum(bg as THREE.Color) < 0.02);
  const pretoDe = (m: THREE.Mesh, dist: number) => {
    const mat = (Array.isArray(m.material) ? m.material[0] : m.material) as THREE.MeshBasicMaterial;
    if (!mat || !mat.color || mat.map || (mat as unknown as THREE.ShaderMaterial).isShaderMaterial) return false;
    if (nevoa && nevoa.isFog && dist > nevoa.near + 0.5 * (nevoa.far - nevoa.near)) return false;
    const em = (mat as unknown as THREE.MeshStandardMaterial).emissive;
    return lum(mat.color) < 0.012 && (!em || lum(em) < 0.012);
  };
  // pose de descanso dos acessórios presos (como o boneco foi montado)
  const descanso = new Map<THREE.Object3D, { q: THREE.Quaternion; p: THREE.Vector3 }>();
  const relDe = (a: Acessorio) => {
    const m = new THREE.Matrix4().copy(a.preso.matrixWorld).invert().multiply(a.obj.matrixWorld);
    const p = v(), q = new THREE.Quaternion(), sc = v(); m.decompose(p, q, sc); return { q, p };
  };
  raiz.updateMatrixWorld(true);
  for (const a of atores) for (const x of a.acessorios?.() ?? []) if ((x.modo ?? "preso") === "preso") descanso.set(x.obj, relDe(x));
  const g = globalThis as unknown as { __revisado?: boolean };
  if (g.__revisado) return [];
  g.__revisado = true;
  const t0 = Date.now();
  for (let f = 0; f < total; f += passo) {
    atualiza(f);
    raiz.updateMatrixWorld(true); cam.updateMatrixWorld(true); cam.updateProjectionMatrix();
    pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); frustum.setFromProjectionMatrix(pm);
    const cena = cenaDe(f);
    quadrosCena.set(cena, (quadrosCena.get(cena) ?? 0) + 1);
    const vis = new Set<THREE.Object3D>(); raiz.traverseVisible((x) => vis.add(x));
    const sol_ = solidos.filter((m) => vis.has(m));
    const esf = sol_.map((m) => ws.copy(m.geometry.boundingSphere!).applyMatrix4(m.matrixWorld).clone());
    const perto = (c: THREE.Vector3, r: number) => sol_.filter((_, i) => esf[i].center.distanceTo(c) < esf[i].radius + r + 0.05);
    // câmera
    const cp = cam.getWorldPosition(v());
    const camDir = cam.getWorldDirection(v());
    for (const m of perto(cp, 0.5)) {
      const d = penetra(m, cp, 0.15);
      if (d > 0.1) { marca("câmera-dentro", "câmera", nomeDe(m, raiz), f, d, ondeDe(m)); continue; }
      const d2 = penetra(m, cp, 0.3);   // _q = ponto mais perto da malha
      if (d2 > 0 && _q.clone().sub(cp).dot(camDir) > 0) marca("câmera-raspando", "câmera", `a menos de 30 cm de ${nomeDe(m, raiz)}`, f, d2, ondeDe(m));
    }
    // fundo preto: raios por uma grade da tela; raio que não acerta nada (vazio = preto) ou acerta objeto preto
    if (o.fundo !== false && (passo > 1 || f % 3 === 0)) {
      const todas: THREE.Object3D[] = [];
      raiz.traverseVisible((x) => { const m = x as THREE.Mesh; if (m.isMesh && !(x as unknown as THREE.Sprite).isSprite) todas.push(m); });
      let pretos = 0, sx = 0, sy = 0; const NX = 5, NY = 9;
      ray.camera = cam;
      for (let ix = 0; ix < NX; ix++) for (let iy = 0; iy < NY; iy++) {
        const nx = -0.9 + (1.8 * ix) / (NX - 1), ny = -0.92 + (1.84 * iy) / (NY - 1);
        ray.setFromCamera(new THREE.Vector2(nx, ny), cam); ray.near = cam.near; ray.far = cam.far;
        const hit = ray.intersectObjects(todas, false).find((h) => {
          const mt = (Array.isArray((h.object as THREE.Mesh).material) ? ((h.object as THREE.Mesh).material as THREE.Material[])[0] : (h.object as THREE.Mesh).material) as THREE.Material;
          return !(mt.transparent && mt.opacity < 0.5) && mt.visible !== false;
        });
        const preto = hit ? !dosAtores.has(hit.object) && pretoDe(hit.object as THREE.Mesh, hit.distance) : vazioPreto;
        if (preto) { pretos++; sx += nx; sy += ny; }
      }
      ray.near = 0;
      if (pretos >= 3) {
        const mx = sx / pretos, my = sy / pretos;
        const onde = `${my > 0.33 ? "em cima" : my < -0.33 ? "embaixo" : "no meio"}${mx < -0.33 ? ", à esquerda" : mx > 0.33 ? ", à direita" : ""}`;
        marca("fundo-preto", "cenário", `fundo preto (${onde} da tela)`, f, +(pretos / (NX * NY)).toFixed(2));
      }
    }
    if (passo === 1 && camAnt && quatAnt && camAnt.distanceTo(cp) < 1e-4 && quatAnt.angleTo(cam.quaternion) < 1e-5 && cam.fov === (cam.userData.fovAnt ?? -1)) marca("câmera-parada", "câmera", "câmera sem andar", f, 0);
    camAnt = cp.clone(); quatAnt = cam.quaternion.clone(); cam.userData.fovAnt = cam.fov;
    // bonecos
    const emQuadro: { a: Ator; e: Esfera[] }[] = [];
    for (const a of atores) {
      if (!vis.has(a.obj) || escala(a.obj) < 0.02) continue;
      const e = a.esferas();
      if (e.some((s) => !Number.isFinite(s.c.x + s.c.y + s.c.z))) { marca("posição-inválida", a.nome, "NaN na posição", f, 0); continue; }
      const corpo = e.filter((s) => s.parte === "corpo"), cab = e.find((s) => s.parte === "cabeça");
      const noQuadro = corpo.some((s) => frustum.intersectsSphere(new THREE.Sphere(s.c, s.r)));
      if (noQuadro) {
        emQuadro.push({ a, e });
        const mc = naCena.get(cena) ?? new Map(); mc.set(a.nome, (mc.get(a.nome) ?? 0) + 1); naCena.set(cena, mc);
        if (cab && !frustum.containsPoint(cab.c) && corpo.some((s) => frustum.containsPoint(s.c))) marca("cabeça-cortada", a.nome, "cabeça fora do quadro", f, 0);
      }
      // atravessando objetos
      for (const s of e) {
        const pe = s.parte.startsWith("pé");
        for (const m of perto(s.c, s.r)) {
          const d = penetra(m, s.c, s.r);
          if (d > tol + (pe ? 0.06 : 0) + s.r * 0.15) marca("atravessando", a.nome, `${s.parte} dentro de ${nomeDe(m, raiz)}`, f, d, ondeDe(m));
        }
      }
      // braços e pernas inteiros: o osso não pode cruzar uma parede (mão do outro lado)
      for (const [p0, p1, parte] of a.ossos?.() ?? []) {
        const len = p0.distanceTo(p1); if (len < 0.05) continue;
        const mid = p0.clone().lerp(p1, 0.5);
        const alvos = perto(mid, len / 2); if (!alvos.length) continue;
        for (const [x0, x1] of [[p0, p1], [p1, p0]]) {
          ray.set(x0, x1.clone().sub(x0).normalize()); ray.far = len;
          const h = ray.intersectObjects(alvos, false).find((q) => q.distance > 0.02 && q.distance < len - 0.04);
          if (h) { marca("atravessando", a.nome, `${parte} atravessa ${nomeDe(h.object, raiz)}`, f, +Math.min(h.distance, len - h.distance).toFixed(3), ondeDe(h.object)); break; }
        }
      }
      // pé no chão
      if (!a.voa) {
        const pes = e.filter((s) => s.parte.startsWith("pé")).sort((x, y) => x.c.y - y.c.y);
        const base = pes.length ? pes[0].c : a.obj.getWorldPosition(v());
        const py = pes.length ? pes[0].c.y - pes[0].r : base.y;
        const orig = v().set(base.x, py + 0.6, base.z);
        ray.set(orig, v().set(0, -1, 0)); ray.far = 30;
        const hit = ray.intersectObjects(sol_, false)[0];
        if (hit) {
          const gap = py - hit.point.y;   // > 0: pé no ar; < 0: pé abaixo da superfície
          if (gap > 0.12) marca("flutuando", a.nome, `pé no ar, acima de ${nomeDe(hit.object, raiz)}`, f, gap, ondeDe(hit.object));
          else if (gap < -0.06 && gap > -0.3) marca("afundado", a.nome, `pé enterrado em ${nomeDe(hit.object, raiz)}`, f, -gap, ondeDe(hit.object));
        }
      }
      // pose (pra achar boneco duro)
      if (noQuadro && a.juntas && !a.fundo) {
        const arr = poses.get(a.nome) ?? []; arr.push({ f, j: a.juntas(), cot: a.cotovelos?.() ?? [], cena }); poses.set(a.nome, arr);
      }
    }
    // em quadro: sombra, tapado, câmera colada
    for (const { a, e } of emQuadro) {
      const cab = e.find((s) => s.parte === "cabeça"), corpo = e.find((s) => s.parte === "corpo");
      if (cab && cab.c.distanceTo(cp) < 0.8) marca("câmera-colada", a.nome, "câmera a menos de 0,8 m da cabeça", f, 0.8 - cab.c.distanceTo(cp));
      if (sol && sol.intensity > 0.05 && corpo) {
        let liga = false; a.obj.traverse((x) => { if ((x as THREE.Mesh).isMesh && x.castShadow) liga = true; });
        if (!sol.castShadow || !liga) marca("sem-sombra", a.nome, "sombra desligada", f, 0);
        else {
          sol.shadow.updateMatrices(sol);
          const q = corpo.c.clone().applyMatrix4(sol.shadow.matrix);
          if (q.x < 0 || q.x > 1 || q.y < 0 || q.y > 1 || q.z < 0 || q.z > 1) marca("sem-sombra", a.nome, "fora da área de sombra do sol", f, 0);
        }
      }
      if (cab && !a.fundo) {
        const dir = cab.c.clone().sub(cp), dist = dir.length(); dir.normalize();
        ray.set(cp, dir); ray.far = Math.max(0, dist - cab.r * 0.8); ray.near = cam.near;
        const hit = ray.intersectObjects(sol_, false)[0];
        if (hit) marca("tapado", a.nome, `rosto atrás de ${nomeDe(hit.object, raiz)}`, f, dist - hit.distance, ondeDe(hit.object));
        ray.near = 0;
      }
    }
    // acessórios: tortos, soltos, atravessando
    for (const { a, e } of emQuadro) {
      for (const x of a.acessorios?.() ?? []) {
        const modo = x.modo ?? "preso";
        if (modo === "preso") {
          const r = relDe(x); let d0 = descanso.get(x.obj); if (!d0) { d0 = r; descanso.set(x.obj, r); }
          const graus = THREE.MathUtils.radToDeg(r.q.angleTo(d0.q)), mov = r.p.distanceTo(d0.p) * escala(x.preso);
          if (graus > (x.graus ?? 6)) marca("acessório-torto", a.nome, `${x.nome} torto (girou em relação a onde está preso)`, f, +graus.toFixed(1));
          if (mov > 0.03) marca("acessório-solto", a.nome, `${x.nome} descolado de onde está preso`, f, +mov.toFixed(3));
        } else if (modo === "pendurado") {
          const baixo = v().set(0, -1, 0).transformDirection(x.obj.matrixWorld);
          const graus = THREE.MathUtils.radToDeg(baixo.angleTo(v().set(0, -1, 0)));
          if (graus > (x.graus ?? 20)) marca("acessório-torto", a.nome, `${x.nome} não cai pra baixo (gravidade)`, f, +graus.toFixed(1));
        }
        // atravessando: mundo, outros bonecos e o próprio corpo (menos a peça onde está preso)
        const esfA: Esfera[] = [];
        x.obj.traverseVisible((m) => { if ((m as THREE.Mesh).isMesh) esfA.push(...capsula(m as THREE.Mesh, x.nome, 0.8)); });
        const pp = x.preso.getWorldPosition(v());
        const ancora = e.reduce((b, s) => (s.c.distanceTo(pp) < b.c.distanceTo(pp) ? s : b), e[0]);
        const corpos = emQuadro.flatMap((q) => q.e.filter((s) => (s.parte === "cabeça" || s.parte === "corpo") && !(q.a === a && (s === ancora || s.parte === ancora.parte))).map((s) => ({ s, dono: q.a })));
        for (const s of esfA) {
          for (const m of perto(s.c, s.r)) {
            const d = penetra(m, s.c, s.r);
            if (d > tol + s.r * 0.15) marca("acessório-atravessando", a.nome, `${x.nome} dentro de ${nomeDe(m, raiz)}`, f, +d.toFixed(3), ondeDe(m));
          }
          for (const { s: b, dono } of corpos) {
            const d = s.r + b.r - s.c.distanceTo(b.c);
            if (d > tol + 0.02) marca("acessório-atravessando", a.nome, `${x.nome} dentro do ${b.parte} de ${dono === a ? "próprio boneco" : dono.nome}`, f, +d.toFixed(3));
          }
        }
      }
    }
    // bonecos um dentro do outro (só cabeça e corpo)
    for (let i = 0; i < emQuadro.length; i++) for (let k = i + 1; k < emQuadro.length; k++) {
      const A = emQuadro[i].e.filter((s) => s.parte === "cabeça" || s.parte === "corpo"), B = emQuadro[k].e.filter((s) => s.parte === "cabeça" || s.parte === "corpo");
      for (const sa of A) for (const sb of B) {
        const d = sa.r + sb.r - sa.c.distanceTo(sb.c);
        if (d > tol + 0.03) marca("atravessando", emQuadro[i].a.nome, `${sa.parte} dentro do ${sb.parte} de ${emQuadro[k].a.nome}`, f, d);
      }
    }
  }
  // ------------------------------------------------------------ boneco duro: janelas ≥ 1,2 s sem mexer
  const jan = Math.round((1.2 * fps) / passo);
  for (const [nome, arr] of poses) {
    for (let i = 0; i + jan <= arr.length; i++) {
      const w = arr.slice(i, i + jan);
      if (w[w.length - 1].f - w[0].f > (jan + 2) * passo || w.some((x) => x.cena !== w[0].cena)) continue;
      const amp = w[0].j.map((_, k) => Math.max(...w.map((x) => x.j[k])) - Math.min(...w.map((x) => x.j[k])));
      const mx = Math.max(...amp);
      if (mx < 0.06) for (const x of w) marca("parado", nome, "nada mexe por mais de 1,2 s (só respira)", x.f, 0.06 - mx);
    }
    const porCena = new Map<number, typeof arr>(); arr.forEach((x) => { const l = porCena.get(x.cena) ?? []; l.push(x); porCena.set(x.cena, l); });
    for (const [, l] of porCena) {
      if (l.length * passo < fps || !l[0].cot.length) continue;
      const mx = Math.max(...l.flatMap((x) => x.cot.map(Math.abs)));
      if (mx < 0.12) marca("parado", nome, "braço reto de robô a cena inteira (cotovelo não dobra)", l[Math.floor(l.length / 2)].f, 0.12 - mx);
    }
  }
  // ------------------------------------------------------------ quem falta
  if (o.elenco) for (const [cs, nomes] of Object.entries(o.elenco)) {
    const mc = naCena.get(Number(cs)), n = quadrosCena.get(Number(cs)) ?? 0;
    for (const nome of nomes) if (!mc || (mc.get(nome) ?? 0) < n * 0.3) marca("faltando", nome, `aparece em ${Math.round(((mc?.get(nome) ?? 0) / Math.max(1, n)) * 100)} % da cena`, Number(cs), 0);
  }
  // ------------------------------------------------------------ junta quadros seguidos em trechos
  const out: Problema[] = [];
  const minDur: Record<string, number> = { "flutuando": 15, "afundado": 4, "câmera-parada": 4, "sem-sombra": 3, "tapado": 4, "câmera-raspando": 3, "acessório-torto": 2 };
  for (const h of hits.values()) {
    let a = 0;
    for (let i = 1; i <= h.fr.length; i++) {
      if (i < h.fr.length && h.fr[i] - h.fr[i - 1] <= passo * 3 && (h.tipo !== "faltando")) continue;
      const fr = h.fr.slice(a, i), med = h.med.slice(a, i), onde = h.onde.slice(a, i);
      const k = med.indexOf(Math.max(...med));
      const dur = fr[fr.length - 1] - fr[0] + passo;
      if (h.tipo === "faltando" || dur >= (minDur[h.tipo] ?? 1))
        out.push({ tipo: h.tipo, quem: h.quem, oque: h.oque, onde: onde[k] ?? "", cena: h.tipo === "faltando" ? fr[0] : cenaDe(fr[k]), de: h.tipo === "faltando" ? -1 : fr[0], ate: h.tipo === "faltando" ? -1 : fr[fr.length - 1], pior: h.tipo === "faltando" ? -1 : fr[k], medida: +med[k].toFixed(3) });
      a = i;
    }
  }
  out.sort((x, y) => x.de - y.de);
  const elenco: Record<number, Record<string, number>> = {};
  for (const [cs, mc] of naCena) { elenco[cs] = {}; for (const [n, c] of mc) elenco[cs][n] = Math.round((c / (quadrosCena.get(cs) ?? 1)) * 100); }
  for (const p of out) console.log("REVISAO|" + JSON.stringify(p));
  console.log("REVISAO_ELENCO|" + JSON.stringify(elenco));
  console.log(`REVISAO_FIM|${out.length}|${solidos.length} objetos|${((Date.now() - t0) / 1000).toFixed(1)} s`);
  return out;
};
