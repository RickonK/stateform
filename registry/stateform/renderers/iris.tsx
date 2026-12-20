"use client";

import { createRef, useId, useMemo, useRef } from "react";
import { alignment, compression, executionBeat, handoff } from "../engine/fields";
import { clamp, damp } from "../engine/math";
import { useRotation } from "../engine/rotation";
import type { StateformRendererProps } from "../engine/types";
import { useStateformClock } from "../engine/use-clock";

/**
 * Computes one cyclic shutter blade path bounded by:
 *   1. Leading edge half-plane:  p · n_i >= r_i + gap / 2
 *   2. Trailing edge half-plane: p · n_{i-1} <= r_{i-1} - gap / 2
 *   3. Shared outer circular rim: |p| <= outerR
 *
 * When r_0..r_{N-1} satisfy the discrete support-function convexity bound
 * (r_{i-1} + r_{i+1} >= 2 * r_i * cos(2π/N)) and all blades share outerR
 * and uniform angular spacing 2π/N, the N blades form an exact, disjoint
 * cyclic partition of the disk with uniform transparent spiral seams.
 */
function buildBladePath(
  thetaCur: number,
  rCur: number,
  thetaPrev: number,
  rPrev: number,
  outerR: number,
  gap: number,
): string {
  const halfGap = gap * 0.5;
  const dCur = clamp(rCur + halfGap, -outerR + 2.5, outerR - 2.5);
  const dPrev = clamp(rPrev - halfGap, -outerR + 2.5, outerR - 2.5);

  const cCur = Math.cos(thetaCur);
  const sCur = Math.sin(thetaCur);
  const cPrev = Math.cos(thetaPrev);
  const sPrev = Math.sin(thetaPrev);

  // Tangent unit vectors along increasing angle (clockwise in SVG)
  const txCur = -sCur;
  const tyCur = cCur;
  const txPrev = -sPrev;
  const tyPrev = cPrev;

  // Inner corner V = intersection of leading line L_i^+ and trailing line L_{i-1}^-
  const det = cCur * sPrev - sCur * cPrev;
  const safeDet = Math.abs(det) < 0.08 ? (det < 0 ? -0.08 : 0.08) : det;
  let vx = (dCur * sPrev - dPrev * sCur) / safeDet;
  let vy = (-dCur * cPrev + dPrev * cCur) / safeDet;

  // Safety clamp so V always stays strictly inside the outer rim
  const vDist = Math.hypot(vx, vy);
  const vLimit = outerR - 2.5;
  if (vDist > vLimit) {
    const k = vLimit / vDist;
    vx *= k;
    vy *= k;
  }

  // Outer rim exit points along +t_i and +t_{i-1}
  const sExitCur = Math.sqrt(Math.max(1, outerR * outerR - dCur * dCur));
  const qx = dCur * cCur + sExitCur * txCur;
  const qy = dCur * sCur + sExitCur * tyCur;

  const sExitPrev = Math.sqrt(Math.max(1, outerR * outerR - dPrev * dPrev));
  const wx = dPrev * cPrev + sExitPrev * txPrev;
  const wy = dPrev * sPrev + sExitPrev * tyPrev;

  // Outer circular arc from Q back to W (counter-clockwise -> sweep-flag = 0)
  let delta = Math.atan2(qy, qx) - Math.atan2(wy, wx);
  if (delta < 0) delta += Math.PI * 2;
  const largeArc = delta > Math.PI ? 1 : 0;

  return `M${vx.toFixed(2)} ${vy.toFixed(2)}L${qx.toFixed(2)} ${qy.toFixed(2)}A${outerR.toFixed(2)} ${outerR.toFixed(2)} 0 ${largeArc} 0 ${wx.toFixed(2)} ${wy.toFixed(2)}Z`;
}

/**
 * Projects an array of blade distances onto the exact convex support-function
 * cone so adjacent aperture edges never invert or cause non-adjacent blades to
 * cross, regardless of density (5, 6, 8) or mid-transition interruptions.
 */
