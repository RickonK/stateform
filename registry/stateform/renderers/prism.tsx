"use client";

import { useMemo, useRef } from "react";
import { alignment, handoff } from "../engine/fields";
import { clamp, damp, dampAngle, smoothstep } from "../engine/math";
import type { StateformRendererProps } from "../engine/types";
import { useStateformClock } from "../engine/use-clock";

interface PrismFacetDef {
  cx: number;
  cy: number;
  u: number;
  v: number;
  pol: number;
  points: string;
}

interface PrismFacetState {
  e: number;
  light: number;
  rot: number;
}

function buildHexTriangles(subdivisions: number): PrismFacetDef[] {
  const L = 42;
  const rotPt = (x: number, y: number, deg: number): [number, number] => {
    const a = (deg * Math.PI) / 180;
    const c = Math.cos(a);
    const s = Math.sin(a);
    return [x * c - y * s, x * s + y * c];
  };

  // Basis vectors for 60° sector
  const e1: [number, number] = [L / subdivisions, 0];
  const e2: [number, number] = [(L / subdivisions) * 0.5, (L / subdivisions) * Math.sqrt(3) * 0.5];
  const pt = (i: number, j: number): [number, number] => [
    i * e1[0] + j * e2[0],
    i * e1[1] + j * e2[1],
  ];

  // Generate all sub-triangles inside Sector 0 (i >= 0, j >= 0, i + j < subdivisions)
  const sectorTris: Array<{ verts: [number, number][]; pol: number }> = [];
  for (let i = 0; i < subdivisions; i++) {
    for (let j = 0; j < subdivisions - i; j++) {
      // Upright triangle
      sectorTris.push({
        verts: [pt(i, j), pt(i + 1, j), pt(i, j + 1)],
        pol: 1,
      });
      // Inverted triangle
      if (i + j < subdivisions - 1) {
        sectorTris.push({
          verts: [pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1)],
          pol: -1,
        });
      }
    }
  }

  const facets: PrismFacetDef[] = [];
  for (let sector = 0; sector < 6; sector++) {
    const deg = sector * 60 - 90;
    for (const tri of sectorTris) {
      const world = tri.verts.map(([x, y]) => {
        const [rx, ry] = rotPt(x, y, deg);
        return [50 + rx, 50 + ry] as [number, number];
      });
      const cx = (world[0][0] + world[1][0] + world[2][0]) / 3;
      const cy = (world[0][1] + world[1][1] + world[2][1]) / 3;
      const points = world
        .map(([x, y]) => `${(x - cx).toFixed(2)},${(y - cy).toFixed(2)}`)
        .join(" ");
      facets.push({
        cx,
        cy,
        u: (cx - 50) / L,
        v: (cy - 50) / L,
        pol: tri.pol,
        points,
      });
    }
  }

  return facets;
}

export function StateformPrism({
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
  const sub = clamp(Math.round(density), 1, 3);
  const facets = useMemo(() => buildHexTriangles(sub), [sub]);

  const polyRefs = useRef<Array<SVGPolygonElement | null>>([]);
  const stateRef = useRef<PrismFacetState[]>([]);

  if (stateRef.current.length !== facets.length) {
    stateRef.current = facets.map(() => ({ e: 0.18, light: 0.18, rot: 0 }));
  }

  const svgRef = useStateformClock(
    ({ t, dt, sample }) => {
      const buf = stateRef.current;
      const maxSc = clamp(0.8 * weight, 0.54, 0.88);
      const minSc = 0.26;

      for (let i = 0; i < facets.length; i++) {
        const def = facets[i];
        const cur = buf[i];
        let rawE = sample(def.u, def.v).e;

        // Let opposing faces seat together as verification locks.
        if (state === "memory") {
          rawE = clamp(rawE + def.pol * 0.12 * Math.sin(t * 1.5), 0, 1);
        } else if (state === "tool-calling") {
          rawE = clamp(rawE + def.pol * 0.08 * handoff(t), 0, 1);
        }

        const crispE = smoothstep(0.06, 0.92, rawE);
        let tgtRot = 0;
        if (state === "thinking") {
          tgtRot = def.pol * (1 - crispE) * 14;
        } else if (state === "delegating") {
          tgtRot = def.pol * (1 - crispE) * 12;
        } else if (state === "verifying") {
          tgtRot = def.pol * 12 * (1 - alignment(t)) * (1 - crispE);
        } else if (state === "planning" || state === "executing") {
          tgtRot = def.pol * 10 * (1 - crispE);
        }

        // The reflection passes over a face before it finishes unfolding.
        cur.light = damp(cur.light, crispE, damping * (def.pol > 0 ? 1.85 : 1.2), dt);
        cur.e = damp(cur.e, Math.sqrt(crispE), damping * 0.85, dt);
        cur.rot = dampAngle(cur.rot, tgtRot, damping, dt);

        const el = polyRefs.current[i];
        if (el) {
          const sc = minSc + (maxSc - minSc) * cur.e;
          const op = 0.12 + 0.88 * cur.light;
          el.setAttribute(
            "transform",
            `translate(${def.cx.toFixed(2)} ${def.cy.toFixed(2)}) rotate(${cur.rot.toFixed(2)}) scale(${sc.toFixed(3)})`,
          );
          el.setAttribute("opacity", op.toFixed(3));
        }
      }
    },
    { state, speed, damping, paused, weight, contrast, intensity, cellStep: 0.72 / sub },
  );

  const dim = typeof size === "number" ? `${size}px` : size;
  const chamferWidth = sub === 1 ? 2.4 : sub === 2 ? 1.65 : 1.1;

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
      {/* Subtle etched crystal chamber scaffold */}
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth={sub === 3 ? 0.45 : 0.65}
        strokeOpacity={0.08}
        strokeLinejoin="round"
      >
        {facets.map((def, idx) => (
          <polygon
            key={`bg-${sub}-${idx}`}
            points={def.points}
            transform={`translate(${def.cx.toFixed(2)} ${def.cy.toFixed(2)}) scale(0.91)`}
          />
        ))}
      </g>

      {/* Active micro-chamfered crystal facets */}
      <g>
        {facets.map((def, idx) => (
          <polygon
            key={`fg-${sub}-${idx}`}
            ref={(el) => {
              polyRefs.current[idx] = el;
            }}
            fill="currentColor"
            stroke="currentColor"
            strokeWidth={chamferWidth}
            strokeLinejoin="round"
            points={def.points}
            transform={`translate(${def.cx.toFixed(2)} ${def.cy.toFixed(2)}) scale(0.2)`}
            opacity="0.18"
          />
        ))}
      </g>
    </svg>
  );
}
