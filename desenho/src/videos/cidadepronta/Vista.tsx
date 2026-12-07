// Fotos da CIDADE PRONTA: um quadro por lugar (vertical, 1080x1920) e a cidade inteira (deitado, 1920x1080:
// vista aérea e mapa de cima). Mesmo acabamento dos vídeos (contorno, lente, bloom, tone map NEUTRAL, cor do dia).
// Uns bonecos de figurante em cada lugar só pra dar a escala.
import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useFrame, useThree } from "@react-three/fiber";
import { BlendFunction, BloomEffect, EffectComposer, EffectPass, RenderPass, ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { InkPass, noInkFallback } from "../pisa/ink";
import { LensBlur } from "../pisa/lensblur";
import { GradeEffect, GRADES, GRADE_STRENGTH, gradeFor } from "../pisa/grade";
import { Cidade, V, ball } from "./cidade";
import { Char, Face, Look } from "./chars";

type Gente = [number, number, number | "cam", number, Face?, boolean?];   // x, z, rumo (ou "cam": olhando pra câmera), qual boneco, rosto, andando
export type Vista = { nome: string; pos: [number, number, number]; look: [number, number, number]; fov: number; raio: number; near?: number; sol?: [number, number, number]; nevoa?: [number, number]; gente?: Gente[]; bola?: [number, number] };

export const LUGARES_VISTAS: Vista[] = [
  { nome: "praca", pos: [11, 3.0, 31], look: [0, 4.0, -12], fov: 52, raio: 30, gente: [[3.2, 12.6, "cam", 0, "smile", true], [-4.6, 11.6, 2.4, 1, "talk"], [-5.6, 12.6, -0.9, 2, "laugh"], [6.6, 3.2, "cam", 7, "grin"]] },
  { nome: "escola", pos: [6, 2.4, -36.5], look: [-1, 3.6, -100], fov: 50, raio: 40, gente: [[-1.2, -52.5, "cam", 7, "smile", true], [1.4, -54, 0.4, 8, "grin"], [2.4, -53.2, -2.6, 9, "laugh"], [-9, -62, 1.2, 6, "cheer"]], bola: [-7, -70] },
  { nome: "sala-de-aula", pos: [15.0, 1.75, -73.0], look: [29, 1.25, -84.5], fov: 62, raio: 14, near: 0.05, gente: [[28.6, -79.8, -1.8, 3, "talk"], [20.7, -76.2, "cam", 8, "smile"], [23.2, -81.2, -0.6, 9, "grin"]] },
  { nome: "rua-das-lojas", pos: [46.6, 1.8, 30.5], look: [49, 2.6, -6], fov: 50, raio: 30, gente: [[46.4, 14, "cam", 1, "smile", true], [46.8, 5.6, Math.PI, 4, "talk"], [46.0, -18.6, -Math.PI / 2, 2, "laugh"]] },
  { nome: "bairro-das-casas", pos: [-43.6, 2.2, 16], look: [-54, 2.2, -8], fov: 50, raio: 30, gente: [[-49.8, 3.5, "cam", 7, "grin"], [-46.4, 8, "cam", 0, "smile", true]] },
  { nome: "casa-sala-e-cozinha", pos: [-52.85, 1.55, -0.85], look: [-60.5, 1.0, -5.0], fov: 64, raio: 12, near: 0.05, gente: [[-55.9, -3.4, "cam", 7, "grin"], [-62.3, -4.6, "cam", 4, "smile"]] },
  { nome: "casa-quarto", pos: [-52.75, 1.6, 6.2], look: [-61, 0.9, 2.4], fov: 64, raio: 12, near: 0.05, gente: [[-58.2, 2.4, "cam", 7, "laugh"]] },
  { nome: "parque", pos: [10, 3.4, 55], look: [-9, 0, 90], fov: 54, raio: 30, gente: [[2.2, 77.2, "cam", 1, "smile", true], [-4.6, 76.6, 2.8, 5, "talk"], [-16.2, 61.6, "cam", 8, "cheer"], [-20.6, 62.5, 1.2, 9, "laugh"]] },
  { nome: "campo-de-futebol", pos: [-70, 3.4, 77], look: [-88, 0.6, 92], fov: 52, raio: 30, gente: [[-80, 87.4, -2.2, 7, "cheer", true], [-88, 92, 1.0, 9, "grin", true], [-95, 85, 1.4, 8, "shock"]], bola: [-84, 89.6] },
  { nome: "bombeiros", pos: [-75, 2.0, -33], look: [-88, 4.5, -56], fov: 52, raio: 30, gente: [[-80.5, -46.4, "cam", 6, "proud"]] },
  { nome: "hospital", pos: [65, 2.0, 33], look: [78, 5.5, 56], fov: 52, raio: 30, sol: [0.35, 0.8, -0.5], gente: [[76.6, 46.2, "cam", 5, "smile"]] },
  { nome: "cruzamento-e-predios", pos: [27, 2.2, -27], look: [62, 13, -72], fov: 56, raio: 40, gente: [[33.6, -33.8, 1.0, 2, "talk", true]] },
];
export const CIDADE_VISTAS: Vista[] = [
  { nome: "cidade-inteira", pos: [175, 150, 225], look: [0, -10, -5], fov: 42, raio: 165, near: 1, nevoa: [450, 1500] },
  { nome: "mapa", pos: [0, 420, 0.01], look: [0, 0, 0], fov: 40, raio: 165, near: 1, nevoa: [600, 1800] },
];

const LOOKS: Look[] = [
  { shirt: "#3f6fb5", skin: "#f1c7a0", hat: "hair", hair: "#5a3b2a" },
  { shirt: "#e27aa0", skin: "#8a5a3c", hat: "curly", hair: "#1d1612", skirt: true },
  { shirt: "#4f9a3c", skin: "#ffe0bf", hat: "panama", hatCol: "#f2e2b0", mustache: true },
  { shirt: "#8a5ad8", skin: "#c99067", hat: "bun", hair: "#2a1a12", skirt: true, glasses: true },
  { shirt: "#e2853a", skin: "#e9b98e", hat: "long", hair: "#6a3a22", skirt: true, apron: "#fbfaf6" },
  { shirt: "#fbfaf6", skin: "#f6d2b0", hat: "bun", hair: "#c4622f", skirt: true },
  { shirt: "#e2453c", skin: "#c99067", hat: "cap", hatCol: "#e2453c", mustache: true },
  { shirt: "#5bb6e8", skin: "#f6d2b0", hat: "curly", hair: "#3a2a1e", pants: "#3f4f7a", scale: 0.78 },
  { shirt: "#f2c14e", skin: "#8a5a3c", hat: "cap", hatCol: "#3f8fd2", scale: 0.78 },
  { shirt: "#e27aa0", skin: "#ffe0bf", hat: "long", hair: "#6a3a22", skirt: true, scale: 0.76 },
];

const makeBloom = () => {
  const b = new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 0.5, luminanceThreshold: 1.0, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.6 });
  const mip = b.mipmapBlurPass; const setSize = mip.setSize.bind(mip);
  mip.setSize = (w: number, h: number) => setSize(Math.round((1920 * w) / Math.max(h, 1)), 1920);
  return b;
};

