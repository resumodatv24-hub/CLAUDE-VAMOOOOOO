// "Nessa cidade, toda vez que alguém ri de você, você fica um centímetro menor" — 60 s, bonecos em 3D (o Léo e o Bruno).
// Mesma cadeia de acabamento da Torre de Pisa: contorno -> lente (pré + principal) -> [bloom, tone map NEUTRAL, cor].
import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, getInputProps, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useFrame, useThree } from "@react-three/fiber";
import { BlendFunction, BloomEffect, EffectComposer, EffectPass, RenderPass, ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { InkPass, noInkFallback } from "../pisa/ink";
import { LensBlur } from "../pisa/lensblur";
import { GradeEffect, GRADES, GRADE_STRENGTH, gradeFor } from "../pisa/grade";
import { EncolheWorld, TOTAL, FPS, FLASHES, shotAt, focusAt, lensAt, LAB_SHOTS } from "./scene";
import { revisar, atorDeChar } from "./revisao";

export const ENCOLHE_FRAMES = TOTAL;

const makeBloom = () => {
  const b = new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 0.5, luminanceThreshold: 1.0, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.6 });
  const mip = b.mipmapBlurPass;
  const setSize = mip.setSize.bind(mip);
  mip.setSize = (w: number, h: number) => setSize(Math.round((1920 * w) / Math.max(h, 1)), 1920);
  return b;
};
const fwd = new THREE.Vector3();

const Inner: React.FC = () => {
  const f = useCurrentFrame();
  const { camera, scene } = useThree();
  const world = useMemo(() => new EncolheWorld(), []);
  // revisão antes do render (scripts/revisao.mjs passa a prop {"revisao": {"passo": 1}}): roda todos os quadros sem desenhar
  const rv = (getInputProps() as { revisao?: { passo?: number } }).revisao;
  useMemo(() => {
    if (!rv) return;
    const cam = camera as THREE.PerspectiveCamera, w = world;
    revisar({ raiz: w.root, cam, atualiza: (f) => w.update(f, cam, scene), total: TOTAL, fps: FPS, cenaDe: (f) => shotAt(f).id, sol: w.sun, passo: rv.passo,
      // a boca do cano é o caminho do Léo (túnel escuro dentro da parede)
      ignorar: (m) => m.name === "boca do cano",
      atores: [atorDeChar("Léo", w.leo), atorDeChar("Bruno", w.bruno), atorDeChar("homem da banana", w.man), atorDeChar("professora", w.teacher),
        ...[w.miniBruno, w.miniLeo, w.miniBruno2, w.miniLeo2].map((c, i) => atorDeChar(`mini ${i + 1} (bolha)`, c, { voa: true, fundo: true })),
        ...w.kids.map((c, i) => atorDeChar(`criança ${i + 1}`, c, { fundo: true }))] });
  }, [rv, world, camera, scene]);
  const fx = useMemo(() => ({
    ink: new InkPass(scene, camera as THREE.PerspectiveCamera),
    lens: new LensBlur({ maxCoC: 24, nearScale: 1.2 }),
    bloom: makeBloom(),
    tone: new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }),
    grade: new GradeEffect(GRADES.day, GRADE_STRENGTH.day),
  }), [camera, scene]);
  useEffect(() => () => fx.ink.dispose(), [fx]);
  const gl = useThree((st) => st.gl);
  const size = useThree((st) => st.size);
  const nopost = (getInputProps() as { nopost?: boolean }).nopost;
  const composer = useMemo(() => {
    const c = new EffectComposer(gl, { multisampling: 4, frameBufferType: THREE.HalfFloatType });
    c.addPass(new RenderPass(scene, camera));
    c.addPass(fx.ink);
    c.addPass(new EffectPass(camera, fx.lens.pre));
    c.addPass(new EffectPass(camera, fx.lens.main));
    c.addPass(new EffectPass(camera, fx.bloom, fx.tone, fx.grade));
    return c;
  }, [gl, scene, camera, fx]);
  useEffect(() => { composer.setSize(size.width, size.height); }, [composer, size]);
  useEffect(() => () => { composer.removeAllPasses(); }, [composer]);
  useFrame((_, dt) => { if (nopost) gl.render(scene, camera); else composer.render(dt); }, 1);
  const cam = camera as THREE.PerspectiveCamera;
  world.update(f, cam, scene);
  noInkFallback(world.root);
  cam.getWorldDirection(fwd);
  const fp = focusAt(f, world);
  fx.lens.focus = Math.max(0.3, fp.sub(cam.position).dot(fwd));
  const s = shotAt(f);
  fx.lens.cInf = lensAt(f);
  gradeFor(fx.grade, LAB_SHOTS.includes(s.id) && f / FPS > 19.2 && s.id !== 9 ? "golden" : "day");
  return <primitive object={world.root} dispose={null} />;
};

export const EncolheShort: React.FC = () => {
  const f = useCurrentFrame();
  const flash = FLASHES.reduce((a, F) => (f >= F && f < F + 4 ? [1, 0.7, 0.4, 0.15][f - F] : a), 0);
  return (
    <AbsoluteFill style={{ background: "#bcd6f0" }}>
      <ThreeCanvas width={1080} height={1920} shadows gl={{ alpha: false, antialias: false, stencil: false, powerPreference: "high-performance", toneMappingExposure: 1.0 }}
        camera={{ fov: 40, near: 0.15, far: 1500 }}>
        <Inner />
      </ThreeCanvas>
      {flash > 0 && <AbsoluteFill style={{ background: "#ffffff", opacity: flash }} />}
    </AbsoluteFill>
  );
};
