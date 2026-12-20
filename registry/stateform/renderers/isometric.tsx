"use client";

import { useMemo, useRef } from "react";
import { clamp, damp, smoothstep } from "../engine/math";
import type { StateformRendererProps } from "../engine/types";
import { useStateformClock } from "../engine/use-clock";

interface IsoPillarDef {
  u: number;
  v: number;
  bx: number;
  by: number;
}

/**
 * Pure SVG 2.5D Isometric architectural pillar matrix.
 * Zero WebGL/Three.js — sorted strictly back-to-front with Painter's algorithm
 * and shaded in three pure monochrome opacity tones derived from currentColor.
 */
export function StateformIsometric({
  state,
  size = 48,
  speed = 1,
  damping = 11,
  weight = 1,
  density = 3,
  contrast = 1,
  intensity = 1,
  paused = false,
  color,
  className,
  style,
  ariaLabel,
}: StateformRendererProps) {
  const n = clamp(Math.round(density), 3, 5);

  const { pillars, halfW, halfH, maxLift } = useMemo(() => {
    const stepX = n === 3 ? 13.0 : n === 4 ? 9.8 : 7.8;
    const stepY = stepX * 0.575;
    const hw = stepX * 0.85;
    const hh = stepY * 0.85;
    const baseYCenter = 66;
    const list: Array<{ r: number; c: number }> = [];

    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        list.push({ r, c });
      }
    }
    // Painter's algorithm: back-to-front by (r + c)
    list.sort((a, b) => a.r + a.c - (b.r + b.c));

    const half = (n - 1) / 2;
    const defs: IsoPillarDef[] = list.map(({ r, c }) => {
      const dr = r - half;
      const dc = c - half;
      return {
        u: half > 0 ? dc / half : 0,
        v: half > 0 ? dr / half : 0,
        bx: 50 + (dc - dr) * stepX,
        by: baseYCenter + (dc + dr) * stepY,
      };
    });

    return {
      pillars: defs,
      halfW: hw,
      halfH: hh,
      maxLift: n === 3 ? 31 : n === 4 ? 27 : 24,
    };
  }, [n]);

  const topRefs = useRef<Array<SVGPolygonElement | null>>([]);
  const leftRefs = useRef<Array<SVGPolygonElement | null>>([]);
  const rightRefs = useRef<Array<SVGPolygonElement | null>>([]);
  const heightsRef = useRef<number[]>([]);

  if (heightsRef.current.length !== pillars.length) {
    heightsRef.current = pillars.map(() => 6);
  }

  const svgRef = useStateformClock(
    ({ dt, sample }) => {
      const heights = heightsRef.current;
      const minH = 3.5;
      const scaledLift = maxLift * clamp(weight, 0.7, 1.25);

      for (let i = 0; i < pillars.length; i++) {
        const p = pillars[i];
        // A file travels down the screen and a token moves to the right,
        // independent of the two diagonal axes of the projected floor.
        const directional =
          state === "reading" ||
          state === "uploading" ||
          state === "streaming" ||
          state === "tool-calling" ||
          state === "searching";
        const u = directional ? (p.u - p.v) * 0.5 : p.u * 0.84;
        const v = directional ? (p.u + p.v) * 0.5 : p.v * 0.84;
        const raw = sample(u, v).e;
        const crisp = smoothstep(0.05, 0.94, raw);
        const tgtH = minH + crisp * scaledLift;
        // Gravity makes a falling column land earlier than the next lift.
        const response = tgtH < heights[i] ? 1.38 : state === "executing" ? 1.32 : 0.88;
        heights[i] = damp(heights[i], tgtH, damping * response, dt);

        const h = heights[i];
        const x = p.bx;
        const yBase = p.by;
        const yTop = yBase - h;
        const norm = clamp((h - minH) / Math.max(1, scaledLift), 0, 1);

        const topEl = topRefs.current[i];
        const leftEl = leftRefs.current[i];
        const rightEl = rightRefs.current[i];

        if (topEl && leftEl && rightEl) {
          topEl.setAttribute(
            "points",
            `${x.toFixed(1)},${(yTop - halfH).toFixed(1)} ${(x + halfW).toFixed(1)},${yTop.toFixed(1)} ${x.toFixed(1)},${(yTop + halfH).toFixed(1)} ${(x - halfW).toFixed(1)},${yTop.toFixed(1)}`,
          );
          leftEl.setAttribute(
            "points",
            `${(x - halfW).toFixed(1)},${yTop.toFixed(1)} ${x.toFixed(1)},${(yTop + halfH).toFixed(1)} ${x.toFixed(1)},${(yBase + halfH).toFixed(1)} ${(x - halfW).toFixed(1)},${yBase.toFixed(1)}`,
          );
          rightEl.setAttribute(
            "points",
            `${x.toFixed(1)},${(yTop + halfH).toFixed(1)} ${(x + halfW).toFixed(1)},${yTop.toFixed(1)} ${(x + halfW).toFixed(1)},${yBase.toFixed(1)} ${x.toFixed(1)},${(yBase + halfH).toFixed(1)}`,
          );

          topEl.setAttribute("fill-opacity", (0.3 + 0.68 * norm).toFixed(3));
          leftEl.setAttribute("fill-opacity", (0.18 + 0.36 * norm).toFixed(3));
          rightEl.setAttribute("fill-opacity", (0.1 + 0.18 * norm).toFixed(3));
        }
      }
    },
    { state, speed, damping, paused, weight, contrast, intensity, cellStep: 2 / (n - 1) },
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
      {pillars.map((_, idx) => (
        <g key={`iso-${n}-${idx}`}>
          <polygon
            ref={(el) => {
              leftRefs.current[idx] = el;
            }}
            fill="currentColor"
            fillOpacity={0.35}
            stroke="currentColor"
            strokeOpacity={0.08}
            strokeWidth={0.45}
            strokeLinejoin="round"
          />
          <polygon
            ref={(el) => {
              rightRefs.current[idx] = el;
            }}
            fill="currentColor"
            fillOpacity={0.18}
            stroke="currentColor"
            strokeOpacity={0.08}
            strokeWidth={0.45}
            strokeLinejoin="round"
          />
          <polygon
            ref={(el) => {
              topRefs.current[idx] = el;
            }}
            fill="currentColor"
            fillOpacity={0.85}
            stroke="currentColor"
            strokeOpacity={0.14}
            strokeWidth={0.45}
            strokeLinejoin="round"
          />
        </g>
      ))}
    </svg>
  );
}