const Inner: React.FC<{ vistas: Vista[] }> = ({ vistas }) => {
  const f = useCurrentFrame(), v = vistas[Math.min(f, vistas.length - 1)];
  const { camera, scene } = useThree();
  const world = useMemo(() => new Cidade(), []);
  const gente = useMemo(() => LOOKS.map((l) => { const c = new Char(l); world.root.add(c.root); return c; }), [world]);
  const bola = useMemo(() => { const b = ball(); world.root.add(b); return b; }, [world]);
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
  cam.position.set(...v.pos); cam.up.set(0, 1, 0); cam.lookAt(V(...v.look));
  cam.fov = v.fov; cam.near = v.near ?? 0.1; cam.far = 2500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  const foco = V(v.look[0], 0, v.look[2]);
  if (v.raio < 60) foco.lerp(V(v.pos[0], 0, v.pos[2]), 0.45);
  world.luz(foco, v.raio, v.sol ? V(...v.sol) : undefined);
  world.ceu(cam, scene, v.nevoa?.[0] ?? 90, v.nevoa?.[1] ?? 520);
  world.carrosEm(3 + f * 2.1);
  gente.forEach((c) => { c.root.visible = false; });
  (v.gente ?? []).forEach(([x, z, ry, i, face, anda], k) => {
    const c = gente[i]; c.root.visible = true; c.root.position.set(x, 0, z);
    c.root.rotation.set(0, ry === "cam" ? Math.atan2(v.pos[0] - x, v.pos[2] - z) : ry, 0);
    c.pose({ t: 1.3 + k * 0.7, face: face ?? "smile", blink: 0, walk: anda ? 0.3 + k * 0.17 : undefined, armR: face === "cheer" ? 2.4 : 0.15, elbowR: face === "cheer" ? 0.3 : 0.4, armL: 0.15, elbowL: 0.4, nod: -0.04 });
  });
  bola.visible = !!v.bola; if (v.bola) bola.position.set(v.bola[0], 0.11, v.bola[1]);
  noInkFallback(world.root);
  fx.lens.focus = 10; fx.lens.cInf = 0;
  gradeFor(fx.grade, "day");
  return <primitive object={world.root} dispose={null} />;
};

const Canvas: React.FC<{ vistas: Vista[]; w: number; h: number }> = ({ vistas, w, h }) => (
  <AbsoluteFill style={{ background: "#c4dcf2" }}>
    <ThreeCanvas width={w} height={h} shadows gl={{ alpha: false, antialias: false, stencil: false, powerPreference: "high-performance", toneMappingExposure: 1.0 }}
      camera={{ fov: 40, near: 0.1, far: 2500 }}>
      <Inner vistas={vistas} />
    </ThreeCanvas>
  </AbsoluteFill>
);
/** um quadro por lugar (vertical) */
export const CidadeLugares: React.FC = () => <Canvas vistas={LUGARES_VISTAS} w={1080} h={1920} />;
/** a cidade inteira (deitado): quadro 0 = vista aérea, quadro 1 = mapa de cima */
export const CidadeInteira: React.FC = () => <Canvas vistas={CIDADE_VISTAS} w={1920} h={1080} />;
