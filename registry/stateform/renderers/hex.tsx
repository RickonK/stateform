"use client";

import { useMemo, useRef } from "react";
import { buildHexPoints, clamp, damp, smoothstep } from "../engine/math";
import type { StateformRendererProps } from "../engine/types";
import { useStateformClock } from "../engine/use-clock";

interface HexMirrorDef {
  cx: number;
  cy: number;
  u: number;
  v: number;
}

/**
 * Closest-packed hexagonal mirror cluster (7 / 19 / 37 cells)
 * inspired by precision optical telescope primary mirrors.
 */
export function StateformHex({
  state,
  size = 48,
  speed = 1,
  damping = 11,
  weight = 1,
  density = 2,
  contrast = 1,
  intensity = 1,
  paused = false,
  color,
  className,
  style,
  ariaLabel,
}: StateformRendererProps) {
  const rings = clamp(Math.round(density), 1, 3);

  const { mirrors, hexPoints, chamferStroke } = useMemo(() => {
    // Fit cluster cleanly inside [10..90]
    const cellR = rings === 1 ? 14.5 : rings === 2 ? 8.8 : 6.2;
    const spacing = cellR * Math.sqrt(3) * 1.12;
    const maxDist = Math.max(spacing, rings * spacing);
    const list: HexMirrorDef[] = [];

    for (let q = -rings; q <= rings; q++) {
      for (let r = -rings; r <= rings; r++) {
        if (Math.abs(q + r) > rings) continue;
        const cx = 50 + spacing * (q + r * 0.5);
        const cy = 50 + spacing * (r * Math.sqrt(3) * 0.5);
        list.push({
          cx,
          cy,
          u: (cx - 50) / maxDist,
          v: (cy - 50) / maxDist,
        });
      }
    }

    return {
      mirrors: list,
      hexPoints: buildHexPoints(cellR, -30),
      chamferStroke: rings === 1 ? 2.2 : rings === 2 ? 1.5 : 1.0,
    };
  }, [rings]);

  const polyRefs = useRef<Array<SVGPolygonElement | null>>([]);
  const energyRef = useRef<Array<{ size: number; light: number }>>([]);

  if (energyRef.current.length !== mirrors.length) {
    energyRef.current = mirrors.map(() => ({ size: 0.2, light: 0.2 }));
  }

  const svgRef = useStateformClock(
    ({ dt, sample }) => {
      const energies = energyRef.current;
      const maxSc = clamp(0.84 * weight, 0.58, 0.92);
      const minSc = 0.28;
      // A longer trail connects successive positions of a moving focus.
      // Discrete beats need a clean release before the next group opens.
      const release =
        state === "searching" || state === "streaming"
          ? 0.46
          : state === "executing" || state === "coding"
            ? 1.12
            : 0.65;

      for (let i = 0; i < mirrors.length; i++) {
        const m = mirrors[i];
        const raw = sample(m.u, m.v).e;
        const crisp = smoothstep(0.05, 0.93, raw);
        // Mirrors open promptly and keep a faint optical afterglow.
        const mirror = energies[i];
        mirror.size = damp(mirror.size, crisp, damping * 1.25, dt);
        const response = crisp > mirror.light ? 1.45 : release;
        mirror.light = damp(mirror.light, crisp, damping * response, dt);

        const el = polyRefs.current[i];
        if (el) {
          const sc = minSc + (maxSc - minSc) * mirror.size;
          const op = 0.17 + 0.83 * mirror.light;
          el.setAttribute(
            "transform",
            `translate(${m.cx.toFixed(2)} ${m.cy.toFixed(2)}) scale(${sc.toFixed(3)})`,
          );
          el.setAttribute("opacity", op.toFixed(3));
        }
      }
    },
    { state, speed, damping, paused, weight, contrast, intensity, cellStep: 0.85 / rings },
  );

  const dim = typeof size === "number" ? `${size}px` : size;

  return (
    <svg
      ref={svgRef}
      viewBox="0 0 100 100"
      width={dim}
      height={dim}
      role="status"
      aria-label={ariaLabel ?? `AI state: ${state}`}
      className={className}
      style={{ display: "block", overflow: "visible", color, ...style }}
    >
      {/* Etched mirror housing outline */}
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth={rings === 3 ? 0.45 : 0.65}
        strokeOpacity={0.075}
        strokeLinejoin="round"
      >
        {mirrors.map((m, idx) => (
          <polygon
            key={`hbg-${rings}-${idx}`}
            points={hexPoints}
            transform={`translate(${m.cx.toFixed(2)} ${m.cy.toFixed(2)}) scale(0.92)`}
          />
        ))}
      </g>

      {/* Active optical mirror cells */}
      <g>
        {mirrors.map((m, idx) => (
          <polygon
            key={`hfg-${rings}-${idx}`}
            ref={(el) => {
              polyRefs.current[idx] = el;
            }}
            fill="currentColor"
            stroke="currentColor"
            strokeWidth={chamferStroke}
            strokeLinejoin="round"
            points={hexPoints}
            transform={`translate(${m.cx.toFixed(2)} ${m.cy.toFixed(2)}) scale(0.24)`}
            opacity="0.2"
          />
        ))}
      </g>
    </svg>
  );
}
