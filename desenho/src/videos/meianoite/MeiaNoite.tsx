// "Nessa cidade, na noite de Halloween, ... sai o Meia-Noite" — 60 s, bonecos em 3D (o Davi, a irmã e o Meia-Noite).
// Mesma cadeia de acabamento da Torre de Pisa: contorno -> lente (pré + principal) -> [bloom, tone map NEUTRAL, cor].
import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, getInputProps, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useFrame, useThree } from "@react-three/fiber";
import { BlendFunction, BloomEffect, EffectComposer, EffectPass, RenderPass, ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { InkPass, noInkFallback } from "../pisa/ink";
import { LensBlur } from "../pisa/lensblur";
import { GradeEffect, GRADES, GradeParams } from "../pisa/grade";
import { gf } from "./warp";
import { MeiaNoiteWorld, TOTAL, FPS, FLASHES, shotAt, focusAt, lensAt, gradeAt, blackAt, GradeName } from "./scene";
import { revisar, atorDeChar } from "./revisao";

export const MEIANOITE_FRAMES = TOTAL;

// cor: noite (sombra azul-violeta, luz quente das janelas), o outro lado (sem cor nenhuma), lembrança (sépia)
const PRESETS: Record<GradeName, GradeParams> = {
  day: GRADES.day,
  night: { ky: [0, 0.09, 0.27, 0.57, 0.83, 0.945, 1], sat: [1.0, 1.08, 1.05], tintS: [0.035, 0.012], tintM: [0.015, 0.004], tintH: [-0.01, 0.008], vig: [0.32, 0.35] },
  gray: { ky: [0, 0.1, 0.28, 0.58, 0.83, 0.94, 1], sat: [0.0, 0.03, 0.03], tintS: [0.012, 0], tintM: [0.006, 0], tintH: [0, 0], vig: [0.3, 0.35] },
  memo: { ky: [0.02, 0.1, 0.26, 0.54, 0.8, 0.92, 0.97], sat: [0.35, 0.4, 0.4], tintS: [-0.03, 0.03], tintM: [-0.035, 0.03], tintH: [-0.02, 0.015], vig: [0.42, 0.3] },
};

const makeBloom = () => {
  const b = new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 0.5, luminanceThreshold: 1.0, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.6 });
  const mip = b.mipmapBlurPass;
  const setSize = mip.setSize.bind(mip);
  mip.setSize = (w: number, h: number) => setSize(Math.round((1920 * w) / Math.max(h, 1)), 1920);
  return b;
};
const fwd = new THREE.Vector3();

