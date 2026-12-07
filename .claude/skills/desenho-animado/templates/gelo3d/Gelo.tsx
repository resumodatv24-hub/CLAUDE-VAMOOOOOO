// "Nessa cidade, toda vez que alguém espirra, o tempo para por dez segundos" — 60 s, bonecos em 3D (o Tito e o Rafa).
// Mesma cadeia de acabamento da Torre de Pisa: contorno -> lente (pré + principal) -> [bloom, tone map NEUTRAL, cor, GELO].
// O gelo: quando o tempo para, tudo fica azul e sem cor MENOS quem espirrou. Antes do composer, uma máscara de baixa
// resolução é desenhada (o mundo em preto, quem espirrou em branco, com profundidade) e o FreezeEffect usa ela.
import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, getInputProps, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useFrame, useThree } from "@react-three/fiber";
import { BlendFunction, BloomEffect, Effect, EffectComposer, EffectPass, RenderPass, ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { InkPass, noInkFallback, NOINK } from "../pisa/ink";
import { LensBlur } from "../pisa/lensblur";
import { GradeEffect, GRADES, GRADE_STRENGTH, gradeFor } from "../pisa/grade";
import { GeloWorld, TOTAL, FPS, shotAt, focusAt, lensAt, frozenK, SNEEZES } from "./scene";
import { gf } from "./warp";
import { revisar, atorDeChar } from "./revisao";

export const GELO_FRAMES = TOTAL;

const makeBloom = () => {
  const b = new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 0.5, luminanceThreshold: 1.0, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.6 });
  const mip = b.mipmapBlurPass;
  const setSize = mip.setSize.bind(mip);
  mip.setSize = (w: number, h: number) => setSize(Math.round((1920 * w) / Math.max(h, 1)), 1920);
  return b;
};
const fwd = new THREE.Vector3();

/** o tempo parado: sem cor, azul-gelo, cantos com geada; quem espirrou (máscara branca) fica com a cor de verdade */
class FreezeEffect extends Effect {
  constructor(mask: THREE.Texture) {
    super("FreezeEffect", /* glsl */ `
      uniform sampler2D tMask; uniform float frz;
      void mainImage(const in vec4 c, const in vec2 uv, out vec4 o) {
        float m = smoothstep(0.25, 0.75, texture2D(tMask, uv).r);
        float k = frz * (1.0 - m);
        float y = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722));
        vec3 cold = mix(vec3(y), c.rgb, 0.22) * vec3(0.8, 0.95, 1.22) + vec3(0.015, 0.03, 0.06);
        vec2 p = uv * 2.0 - 1.0; float r = length(p * vec2(1.0, 0.75));
        cold = mix(cold, vec3(0.82, 0.93, 1.0), 0.35 * smoothstep(0.75, 1.25, r));
        o = vec4(mix(c.rgb, cold, k), c.a);
      }`, { blendFunction: BlendFunction.NORMAL, uniforms: new Map<string, THREE.Uniform>([["tMask", new THREE.Uniform(mask)], ["frz", new THREE.Uniform(0)]]) });
  }
  set frz(v: number) { this.uniforms.get("frz")!.value = v; }
}

/** o gancho: os primeiros 1,6 s (o rosto do Tito em choque, o caminhão congelado atrás + o título) */
export const GANCHO = 1.6;
/** quando "Comenta SAÚDE" aparece escrito (tempo real: a palavra "comenta" na voz encaixada) */
export const COMENTA_T = 56.9;
/** espirros em tempo real (pro flash azul) */
const SNEEZE_REAL = (() => { const out: number[] = []; for (let f = 0; f < TOTAL; f++) { const a = gf(f), b = gf(f + 1); for (const s of SNEEZES) if (a / FPS <= s && b / FPS > s) out.push(f); } return out; })();

