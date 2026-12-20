"use client";

import { createRef, useMemo } from "react";
import { clamp, damp } from "../engine/math";
import type { StateformRendererProps } from "../engine/types";
import { useStateformClock } from "../engine/use-clock";

export function StateformSignal({
  state,
  size = 32,
  speed = 1,
  damping = 11,
  weight = 1,
  density = 9,
  contrast = 1,
  intensity = 1,
  paused = false,
  color,
  className,
  style,
  ariaLabel,
}: StateformRendererProps) {
  const count = clamp(Math.round(density), 5, 15);
  const pitch = 84 / count;
  const width = pitch * clamp(0.68 * weight, 0.4, 0.88);
  const bars = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        const u = (2 * i + 1) / count - 1;
        return {
          u,
          envelope: Math.sqrt(1 - u * u),
          path: createRef<SVGPathElement>(),
          top: 40,
          bottom: 60,
          light: 0.5,
        };
      }),
    [count],
  );

  const svgRef = useStateformClock(
    ({ dt, sample }) => {
      for (const bar of bars) {
        const path = bar.path.current;
        if (!path) continue;
        // Project a whole column onto one stroke. Its center follows the energy
        // centroid, so even a thin horizontal scan keeps its direction of travel.
        let mass = 0;
        let moment = 0;
        let peak = 0;
        for (let j = -6; j <= 6; j++) {
          const v = j / 6;
          const { e } = sample(bar.u, v);
          mass += e * e;
          moment += v * e * e;
          peak = Math.max(peak, e);
        }
        const power = Math.sqrt(mass / 13);
        // Directional scans travel across the full height. Other states
        // stay anchored near the baseline as their amplitude changes.
        const travel = state === "reading" || state === "uploading" ? 36 : 19;
        const center = 50 + (travel * moment) / (mass + 0.48);
        let amplitude = power;
        if (state === "idle") amplitude *= 0.48;
        if (state === "listening") {
          // The two incoming fronts meet at the center of the waveform.
          amplitude = 0.3 * power + 0.7 * sample(bar.u, 0).e;
        } else if (state === "executing") {
          // A column average would cancel the two opposing banks.
          amplitude = 0.13 * power + 0.87 * sample(bar.u, 0).e;
        } else if (state === "memory" || state === "tool-calling" || state === "delegating") {
          amplitude = 0.38 * power + 0.62 * sample(bar.u, 0).e;
        }
        const half = (2 + 37 * amplitude) * bar.envelope;
        const limit = 43 - width / 2;
        const top = state === "paused" ? 46 : Math.max(50 - limit, center - half);
        const bottom = state === "paused" ? 54 : Math.min(50 + limit, center + half);
        const rising = bottom - top > bar.bottom - bar.top;
        const response = damping * (rising ? 1.65 : 0.9);
        bar.top = damp(bar.top, top, response, dt);
        bar.bottom = damp(bar.bottom, bottom, response, dt);
        bar.light = damp(bar.light, 0.24 + 0.76 * (0.38 * peak + 0.62 * amplitude), damping, dt);
        path.setAttribute("d", `M0 ${bar.top.toFixed(2)}V${bar.bottom.toFixed(2)}`);
        path.setAttribute("opacity", bar.light.toFixed(3));
      }
    },
    { state, speed, damping, paused, weight, contrast, intensity, cellStep: 2 / count },
  );

  return (
    <svg
      ref={svgRef}
      viewBox="0 0 100 100"
      width={size}
      height={size}
      role="status"
      aria-label={ariaLabel ?? `AI state: ${state}`}
      className={className}
      style={{ display: "block", color, ...style }}
      stroke="currentColor"
      strokeWidth={width}
      strokeLinecap="round"
    >
      {bars.map((bar, i) => (
        <path
          key={i}
          ref={bar.path}
          transform={`translate(${50 + bar.u * 42} 0)`}
          d={`M0 ${50 - 22 * bar.envelope}V${50 + 22 * bar.envelope}`}
        />
      ))}
    </svg>
  );
}
