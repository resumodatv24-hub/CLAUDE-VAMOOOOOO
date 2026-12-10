// Arte do canal "Nessa Cidade": a foto de perfil (quadrada, aparece num círculo) e o banner (2560x1440 no final).
// Mesma cidade, mesmo elenco e mesmo acabamento dos vídeos; os raios laranja das capas no céu.
// Banner: tudo que importa fica na faixa do meio (1546x423 em 2560x1440 = 1159x317 em 1920x1080), que é o que
// aparece no celular; o resto só aparece na TV.
import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useFrame, useThree } from "@react-three/fiber";
import { BlendFunction, BloomEffect, EffectComposer, EffectPass, RenderPass, ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { InkPass, NOINK, noInkFallback } from "../pisa/ink";
import { LensBlur } from "../pisa/lensblur";
import { GradeEffect, GRADES, GRADE_STRENGTH, gradeFor } from "../pisa/grade";
import { Cidade, V, canvasTex } from "../cidadepronta/cidade";
import { Char, Face } from "../cidadepronta/chars";
import { pessoa } from "../cidadepronta/elenco";

const makeBloom = () => {
  const b = new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 0.5, luminanceThreshold: 1.0, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.6 });
  const mip = b.mipmapBlurPass; const setSize = mip.setSize.bind(mip);
  mip.setSize = (w: number, h: number) => setSize(Math.round((1920 * w) / Math.max(h, 1)), 1920);
  return b;
};

/** céu de raios laranja (o mesmo das capas), centro dos raios em (cx, cy) da textura 0..1 */
const raios = (aspect: number, cx: number, cy: number) => {
  const W = 1024, H = Math.round(1024 / aspect);
  const t = canvasTex(W, H, (g) => {
    const x0 = cx * W, y0 = cy * H, R = Math.hypot(W, H);
    const gr = g.createRadialGradient(x0, y0, 20, x0, y0, R * 0.6); gr.addColorStop(0, "#ffb347"); gr.addColorStop(1, "#ff6a00"); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.fillStyle = "rgba(255,230,150,.28)";
    for (let k = 0; k < 22; k++) { const a = (k / 22) * Math.PI * 2; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + Math.cos(a) * R * 2, y0 + Math.sin(a) * R * 2); g.lineTo(x0 + Math.cos(a + 0.12) * R * 2, y0 + Math.sin(a + 0.12) * R * 2); g.closePath(); g.fill(); }
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: t, fog: false, depthWrite: false }));
  m.layers.set(NOINK); m.renderOrder = -1; return m;
};

type Modo = "perfil" | "banner";
type Pos = { id: string; x: number; z: number; ry: number; face?: Face; pose?: Record<string, number> };
// banner: três amigos à esquerda, os "vilões" e a vó à direita; o meio fica livre pro nome
const BANNER: Pos[] = [
  { id: "teco", x: -2.85, z: -2.8, ry: -0.35, face: "shock" },
  { id: "bia", x: -2.1, z: -3.1, ry: -0.25, face: "smile" },
  { id: "pipo", x: -1.35, z: -3.4, ry: -0.15, face: "cheer", pose: { armL: 2.4, elbowL: 0.3, armR: 0.15, elbowR: 0.4 } },
  { id: "lara", x: 1.35, z: -3.4, ry: 0.15, face: "proud" },
  { id: "kadu", x: 2.1, z: -3.1, ry: 0.25, face: "angry" },
  { id: "lurdes", x: 2.85, z: -2.8, ry: 0.35, face: "laugh" },
];

