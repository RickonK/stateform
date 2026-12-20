"use client";

import { useMemo, useRef } from "react";
import { compression, executionBeat, handoff } from "../engine/fields";
import { clamp, damp, smoothstep } from "../engine/math";
import { useRotation } from "../engine/rotation";
import type { StateformRendererProps } from "../engine/types";
import { useStateformClock } from "../engine/use-clock";

interface Drop {
  x: number;
  y: number;
  power: number;
  energy: number;
}

const cells = 64;
const pitch = 100 / cells;
const stride = cells + 1;
const directions = [1, stride, -1, -stride];

function field(drops: Drop[], x: number, y: number) {
  let sum = 0;
  for (const drop of drops) {
    const dx = x - drop.x;
    const dy = y - drop.y;
    const d2 = dx * dx + dy * dy;
    sum += drop.power / (d2 * d2);
  }
  // The surface is sum((radius / distance)^4) = 1. Taking the reciprocal
  // square root keeps interpolation finite even at a drop's center.
  return 1 - 1 / Math.sqrt(sum);
}

function makeContour() {
  const grid = new Float32Array(stride * stride);
  const visited = new Uint8Array(grid.length);

  return (drops: Drop[]) => {
    visited.fill(0);
    for (let y = 0; y <= cells; y++) {
      for (let x = 0; x <= cells; x++) {
        grid[y * stride + x] = field(drops, x * pitch, y * pitch);
      }
    }

    // Walk the zero contour with the filled side on the right. Every loop,
    // including a hole between merging drops, crosses a rightward grid edge.
    let path = "";
    for (let start = stride; start < grid.length - stride; start++) {
      if (visited[start] || grid[start] <= 0 || grid[start + 1] > 0) continue;
      let inside = start;
      let dir = 0;
      path += "M";
      do {
        if (dir === 0) visited[inside] = 1;
        const outside = inside + directions[dir];
        const t = grid[inside] / (grid[inside] - grid[outside]);
        const x = inside % stride;
        const y = Math.floor(inside / stride);
        const px = x + t * ((outside % stride) - x);
        const py = y + t * (Math.floor(outside / stride) - y);
        path += `${(px * pitch).toFixed(2)} ${(py * pitch).toFixed(2)} `;

        const along = directions[(dir + 1) % 4];
        const a = inside + along;
        const b = outside + along;
        // At a saddle, the field at the cell center decides whether the
        // two diagonal lobes have joined yet.
        const joined =
          grid[b] > 0 &&
          (grid[a] > 0 ||
            field(
              drops,
              ((x + (b % stride)) * pitch) / 2,
              ((y + Math.floor(b / stride)) * pitch) / 2,
            ) > 0);
        if (joined) {
          inside = b;
          dir = (dir + 3) % 4;
        } else if (grid[a] > 0) {
          inside = a;
        } else {
          dir = (dir + 1) % 4;
        }
      } while (inside !== start || dir !== 0);
      path += "Z";
    }
    return path;
  };
}

export function StateformFlux({
  state,
  size = 32,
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
  const count = clamp(Math.round(density), 2, 4);
  const rotate = useRotation(state, damping, 0.96);
  const contour = useMemo(makeContour, []);
  const flow = useRef({ x: 0, y: 0, spread: 0 });
  const path = useRef<SVGPathElement>(null);
  const drops = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        const angle = (i * Math.PI * 2) / count - Math.PI / 2;
        return {
          angle,
          x: 50 + 22 * Math.cos(angle),
          y: 50 + 22 * Math.sin(angle),
          power: 13 ** 4,
          energy: 0.5,
        };
      }),
    [count],
  );
  const initial = useMemo(() => contour(drops), [contour, drops]);
  const mass = (1 + 0.6 * (clamp(weight, 0.6, 1.35) - 1)) * Math.sqrt(3 / count);

  const svgRef = useStateformClock(
    (tick) => {
      const { t, dt, sample } = tick;
      const rotation = rotate(tick);
      // Move the liquid as a whole for directional actions. The separate
      // drop radii still describe local tension and the moment of fusion.
      const m = flow.current;
      const xBias =
        state === "tool-calling"
          ? 12 * handoff(t)
          : state === "searching"
            ? 6 * Math.cos(3.2 * t)
            : 0;
      const yBias =
        state === "searching"
          ? 6 * Math.sin(3.2 * t)
          : state === "asking"
            ? -10 * (sample(0, 0).e - 0.38)
            : 0;
      let spread = 0;
      if (state === "compacting") spread = -16 * compression(t);
      if (state === "executing") spread = 7 * executionBeat(t);
      if (state === "delegating") spread = -9 * Math.cos(4.2 * t);
      if (state === "tool-calling") spread = -10;
      if (state === "idle") spread = -5;
      if (state === "cancelled") spread = -12;
      m.x = damp(m.x, xBias, damping, dt);
      m.y = damp(m.y, yBias, damping, dt);
      m.spread = damp(m.spread, spread, damping, dt);
      let total = 0;
      for (const drop of drops) {
        const x = Math.cos(drop.angle + rotation);
        const y = Math.sin(drop.angle + rotation);
        const outer = tick.sample(0.73 * x, 0.73 * y).e;
        const inner = tick.sample(0.32 * x, 0.32 * y).e;
        drop.energy = damp(drop.energy, 0.76 * outer + 0.24 * inner, (9 * damping) / 11, tick.dt);
        total += drop.energy;
        const radius = (10 + 6 * drop.energy) * mass;
        const reach = 29 + m.spread - 22 * smoothstep(0.25, 0.89, drop.energy);
        // Leave one empty grid cell around the closed contour, including
        // when a wide two-drop cluster is interrupted mid-transfer.
        const room = 48 - radius - Math.hypot(m.x, m.y);
        const distance = clamp(reach, 6, room);
        drop.x = 50 + m.x + x * distance;
        drop.y = 50 + m.y + y * distance;
        drop.power = radius ** 4;
      }
      path.current?.setAttribute("d", contour(drops));
      path.current?.setAttribute("opacity", Math.min(1, 0.36 + (0.84 * total) / count).toFixed(3));
    },
    { state, speed, damping, paused, weight, contrast, intensity, cellStep: 1.08 / count },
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
      fill="currentColor"
      fillRule="evenodd"
    >
      <path ref={path} d={initial} opacity="0.78" />
    </svg>
  );
}
