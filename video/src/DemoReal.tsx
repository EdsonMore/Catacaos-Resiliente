import { Audio } from "@remotion/media";
import { AbsoluteFill, Sequence, Series, staticFile } from "remotion";
import { REVEAL, RInnovation, RPanel, RProblem, RSolution } from "./real/RealScenes";
import { S1Title } from "./scenes/S1Title";
import { S6Cta } from "./scenes/S6Cta";
import { Fade } from "./shots";

const FPS = 30;
export const REAL_SCENES = [
  { name: "R-Intro", d: 20 * FPS, C: S1Title },
  { name: "R-Problema", d: 30 * FPS, C: RProblem },
  { name: "R-Solucion", d: 30 * FPS, C: RSolution },
  { name: "R-Innovacion", d: 30 * FPS, C: RInnovation },
  { name: "R-Panel", d: 30 * FPS, C: RPanel },
  { name: "R-Cierre", d: 10 * FPS, C: S6Cta },
];
export const REAL_TOTAL = REAL_SCENES.reduce((s, x) => s + x.d, 0);

// Voz en off (scripts/vo.ps1): [archivo, frame global de inicio].
const VO: [string, number][] = [
  ["s1", 45],
  ["s2", 615],
  ["r2b", 600 + REVEAL + 15],
  ["s3a", 1515],
  ["r3b", 1500 + 455],
  ["s4", 2415],
  ["s5", 3315],
  ["s6", 4215],
];

export const DemoReal: React.FC = () => (
  <AbsoluteFill style={{ background: "#000" }}>
    <Series>
      {REAL_SCENES.map(({ name, d, C }) => (
        <Series.Sequence key={name} name={name} durationInFrames={d}>
          <Fade>
            <C />
          </Fade>
        </Series.Sequence>
      ))}
    </Series>
    <Audio src={staticFile("sfx-real.wav")} volume={0.55} />
    {VO.map(([file, from]) => (
      <Sequence key={file} name={`VO ${file}`} from={from} layout="none">
        <Audio src={staticFile(`vo/${file}.wav`)} />
      </Sequence>
    ))}
  </AbsoluteFill>
);
