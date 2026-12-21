"use client";

import { createRef, useId, useMemo, useRef } from "react";
import {
  alignment,
  compression,
  executionBeat,
  handoff,
  STATEFORM_METADATA,
} from "../engine/fields";
import { clamp, damp, dampAngle, smoothstep } from "../engine/math";
import { useRotation } from "../engine/rotation";
import type { StateformRendererProps } from "../engine/types";
import { useStateformClock } from "../engine/use-clock";

/**
 * Projects a horizontal 2D Lamé superellipse |x|^n + |y|^n = 1
 * rotated in-plane by `angleRad` into a 2.5D isometric plane.
 */
function buildPlatePath(
  radius: number,
  n: number,
  angleRad: number,
  tiltY: number,
  steps = 40,
): string {
  const safeN = clamp(n, 1.15, 5.8);
  const exp = 2 / safeN;
  // Partially normalize diagonal reach so crisp squares stay visually balanced
  // with circular discs and never clip the 100×100 viewport while rotating.
  const norm = Math.max(0.92, Math.pow(2, 0.34 * (1 - 2 / safeN)));
  const r = radius / norm;
  const cosA = Math.cos(angleRad);
  const sinA = Math.sin(angleRad);

  let d = "";
  for (let i = 0; i < steps; i++) {
    const theta = (i / steps) * Math.PI * 2;
    const ct = Math.cos(theta);
    const st = Math.sin(theta);
    const lx = Math.sign(ct) * Math.pow(Math.abs(ct), exp);
    const ly = Math.sign(st) * Math.pow(Math.abs(st), exp);

    const rx = lx * cosA - ly * sinA;
    const ry = lx * sinA + ly * cosA;

    const px = r * rx;
    const py = r * ry * tiltY;
    d += i === 0 ? `M${px.toFixed(2)} ${py.toFixed(2)}` : `L${px.toFixed(2)} ${py.toFixed(2)}`;
  }
  return `${d}Z`;
}

/**
 * Floating 2.5D architectural strata — stacked translucent Lamé wafers
 * hovering along a quiet vertical datum spine.
 *
 * Each layer rises, compresses, shears, rotates in its horizontal plane,
 * and morphs continuously between circular disc and crisp architectural
 * square while maintaining strict bottom-to-top painter order.
 */
