// Fotos do ELENCO PRONTO na CIDADE PRONTA: uma ficha por personagem (1080x1350, na praça) e fotos em grupo
// (1920x1080: o elenco todo na frente da prefeitura; os figurantes). Mesmo acabamento dos vídeos.
import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useFrame, useThree } from "@react-three/fiber";
import { BlendFunction, BloomEffect, EffectComposer, EffectPass, RenderPass, ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { InkPass, noInkFallback } from "../pisa/ink";
import { LensBlur } from "../pisa/lensblur";
import { GradeEffect, GRADES, GRADE_STRENGTH, gradeFor } from "../pisa/grade";
import { Cidade, V } from "./cidade";
import { Char } from "./chars";
import { ELENCO, figurante, rostoFigurante } from "./elenco";

export const N_FIG = 12;   // figurantes na foto (8 adultos + 4 crianças)
const figLooks = Array.from({ length: N_FIG }, (_, i) => figurante(i + 1, i >= 8));

const makeBloom = () => {
  const b = new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 0.5, luminanceThreshold: 1.0, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.6 });
  const mip = b.mipmapBlurPass; const setSize = mip.setSize.bind(mip);
  mip.setSize = (w: number, h: number) => setSize(Math.round((1920 * w) / Math.max(h, 1)), 1920);
  return b;
};

type Modo = "ficha" | "grupo";
const Inner: React.FC<{ modo: Modo }> = ({ modo }) => {
  const f = useCurrentFrame();
  const { camera, scene } = useThree();
  const world = useMemo(() => new Cidade(), []);
  const elenco = useMemo(() => ELENCO.map((p) => { const c = new Char(p.look); world.root.add(c.root); return c; }), [world]);
  const figs = useMemo(() => figLooks.map((l) => { const c = new Char(l); world.root.add(c.root); return c; }), [world]);
  const fx = useMemo(() => ({
    ink: new InkPass(scene, camera as THREE.PerspectiveCamera), lens: new LensBlur({ maxCoC: 8, nearScale: 0.6 }), bloom: makeBloom(),
    tone: new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }), grade: new GradeEffect(GRADES.day, GRADE_STRENGTH.day),
  }), [camera, scene]);
  useEffect(() => () => fx.ink.dispose(), [fx]);
  const gl = useThree((st) => st.gl), size = useThree((st) => st.size);
  const composer = useMemo(() => {
    const c = new EffectComposer(gl, { multisampling: 4, frameBufferType: THREE.HalfFloatType });
    c.addPass(new RenderPass(scene, camera)); c.addPass(fx.ink);
    c.addPass(new EffectPass(camera, fx.lens.pre)); c.addPass(new EffectPass(camera, fx.lens.main));
    c.addPass(new EffectPass(camera, fx.bloom, fx.tone, fx.grade));
    return c;
  }, [gl, scene, camera, fx]);
  useEffect(() => { composer.setSize(size.width, size.height); }, [composer, size]);
  useEffect(() => () => { composer.removeAllPasses(); }, [composer]);
  useFrame((_, dt) => { composer.render(dt); }, 1);

  const cam = camera as THREE.PerspectiveCamera;
  [...elenco, ...figs].forEach((c) => { c.root.visible = false; });
  const mostra = (c: Char, x: number, z: number, ry: number, k: number, face: Parameters<Char["pose"]>[0]["face"], extra = {}) => {
    c.root.visible = true; c.root.position.set(x, 0, z); c.root.rotation.set(0, ry, 0);
    c.pose({ t: 1.1 + k * 0.63, face, blink: 0, armL: 0.15, armR: 0.15, elbowL: 0.4, elbowR: 0.4, ...extra });
  };
  let foco: THREE.Vector3, raio: number;
  if (modo === "ficha") {
    // um personagem por quadro, na praça, de corpo inteiro (a fonte e a prefeitura atrás)
    const p = ELENCO[Math.min(f, ELENCO.length - 1)], P = V(11.6, 0, 16);
    const alto = (p.look.scale ?? 1) * 2.15;
    cam.position.set(P.x + 0.5, 0.52 * alto + 0.15, P.z + 1.75 * alto + 0.35); cam.lookAt(P.x, 0.47 * alto, P.z); cam.fov = 34;
    mostra(elenco[ELENCO.indexOf(p)], P.x, P.z, 0.2, 0, p.rosto, p.pose);
    foco = P.clone(); raio = 8;
  } else if (f === 0) {
    // o elenco todo na frente da prefeitura: adultos atrás, crianças na frente
    const kid = (p: (typeof ELENCO)[number]) => (p.look.scale ?? 1) < 0.9 && p.papel !== "família";
    const adultos = ELENCO.map((p, i) => [p, i] as const).filter(([p]) => !kid(p));
    const criancas = ELENCO.map((p, i) => [p, i] as const).filter(([p]) => kid(p));
    adultos.forEach(([p, i], k) => { const x = (k - (adultos.length - 1) / 2) * 1.05; mostra(elenco[i], x, -15.2, -x * 0.03, k, p.rosto, p.pose); });
    criancas.forEach(([p, i], k) => { const x = (k - (criancas.length - 1) / 2) * 1.55; mostra(elenco[i], x, -13.2, -x * 0.03, k + 3, p.rosto, p.pose); });
    cam.position.set(0, 1.9, -5.2); cam.lookAt(0, 1.0, -14.5); cam.fov = 44;
    foco = V(0, 0, -13); raio = 14;
  } else {
    // os figurantes (gente de fundo) no mesmo lugar
    figs.forEach((c, k) => {
      const kid = k >= 8, x = kid ? (k - 8 - 1.5) * 1.6 : (k - 3.5) * 1.25, z = kid ? -13.4 : -15.2;
      mostra(c, x, z, -x * 0.03, k, rostoFigurante(k + 1), { armR: k % 4 === 1 ? 2.3 : 0.15, elbowR: k % 4 === 1 ? 0.3 : 0.4 });
    });
    cam.position.set(0, 1.8, -6.0); cam.lookAt(0, 0.95, -14.5); cam.fov = 40;
    foco = V(0, 0, -13.5); raio = 12;
  }
  cam.near = 0.1; cam.far = 2500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  world.luz(foco, raio); world.ceu(cam, scene); world.carrosEm(7);
  noInkFallback(world.root);
  fx.lens.focus = 10; fx.lens.cInf = 0;
  gradeFor(fx.grade, "day");
  return <primitive object={world.root} dispose={null} />;
};

const Canvas: React.FC<{ modo: Modo; w: number; h: number }> = ({ modo, w, h }) => (
  <AbsoluteFill style={{ background: "#c4dcf2" }}>
    <ThreeCanvas width={w} height={h} shadows gl={{ alpha: false, antialias: false, stencil: false, powerPreference: "high-performance", toneMappingExposure: 1.0 }}
      camera={{ fov: 40, near: 0.1, far: 2500 }}>
      <Inner modo={modo} />
    </ThreeCanvas>
  </AbsoluteFill>
);
/** uma ficha por personagem do ELENCO (quadro i = ELENCO[i]) */
export const ElencoFichas: React.FC = () => <Canvas modo="ficha" w={1080} h={1350} />;
/** quadro 0 = o elenco todo; quadro 1 = os figurantes */
export const ElencoGrupo: React.FC = () => <Canvas modo="grupo" w={1920} h={1080} />;
export const N_ELENCO = ELENCO.length;
