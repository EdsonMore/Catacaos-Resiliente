import { Audio } from "@remotion/media";
import React from "react";
import { AbsoluteFill, Sequence, Series, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { K } from "./ui";
import { S1Title } from "./scenes/S1Title";
import { S2Problem } from "./scenes/S2Problem";
import { S3Solution } from "./scenes/S3Solution";
import { S4Innovation } from "./scenes/S4Innovation";
import { S5Panel } from "./scenes/S5Panel";
import { S6Cta } from "./scenes/S6Cta";

export const FPS = 30;
export const SCENES = [
  { name: "Contexto", d: 15 * FPS, C: S1Title },
  { name: "Problema", d: 30 * FPS, C: S2Problem },
  { name: "Solucion", d: 30 * FPS, C: S3Solution },
  { name: "Innovacion", d: 30 * FPS, C: S4Innovation },
  { name: "Panel", d: 30 * FPS, C: S5Panel },
  { name: "CTA", d: 15 * FPS, C: S6Cta },
];
export const TOTAL = SCENES.reduce((s, x) => s + x.d, 0);

// Voz en off (scripts/vo.ps1): [archivo, frame global de inicio].
const VO: [string, number][] = [
  ["s1", 45],
  ["s2", 465],
  ["s3a", 1365],
  ["s3b", 1890],
  ["s4", 2265],
  ["s5", 3165],
  ["s6", 4110],
];

const Fade: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const f = useCurrentFrame();
  const { durationInFrames: d } = useVideoConfig();
  return <AbsoluteFill style={{ opacity: interpolate(f, [0, 12, d - 12, d], [0, 1, 1, 0], K) }}>{children}</AbsoluteFill>;
};

export const Promo: React.FC = () => (
  <AbsoluteFill style={{ background: "#000" }}>
    <Series>
      {SCENES.map(({ name, d, C }) => (
        <Series.Sequence key={name} name={name} durationInFrames={d}>
          <Fade>
            <C />
          </Fade>
        </Series.Sequence>
      ))}
    </Series>
    <Audio src={staticFile("sfx.wav")} volume={0.55} />
    {VO.map(([file, from]) => (
      <Sequence key={file} name={`VO ${file}`} from={from} layout="none">
        <Audio src={staticFile(`vo/${file}.wav`)} volume={1} />
      </Sequence>
    ))}
  </AbsoluteFill>
);
