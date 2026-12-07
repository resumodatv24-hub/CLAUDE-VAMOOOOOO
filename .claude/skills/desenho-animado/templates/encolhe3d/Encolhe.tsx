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
import { gf } from "./warp";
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

/** o gancho: os primeiros 1,6 s (o rosto do Léo em choque + o título); depois a coreografia segue a fala (warp.ts) */
export const GANCHO = 1.6;
/** quando "Comenta CENTÍMETRO" aparece escrito (tempo real: a palavra "comenta" na voz encaixada) */
export const COMENTA_T = 55.55;

const Inner: React.FC<{ capa?: boolean }> = ({ capa }) => {
  const fr = useCurrentFrame(), f = gf(fr), hook = capa || fr / FPS < GANCHO;
  const { camera, scene } = useThree();
  const world = useMemo(() => new EncolheWorld(), []);
  // revisão antes do render (scripts/revisao.mjs passa a prop {"revisao": {"passo": 1}}): roda todos os quadros sem desenhar
  const rv = (getInputProps() as { revisao?: { passo?: number } }).revisao;
  useMemo(() => {
    if (!rv) return;
    const cam = camera as THREE.PerspectiveCamera, w = world;
    revisar({ raiz: w.root, cam, atualiza: (f) => { if (f / FPS < GANCHO) w.gancho(cam, scene, f / FPS / GANCHO); else w.update(gf(f), cam, scene); }, total: TOTAL, fps: FPS, cenaDe: (f) => (f / FPS < GANCHO ? 0 : shotAt(gf(f)).id), sol: w.sun, passo: rv.passo,
      // a boca do cano é o caminho do Léo (túnel escuro dentro da parede)
      ignorar: (m) => m.name === "boca do cano",
      atores: [atorDeChar("Léo", w.leo), atorDeChar("Bruno", w.bruno), atorDeChar("homem da banana", w.man), atorDeChar("professora", w.teacher),
        ...[w.miniBruno, w.miniLeo, w.miniBruno2, w.miniLeo2].map((c, i) => atorDeChar(`mini ${i + 1} (bolha)`, c, { voa: true, fundo: true })),
        ...w.kids.map((c, i) => atorDeChar(`criança ${i + 1}`, c, { fundo: true }))] });
  }, [rv, world, camera, scene]);
  const fx = useMemo(() => ({
    ink: new InkPass(scene, camera as THREE.PerspectiveCamera),
    lens: new LensBlur({ maxCoC: 8, nearScale: 0.6 }),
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
  const hp = hook ? world.gancho(cam, scene, capa ? 0.5 : fr / FPS / GANCHO, capa) : null;
  if (!hook) world.update(f, cam, scene);
  noInkFallback(world.root);
  cam.getWorldDirection(fwd);
  const fp = hp ?? focusAt(f, world);
  fx.lens.focus = Math.max(0.3, fp.sub(cam.position).dot(fwd));
  const s = shotAt(f);
  fx.lens.cInf = hook ? 0 : lensAt(f);
  gradeFor(fx.grade, !hook && LAB_SHOTS.includes(s.id) && f / FPS > 19.2 && s.id !== 9 ? "golden" : "day");
  return <primitive object={world.root} dispose={null} />;
};

// texto grosso branco com contorno preto (o título no primeiro quadro, o pedido de comentário no fim e a capa)
const FONT = "'Inter Display', 'Inter', sans-serif";
const Big: React.FC<{ size: number; color?: string; children: React.ReactNode }> = ({ size, color = "#ffffff", children }) => (
  <div style={{ fontFamily: FONT, fontWeight: 900, fontSize: size, lineHeight: 1.02, color, textAlign: "center", letterSpacing: -1,
    WebkitTextStroke: `${Math.round(size * 0.16)}px #120b16`, paintOrder: "stroke fill", textShadow: `0 ${Math.round(size * 0.08)}px 0 #120b16` }}>{children}</div>
);
/** o título escrito em cima do primeiro quadro (o primeiro quadro é a capa no feed) */
const Titulo: React.FC<{ op: number }> = ({ op }) => (
  <AbsoluteFill style={{ justifyContent: "flex-start", alignItems: "center", paddingTop: 150, opacity: op }}>
    <Big size={104}>E se <span style={{ color: "#ffd23a" }}>RIR</span> de você</Big>
    <Big size={104}>te encolhesse?</Big>
  </AbsoluteFill>
);
/** o pedido de comentário de uma palavra, na imagem final */
const Comenta: React.FC<{ op: number; k: number }> = ({ op, k }) => (
  <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", paddingTop: 520, opacity: op }}>
    <div style={{ transform: `scale(${0.6 + 0.4 * k})` }}>
      <Big size={92}>Comenta</Big>
      <Big size={124} color="#ffd23a">CENTÍMETRO</Big>
    </div>
  </AbsoluteFill>
);

export const EncolheShort: React.FC = () => {
  const fr = useCurrentFrame(), tr = fr / FPS, f = gf(fr);
  const flash = tr < GANCHO ? 0 : FLASHES.reduce((a, F) => (f >= F && f < F + 4 ? [1, 0.7, 0.4, 0.15][Math.floor(f - F)] : a), 0);
  return (
    <AbsoluteFill style={{ background: "#bcd6f0" }}>
      <ThreeCanvas width={1080} height={1920} shadows gl={{ alpha: false, antialias: false, stencil: false, powerPreference: "high-performance", toneMappingExposure: 1.0 }}
        camera={{ fov: 40, near: 0.15, far: 1500 }}>
        <Inner />
      </ThreeCanvas>
      {flash > 0 && <AbsoluteFill style={{ background: "#ffffff", opacity: flash }} />}
      {tr < GANCHO && <Titulo op={1 - Math.min(1, Math.max(0, (tr - 1.25) / 0.35))} />}
      {tr > COMENTA_T && <Comenta op={Math.min(1, (tr - COMENTA_T) / 0.2)} k={1 - Math.pow(1 - Math.min(1, (tr - COMENTA_T) / 0.35), 3)} />}
    </AbsoluteFill>
  );
};

/** a capa feita (1 quadro, 1080x1920): sobe no campo Miniatura do YouTube Studio */
export const EncolheCapa: React.FC = () => (
  <AbsoluteFill style={{ background: "#ff7a1a" }}>
    <ThreeCanvas width={1080} height={1920} shadows gl={{ alpha: false, antialias: false, stencil: false, powerPreference: "high-performance", toneMappingExposure: 1.0 }}
      camera={{ fov: 40, near: 0.15, far: 1500 }}>
      <Inner capa />
    </ThreeCanvas>
    <AbsoluteFill style={{ justifyContent: "flex-start", alignItems: "center", paddingTop: 120 }}>
      <Big size={150}>ELE TEM</Big>
      <Big size={150} color="#ffd23a">30 CM?!</Big>
    </AbsoluteFill>
  </AbsoluteFill>
);
