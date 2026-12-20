"use client";

import { useMemo, useRef } from "react";
import {
  alignment,
  compression,
  executionBeat,
  handoff,
  STATEFORM_METADATA,
} from "../engine/fields";
import { buildSuperellipsePath, clamp, damp, dampAngle } from "../engine/math";
import type { StateformRendererProps } from "../engine/types";
import { useStateformClock } from "../engine/use-clock";

interface ShellState {
  contour?: string;
  a: number;
  b: number;
  cx: number;
  cy: number;
  n: number;
  rot: number;
  sw: number;
  op: number;
}

interface CoreState {
  contour?: string;
  r: number;
  n: number;
  rot: number;
  cx: number;
  cy: number;
  op: number;
}

// The contour changes only when the exponent or aspect ratio changes.
// Reuse it through translations, rotations and uniform expansion.
function placeContour(el: SVGPathElement, shape: ShellState | CoreState, a: number, b: number) {
  const aspect = b / a;
  const key = `${shape.n.toFixed(3)}:${aspect.toFixed(4)}`;
  if (key !== shape.contour) {
    el.setAttribute("d", buildSuperellipsePath(0, 0, 40, 40 * aspect, shape.n));
    shape.contour = key;
  }
  el.setAttribute(
    "transform",
    `translate(${shape.cx.toFixed(2)} ${shape.cy.toFixed(2)}) rotate(${shape.rot.toFixed(2)}) scale(${(a / 40).toFixed(4)})`,
  );
}

/**
 * Unbroken, 100% continuous closed Lamé superellipse shells:
 *   |x / a|^n + |y / b|^n = 1
 * Zero dashes, zero breaks — expresses all 23 AI states through metric
 * exponent n (L1 diamond <-> L2 circle <-> L∞ square), cascading radial
 * wave phase, anisotropy, optical centroid drift, and harmonic rotation.
 */