function enforceConvexAperture(rs: number[], count: number, maxR: number) {
  const stepAngle = (Math.PI * 2) / count;
  const invTwoCos = 1 / (2 * Math.cos(stepAngle));
  for (let i = 0; i < count; i++) {
    rs[i] = clamp(rs[i], 0.8, maxR);
  }
  for (let pass = 0; pass < 8; pass++) {
    for (let i = 0; i < count; i++) {
      const prev = rs[(i - 1 + count) % count];
      const next = rs[(i + 1) % count];
      const convexMax = (prev + next) * invTwoCos - 0.12;
      if (rs[i] > convexMax) {
        rs[i] = Math.max(0.8, convexMax);
      }
    }
  }
}

export function StateformIris({
  state,
  size = 32,
  speed = 1,
  damping = 11,
  weight = 1,
  density = 6,
  contrast = 1,
  intensity = 1,
  paused = false,
  color,
  className,
  style,
  ariaLabel,
}: StateformRendererProps) {
  const count = clamp(Math.round(density), 5, 8);
  const shadeId = useId();
  const bezelRef = useRef<SVGCircleElement>(null);
  const rotate = useRotation(state, damping, 0.52);
  const housing = useRef({ outer: 42.5, cx: 0, cy: 0, bezelOp: 0.1 });

  const blades = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        const baseAngle = (i * Math.PI * 2) / count - Math.PI / 2;
        return {
          index: i,
          baseAngle,
          r: 14,
          light: 0.55,
          ref: createRef<SVGPathElement>(),
        };
      }),
    [count],
  );

  const small = typeof size === "number" && size <= 32;
  const w = clamp(weight, 0.6, 1.35);

  const initialPaths = useMemo(() => {
    const gap = small ? 2.45 : 1.85;
    return blades.map((b, i) => {
      const prev = blades[(i - 1 + count) % count];
      return buildBladePath(b.baseAngle, 14, prev.baseAngle, 14, 42.5, gap);
    });
  }, [blades, count, small]);

  const svgRef = useStateformClock(
    (tick) => {
      const { t, dt, sample } = tick;
      const spin = rotate(tick);
      const amp = 0.35 + 0.65 * clamp(intensity, 0, 1);
      const core = sample(0, 0).e;
      const squeeze = state === "compacting" ? compression(t) : 0;
      const beat = state === "executing" ? executionBeat(t) * amp : 0;
      const lock = state === "verifying" ? alignment(t) : 0;
      const transfer = state === "tool-calling" ? handoff(t) : 0;

      // Optical seam narrows slightly with heavier weight, widens slightly at small icon sizes
      const gap = clamp((small ? 2.55 : 1.9) / Math.pow(w, 0.55), 1.35, 3.15);
      const cosHalf = Math.cos(Math.PI / count);
      const baseOuter = clamp(41.8 + 2.0 * (w - 1), 39.8, 43.8);

      // Shared outer housing radius keeps the circular perimeter unbroken across all states
      let targetOuter = baseOuter;
      let targetCx = 0;
      let targetCy = 0;

      switch (state) {
        case "compacting":
          targetOuter = baseOuter - 5.2 * squeeze;
          break;
        case "cancelled":
          targetOuter = baseOuter - 6.0 * (1 - core);
          break;
        case "error":
          targetOuter = baseOuter - 4.4 * clamp((0.64 - core) / 0.4, 0, 1);
          break;
        case "success":
          targetOuter = baseOuter - 3.2 + 3.8 * core;
          break;
        case "searching": {
          const reach = 7.8 * amp;
          targetCx = reach * Math.cos(t * 3.2);
          targetCy = reach * Math.sin(t * 3.2);
          break;
        }
        case "tool-calling":
          targetCx = 8.4 * transfer * amp;
          break;
        case "browsing":
          targetCx = 6.8 * Math.sin(t * 1.35) * amp;
          targetCy = 6.8 * Math.cos(t * 0.95) * amp;
          break;
        case "reading": {
          const topE = sample(0, -0.75).e;
          const botE = sample(0, 0.75).e;
          targetCy = 7.4 * (botE - topE) * amp;
          break;
        }
        case "uploading": {
          const topE = sample(0, -0.75).e;
          const botE = sample(0, 0.75).e;
          targetCy = 6.4 * (botE - topE) * amp;
          break;
        }
        case "planning":
        case "coding": {
          const topE = sample(0, -0.75).e;
          const botE = sample(0, 0.75).e;
          const leftE = sample(-0.75, 0).e;
          const rightE = sample(0.75, 0).e;
          targetCx = (state === "coding" ? 5.8 : 3.2) * (rightE - leftE) * amp;
          targetCy = 6.2 * (botE - topE) * amp;
          break;
        }
        case "streaming": {
          const leftE = sample(-0.75, 0).e;
          const rightE = sample(0.75, 0).e;
          targetCx = 6.0 * (rightE - leftE) * amp;
          break;
        }
        case "asking":
          // Aperture eye lifts subtly toward the upper-right to invite user input
          targetCx = 5.4 * core;
          targetCy = -5.4 * core;
          break;
        default:
          break;
      }

      const h = housing.current;
      const response = state === "error" ? damping * 1.45 : damping;
      h.outer = damp(h.outer, clamp(targetOuter, 33, 44.0), response, dt);
      h.cx = damp(h.cx, targetCx, damping, dt);
      h.cy = damp(h.cy, targetCy, damping, dt);

      const bezelOp =
        state === "compacting"
          ? 0.08 + 0.16 * squeeze
          : state === "paused" || state === "cancelled"
            ? 0.07
            : 0.09 + 0.06 * core;
      h.bezelOp = damp(h.bezelOp, bezelOp, damping, dt);
      bezelRef.current?.setAttribute("stroke-opacity", h.bezelOp.toFixed(3));

      const shiftMag = Math.hypot(h.cx, h.cy);
      // Max centered radius so even the farthest aperture corner stays safely inside the outer rim
      const maxCenteredR = Math.max(
        4,
        (h.outer - 5.2 - shiftMag) * cosHalf * (small ? 0.84 : 0.92),
      );
      const maxSingleR = (h.outer - 4.2) * cosHalf;
      const weightShift = -2.4 * (w - 1);
      // Harmonic modulation budget respects the convexity bound for every density (5, 6, 8)
      const harmonicScale = count >= 8 ? 0.52 : count === 6 ? 0.82 : 1.0;

      const resolvedR = new Array<number>(count);

      for (let i = 0; i < count; i++) {
        const blade = blades[i];
        const theta = blade.baseAngle + spin;
        const ux = Math.cos(theta);
        const uy = Math.sin(theta);
        const outerSample = sample(ux * 0.72, uy * 0.72).e;
        const innerSample = sample(ux * 0.36, uy * 0.36).e;
        const localE = 0.72 * outerSample + 0.28 * innerSample;

        // Exact support-function shift moves the whole convex polygon to (h.cx, h.cy) cleanly
        const shiftOffset = h.cx * ux + h.cy * uy;

        let baseR = 13 + weightShift;
        let harmonic = 0;
        let targetLight = localE;

        switch (state) {
          case "idle": {
            const breath = sample(0.72, 0).e;
            baseR = 11.5 + 7.5 * breath + weightShift;
            targetLight = 0.32 + 0.42 * breath;
            break;
          }
          case "listening": {
            baseR = 7.5 + 15.5 * core + weightShift;
            harmonic = 2.6 * (localE - core) * harmonicScale;
            break;
          }
          case "uploading": {
            const up = sample(ux * 0.55, uy * 0.78).e;
            baseR = 12.5 + 4.5 * core + weightShift;
            targetLight = up;
            break;
          }
          case "paused": {
            baseR = 13.5 + weightShift * 0.5;
            targetLight = 0.36;
            break;
          }
          case "reading": {
            const scan = sample(ux * 0.35, uy * 0.85).e;
            baseR = 12.8 + 3.2 * core + weightShift;
            targetLight = scan;
            break;
          }
          case "memory": {
            const tide = Math.sin(t * 1.5) * amp;
            baseR = 12.5 + 6.5 * tide + weightShift;
            harmonic = 2.4 * (localE - 0.5) * harmonicScale;
            break;
          }
          case "compacting": {
            // Closes cleanly to a crisp pinpoint jewel, holds 440ms, then releases
            baseR = 19.5 - 17.6 * squeeze + weightShift * (1 - squeeze);
            targetLight = 0.34 + 0.62 * squeeze;
            break;
          }
          case "thinking": {
            // Smooth two-arm elliptical breathing of the polygonal aperture
            const wave = Math.sin(2 * blade.baseAngle - 2.4 * t) * amp;
            baseR = 14.5 + 3.2 * (core - 0.5) + weightShift;
            harmonic = 4.6 * wave * harmonicScale;
            targetLight = clamp(0.24 + 0.44 * (0.5 + 0.5 * wave) + 0.32 * localE, 0, 1);
            break;
          }
          case "planning":
          case "coding": {
            const tierE = sample(ux * 0.68, uy * 0.82).e;
            baseR = 12.2 + 4.2 * core + weightShift;
            targetLight = tierE;
            break;
          }
          case "verifying": {
            // Alternating blades settle into a razor-sharp regular polygon on alignment lock
            const parity = i % 2 === 0 ? 1 : -1;
            const stagger = (1 - lock) * parity * amp;
            baseR = 14.5 + 5.2 * lock + weightShift;
            harmonic = 4.2 * stagger * harmonicScale;
            targetLight = 0.24 + 0.7 * lock + 0.26 * (1 - lock) * localE;
            break;
          }
          case "searching": {
            // Crisp regular aperture orbits smoothly while the facing blade blazes bright
            const beam = Math.cos(theta - t * 3.2);
            const tail = Math.max(0, Math.cos(theta - t * 3.2 + 0.9));
            const focus = (0.78 * Math.pow(Math.max(0, beam), 3.2) + 0.22 * tail) * amp;
            baseR = 13.5 + weightShift;
            targetLight = clamp(0.18 + 0.82 * focus, 0, 1);
            break;
          }
          case "browsing": {
            baseR = 13.2 + 2.5 * core + weightShift;
            break;
          }
          case "streaming": {
            const flow = sample(ux * 0.82, uy * 0.45).e;
            baseR = 13 + 3 * core + weightShift;
            targetLight = flow;
            break;
          }
          case "executing": {
            // Crisp alternating mechanical parity snaps every 480ms with clean dwell
            const parity =
              count % 2 === 0 ? (i % 2 === 0 ? 1 : -1) : Math.cos(2 * blade.baseAngle) >= 0 ? 1 : -1;
            const drive = parity * beat;
            baseR = 14.2 + weightShift;
            harmonic = 5.4 * drive * harmonicScale;
            targetLight = clamp(0.5 + 0.42 * drive, 0.14, 1);
            break;
          }
          case "tool-calling": {
            // Regular aperture glides left -> right, dwells 470ms, returns
            const packet = Math.exp(-(((ux - 0.8 * transfer) / 0.62) ** 2));
            baseR = 12.8 + 2.6 * packet * amp + weightShift;
            targetLight = clamp(0.18 + 0.82 * packet * amp, 0, 1);
            break;
          }
          case "delegating": {
            // Three symmetric sectors flare outward from the core
            const triad = 0.5 + 0.5 * Math.cos(3 * blade.baseAngle + Math.PI / 2);
            const pulse = (0.5 + 0.5 * Math.cos(2.6 - 4.2 * t)) * amp;
            const flare = triad * (0.28 + 0.72 * pulse);
            baseR = 12.5 + 4.8 * pulse + weightShift;
            harmonic = 3.8 * (triad - 0.5) * pulse * harmonicScale;
            targetLight = clamp(0.2 + 0.8 * flare, 0, 1);
            break;
          }
          case "approval": {
            baseR = 8.5 + 14.5 * core + weightShift;
            targetLight = 0.28 + 0.68 * core;
            break;
          }
          case "asking": {
            const invite = 0.5 + 0.5 * Math.cos(blade.baseAngle + 0.75);
            baseR = 11.5 + 6.5 * core + weightShift;
            targetLight = clamp(0.24 + 0.72 * (0.45 * core + 0.55 * invite * core), 0, 1);
            break;
          }
          case "success": {
            // Unified inward gather, single radial bloom to a bright crisp polygon, then rest
            baseR = 5.2 + 20.5 * localE + weightShift;
            targetLight = clamp(0.24 + 0.76 * localE, 0, 1);
            break;
          }
          case "warning": {
            // Steady regular inward contraction pulse every 1.65s
            baseR = 19.5 - 10.5 * localE + weightShift;
            targetLight = clamp(0.26 + 0.72 * localE, 0, 1);
            break;
          }
          case "error": {
            // Abrupt inward jam with subtle mechanical parity tension, hesitant retry, softer recoil
            const parity = i % 2 === 0 ? 1 : -1;
            const recoil = clamp((0.64 - localE) / 0.42, 0, 1);
            baseR = 17.5 - 12.5 * recoil + weightShift;
            harmonic = 1.6 * parity * recoil * harmonicScale;
            targetLight = clamp(0.22 + 0.68 * localE, 0.16, 1);
            break;
          }
          case "cancelled": {
            baseR = 5.5 + 11.5 * localE + weightShift * 0.5;
            targetLight = clamp(0.14 + 0.4 * localE, 0.14, 0.54);
            break;
          }
        }

        const clampedBase = clamp(baseR, 1.0, maxCenteredR);
        const targetR = clamp(clampedBase + shiftOffset + harmonic, 0.8, maxSingleR);
        blade.r = damp(blade.r, targetR, response, dt);
        blade.light = damp(blade.light, targetLight, damping * 1.35, dt);
        resolvedR[i] = blade.r;
      }

      // Guarantee exact geometric convexity before constructing blade paths
      enforceConvexAperture(resolvedR, count, maxSingleR);

      for (let i = 0; i < count; i++) {
        const cur = blades[i];
        const prevIndex = (i - 1 + count) % count;
        const prev = blades[prevIndex];
        const el = cur.ref.current;
        if (!el) continue;

        const thetaCur = cur.baseAngle + spin;
        const thetaPrev = prev.baseAngle + spin;
        const d = buildBladePath(
          thetaCur,
          resolvedR[i],
          thetaPrev,
          resolvedR[prevIndex],
          h.outer,
          gap,
        );
        el.setAttribute("d", d);

        // Subtle stepped shingle tone keeps adjacent blades distinct even in still states
        const facetTone = 0.92 + 0.08 * Math.cos(thetaCur + 0.9);
        const minOp = small ? 0.34 : 0.24;
        const op = clamp((minOp + (1 - minOp) * cur.light) * facetTone, 0.16, 1);
        el.setAttribute("opacity", op.toFixed(3));
      }
    },
    { state, speed, damping, paused, weight: w, contrast, intensity, cellStep: 1.4 / count },
  );

  return (
    <svg
      ref={svgRef}
      viewBox="-50 -50 100 100"
      width={size}
      height={size}
      role="status"
      aria-label={ariaLabel ?? `AI state: ${state}`}
      className={className}
      style={{ display: "block", color, ...style }}
    >
      <defs>
        <linearGradient id={shadeId} x1="-45" y1="-45" x2="45" y2="45" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="currentColor" stopOpacity="1" />
          <stop offset="100%" stopColor="currentColor" stopOpacity="0.72" />
        </linearGradient>
      </defs>
      {/* Subtle architectural housing hairline anchors compression and expansion */}
      <circle
        ref={bezelRef}
        cx="0"
        cy="0"
        r="45.5"
        fill="none"
        stroke="currentColor"
        strokeWidth={small ? 1.1 : 0.7}
        strokeOpacity="0.1"
      />
      <g fill={`url(#${shadeId})`}>
        {blades.map(({ ref }, i) => (
          <path key={i} ref={ref} d={initialPaths[i]} opacity="0.6" />
        ))}
      </g>
    </svg>
  );
}
