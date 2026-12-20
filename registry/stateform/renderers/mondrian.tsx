"use client";

import { useMemo, useRef } from "react";
import { STATEFORM_METADATA } from "../engine/fields";
import { clamp, damp, smoothstep } from "../engine/math";
import type { StateformRendererProps } from "../engine/types";
import { useStateformClock } from "../engine/use-clock";

/**
 * Area-conserving architectural subdivision grid (Mondrian).
 * Outer boundary stays a strict invariant square while internal
 * proportions breathe dynamically from marginal field energy.
 */
export function StateformMondrian({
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
  const k = clamp(Math.round(density), 3, 4);

  const sampleCoords = useMemo(() => {
    const arr: number[] = [];
    for (let i = 0; i < k; i++) {
      arr.push(((i + 0.5) / k) * 2 - 1);
    }
    return arr;
  }, [k]);

  const rectRefs = useRef<Array<SVGRectElement | null>>([]);
  const colSharesRef = useRef<number[]>([]);
  const rowSharesRef = useRef<number[]>([]);
  const gapScale = useRef(1);
  const cellOpRef = useRef<number[]>([]);

  if (colSharesRef.current.length !== k) {
    colSharesRef.current = Array.from({ length: k }, () => 1 / k);
    rowSharesRef.current = Array.from({ length: k }, () => 1 / k);
    cellOpRef.current = Array.from({ length: k * k }, () => 0.35);
  }

  const svgRef = useStateformClock(
    ({ dt, sample }) => {
      const rawC = new Array<number>(k).fill(0);
      const rawR = new Array<number>(k).fill(0);
      const energies = new Array<number>(k * k).fill(0);

      for (let r = 0; r < k; r++) {
        for (let c = 0; c < k; c++) {
          const e = sample(sampleCoords[c], sampleCoords[r]).e;
          energies[r * k + c] = e;
          rawC[c] += e;
          rawR[r] += e;
        }
      }

      // A keystroke changes the active row, not the width of the whole page.
      const fixedColumns = state === "reading" || state === "coding" || state === "planning";
      const fixedRows = state === "streaming" || state === "tool-calling";
      const minShare = k === 3 ? 0.14 : 0.11;
      const toShares = (arr: number[]) => {
        const biased = arr.map((v) => 0.22 + Math.pow(v / k, 1.55) * 1.65);
        const sum = biased.reduce((a, b) => a + b, 0);
        const free = 1 - k * minShare;
        return biased.map((v) => minShare + free * (v / sum));
      };

      const tgtC = toShares(rawC);
      const tgtR = toShares(rawR);
      const colShares = colSharesRef.current;
      const rowShares = rowSharesRef.current;

      for (let i = 0; i < k; i++) {
        colShares[i] = damp(colShares[i], fixedColumns ? 1 / k : tgtC[i], damping, dt);
        rowShares[i] = damp(rowShares[i], fixedRows ? 1 / k : tgtR[i], damping, dt);
      }

      const total = 78;
      const origin = (100 - total) / 2;
      // When every row moves together the proportions cancel out. Let the
      // joints take up that motion without changing the outside dimensions.
      const mean = rawR.reduce((sum, row) => sum + row, 0) / (k * k);
      const resolving = STATEFORM_METADATA[state].domain === "outcome" || state === "approval";
      const targetGap = resolving ? 1 + 1.65 * (0.6 - mean) : 1 + 0.46 * (0.5 - mean);
      gapScale.current = damp(gapScale.current, targetGap, damping, dt);
      const gap = clamp(3.4 / weight, 2.0, 5.2) * (k === 4 ? 0.8 : 1) * gapScale.current;
      const usable = total - gap * (k - 1);

      const xs: number[] = [];
      const ys: number[] = [];
      let accX = origin;
      let accY = origin;
      for (let i = 0; i < k; i++) {
        xs.push(accX);
        ys.push(accY);
        accX += colShares[i] * usable + gap;
        accY += rowShares[i] * usable + gap;
      }

      const ops = cellOpRef.current;

      for (let r = 0; r < k; r++) {
        for (let c = 0; c < k; c++) {
          const idx = r * k + c;
          const crisp = smoothstep(0.06, 0.92, energies[idx]);
          ops[idx] = damp(ops[idx], 0.16 + 0.84 * crisp, damping * 1.4, dt);

          const el = rectRefs.current[idx];
          if (el) {
            el.setAttribute("x", xs[c].toFixed(2));
            el.setAttribute("y", ys[r].toFixed(2));
            el.setAttribute("width", Math.max(2, colShares[c] * usable).toFixed(2));
            el.setAttribute("height", Math.max(2, rowShares[r] * usable).toFixed(2));
            el.setAttribute("opacity", ops[idx].toFixed(3));
          }
        }
      }
    },
    { state, speed, damping, paused, weight, contrast, intensity, cellStep: 2 / k },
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
      {/* Subtle outer architectural frame hairline */}
      <rect
        x="8.5"
        y="8.5"
        width="83"
        height="83"
        rx="4"
        fill="none"
        stroke="currentColor"
        strokeWidth="0.7"
        strokeOpacity="0.1"
      />
      {Array.from({ length: k * k }).map((_, idx) => (
        <rect
          key={`tile-${k}-${idx}`}
          ref={(el) => {
            rectRefs.current[idx] = el;
          }}
          fill="currentColor"
          x="45"
          y="45"
          width="10"
          height="10"
          rx={k === 3 ? 2.6 : 2.0}
          opacity="0.25"
        />
      ))}
    </svg>
  );
}
