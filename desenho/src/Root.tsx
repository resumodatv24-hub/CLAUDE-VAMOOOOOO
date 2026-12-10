import React from "react";
import { Composition } from "remotion";
import { PisaShort, PISA_FRAMES } from "./videos/pisa/Pisa";
import { BridgeShort, BRIDGE_FRAMES } from "./videos/bridge/Bridge";
import { DumontShort, DUMONT_FRAMES } from "./videos/dumont3d/Dumont";
import { CidadeShort, CidadeCapa, CIDADE_FRAMES } from "./videos/cidade/Cidade";
import { EncolheShort, EncolheCapa, ENCOLHE_FRAMES } from "./videos/encolhe/Encolhe";
import { MeiaNoiteShort, MeiaNoiteCapa, MEIANOITE_FRAMES } from "./videos/meianoite/MeiaNoite";
import { AmigoShort, AmigoCapa, AMIGO_FRAMES } from "./videos/amigo/Amigo";
import { GeloShort, GeloCapa, GELO_FRAMES } from "./videos/gelo/Gelo";
import { CidadeLugares, CidadeInteira, LUGARES_VISTAS, CIDADE_VISTAS } from "./videos/cidadepronta/Vista";
import { ProgramaShort, ProgramaCapa, PROGRAMA_FRAMES } from "./videos/programa/Programa";
import { PortalShort, PortalCapa, PORTAL_FRAMES } from "./videos/portal/Portal";
import { BateriaShort, BateriaCapa, BATERIA_FRAMES } from "./videos/bateria/Bateria";
import { ElencoFichas, ElencoGrupo, N_ELENCO } from "./videos/cidadepronta/Elenco";
import { CanalPerfil, CanalBanner } from "./videos/canal/Canal";
import { CelularShort, CelularCapa, CELULAR_FRAMES } from "./videos/celular/Celular";
// Cada desenho novo: copie templates/pisa/ (2D) ou templates/dumont3d/ (3D) para src/videos/<nome>/, renomeie e registre aqui.
export const Root: React.FC = () => (
  <>
    <Composition id="OCelular" component={CelularShort} durationInFrames={CELULAR_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="OCelularCapa" component={CelularCapa} durationInFrames={1} fps={30} width={1080} height={1920} />
    <Composition id="CanalPerfil" component={CanalPerfil} durationInFrames={1} fps={30} width={1080} height={1080} />
    <Composition id="CanalBanner" component={CanalBanner} durationInFrames={1} fps={30} width={1920} height={1080} />
    <Composition id="OPrograma" component={ProgramaShort} durationInFrames={PROGRAMA_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="OProgramaCapa" component={ProgramaCapa} durationInFrames={1} fps={30} width={1080} height={1920} />
    <Composition id="ABateria" component={BateriaShort} durationInFrames={BATERIA_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="ABateriaCapa" component={BateriaCapa} durationInFrames={1} fps={30} width={1080} height={1920} />
    <Composition id="OPortal" component={PortalShort} durationInFrames={PORTAL_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="OPortalCapa" component={PortalCapa} durationInFrames={1} fps={30} width={1080} height={1920} />
    <Composition id="ElencoFichas" component={ElencoFichas} durationInFrames={N_ELENCO} fps={30} width={1080} height={1350} />
    <Composition id="ElencoGrupo" component={ElencoGrupo} durationInFrames={2} fps={30} width={1920} height={1080} />
    <Composition id="CidadeLugares" component={CidadeLugares} durationInFrames={LUGARES_VISTAS.length} fps={30} width={1080} height={1920} />
    <Composition id="CidadeInteira" component={CidadeInteira} durationInFrames={CIDADE_VISTAS.length} fps={30} width={1920} height={1080} />
    <Composition id="OGelo" component={GeloShort} durationInFrames={GELO_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="OGeloCapa" component={GeloCapa} durationInFrames={1} fps={30} width={1080} height={1920} />
    <Composition id="MenorACadaRisada" component={EncolheShort} durationInFrames={ENCOLHE_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="MenorACadaRisadaCapa" component={EncolheCapa} durationInFrames={1} fps={30} width={1080} height={1920} />
    <Composition id="OMeiaNoite" component={MeiaNoiteShort} durationInFrames={MEIANOITE_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="OMeiaNoiteCapa" component={MeiaNoiteCapa} durationInFrames={1} fps={30} width={1080} height={1920} />
    <Composition id="OAmigoImaginario" component={AmigoShort} durationInFrames={AMIGO_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="OAmigoImaginarioCapa" component={AmigoCapa} durationInFrames={1} fps={30} width={1080} height={1920} />
    <Composition id="CidadeSonhos" component={CidadeShort} durationInFrames={CIDADE_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="CidadeSonhosCapa" component={CidadeCapa} durationInFrames={1} fps={30} width={1080} height={1920} />
    <Composition id="PisaShort" component={PisaShort} durationInFrames={PISA_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="Dumont3D" component={DumontShort} durationInFrames={DUMONT_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="BridgeShort" component={BridgeShort} durationInFrames={BRIDGE_FRAMES} fps={30} width={1080} height={1920} />
  </>
);