const Inner: React.FC<{ capa?: boolean }> = ({ capa }) => {
  const fr = useCurrentFrame(), f = gf(fr), hook = capa || fr / FPS < GANCHO;
  const { camera, scene } = useThree();
  const world = useMemo(() => new GeloWorld(), []);
  const rv = (getInputProps() as { revisao?: { passo?: number } }).revisao;
  useMemo(() => {
    if (!rv) return;
    const cam = camera as THREE.PerspectiveCamera, w = world;
    revisar({ raiz: w.root, cam, atualiza: (q) => { if (q / FPS < GANCHO) w.gancho(cam, scene, q / FPS / GANCHO); else w.update(gf(q), cam, scene); }, total: TOTAL, fps: FPS, cenaDe: (q) => (q / FPS < GANCHO ? 0 : shotAt(gf(q)).id), sol: w.sun, passo: rv.passo,
      // o painel da cabine (o motorista fica sentado em cima dele, as pernas por dentro)
      ignorar: (m) => m.name === "painel do caminhão",
      atores: [atorDeChar("Tito", w.tito), atorDeChar("Rafa", w.rafa), atorDeChar("homem do espirro", w.man), atorDeChar("moça", w.woman), atorDeChar("menino do sorvete", w.iceKid, { voa: true }),
        atorDeChar("varredor", w.sweeper), atorDeChar("moça do perfume", w.lady), atorDeChar("florista", w.florist), atorDeChar("professora", w.teacher),
        ...w.walkers.map((c, i) => atorDeChar(`pedestre ${i + 1}`, c, { fundo: true })), ...w.kids.map((c, i) => atorDeChar(`criança ${i + 1}`, c, { fundo: true, voa: true }))] });
  }, [rv, world, camera, scene]);
  const mask = useMemo(() => new THREE.WebGLRenderTarget(270, 480, { type: THREE.UnsignedByteType }), []);
  const fx = useMemo(() => ({
    ink: new InkPass(scene, camera as THREE.PerspectiveCamera),
    lens: new LensBlur({ maxCoC: 8, nearScale: 0.6 }),
    bloom: makeBloom(),
    tone: new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }),
    grade: new GradeEffect(GRADES.day, GRADE_STRENGTH.day),
    frz: new FreezeEffect(mask.texture),
  }), [camera, scene, mask]);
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
    c.addPass(new EffectPass(camera, fx.bloom, fx.tone, fx.grade, fx.frz));
    return c;
  }, [gl, scene, camera, fx]);
  useEffect(() => { composer.setSize(size.width, size.height); mask.setSize(Math.round(size.width / 3), Math.round(size.height / 3)); }, [composer, size, mask]);
  useEffect(() => () => { composer.removeAllPasses(); }, [composer]);
  const mats = useMemo(() => ({ black: new THREE.MeshBasicMaterial({ color: 0x000000 }), white: new THREE.MeshBasicMaterial({ color: 0xffffff }), solo: new THREE.Scene() }), []);
  const t = f / FPS, fz = capa ? 0 : hook ? 1 : frozenK(t);   // a capa fica com o laranja da série
  const who = capa || hook ? world.tito : world.sneezer(t);
  useFrame((_, dt) => {
    if (nopost) { gl.render(scene, camera); return; }
    // a máscara: o mundo em preto (com profundidade) e quem espirrou em branco por cima, respeitando o que está na frente
    if (fz > 0.001 && who) {
      const auto = gl.shadowMap.autoUpdate, ac = gl.autoClear, bg = scene.background;
      gl.shadowMap.autoUpdate = false; scene.background = null;
      gl.setRenderTarget(mask); gl.setClearColor(0x000000, 1); gl.clear(true, true, true);
      // sem a camada sem contorno (céu, rostos, gotas, brilhos): os quadrados dos sprites não podem tapar quem espirrou
      camera.layers.disable(NOINK); scene.overrideMaterial = mats.black; gl.render(scene, camera); camera.layers.enable(NOINK);
      const parent = who.root.parent!;
      mats.solo.overrideMaterial = mats.white; mats.solo.add(who.root);
      gl.autoClear = false; gl.render(mats.solo, camera); gl.autoClear = ac;
      parent.add(who.root);
      scene.overrideMaterial = null; scene.background = bg; gl.shadowMap.autoUpdate = auto;
      gl.setRenderTarget(null);
    } else { gl.setRenderTarget(mask); gl.setClearColor(0x000000, 1); gl.clear(true, true, true); gl.setRenderTarget(null); }
    fx.frz.frz = fz;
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
    <Big size={104}>E se <span style={{ color: "#ffd23a" }}>ESPIRRAR</span></Big>
    <Big size={104}>parasse o tempo?</Big>
  </AbsoluteFill>
);
/** o pedido de comentário de uma palavra, na imagem final */
const Comenta: React.FC<{ op: number; k: number }> = ({ op, k }) => (
  <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", paddingTop: 520, opacity: op }}>
    <div style={{ transform: `scale(${0.6 + 0.4 * k})` }}>
      <Big size={92}>Comenta</Big>
      <Big size={140} color="#ffd23a">SAÚDE</Big>
    </div>
  </AbsoluteFill>
);

export const GeloShort: React.FC = () => {
  const fr = useCurrentFrame(), tr = fr / FPS;
  // um clarão azul curtinho no "TCHIM" de cada espirro
  const flash = tr < GANCHO ? 0 : SNEEZE_REAL.reduce((a, F) => (fr >= F && fr < F + 4 ? [0.45, 0.3, 0.16, 0.06][fr - F] : a), 0);
  return (
    <AbsoluteFill style={{ background: "#c4dcf2" }}>
      <ThreeCanvas width={1080} height={1920} shadows gl={{ alpha: false, antialias: false, stencil: false, powerPreference: "high-performance", toneMappingExposure: 1.0 }}
        camera={{ fov: 40, near: 0.15, far: 1500 }}>
        <Inner />
      </ThreeCanvas>
      {flash > 0 && <AbsoluteFill style={{ background: "#dff4ff", opacity: flash }} />}
      {tr < GANCHO && <Titulo op={1 - Math.min(1, Math.max(0, (tr - 1.25) / 0.35))} />}
      {tr > COMENTA_T && <Comenta op={Math.min(1, (tr - COMENTA_T) / 0.2)} k={1 - Math.pow(1 - Math.min(1, (tr - COMENTA_T) / 0.35), 3)} />}
    </AbsoluteFill>
  );
};

/** a capa feita (1 quadro, 1080x1920): sobe no campo Miniatura do YouTube Studio */
export const GeloCapa: React.FC = () => (
  <AbsoluteFill style={{ background: "#ff7a1a" }}>
    <ThreeCanvas width={1080} height={1920} shadows gl={{ alpha: false, antialias: false, stencil: false, powerPreference: "high-performance", toneMappingExposure: 1.0 }}
      camera={{ fov: 40, near: 0.15, far: 1500 }}>
      <Inner capa />
    </ThreeCanvas>
    <AbsoluteFill style={{ justifyContent: "flex-start", alignItems: "center", paddingTop: 120 }}>
      <Big size={150}>SÓ 10</Big>
      <Big size={150} color="#ffd23a">SEGUNDOS?!</Big>
    </AbsoluteFill>
  </AbsoluteFill>
);
