"use client";

import { useMemo, useRef } from "react";
import { clamp, damp, dampAngle } from "../engine/math";
import type { StateformRendererProps } from "../engine/types";
import { useStateformClock } from "../engine/use-clock";

interface LatticeCell {
  u: number;
  v: number;
  cx: number;
  cy: number;
  size: number;
  rx: number;
  rot: number;
  op: number;
}

export function StateformLattice({
  state,
  size = 48,
  speed = 1,
  damping = 11,
  weight = 1,
  density = 5,
  contrast = 1,
  intensity = 1,
  paused = false,
  color,
  className,
  style,
  ariaLabel,
}: StateformRendererProps) {
  const n = clamp(Math.round(density), 3, 9);
  const span = 72;
  const halfSpan = span / 2;
  const stepPx = n > 1 ? span / (n - 1) : span;
  const cellStep = n > 1 ? 2 / (n - 1) : 2;

  const coords = useMemo(() => {
    const arr: Array<{ u: number; v: number; cx: number; cy: number }> = [];
    for (let row = 0; row < n; row++) {
      for (let col = 0; col < n; col++) {
        const u = n > 1 ? (col / (n - 1)) * 2 - 1 : 0;
        const v = n > 1 ? (row / (n - 1)) * 2 - 1 : 0;
        arr.push({
          u,
          v,
          cx: 50 + u * halfSpan,
          cy: 50 + v * halfSpan,
        });
      }
    }
    return arr;
  }, [n, halfSpan]);

  const rectRefs = useRef<Array<SVGRectElement | null>>([]);
  const cellsRef = useRef<LatticeCell[]>([]);

  // Reset internal physics buffer cleanly whenever grid density changes
  if (cellsRef.current.length !== coords.length) {
    const baseMin = Math.max(1.2, stepPx * 0.16);
    cellsRef.current = coords.map((c) => ({
      ...c,
      size: baseMin,
      rx: 0.5,
      rot: 0,
      op: 0.18,
    }));
  }

  const svgRef = useStateformClock(
    ({ dt, sample }) => {
      const maxCell = Math.min(20, stepPx * Math.min(0.9, 0.76 * weight));
      const minCell = Math.max(1.25, maxCell * 0.24);
      const cells = cellsRef.current;

      for (let i = 0; i < cells.length; i++) {
        const cell = cells[i];
        const f = sample(cell.u, cell.v);

        // Lock the corners before the tile reaches its full footprint.
        const response = state === "coding" || state === "executing" ? 1.38 : 1;
        cell.size = damp(cell.size, minCell + (maxCell - minCell) * f.e, damping * response, dt);
        cell.rx = damp(cell.rx, f.rx, damping * 1.5, dt);
        cell.rot = dampAngle(cell.rot, f.rot, damping * 1.25, dt);
        // Light leads the mass of each cell. Dark cells keep a fine dot.
        cell.op = damp(cell.op, 0.2 + 0.8 * f.e, damping * 1.5, dt);

        const r = rectRefs.current[i];
        if (r) {
          // A rotated square needs more space than a circle at the same size.
          const angle = (cell.rot * Math.PI) / 180;
          const extent = Math.abs(Math.sin(angle)) + Math.abs(Math.cos(angle));
          const footprint = 1 + (1 - 2 * cell.rx) * (extent - 1);
          const s = Math.min(cell.size, (0.92 * stepPx) / footprint);
          // Transform one centered unit square instead of rewriting four
          // layout attributes every frame.
          r.setAttribute(
            "transform",
            `translate(${cell.cx.toFixed(2)} ${cell.cy.toFixed(2)}) rotate(${cell.rot.toFixed(2)}) scale(${(s / 2).toFixed(3)})`,
          );
          r.setAttribute("rx", (2 * cell.rx).toFixed(3));
          r.setAttribute("opacity", cell.op.toFixed(3));
        }
      }
    },
    { state, speed, damping, paused, weight, contrast, intensity, cellStep },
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
      {coords.map((c, idx) => (
        <rect
          key={`${n}-${idx}`}
          ref={(el) => {
            rectRefs.current[idx] = el;
          }}
          transform={`translate(${c.cx.toFixed(2)} ${c.cy.toFixed(2)})`}
          fill="currentColor"
          x="-1"
          y="-1"
          width="2"
          height="2"
          rx="1"
          opacity="0.18"
        />
      ))}
    </svg>
  );
}