export function StateformNest({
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
  const shellCount = clamp(Math.round(density), 3, 5);
  const radii = useMemo(() => {
    const out: number[] = [];
    for (let i = 0; i < shellCount; i++) {
      // Even harmonic concentric distribution from 0.40 to 0.96
      out.push(0.4 + (i / (shellCount - 1)) * 0.56);
    }
    return out;
  }, [shellCount]);

  const shellRefs = useRef<Array<SVGPathElement | null>>([]);
  const coreRef = useRef<SVGPathElement | null>(null);
  const shellsStateRef = useRef<ShellState[]>([]);
  const coreStateRef = useRef<CoreState>({
    r: 8.5,
    n: 2.0,
    rot: 0,
    cx: 50,
    cy: 50,
    op: 0.9,
  });

  if (shellsStateRef.current.length !== radii.length) {
    shellsStateRef.current = radii.map((rNorm) => ({
      a: rNorm * 38,
      b: rNorm * 38,
      cx: 50,
      cy: 50,
      n: 2.0,
      rot: 0,
      sw: 2.2,
      op: 0.65,
    }));
  }

  const svgRef = useStateformClock(
    ({ t, dt, sample }) => {
      const meta = STATEFORM_METADATA[state];
      const baseN = meta.metricN;
      const amp = 0.4 + 0.6 * intensity;
      const samples = 16;
      const shells = shellsStateRef.current;
      const count = shells.length;

      // Find a single optical center for the whole assembly. Independent
      // centroids can make adjacent rings cross when a scan passes the core.
      let mass = 0;
      let momentX = 0;
      let momentY = 0;
      const energy = radii.map((radius) => {
        let sum = 0;
        for (let i = 0; i < samples; i++) {
          const theta = (i * 2 * Math.PI) / samples;
          const u = radius * Math.cos(theta);
          const v = radius * Math.sin(theta);
          const e = sample(u, v).e;
          momentX += u * e;
          momentY += v * e;
          sum += e;
        }
        mass += sum;
        return sum / samples;
      });
      const reach = state === "searching" || state === "tool-calling" ? 19 : 12;
      const driftX = clamp((momentX / (mass + 1)) * reach, -7, 7) * amp;
      const driftY = clamp((momentY / (mass + 1)) * reach, -7, 7) * amp;
      const compact = state === "compacting" ? compression(t) * amp : 0;
      const resolving = meta.domain === "outcome" || state === "approval";

      // Share one shape, aspect and axis. A small radial phase lag travels
      // through the gaps while even the densest variant stays nested.
      let stretch = 0;
      let turn = 0;
      if (state === "thinking") {
        stretch = (0.1 + 0.045 * Math.sin(1.9 * t)) * amp;
        turn = 60 * Math.sin(t * 1.22) * amp;
      } else if (state === "searching") {
        stretch = 0.115 * amp;
        turn = (3.2 * t * 180) / Math.PI;
      } else if (state === "verifying") {
        turn = 23 * (1 - alignment(t)) * amp;
      } else if (state === "memory") {
        turn = 12 * Math.sin(t * 1.5) * amp;
      } else if (state === "streaming" || state === "coding" || state === "reading") {
        stretch = 0.105 * amp;
      } else if (state === "tool-calling") {
        stretch = (0.13 - 0.16 * Math.abs(handoff(t))) * amp;
      } else if (state === "executing") {
        stretch = 0.085 * executionBeat(t) * amp;
      }

      const center = sample(0, 0).e;
      const mean = energy.reduce((sum, e) => sum + e, 0) / count;
      const scale = resolving ? 0.69 + 0.38 * mean : 0.81 + 0.22 * mean - 0.19 * compact;
      const baseSW = (count >= 5 ? 1.45 : 1.85) * weight;
      for (let idx = 0; idx < count; idx++) {
        const sh = shells[idx];
        const rNorm = radii[idx];
        const avgE = energy[idx];
        const depth = idx / (count - 1);
        const ripple = state === "thinking" ? 0.8 * Math.sin(1.9 * t - 1.8 * depth) * amp : 0;
        const baseR = rNorm * 40 * scale + (avgE - mean) * 1.45 + ripple;
        const follow = 0.55 + depth * 0.45;
        sh.a = damp(sh.a, baseR * (1 + stretch), damping, dt);
        sh.b = damp(sh.b, baseR * (1 - stretch), damping, dt);
        sh.cx = damp(sh.cx, 50 + driftX * follow, damping, dt);
        sh.cy = damp(sh.cy, 50 + driftY * follow, damping, dt);
        sh.n = damp(sh.n, baseN, damping * 0.75, dt);
        sh.rot = dampAngle(sh.rot, turn, damping * 0.8, dt);

        const tgtSW = baseSW * (1 + avgE * 0.82) * (1 - 0.22 * compact);
        const tgtOp =
          state === "paused" ? 0.45 - idx * 0.07 : 0.18 + 0.82 * clamp(avgE * 1.15, 0, 1);

        sh.sw = damp(sh.sw, tgtSW, damping, dt);
        sh.op = damp(sh.op, tgtOp, damping, dt);

        const el = shellRefs.current[idx];
        if (el) {
          placeContour(el, sh, sh.a, sh.b);
          el.setAttribute("stroke-width", ((40 * sh.sw) / sh.a).toFixed(3));
          el.setAttribute("stroke-opacity", sh.op.toFixed(3));
        }
      }

      // Solid morphing Lamé core
      const core = coreStateRef.current;
      const target = state === "paused" ? 5.8 : 5.4 + center * 4.6;
      const coreLimit = 16 * scale * (1 - Math.abs(stretch)) - 1.9 - baseSW;
      core.r = damp(core.r, Math.min(coreLimit, target * weight), damping, dt);
      core.n = damp(core.n, baseN, damping * 0.75, dt);
      core.rot = dampAngle(core.rot, turn, damping * 0.8, dt);
      core.cx = damp(core.cx, 50 + driftX * 0.4, damping, dt);
      core.cy = damp(core.cy, 50 + driftY * 0.4, damping, dt);
      core.op = damp(core.op, state === "paused" ? 0.55 : 0.42 + 0.58 * center, damping, dt);

      if (coreRef.current) {
        placeContour(coreRef.current, core, core.r, core.r);
        coreRef.current.setAttribute("opacity", core.op.toFixed(3));
      }
    },
    { state, speed, damping, paused, weight, contrast, intensity, cellStep: 1.35 / shellCount },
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
      {radii.map((rNorm, idx) => (
        <path
          key={`shell-${shellCount}-${idx}`}
          ref={(el) => {
            shellRefs.current[idx] = el;
          }}
          fill="none"
          stroke="currentColor"
          strokeLinejoin="round"
          d={buildSuperellipsePath(50, 50, rNorm * 38, rNorm * 38, 2, 0)}
          strokeWidth={2}
          strokeOpacity={0.5}
        />
      ))}
      <path
        ref={coreRef}
        fill="currentColor"
        d={buildSuperellipsePath(50, 50, 8, 8, 2, 0, 48)}
        opacity={0.9}
      />
    </svg>
  );
}