export function StateformStrata({
  state,
  size = 32,
  speed = 1,
  damping = 11,
  weight = 1,
  density = 4,
  contrast = 1,
  intensity = 1,
  paused = false,
  color,
  className,
  style,
  ariaLabel,
}: StateformRendererProps) {
  const count = clamp(Math.round(density), 3, 5);
  const gradId = useId();
  const spineRef = useRef<SVGLineElement>(null);
  const rotate = useRotation(state, damping, 0.42);

  const w = clamp(weight, 0.6, 1.35);
  const small = typeof size === "number" && size <= 32;
  const tiltY = 0.46;
  const baseHalfSpan = count === 3 ? 21.5 : count === 4 ? 23.5 : 24.8;
  const thickness = (count === 5 ? 2.2 : 2.8) * (0.76 + 0.24 * w);

  // Ordered bottom-to-top (k = 0 is bottom, drawn first in painter's order).
  const layers = useMemo(
    () =>
      Array.from({ length: count }, (_, k) => {
        const s = (2 * k) / (count - 1) - 1; // -1 bottom -> +1 top
        const v = -0.76 * s; // +0.76 bottom -> -0.76 top
        const baseY = 50 - s * baseHalfSpan;
        return {
          index: k,
          s,
          v,
          baseY,
          group: createRef<SVGGElement>(),
          top: createRef<SVGPathElement>(),
          under: createRef<SVGPathElement>(),
          radius: 26,
          y: baseY,
          dx: 0,
          n: 3.0,
          twist: 0,
          light: 0.45,
        };
      }),
    [count, baseHalfSpan],
  );

  const initialPath = useMemo(() => buildPlatePath(26, 3.0, Math.PI / 4, tiltY), []);

  const svgRef = useStateformClock(
    (tick) => {
      const { t, dt, sample } = tick;
      const spin = rotate(tick);
      const amp = 0.35 + 0.65 * clamp(intensity, 0, 1);
      const meta = STATEFORM_METADATA[state];

      const squeeze = state === "compacting" ? compression(t) * amp : 0;
      const transfer = state === "tool-calling" ? handoff(t) * amp : 0;
      const beat = state === "executing" ? executionBeat(t) * amp : 0;
      const lock = state === "verifying" ? alignment(t) : 0;
      const resolving = meta.domain === "outcome" || state === "approval";

      // Stack vertical spread compresses tightly on compacting/error/cancelled,
      // and opens gracefully on success/approval/idle.
      const centerE = sample(0, 0).e;
      const spreadScale =
        state === "compacting"
          ? 1 - 0.54 * squeeze
          : state === "error"
            ? 0.62 + 0.38 * clamp((centerE - 0.14) / 0.5, 0, 1)
            : state === "cancelled"
              ? 0.62 + 0.28 * centerE
              : state === "paused"
                ? 0.88
                : 0.86 + 0.18 * centerE;

      const minR = (count === 5 ? 15.5 : 17.0) * (0.9 + 0.1 * w);
      const maxR = (count === 5 ? 29.5 : 32.0) * (0.92 + 0.08 * w);
      const baseStroke = (small ? 2.45 : 1.85) * (count === 5 ? 0.88 : 1) * w;

      const release =
        state === "searching" || state === "streaming" || state === "reading"
          ? 0.54
          : state === "executing" || state === "coding"
            ? 1.2
            : 0.78;

      let topMostY = 50;
      let bottomMostY = 50;

      for (let k = 0; k < count; k++) {
        const layer = layers[k];
        const { s, v } = layer;
        const c = sample(0, v);
        const l = sample(-0.72, v);
        const r = sample(0.72, v);

        const rawE = 0.52 * c.e + 0.24 * l.e + 0.24 * r.e;
        const crisp = smoothstep(0.05, 0.94, rawE);
        const moment = r.e - l.e; // Horizontal field gradient across the wafer
        const parity = k % 2 === 0 ? 1 : -1;

        // Target radius breathes generously across energy and parity beats.
        let targetR =
          state === "paused"
            ? 24.5
            : minR + (maxR - minR) * (resolving ? 0.12 + 0.88 * crisp : crisp);

        if (state === "executing") {
          targetR = clamp(22.5 + 7.2 * parity * beat + 2.5 * crisp, minR, maxR);
        } else if (state === "compacting") {
          targetR = clamp(targetR * (1 - 0.16 * squeeze) + 2.0 * squeeze, minR, maxR);
        } else if (state === "verifying") {
          const stagger = (1 - lock) * parity * 3.8 * amp;
          targetR = clamp(23.5 + 5.5 * lock + stagger, minR, maxR);
        }

        // Vertical elevation keeps strict bottom-to-top ordering while riding
        // local energy lifts and stack compression.
        const lift =
          state === "paused"
            ? 0
            : (crisp - 0.5) * (state === "reading" || state === "uploading" ? -6.2 : -4.4) * amp;
        const askLift = state === "asking" ? -3.6 * Math.max(0, s) * crisp * amp : 0;
        const targetY = 50 - s * baseHalfSpan * spreadScale + lift + askLift;

        // Horizontal shear tracks directional flow, orbital precession, and beats.
        let targetDx = moment * 11.5 * amp;
        if (state === "tool-calling") {
          // Middle wafers bow slightly ahead of outer wafers during transfer.
          targetDx = 9.6 * transfer * (1 - 0.28 * Math.abs(s)) + moment * 2.5 * amp;
        } else if (state === "executing") {
          targetDx = 6.2 * parity * beat;
        } else if (state === "verifying") {
          targetDx = (1 - lock) * parity * 4.8 * amp + moment * 2.4 * (1 - lock);
        } else if (state === "streaming") {
          targetDx = moment * 13.5 * amp;
        } else if (state === "asking") {
          targetDx = 4.5 * Math.max(0, s + 0.2) * crisp * amp;
        } else if (state === "paused" || state === "compacting" || resolving) {
          targetDx = 0;
        }
        targetDx = clamp(targetDx, -10.5, 10.5);

        // Morph plate geometry continuously between circle (n = 2) and crisp
        // architectural square (n ~ 5.4) from field curvature rx + state metric.
        const rxN = 2 + Math.pow(clamp((0.5 - c.rx) / 0.36, 0, 1), 1.25) * 3.5;
        const targetN =
          state === "memory"
            ? 1.35 + 1.4 * crisp
            : clamp(0.65 * rxN + 0.35 * meta.metricN, 1.25, 5.6);

        // Gentle in-plane twist gives 3D rotational depth to square/squircle slabs.
        let targetTwist = (c.rot * Math.PI) / 180 * 0.45;
        if (state === "thinking") {
          targetTwist = spin + s * 0.42 * amp;
        } else if (state === "searching") {
          targetTwist = spin + s * 0.16 * amp;
        } else if (state === "verifying") {
          targetTwist = (1 - lock) * parity * 0.36 * amp;
        } else if (state === "memory" || state === "delegating") {
          targetTwist = spin + s * 0.24 * amp;
        } else if (state === "paused") {
          targetTwist = 0;
        }

        // Material physics: light leads mass, gravity pulls falling wafers faster.
        const sizeRate = state === "executing" || state === "coding" ? 1.32 : 1.0;
        const yRate = targetY > layer.y ? 1.34 : 0.94;
        const lightRate = crisp > layer.light ? 1.55 : release;
        const targetLight =
          state === "paused"
            ? 0.42 + 0.08 * (k / (count - 1))
            : state === "cancelled"
              ? 0.18 + 0.32 * crisp
              : crisp;

        layer.radius = damp(layer.radius, targetR, damping * sizeRate, dt);
        layer.y = damp(layer.y, targetY, damping * yRate, dt);
        layer.dx = damp(layer.dx, targetDx, damping * 1.12, dt);
        layer.n = damp(layer.n, targetN, damping * 1.2, dt);
        layer.twist =
          (dampAngle(
            (layer.twist * 180) / Math.PI,
            (targetTwist * 180) / Math.PI,
            damping * 0.95,
            dt,
          ) *
            Math.PI) /
          180;
        layer.light = damp(layer.light, targetLight, damping * lightRate, dt);

        if (k === 0) bottomMostY = layer.y;
        if (k === count - 1) topMostY = layer.y;

        const g = layer.group.current;
        const topEl = layer.top.current;
        const underEl = layer.under.current;
        if (!g || !topEl || !underEl) continue;

        const d = buildPlatePath(layer.radius, layer.n, Math.PI / 4 + layer.twist, tiltY);
        const cx = 50 + layer.dx;
        const cy = layer.y;

        // Depth progression subtly brightens upper strata so stacked sheets stay distinct.
        const depthBias = 0.84 + 0.16 * (k / (count - 1));
        const lit = clamp(layer.light * depthBias, 0, 1);
        const rimLit = Math.pow(lit, 0.82);

        const topFillOp = (small ? 0.1 : 0.06) + (small ? 0.36 : 0.36) * lit;
        const topStrokeOp = (small ? 0.24 : 0.18) + (small ? 0.76 : 0.82) * rimLit;
        const underFillOp = 0.04 + 0.16 * lit;
        const underStrokeOp = 0.07 + 0.22 * lit;
        const sw = baseStroke * (0.82 + 0.36 * rimLit);

        g.setAttribute("transform", `translate(${cx.toFixed(2)} ${cy.toFixed(2)})`);
        topEl.setAttribute("d", d);
        topEl.setAttribute("fill-opacity", topFillOp.toFixed(3));
        topEl.setAttribute("stroke-opacity", topStrokeOp.toFixed(3));
        topEl.setAttribute("stroke-width", sw.toFixed(2));

        underEl.setAttribute("d", d);
        underEl.setAttribute("fill-opacity", underFillOp.toFixed(3));
        underEl.setAttribute("stroke-opacity", underStrokeOp.toFixed(3));
        underEl.setAttribute("stroke-width", (sw * 0.78).toFixed(2));
      }

      if (spineRef.current) {
        spineRef.current.setAttribute("y1", (topMostY - 3).toFixed(2));
        spineRef.current.setAttribute("y2", (bottomMostY + thickness + 3).toFixed(2));
      }
    },
    { state, speed, damping, paused, weight: w, contrast, intensity, cellStep: 1.52 / count },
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
      <defs>
        <linearGradient id={gradId} x1="-32" y1="-16" x2="32" y2="16" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="currentColor" stopOpacity="1" />
          <stop offset="100%" stopColor="currentColor" stopOpacity="0.48" />
        </linearGradient>
      </defs>

      {/* Quiet vertical datum spine anchoring stack elevation and compression */}
      <line
        ref={spineRef}
        x1="50"
        y1="20"
        x2="50"
        y2="82"
        stroke="currentColor"
        strokeWidth={small ? 1.1 : 0.75}
        strokeOpacity={0.09}
        strokeLinecap="round"
      />

      {/* Painter-ordered floating wafers (bottom to top) */}
      {layers.map((layer) => (
        <g
          key={`strata-${count}-${layer.index}`}
          ref={layer.group}
          transform={`translate(50 ${layer.baseY.toFixed(2)})`}
        >
          <path
            ref={layer.under}
            transform={`translate(0 ${thickness.toFixed(2)})`}
            d={initialPath}
            fill="currentColor"
            fillOpacity={0.1}
            stroke="currentColor"
            strokeWidth={1.4}
            strokeOpacity={0.26}
            strokeLinejoin="round"
          />
          <path
            ref={layer.top}
            d={initialPath}
            fill={`url(#${gradId})`}
            fillOpacity={0.22}
            stroke="currentColor"
            strokeWidth={1.85}
            strokeOpacity={0.62}
            strokeLinejoin="round"
          />
        </g>
      ))}
    </svg>
  );
}
