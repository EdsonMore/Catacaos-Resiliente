import { Composition, Folder } from "remotion";
import { DemoReal, REAL_SCENES, REAL_TOTAL } from "./DemoReal";
import { FPS, Promo, SCENES, TOTAL } from "./Promo";
import { V_SCENES, V_TOTAL, Vertical } from "./Vertical";

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="CatacaosResiliente" component={Promo} durationInFrames={TOTAL} fps={FPS} width={1920} height={1080} />
    <Composition id="CatacaosDemoReal" component={DemoReal} durationInFrames={REAL_TOTAL} fps={FPS} width={1920} height={1080} />
    <Composition id="CatacaosVertical" component={Vertical} durationInFrames={V_TOTAL} fps={FPS} width={1080} height={1920} />
    <Folder name="Escenas">
      {SCENES.map(({ name, d, C }) => (
        <Composition key={name} id={name} component={C} durationInFrames={d} fps={FPS} width={1920} height={1080} />
      ))}
    </Folder>
    <Folder name="Escenas-DemoReal">
      {REAL_SCENES.map(({ name, d, C }) => (
        <Composition key={name} id={name} component={C} durationInFrames={d} fps={FPS} width={1920} height={1080} />
      ))}
    </Folder>
    <Folder name="Escenas-Vertical">
      {V_SCENES.map(({ name, d, C }) => (
        <Composition key={name} id={name} component={C} durationInFrames={d} fps={FPS} width={1080} height={1920} />
      ))}
    </Folder>
  </>
);