const Inner: React.FC<{ modo: Modo; aspect: number }> = ({ modo, aspect }) => {
  const { camera, scene } = useThree();
  const world = useMemo(() => new Cidade(), []);
  const gente = useMemo(() => BANNER.map((p) => { const c = new Char(pessoa(p.id).look); world.root.add(c.root); return c; }), [world]);
  const ceu = useMemo(() => { const r = raios(aspect, 0.5, modo === "perfil" ? 0.42 : 0.5); world.root.add(r); return r; }, [world, aspect, modo]);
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
  let foco: THREE.Vector3, raio: number, sol: THREE.Vector3 | undefined;
  gente.forEach((c) => (c.root.visible = false));
  if (modo === "perfil") {
    // a prefeitura com a torre do relógio, vista de baixo, na metade de baixo do círculo
    cam.position.set(0, 3.0, 4); cam.lookAt(0, 18.5, -25); cam.fov = 50;
    foco = V(0, 0, -22); raio = 18;
  } else {
    // o elenco na praça, de costas pra fonte; câmera olhando pro sul (a fonte, as árvores e o céu atrás)
    BANNER.forEach((p, k) => {
      const c = gente[k], e = pessoa(p.id);
      c.root.visible = true; c.root.position.set(p.x, 0, p.z); c.root.rotation.set(0, Math.PI + p.ry, 0);
      c.pose({ t: 1.1 + k * 0.63, face: p.face ?? e.rosto, blink: 0, armL: 0.15, armR: 0.15, elbowL: 0.4, elbowR: 0.4, ...e.pose, ...p.pose });
      c.root.updateMatrixWorld(true);
    });
    const hy = gente.reduce((s, c) => s + c.head.getWorldPosition(V(0, 0, 0)).y, 0) / gente.length;
    cam.position.set(0, hy - 0.05, -8.0); cam.lookAt(0, hy - 0.25, 0); cam.fov = 40;
    foco = V(0, 0, -3); raio = 9; sol = V(0.35, 0.8, -0.5);
  }
  cam.near = 0.1; cam.far = 2500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  world.luz(foco, raio, sol); world.ceu(cam, scene); world.carrosEm(9);
  // os raios no lugar do céu, bem longe (atrás de tudo)
  world.sky.visible = false; scene.fog = null;
  const f = new THREE.Vector3(); cam.getWorldDirection(f);
  const D = 1500, hgt = 2 * D * Math.tan((cam.fov * Math.PI) / 360) * 1.05;
  ceu.position.copy(cam.position).addScaledVector(f, D); ceu.quaternion.copy(cam.quaternion); ceu.scale.set(hgt * aspect, hgt, 1);
  world.hemi.color.set("#fff4e6"); world.hemi.groundColor.set("#a08070"); world.hemi.intensity = 1.2;
  noInkFallback(world.root);
  fx.lens.focus = 10; fx.lens.cInf = 0;
  gradeFor(fx.grade, "day");
  return <primitive object={world.root} dispose={null} />;
};

const FONT = "'Inter Display', 'Inter', sans-serif";
const Big: React.FC<{ size: number; color?: string; children: React.ReactNode }> = ({ size, color = "#ffffff", children }) => (
  <div style={{ fontFamily: FONT, fontWeight: 900, fontSize: size, lineHeight: 1.0, color, textAlign: "center", letterSpacing: -1, whiteSpace: "nowrap",
    WebkitTextStroke: `${Math.round(size * 0.16)}px #120b16`, paintOrder: "stroke fill", textShadow: `0 ${Math.round(size * 0.08)}px 0 #120b16` }}>{children}</div>
);
const GLP = { alpha: false, antialias: false, stencil: false, powerPreference: "high-performance" as const, toneMappingExposure: 1.0 };

/** foto de perfil, 1080x1080 (o YouTube e o TikTok cortam num círculo: tudo dentro do círculo do meio) */
export const CanalPerfil: React.FC = () => (
  <AbsoluteFill style={{ background: "#ff7a1a" }}>
    <ThreeCanvas width={1080} height={1080} shadows gl={GLP} camera={{ fov: 40, near: 0.1, far: 2500 }}>
      <Inner modo="perfil" aspect={1} />
    </ThreeCanvas>
    <AbsoluteFill style={{ justifyContent: "flex-start", alignItems: "center", paddingTop: 150 }}>
      <Big size={190}>NESSA</Big>
      <Big size={190} color="#ffd23a">CIDADE</Big>
    </AbsoluteFill>
  </AbsoluteFill>
);

/** banner, 1920x1080 (renderizar com --scale 1.3333 pra 2560x1440) */
export const CanalBanner: React.FC = () => (
  <AbsoluteFill style={{ background: "#ff7a1a" }}>
    <ThreeCanvas width={1920} height={1080} shadows gl={GLP} camera={{ fov: 40, near: 0.1, far: 2500 }}>
      <Inner modo="banner" aspect={16 / 9} />
    </ThreeCanvas>
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
      <div style={{ transform: "translateY(-2px) scale(0.94)" }}>
        <Big size={118}>NESSA</Big>
        <Big size={118} color="#ffd23a">CIDADE</Big>
        <div style={{ height: 14 }} />
        <Big size={38}>Uma regra nova em cada história</Big>
      </div>
    </AbsoluteFill>
  </AbsoluteFill>
);
