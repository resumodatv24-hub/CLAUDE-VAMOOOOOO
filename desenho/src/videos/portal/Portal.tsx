// "Nessa cidade, uma vez na vida, você ouve sussurros chamando seu nome" — 60 s, bonecos em 3D na CIDADE PRONTA.
// Mesma cadeia de acabamento da Torre de Pisa: contorno -> lente (pré + principal) -> [bloom, tone map NEUTRAL, cor].
// Os clarões de quem atravessa o portal são uma camada branco-lilás por cima (FLASHES).
import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, getInputProps, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useFrame, useThree } from "@react-three/fiber";
import { BlendFunction, BloomEffect, EffectComposer, EffectPass, RenderPass, ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { InkPass, noInkFallback } from "../pisa/ink";
import { LensBlur } from "../pisa/lensblur";
import { GradeEffect, GRADES, GRADE_STRENGTH, gradeFor } from "../pisa/grade";
import { PortalWorld, TOTAL, FPS, shotAt, focusAt, lensAt, T, FLASHES } from "./scene";
import { revisar, atorDeChar } from "../cidadepronta/revisao";

export const PORTAL_FRAMES = TOTAL;
/** o gancho: os primeiros 1,6 s (o rosto do Juca de noite, com a luz roxa + o título) */
export const GANCHO = 1.6;
/** quando "Comenta CARTA" aparece escrito (a palavra "comenta" na voz) */
export const COMENTA_T = T.comenta;

const makeBloom = () => {
  const b = new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 0.5, luminanceThreshold: 1.0, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.6 });
  const mip = b.mipmapBlurPass;
  const setSize = mip.setSize.bind(mip);
  mip.setSize = (w: number, h: number) => setSize(Math.round((1920 * w) / Math.max(h, 1)), 1920);
  return b;
};
const fwd = new THREE.Vector3();

const Inner: React.FC<{ capa?: boolean }> = ({ capa }) => {
  const fr = useCurrentFrame(), f = fr, hook = capa || fr / FPS < GANCHO;
  const { camera, scene } = useThree();
  const world = useMemo(() => new PortalWorld(), []);
  const rv = (getInputProps() as { revisao?: { passo?: number } }).revisao;
  useMemo(() => {
    if (!rv) return;
    const cam = camera as THREE.PerspectiveCamera, w = world;
    revisar({ raiz: w.root, cam, atualiza: (q) => { if (q / FPS < GANCHO) w.gancho(cam, scene, q / FPS / GANCHO); else w.update(q, cam, scene); }, total: TOTAL, fps: FPS, cenaDe: (q) => (q / FPS < GANCHO ? 0 : shotAt(q).id), sol: w.sun, passo: rv.passo,
      atores: [atorDeChar("Juca", w.juca), atorDeChar("Pipo", w.pipo), atorDeChar("Mãe", w.mae), atorDeChar("mãe do Pipo", w.maePipo), atorDeChar("moça", w.moca),
        atorDeChar("padeiro", w.padeiro, { fundo: true }), atorDeChar("freguês", w.fregues, { fundo: true }), atorDeChar("menino A", w.kidA, { fundo: true }), atorDeChar("menino B", w.kidB, { fundo: true }),
        ...w.figs.map((c, i) => atorDeChar(`figurante ${i + 1}`, c, { fundo: true }))],
      elenco: { 1: ["moça"], 2: ["moça"], 4: ["Juca"], 5: ["Juca", "Pipo"], 7: ["Pipo"], 8: ["Pipo"], 11: ["Juca"], 12: ["Juca"], 13: ["Juca"], 14: ["Juca"], 16: ["Juca"], 20: ["Juca"], 21: ["Pipo"], 22: ["Juca", "Pipo"], 23: ["Juca", "Pipo"], 26: ["Juca", "mãe do Pipo"], 27: ["Juca"], 28: ["Juca", "Mãe"] } });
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
  useFrame((_, dt) => {
    if (nopost) { gl.render(scene, camera); return; }
    composer.render(dt);
  }, 1);
  const cam = camera as THREE.PerspectiveCamera;
  const hp = hook ? world.gancho(cam, scene, capa ? 0.5 : fr / FPS / GANCHO, capa) : null;
  if (!hook) world.update(f, cam, scene);
  noInkFallback(world.root);
  cam.getWorldDirection(fwd);
  const fp = hp ?? focusAt(f, world);
  fx.lens.focus = Math.max(0.3, fp.sub(cam.position).dot(fwd));
  fx.lens.cInf = hook ? 0 : lensAt(f);
  gradeFor(fx.grade, "day");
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
    <Big size={104}>E se um <span style={{ color: "#ffd23a" }}>PORTAL</span></Big>
    <Big size={104}>chamasse seu nome?</Big>
  </AbsoluteFill>
);
/** o pedido de comentário de uma palavra, na imagem final */
const Comenta: React.FC<{ op: number; k: number }> = ({ op, k }) => (
  <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", paddingTop: 520, opacity: op }}>
    <div style={{ transform: `scale(${0.6 + 0.4 * k})` }}>
      <Big size={92}>Comenta</Big>
      <Big size={140} color="#ffd23a">CARTA</Big>
    </div>
  </AbsoluteFill>
);

/** clarão de quem atravessa o portal: sobe em 0,08 s e desce em 0,35 s */
const flashAt = (t: number) => FLASHES.reduce((m, f) => Math.max(m, t < f - 0.08 ? 0 : t < f ? (t - f + 0.08) / 0.08 : Math.max(0, 1 - (t - f) / 0.35)), 0) * 0.9;

const GLP = { alpha: false, antialias: false, stencil: false, powerPreference: "high-performance" as const, toneMappingExposure: 1.0 };
export const PortalShort: React.FC = () => {
  const fr = useCurrentFrame(), tr = fr / FPS;
  return (
    <AbsoluteFill style={{ background: "#c4dcf2" }}>
      <ThreeCanvas width={1080} height={1920} shadows gl={GLP} camera={{ fov: 40, near: 0.05, far: 2500 }}>
        <Inner />
      </ThreeCanvas>
      {flashAt(tr) > 0.01 && <AbsoluteFill style={{ background: "#f6efff", opacity: flashAt(tr) }} />}
      {tr < GANCHO && <Titulo op={1 - Math.min(1, Math.max(0, (tr - 1.25) / 0.35))} />}
      {tr > COMENTA_T && <Comenta op={Math.min(1, (tr - COMENTA_T) / 0.2)} k={1 - Math.pow(1 - Math.min(1, (tr - COMENTA_T) / 0.35), 3)} />}
    </AbsoluteFill>
  );
};

/** a capa feita (1 quadro, 1080x1920): sobe no campo Miniatura do YouTube Studio */
export const PortalCapa: React.FC = () => (
  <AbsoluteFill style={{ background: "#ff7a1a" }}>
    <ThreeCanvas width={1080} height={1920} shadows gl={GLP} camera={{ fov: 40, near: 0.05, far: 2500 }}>
      <Inner capa />
    </ThreeCanvas>
    <AbsoluteFill style={{ justifyContent: "flex-start", alignItems: "center", paddingTop: 120 }}>
      <Big size={150}>NINGUÉM</Big>
      <Big size={150} color="#ffd23a">VOLTA?!</Big>
    </AbsoluteFill>
  </AbsoluteFill>
);
