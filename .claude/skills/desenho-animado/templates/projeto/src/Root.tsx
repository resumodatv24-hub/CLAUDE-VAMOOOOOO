import React from "react";
import { Composition } from "remotion";
import { PisaShort, PISA_FRAMES } from "./videos/pisa/Pisa";
import { BridgeShort, BRIDGE_FRAMES } from "./videos/bridge/Bridge";
import { DumontShort, DUMONT_FRAMES } from "./videos/dumont3d/Dumont";
import { CidadeShort, CidadeCapa, CIDADE_FRAMES } from "./videos/cidade3d/Cidade";
import { EncolheShort, EncolheCapa, ENCOLHE_FRAMES } from "./videos/encolhe3d/Encolhe";
import { GeloShort, GeloCapa, GELO_FRAMES } from "./videos/gelo3d/Gelo";
import { CidadeLugares, CidadeInteira, LUGARES_VISTAS, CIDADE_VISTAS } from "./videos/cidadepronta/Vista";
import { ElencoFichas, ElencoGrupo, N_ELENCO } from "./videos/cidadepronta/Elenco";
// Cada desenho novo (60 s = 1800 quadros): copie templates/pisa/ (2D) ou templates/dumont3d/ ou templates/cidade3d/ ou templates/encolhe3d/ ou templates/gelo3d/ (3D; o encolhe3d é o modelo de 60 s) para src/videos/<nome>/, renomeie e registre aqui.
export const Root: React.FC = () => (
  <>
    <Composition id="PisaShort" component={PisaShort} durationInFrames={PISA_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="Dumont3D" component={DumontShort} durationInFrames={DUMONT_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="CidadeSonhos" component={CidadeShort} durationInFrames={CIDADE_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="MenorACadaRisada" component={EncolheShort} durationInFrames={ENCOLHE_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="CidadeSonhosCapa" component={CidadeCapa} durationInFrames={1} fps={30} width={1080} height={1920} />
    <Composition id="CidadeLugares" component={CidadeLugares} durationInFrames={LUGARES_VISTAS.length} fps={30} width={1080} height={1920} />
    <Composition id="CidadeInteira" component={CidadeInteira} durationInFrames={CIDADE_VISTAS.length} fps={30} width={1920} height={1080} />
    <Composition id="ElencoFichas" component={ElencoFichas} durationInFrames={N_ELENCO} fps={30} width={1080} height={1350} />
    <Composition id="ElencoGrupo" component={ElencoGrupo} durationInFrames={2} fps={30} width={1920} height={1080} />
    <Composition id="OGelo" component={GeloShort} durationInFrames={GELO_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="OGeloCapa" component={GeloCapa} durationInFrames={1} fps={30} width={1080} height={1920} />
    <Composition id="MenorACadaRisadaCapa" component={EncolheCapa} durationInFrames={1} fps={30} width={1080} height={1920} />
    <Composition id="BridgeShort" component={BridgeShort} durationInFrames={BRIDGE_FRAMES} fps={30} width={1080} height={1920} />
  </>
);