const Inner: React.FC<{ capa?: boolean }> = ({ capa }) => {
  const f = gf(useCurrentFrame());   // tempo da coreografia (a voz do ElevenLabs manda: warp.ts)
  const { camera, scene } = useThree();
  const world = useMemo(() => new MeiaNoiteWorld(), []);
  // revisão antes do render (scripts/revisao.mjs passa a prop {"revisao": {"passo": 1}}): roda todos os quadros sem desenhar
  const rv = (getInputProps() as { revisao?: { passo?: number } }).revisao;
  useMemo(() => {
    if (!rv) return;
    const cam = camera as THREE.PerspectiveCamera, w = world;
    revisar({ raiz: w.root, cam, atualiza: (f) => w.update(gf(f), cam, scene), total: TOTAL, fps: FPS, cenaDe: (f) => shotAt(gf(f)).id, sol: w.sun, passo: rv.passo,
      // o esconderijo é um buraco no chão (a irmã fica lá dentro; o Davi pula pra dentro)
      ignorar: (m) => m.name === "esconderijo",
      atores: [atorDeChar("Meia-Noite (pijama)", w.mn), atorDeChar("Meia-Noite velho", w.mnOld, { junto: [w.caneMn] }), atorDeChar("Meia-Noite do assobio", w.mnWhistle),
        atorDeChar("Meia-Noite Davi", w.mnDavi), atorDeChar("Davi", w.davi), atorDeChar("irmã", w.sister, { voa: true, junto: [w.teddyG] }), atorDeChar("mãe", w.mom),
        atorDeChar("senhor", w.senhor, { junto: [w.caneSr] }), atorDeChar("senhora", w.senhora), atorDeChar("professora", w.teacher),
        ...w.grayFolk.map((c, i) => atorDeChar(`gente do outro lado ${i + 1}`, c, { fundo: true })),
        ...w.kids.map((c, i) => atorDeChar(`criança ${i + 1}`, c, { fundo: true }))] });
  }, [rv, world, camera, scene]);
  const fx = useMemo(() => ({
    ink: new InkPass(scene, camera as THREE.PerspectiveCamera),
    lens: new LensBlur({ maxCoC: 8, nearScale: 0.6 }),
    bloom: makeBloom(),
    tone: new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }),
    grade: new GradeEffect(PRESETS.night, 1),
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
  if (capa) world.capa(cam, scene); else world.update(f, cam, scene);
  noInkFallback(world.root);
  cam.getWorldDirection(fwd);
  const fp = focusAt(f, world);
  fx.lens.focus = Math.max(0.3, fp.sub(cam.position).dot(fwd));
  fx.lens.cInf = capa ? 0 : lensAt(f);
  { const [a, b, k] = capa ? (["day", "day", 0] as [GradeName, GradeName, number]) : gradeAt(f); const tag = fx.grade as unknown as { _g?: string }; const key = `${a}|${b}|${k.toFixed(3)}`;
    if (tag._g !== key) { fx.grade.set(PRESETS[a], PRESETS[b], k); tag._g = key; } }
  return <primitive object={world.root} dispose={null} />;
};

// texto grosso branco com contorno preto (o título no primeiro quadro, o pedido de comentário no fim e a capa)
const FONT = "'Inter Display', 'Inter', sans-serif";
const Big: React.FC<{ size: number; color?: string; children: React.ReactNode }> = ({ size, color = "#ffffff", children }) => (
  <div style={{ fontFamily: FONT, fontWeight: 900, fontSize: size, lineHeight: 1.02, color, textAlign: "center", letterSpacing: -1,
    WebkitTextStroke: `${Math.round(size * 0.16)}px #120b16`, paintOrder: "stroke fill", textShadow: `0 ${Math.round(size * 0.08)}px 0 #120b16` }}>{children}</div>
);
/** o título escrito em cima do primeiro quadro (o primeiro quadro é a capa no feed) */
export const TITULO: [string, string] = ["E se o MEIA-NOITE", "te achasse?"];
const Titulo: React.FC<{ op: number }> = ({ op }) => (
  <AbsoluteFill style={{ justifyContent: "flex-start", alignItems: "center", paddingTop: 150, opacity: op }}>
    <Big size={104}>E se o <span style={{ color: "#ffd23a" }}>MEIA-NOITE</span></Big>
    <Big size={104}>te achasse?</Big>
  </AbsoluteFill>
);
/** o pedido de comentário de uma palavra, na imagem final */
const Comenta: React.FC<{ op: number; k: number }> = ({ op, k }) => (
  <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", paddingTop: 520, opacity: op }}>
    <div style={{ transform: `scale(${0.6 + 0.4 * k})` }}>
      <Big size={92}>Comenta</Big>
      <Big size={132} color="#ffd23a">MEIA-NOITE</Big>
    </div>
  </AbsoluteFill>
);

export const MeiaNoiteShort: React.FC = () => {
  const fr = useCurrentFrame(), tr = fr / FPS;
  const f = gf(fr);
  const flash = FLASHES.reduce((a, F) => (f >= F && f < F + 4 ? [1, 0.7, 0.4, 0.15][Math.floor(f - F)] : a), 0);
  return (
    <AbsoluteFill style={{ background: "#bcd6f0" }}>
      <ThreeCanvas width={1080} height={1920} shadows gl={{ alpha: false, antialias: false, stencil: false, powerPreference: "high-performance", toneMappingExposure: 1.0 }}
        camera={{ fov: 40, near: 0.15, far: 1500 }}>
        <Inner />
      </ThreeCanvas>
      {flash > 0 && <AbsoluteFill style={{ background: "#ffffff", opacity: flash }} />}
      {blackAt(f) > 0 && <AbsoluteFill style={{ background: "#000000", opacity: blackAt(f) }} />}
      {tr < 1.6 && <Titulo op={1 - Math.min(1, Math.max(0, (tr - 1.25) / 0.35))} />}
      {tr > COMENTA_T && <Comenta op={Math.min(1, (tr - COMENTA_T) / 0.2)} k={1 - Math.pow(1 - Math.min(1, (tr - COMENTA_T) / 0.35), 3)} />}
    </AbsoluteFill>
  );
};
const COMENTA_T = 58.35;

/** a capa feita (1 quadro, 1080x1920): sobe no campo Miniatura do YouTube Studio */
export const MeiaNoiteCapa: React.FC = () => (
  <AbsoluteFill style={{ background: "#ff7a1a" }}>
    <ThreeCanvas width={1080} height={1920} shadows gl={{ alpha: false, antialias: false, stencil: false, powerPreference: "high-performance", toneMappingExposure: 1.0 }}
      camera={{ fov: 40, near: 0.15, far: 1500 }}>
      <Inner capa />
    </ThreeCanvas>
    <AbsoluteFill style={{ justifyContent: "flex-start", alignItems: "center", paddingTop: 120 }}>
      <Big size={150}>O MEIA-NOITE</Big>
      <Big size={150} color="#ffd23a">TE ACHOU?!</Big>
    </AbsoluteFill>
  </AbsoluteFill>
);
