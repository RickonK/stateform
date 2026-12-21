"use client";

import { Fragment, useId, useMemo, useRef } from "react";
import {
  alignment,
  compression,
  executionBeat,
  handoff,
  STATEFORM_METADATA,
} from "../engine/fields";
import { clamp, damp, posMod, smoothstep } from "../engine/math";
import { useRotation } from "../engine/rotation";
import type { StateformRendererProps } from "../engine/types";
import { useStateformClock } from "../engine/use-clock";

type Vec3 = [number, number, number];
type Mat3 = [number, number, number, number, number, number, number, number, number];

const LIGHT_DIR: Vec3 = [-0.46, -0.58, 0.67];
const TAU = Math.PI * 2;
const HALF_PI = Math.PI / 2;

function rotX(a: number): Mat3 {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [1, 0, 0, 0, c, -s, 0, s, c];
}

function rotY(a: number): Mat3 {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [c, 0, s, 0, 1, 0, -s, 0, c];
}

function rotZ(a: number): Mat3 {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [c, -s, 0, s, c, 0, 0, 0, 1];
}

function mulMat(a: Mat3, b: Mat3): Mat3 {
  return [
    a[0] * b[0] + a[1] * b[3] + a[2] * b[6],
    a[0] * b[1] + a[1] * b[4] + a[2] * b[7],
    a[0] * b[2] + a[1] * b[5] + a[2] * b[8],
    a[3] * b[0] + a[4] * b[3] + a[5] * b[6],
    a[3] * b[1] + a[4] * b[4] + a[5] * b[7],
    a[3] * b[2] + a[4] * b[5] + a[5] * b[8],
    a[6] * b[0] + a[7] * b[3] + a[8] * b[6],
    a[6] * b[1] + a[7] * b[4] + a[8] * b[7],
    a[6] * b[2] + a[7] * b[5] + a[8] * b[8],
  ];
}

function applyMat(m: Mat3, v: Vec3): Vec3 {
  return [
    m[0] * v[0] + m[1] * v[1] + m[2] * v[2],
    m[3] * v[0] + m[4] * v[1] + m[5] * v[2],
    m[6] * v[0] + m[7] * v[1] + m[8] * v[2],
  ];
}

/**
 * Exact analytic projection of a 3D circle of radius R lying in the local XY
 * plane of transform matrix M into two silky-smooth SVG elliptical arcs:
 * - backPath: exact z <= 0 half-ellipse
 * - frontPath: exact z >= 0 half-ellipse
 *
 * Because nested gimbal rings occupy strictly nested concentric spheres
 * (R_0 > R_1 > ... > R_{K-1}), orthographic projection guarantees that at every
 * 2D crossing point (x, y), |z_outer| > |z_inner|, yielding exact 3D depth
 * occlusion with zero polygon facets or seams.
 */
function buildRingHalfArcs(
  m: Mat3,
  radius: number,
  cx: number,
  cy: number,
): {
  backPath: string;
  frontPath: string;
  specPath: string;
  specFade: number;
  frontPeakX: number;
  frontPeakY: number;
  backPeakX: number;
  backPeakY: number;
  normal: Vec3;
} {
  const ux = m[0];
  const uy = m[3];
  const uz = m[6];
  const vx = m[1];
  const vy = m[4];
  const vz = m[7];
  const nx = m[2];
  const ny = m[5];
  const nz = m[8];

  const rhoZ = Math.hypot(uz, vz);
  const absNz = Math.abs(nz);
  // Smoothly attenuate front specular highlight near the face-on pole so thetaFront
  // never causes a visible arc snap when rings lock coplanar (verifying / success).
  const specFade = smoothstep(0.04, 0.22, rhoZ);

  if (rhoZ < 0.004 || absNz > 0.9999) {
    const r = radius;
    const x0 = cx - r;
    const x1 = cx + r;
    const full = `M${x0.toFixed(3)},${cy.toFixed(3)} A${r.toFixed(3)},${r.toFixed(3)} 0 1 1 ${x1.toFixed(3)},${cy.toFixed(3)} A${r.toFixed(3)},${r.toFixed(3)} 0 1 1 ${x0.toFixed(3)},${cy.toFixed(3)}`;
    return {
      backPath: "",
      frontPath: full,
      specPath: "",
      specFade: 0,
      frontPeakX: cx + LIGHT_DIR[0] * r,
      frontPeakY: cy + LIGHT_DIR[1] * r,
      backPeakX: cx - LIGHT_DIR[0] * r,
      backPeakY: cy - LIGHT_DIR[1] * r,
      normal: [nx, ny, nz],
    };
  }

  const thetaFront = Math.atan2(vz, uz);
  const aStart = thetaFront - HALF_PI;
  const aEnd = thetaFront + HALF_PI;

  const pt = (a: number): [number, number] => {
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    return [cx + radius * (ux * ca + vx * sa), cy + radius * (uy * ca + vy * sa)];
  };

  const [sx, sy] = pt(aStart);
  const [ex, ey] = pt(aEnd);
  const [fx, fy] = pt(thetaFront);
  const [bx, by] = pt(thetaFront + Math.PI);

  const major = radius;
  const minor = radius * absNz;
  const axisDeg = (Math.atan2(ey - sy, ex - sx) * 180) / Math.PI;

  if (minor < 0.12) {
    const line = `M${sx.toFixed(3)},${sy.toFixed(3)} L${ex.toFixed(3)},${ey.toFixed(3)}`;
    return {
      backPath: line,
      frontPath: line,
      specPath: line,
      specFade,
      frontPeakX: fx,
      frontPeakY: fy,
      backPeakX: bx,
      backPeakY: by,
      normal: [nx, ny, nz],
    };
  }

  const cross = (ex - sx) * (fy - sy) - (ey - sy) * (fx - sx);
  const frontSweep = cross > 0 ? 0 : 1;
  const backSweep = 1 - frontSweep;

  const frontPath = `M${sx.toFixed(3)},${sy.toFixed(3)} A${major.toFixed(3)},${minor.toFixed(3)} ${axisDeg.toFixed(3)} 0 ${frontSweep} ${ex.toFixed(3)},${ey.toFixed(3)}`;
  const backPath = `M${sx.toFixed(3)},${sy.toFixed(3)} A${major.toFixed(3)},${minor.toFixed(3)} ${axisDeg.toFixed(3)} 0 ${backSweep} ${ex.toFixed(3)},${ey.toFixed(3)}`;

  const specA0 = thetaFront - HALF_PI * 0.76;
  const specA1 = thetaFront + HALF_PI * 0.76;
  const [sp0x, sp0y] = pt(specA0);
  const [sp1x, sp1y] = pt(specA1);
  const specPath = `M${sp0x.toFixed(3)},${sp0y.toFixed(3)} A${major.toFixed(3)},${minor.toFixed(3)} ${axisDeg.toFixed(3)} 0 ${frontSweep} ${sp1x.toFixed(3)},${sp1y.toFixed(3)}`;

  return {
    backPath,
    frontPath,
    specPath,
    specFade,
    frontPeakX: fx,
    frontPeakY: fy,
    backPeakX: bx,
    backPeakY: by,
    normal: [nx, ny, nz],
  };
}

const RING_RADII: Record<number, readonly number[]> = {
  2: [38.0, 23.5],
  3: [39.5, 29.0, 18.5],
  4: [40.5, 32.0, 23.5, 15.0],
};

const MAX_RINGS = 4;

/**
 * Precision 3D Armillary Gimbal — nested concentric machined rings hinged on
 * alternating orthogonal trunnion pivots with exact smooth-arc back/front depth
 * occlusion and steady gyroscopic inertial cascade damping.
 */
export function StateformGimbal({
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
  const count = clamp(Math.round(density), 2, MAX_RINGS);
  const uid = useId();
  const w = clamp(weight, 0.6, 1.35);
  const small = typeof size === "number" && size <= 32;
  const rotate = useRotation(state, damping, 1.0);

  const baseRadii = RING_RADII[count] ?? RING_RADII[3];

  // Persistent pose across state transitions (A3: zero-jump interruption)
  const pose = useRef({
    yaw: 0.35,
    yawVel: 0,
    pitch: 0.36,
    roll: 0,
    hinges: [0.58, -0.62, 0.54],
    scales: [1, 1, 1, 1],
    lights: [0.62, 0.62, 0.62, 0.62],
    shiftX: 0,
    shiftY: 0,
    coreR: 3.6,
    coreOp: 0.72,
  });

  const backRefs = useRef<(SVGPathElement | null)[]>([]);
  const frontRefs = useRef<(SVGPathElement | null)[]>([]);
  const specRefs = useRef<(SVGPathElement | null)[]>([]);
  const backPinRefs = useRef<(SVGLineElement | null)[]>([]);
  const frontPinRefs = useRef<(SVGLineElement | null)[]>([]);
  const backGradRefs = useRef<(SVGLinearGradientElement | null)[]>([]);
  const frontGradRefs = useRef<(SVGLinearGradientElement | null)[]>([]);
  const coreRef = useRef<SVGCircleElement>(null);
  const bezelRef = useRef<SVGCircleElement>(null);

  const ringIndices = useMemo(() => Array.from({ length: count }, (_, i) => i), [count]);
  const reverseIndices = useMemo(() => [...ringIndices].reverse(), [ringIndices]);

  const svgRef = useStateformClock(
    (tick) => {
      const { t, step, dt, sample } = tick;
      const spin = rotate(tick);
      const amp = 0.35 + 0.65 * clamp(intensity, 0, 1);
      const meta = STATEFORM_METADATA[state];
      const p = pose.current;

      const lock = state === "verifying" ? alignment(t) : 0;
      const squeeze = state === "compacting" ? compression(t) * amp : 0;
      const execB = state === "executing" ? executionBeat(t) * amp : 0;
      const ho = state === "tool-calling" ? handoff(t) * amp : 0;

      const eC = sample(0, 0).e;

      // Default rock-steady center (50, 50) — zero nervous vibration from raw field gradients!
      let tgtYawRate = 0.45;
      let tgtPitch = 0.36;
      let tgtRoll = 0;
      const tgtHinges = [0.52, -0.56, 0.48];
      const tgtScales = [1, 1, 1, 1];
      let tgtShiftX = 0;
      let tgtShiftY = 0;

      switch (state) {
        case "idle": {
          const cyc = (posMod(t, 4.8) / 4.8) * TAU;
          tgtYawRate = 0.3;
          tgtPitch = 0.34 + 0.08 * Math.sin(cyc) * amp;
          tgtRoll = 0.05 * Math.cos(cyc) * amp;
          tgtHinges[0] = 0.46 + 0.14 * Math.sin(cyc) * amp;
          tgtHinges[1] = -0.46 + 0.14 * Math.cos(cyc) * amp;
          tgtHinges[2] = 0.42 + 0.12 * Math.sin(cyc + 1.1) * amp;
          const b = 0.96 + 0.06 * eC;
          for (let i = 0; i < count; i++) tgtScales[i] = b;
          break;
        }
        case "listening": {
          // Smooth, calm inward breathing without high-frequency hinge vibration
          tgtYawRate = 0.42;
          tgtPitch = 0.36 + 0.12 * Math.sin(t * 1.45) * amp;
          tgtRoll = 0.08 * Math.cos(t * 1.1) * amp;
          tgtHinges[0] = 0.54 + 0.22 * Math.cos(t * 2.2) * amp;
          tgtHinges[1] = -0.54 + 0.22 * Math.cos(t * 2.2 + 0.9) * amp;
          tgtHinges[2] = 0.48 + 0.2 * Math.cos(t * 2.2 + 1.8) * amp;
          for (let i = 0; i < count; i++) {
            const ringE = sample(0, (baseRadii[i] / 42) * 0.85).e;
            tgtScales[i] = 0.93 + 0.09 * ringE;
          }
          break;
        }
        case "uploading": {
          // Steady upward tilt with calm phase-staggered hinge wave
          tgtYawRate = 0.32;
          tgtPitch = -0.52 - 0.1 * Math.sin(t * 2.4) * amp;
          tgtRoll = 0;
          tgtHinges[0] = 0.44 + 0.22 * Math.sin(t * 2.4) * amp;
          tgtHinges[1] = -0.38 + 0.22 * Math.sin(t * 2.4 + 0.9) * amp;
          tgtHinges[2] = 0.38 + 0.2 * Math.sin(t * 2.4 + 1.8) * amp;
          tgtShiftY = -2.4 * amp;
          break;
        }
        case "paused": {
          tgtYawRate = 0;
          tgtPitch = 0.42;
          tgtRoll = 0;
          tgtHinges[0] = 0.62;
          tgtHinges[1] = -0.62;
          tgtHinges[2] = 0.52;
          for (let i = 0; i < count; i++) tgtScales[i] = 0.94;
          break;
        }
        case "reading": {
          // Smooth periodic vertical scan (zero sawtooth wrap snap!)
          const cyc = posMod(t * 0.54, 1) * TAU;
          const scan = Math.sin(cyc);
          tgtYawRate = 0.14;
          tgtPitch = 0.58 * scan * amp;
          tgtRoll = 0.06 * Math.cos(cyc) * amp;
          tgtHinges[0] = 0.46 * Math.cos(cyc) * amp;
          tgtHinges[1] = -0.4 * scan * amp;
          tgtHinges[2] = 0.34 * Math.cos(cyc + 0.7) * amp;
          tgtShiftY = 2.6 * scan * amp;
          break;
        }
        case "memory": {
          const tide = Math.cos(t * 1.5);
          tgtYawRate = 0.78 * tide;
          tgtPitch = 0.4 + 0.18 * Math.sin(t * 1.5) * amp;
          tgtRoll = 0.22 * tide * amp;
          tgtHinges[0] = 0.66 * Math.sin(t * 1.5) * amp;
          tgtHinges[1] = -0.66 * Math.sin(t * 1.5 - 0.5) * amp;
          tgtHinges[2] = 0.58 * Math.sin(t * 1.5 - 1.0) * amp;
          break;
        }
        case "compacting": {
          tgtYawRate = 0.42 * (1 - 0.8 * squeeze);
          tgtPitch = 0.26 + 0.72 * squeeze;
          tgtRoll = 0;
          tgtHinges[0] = 0.68 * (1 - squeeze);
          tgtHinges[1] = -0.68 * (1 - squeeze);
          tgtHinges[2] = 0.6 * (1 - squeeze);
          for (let i = 0; i < count; i++) {
            tgtScales[i] = 1 - (0.24 - i * 0.02) * squeeze;
          }
          break;
        }
        case "thinking": {
          // Dignified, weighty three-axis gyroscopic precession
          tgtYawRate = 0.92;
          tgtPitch = 0.38 + 0.18 * Math.sin(t * 1.05) * amp;
          tgtRoll = 0.12 * Math.cos(t * 0.82) * amp;
          tgtHinges[0] = 0.62 + 0.48 * Math.sin(t * 1.35) * amp;
          tgtHinges[1] = -0.58 + 0.54 * Math.cos(t * 1.65) * amp;
          tgtHinges[2] = 0.54 + 0.48 * Math.sin(t * 1.9 + 0.8) * amp;
          break;
        }
        case "planning": {
          const beat = posMod(t / 0.62, 4);
          const clear = 1 - smoothstep(3, 4, beat);
          const r0 = smoothstep(0, 0.56, beat) * clear;
          const r1 = smoothstep(1, 1.56, beat) * clear;
          const r2 = smoothstep(2, 2.56, beat) * clear;
          tgtYawRate = 0.18;
          tgtPitch = 0.6 * (1 - 0.76 * r0);
          tgtRoll = 0.1 * (1 - r0);
          tgtHinges[0] = 0.88 * (1 - r1);
          tgtHinges[1] = -0.88 * (1 - r2);
          tgtHinges[2] = 0.78 * (1 - r2);
          tgtScales[0] = 0.94 + 0.08 * r0;
          tgtScales[1] = 0.94 + 0.08 * r1;
          tgtScales[2] = 0.94 + 0.08 * r2;
          tgtScales[3] = 0.94 + 0.08 * r2;
          break;
        }
        case "verifying": {
          tgtYawRate = 1.1 * (1 - 0.88 * lock);
          tgtPitch = 0.5 * (1 - lock);
          tgtRoll = 0.22 * (1 - lock);
          tgtHinges[0] = 0.78 * Math.sin(t * 1.8) * (1 - lock);
          tgtHinges[1] = 0.82 * Math.cos(t * 1.8) * (1 - lock);
          tgtHinges[2] = -0.72 * Math.sin(t * 1.8 + 0.8) * (1 - lock);
          for (let i = 0; i < count; i++) tgtScales[i] = 0.97 + 0.05 * lock;
          break;
        }
        case "searching": {
          // Steady stabilized optical seeker sweep (no high-frequency shake)
          tgtYawRate = 1.45;
          tgtPitch = 0.48 + 0.1 * Math.sin(t * 1.6) * amp;
          tgtRoll = 0.18 * Math.cos(t * 1.6) * amp;
          tgtHinges[0] = 0.52 + 0.28 * Math.cos(t * 1.6) * amp;
          tgtHinges[1] = -0.62 * Math.sin(t * 1.6) * amp;
          tgtHinges[2] = 0.46 * Math.cos(t * 1.6 + 0.7) * amp;
          break;
        }
        case "browsing": {
          const fx = Math.sin(t * 1.35) * 0.44;
          const fy = Math.cos(t * 0.95) * 0.44;
          tgtYawRate = 0.28;
          tgtPitch = 0.34 + fy * 0.72 * amp;
          tgtRoll = fx * 0.54 * amp;
          tgtHinges[0] = 0.48 * fy * amp;
          tgtHinges[1] = 0.56 * fx * amp;
          tgtHinges[2] = -0.4 * fy * amp;
          tgtShiftX = fx * 6.8 * amp;
          tgtShiftY = fy * 6.8 * amp;
          break;
        }
        case "streaming": {
          // Crisp smooth continuous high-speed gyro spin without hinge vibration
          tgtYawRate = 1.85;
          tgtPitch = 0.28;
          tgtRoll = 0.14 * amp;
          tgtHinges[0] = 0.66 + 0.14 * Math.sin(t * 1.8) * amp;
          tgtHinges[1] = -0.54 + 0.14 * Math.cos(t * 1.8) * amp;
          tgtHinges[2] = 0.5 + 0.12 * Math.sin(t * 1.8 + 1.0) * amp;
          break;
        }
        case "coding": {
          // Strictly 2π-periodic over the 12-keystroke cycle (zero wrap jump!)
          const cyc = (posMod(t / 0.19, 12) / 12) * TAU;
          tgtYawRate = 0.58;
          tgtPitch = 0.28 + 0.24 * Math.sin(cyc) * amp;
          tgtRoll = 0.16 * Math.cos(cyc) * amp;
          tgtHinges[0] = 0.44 + 0.36 * Math.cos(cyc) * amp;
          tgtHinges[1] = -0.48 + 0.36 * Math.sin(cyc) * amp;
          tgtHinges[2] = 0.4 * Math.cos(cyc * 2) * amp;
          break;
        }
        case "executing": {
          tgtYawRate = 0.22;
          tgtPitch = 0.26 + 0.5 * execB;
          tgtRoll = 0.12 * execB;
          tgtHinges[0] = -0.76 * execB;
          tgtHinges[1] = 0.82 * execB;
          tgtHinges[2] = -0.68 * execB;
          break;
        }
        case "tool-calling": {
          tgtYawRate = 0.24;
          tgtPitch = 0.34;
          tgtRoll = 0.48 * ho;
          tgtHinges[0] = 0.64 * ho;
          tgtHinges[1] = -0.74 * ho;
          tgtHinges[2] = 0.56 * ho;
          tgtShiftX = ho * 7.2;
          break;
        }
        case "delegating": {
          // Balanced 3-ring harmonic fan with smooth low-frequency pulse
          tgtYawRate = 0.68;
          tgtPitch = 0.44;
          tgtRoll = 0;
          const ripple = Math.sin(t * 2.1) * amp;
          tgtHinges[0] = 1.02 + 0.14 * ripple;
          tgtHinges[1] = -1.02 - 0.14 * ripple;
          tgtHinges[2] = 0.9 + 0.12 * ripple;
          for (let i = 0; i < count; i++) {
            tgtScales[i] = 0.96 + 0.06 * (0.5 + 0.5 * Math.cos(i * 1.1 - t * 2.1)) * amp;
          }
          break;
        }
        case "approval": {
          const cycle = posMod(t, 3.2);
          const hold = smoothstep(0, 0.88, cycle) * (1 - smoothstep(1.7, 2.8, cycle)) * amp;
          tgtYawRate = 0.2 * (1 - 0.7 * hold);
          tgtPitch = 0.46 * (1 - 0.62 * hold);
          tgtRoll = 0;
          tgtHinges[0] = 0.58 * (1 - 0.58 * hold);
          tgtHinges[1] = -0.58 * (1 - 0.58 * hold);
          tgtHinges[2] = 0.5 * (1 - 0.58 * hold);
          for (let i = 0; i < count; i++) tgtScales[i] = 0.95 + 0.08 * hold;
          break;
        }
        case "asking": {
          const lift =
            smoothstep(0.08, 0.72, posMod(t, 2.8)) *
            (1 - smoothstep(0.72, 1.76, posMod(t, 2.8))) *
            amp;
          tgtYawRate = 0.28;
          tgtPitch = 0.44 - 0.34 * lift;
          tgtRoll = 0.3 * lift;
          tgtHinges[0] = 0.52 - 0.3 * lift;
          tgtHinges[1] = -0.62 + 0.44 * lift;
          tgtHinges[2] = 0.46 - 0.24 * lift;
          tgtShiftX = 2.2 * lift;
          tgtShiftY = -3.2 * lift;
          break;
        }
        case "success": {
          const rise = smoothstep(0.18, 0.78, t);
          tgtYawRate = 0.8 * (1 - rise);
          tgtPitch = 0.52 * (1 - rise) + 0.16 * rise;
          tgtRoll = 0;
          tgtHinges[0] = 0.64 * (1 - rise) + 0.22 * rise;
          tgtHinges[1] = -0.64 * (1 - rise) - 0.22 * rise;
          tgtHinges[2] = 0.56 * (1 - rise) + 0.18 * rise;
          const s = 0.93 + 0.11 * eC;
          for (let i = 0; i < count; i++) tgtScales[i] = s;
          break;
        }
        case "warning": {
          const cycle = posMod(t, 1.65);
          const swell = smoothstep(0, 0.4, cycle) * (1 - smoothstep(0.4, 1.32, cycle)) * amp;
          tgtYawRate = 0.26;
          tgtPitch = 0.34 + 0.34 * swell;
          tgtRoll = 0;
          tgtHinges[0] = 0.54 + 0.36 * swell;
          tgtHinges[1] = -0.54 - 0.36 * swell;
          tgtHinges[2] = 0.48 + 0.3 * swell;
          for (let i = 0; i < count; i++) tgtScales[i] = 0.94 + 0.08 * swell;
          break;
        }
        case "error": {
          const cycle = posMod(t, 2.85);
          const stop = smoothstep(0.06, 0.21, cycle) * (1 - smoothstep(0.34, 0.56, cycle));
          const retry = smoothstep(0.56, 0.74, cycle) * (1 - smoothstep(0.74, 1.36, cycle));
          const force = t < 2.85 ? 1 : 0.62;
          const rec = (stop + 0.57 * retry) * force * amp;
          tgtYawRate = 0.08;
          tgtPitch = 0.28 + 0.82 * rec;
          tgtRoll = -0.52 * rec;
          tgtHinges[0] = 0.3 + 0.82 * rec;
          tgtHinges[1] = -0.3 - 0.76 * rec;
          tgtHinges[2] = 0.28 + 0.66 * rec;
          for (let i = 0; i < count; i++) {
            tgtScales[i] = 1 - (0.15 - i * 0.02) * rec;
          }
          tgtShiftX = -2.8 * rec;
          break;
        }
        case "cancelled": {
          const fade = smoothstep(0, 0.85, t);
          tgtYawRate = 0.16 * (1 - fade);
          tgtPitch = 0.34 + 0.26 * fade;
          tgtRoll = 0;
          tgtHinges[0] = 0.52 * (1 - 0.25 * fade);
          tgtHinges[1] = -0.52 * (1 - 0.25 * fade);
          tgtHinges[2] = 0.46 * (1 - 0.25 * fade);
          const s = 0.98 - 0.14 * fade;
          for (let i = 0; i < count; i++) tgtScales[i] = s;
          break;
        }
      }

      // Smooth velocity-damped yaw integrated strictly with `step` (A2)
      const brake = state === "error" ? 2.0 : 0.72;
      p.yawVel = damp(p.yawVel, tgtYawRate, damping * brake, dt);
      if (!Number.isFinite(dt)) {
        p.yaw = 0.45 + 0.55 * spin + 0.42 * t * tgtYawRate;
      } else {
        p.yaw = (p.yaw + step * p.yawVel) % TAU;
      }

      // Smooth weighted gyroscopic inertia: outer frame crisp, inner rings progressively steadier
      const crispMul = state === "executing" || state === "error" ? 1.2 : 0.86;
      p.pitch = damp(p.pitch, tgtPitch, damping * 0.88 * crispMul, dt);
      p.roll = damp(p.roll, tgtRoll, damping * 0.88 * crispMul, dt);
      p.hinges[0] = damp(p.hinges[0], tgtHinges[0], damping * 0.72 * crispMul, dt);
      p.hinges[1] = damp(p.hinges[1], tgtHinges[1], damping * 0.56 * crispMul, dt);
      p.hinges[2] = damp(p.hinges[2], tgtHinges[2], damping * 0.46 * crispMul, dt);
      p.shiftX = damp(p.shiftX, tgtShiftX, damping * 0.85, dt);
      p.shiftY = damp(p.shiftY, tgtShiftY, damping * 0.85, dt);

      for (let i = 0; i < count; i++) {
        p.scales[i] = damp(p.scales[i], tgtScales[i], damping * (1.0 - i * 0.12), dt);
      }

      // Build hierarchical 3D gimbal transforms (alternating X and Y hinge axes)
      const mats: Mat3[] = [];
      let curM = mulMat(rotZ(p.roll), mulMat(rotX(p.pitch), rotY(p.yaw)));
      mats.push(curM);
      for (let i = 1; i < count; i++) {
        const hAngle = p.hinges[i - 1] ?? 0;
        curM = mulMat(curM, i % 2 === 1 ? rotX(hAngle) : rotY(hAngle));
        mats.push(curM);
      }

      const radii = baseRadii.map((r, i) => r * p.scales[i]);
      const baseStroke = (small ? 4.4 : 3.55) * (count === 4 ? 0.84 : count === 2 ? 1.12 : 1) * w;
      const cx = 50 + p.shiftX;
      const cy = 50 + p.shiftY;

      // Update each ring's smooth back/front elliptical arcs & directional gradients
      for (let i = 0; i < count; i++) {
        const M = mats[i];
        const R = radii[i];
        const normR = clamp(R / 44, 0.2, 0.96);

        // Sample 4 fixed cardinal directions at radius normR for steady, flicker-free luminance
        const s0 = sample(normR, 0).e;
        const s1 = sample(-normR, 0).e;
        const s2 = sample(0, normR).e;
        const s3 = sample(0, -normR).e;
        const rawE = (s0 + s1 + s2 + s3) * 0.25;
        const crisp = smoothstep(0.06, 0.94, rawE);
        const lightRate = crisp > p.lights[i] ? 1.25 : 0.65;
        p.lights[i] = damp(p.lights[i], meta.id === "paused" ? 0.44 : crisp, damping * lightRate, dt);

        const arcs = buildRingHalfArcs(M, R, cx, cy);
        const [nx, ny, nz] = arcs.normal;
        // Smooth double-sided reflectance via tanh(nz * 5) — zero edge-on brightness flash!
        const face = Math.tanh(nz * 5);
        const lambert = clamp(
          ((nx * face * LIGHT_DIR[0] + ny * face * LIGHT_DIR[1] + Math.abs(nz) * LIGHT_DIR[2]) + 1) *
            0.5,
          0,
          1,
        );

        const ringWeight = baseStroke * (1 - i * 0.085);
        const lit = p.lights[i];
        const depthBoost = 1 + i * 0.04;

        // Depth-matched gradients: frontGrad runs frontPeak -> center (z = 0),
        // backGrad runs center (z = 0) -> backPeak, meeting at the EXACT same
        // seamMid opacity so the z = 0 transition is 100% seamless with zero step.
        const frontPeakDist = Math.hypot(arcs.frontPeakX - cx, arcs.frontPeakY - cy);
        const useDepthAxis = frontPeakDist > 1.5;
        const fgx0 = useDepthAxis ? arcs.frontPeakX : cx + LIGHT_DIR[0] * R;
        const fgy0 = useDepthAxis ? arcs.frontPeakY : cy + LIGHT_DIR[1] * R;
        const fgx1 = useDepthAxis ? cx : cx - LIGHT_DIR[0] * R;
        const fgy1 = useDepthAxis ? cy : cy - LIGHT_DIR[1] * R;
        const bgx0 = useDepthAxis ? cx : cx + LIGHT_DIR[0] * R;
        const bgy0 = useDepthAxis ? cy : cy + LIGHT_DIR[1] * R;
        const bgx1 = useDepthAxis ? arcs.backPeakX : cx - LIGHT_DIR[0] * R;
        const bgy1 = useDepthAxis ? arcs.backPeakY : cy - LIGHT_DIR[1] * R;

        const frontHi = clamp((0.52 + 0.46 * lit) * (0.78 + 0.22 * lambert) * depthBoost, 0.28, 0.98);
        const seamMid = clamp(frontHi * 0.56, 0.18, 0.58);
        const backLo = clamp(seamMid * 0.42, 0.08, 0.28);

        const fg = frontGradRefs.current[i];
        if (fg) {
          fg.setAttribute("x1", fgx0.toFixed(2));
          fg.setAttribute("y1", fgy0.toFixed(2));
          fg.setAttribute("x2", fgx1.toFixed(2));
          fg.setAttribute("y2", fgy1.toFixed(2));
          const stops = fg.children;
          if (stops.length >= 3) {
            stops[0].setAttribute("stop-opacity", frontHi.toFixed(3));
            stops[1].setAttribute("stop-opacity", ((frontHi + seamMid) * 0.52).toFixed(3));
            stops[2].setAttribute("stop-opacity", seamMid.toFixed(3));
          }
        }

        const bg = backGradRefs.current[i];
        if (bg) {
          bg.setAttribute("x1", bgx0.toFixed(2));
          bg.setAttribute("y1", bgy0.toFixed(2));
          bg.setAttribute("x2", bgx1.toFixed(2));
          bg.setAttribute("y2", bgy1.toFixed(2));
          const stops = bg.children;
          if (stops.length >= 2) {
            stops[0].setAttribute("stop-opacity", seamMid.toFixed(3));
            stops[1].setAttribute("stop-opacity", backLo.toFixed(3));
          }
        }

        const backEl = backRefs.current[i];
        if (backEl) {
          backEl.setAttribute("d", arcs.backPath);
          backEl.setAttribute("stroke-width", (ringWeight * 0.92).toFixed(2));
        }

        const frontEl = frontRefs.current[i];
        if (frontEl) {
          frontEl.setAttribute("d", arcs.frontPath);
          frontEl.setAttribute("stroke-width", ringWeight.toFixed(2));
        }

        const specEl = specRefs.current[i];
        if (specEl) {
          specEl.setAttribute("d", arcs.specPath);
          specEl.setAttribute("stroke-width", (ringWeight * 0.34).toFixed(2));
          specEl.setAttribute(
            "stroke-opacity",
            (clamp(0.18 + 0.54 * lit * lambert, 0.08, 0.76) * arcs.specFade).toFixed(3),
          );
        }
      }

      // Update orthogonal trunnion pivot pins with continuous z-based opacity (zero swap flash at z = 0)
      for (let i = 0; i < count - 1; i++) {
        const M = mats[i];
        const rOuter = radii[i];
        const rInner = radii[i + 1];
        const axis: Vec3 = i % 2 === 0 ? [1, 0, 0] : [0, 1, 0];

        const aPos = applyMat(M, [axis[0] * rOuter, axis[1] * rOuter, 0]);
        const bPos = applyMat(M, [axis[0] * rInner, axis[1] * rInner, 0]);
        const aNeg = applyMat(M, [-axis[0] * rOuter, -axis[1] * rOuter, 0]);
        const bNeg = applyMat(M, [-axis[0] * rInner, -axis[1] * rInner, 0]);

        const zPos = (aPos[2] + bPos[2]) * 0.5;
        const zNeg = (aNeg[2] + bNeg[2]) * 0.5;
        const frontPair = zPos >= 0 ? [aPos, bPos] : [aNeg, bNeg];
        const backPair = zPos >= 0 ? [aNeg, bNeg] : [aPos, bPos];
        const zFront = zPos >= 0 ? zPos : zNeg;
        const zBack = zPos >= 0 ? zNeg : zPos;

        const pinW = Math.max(1.25, baseStroke * 0.44);
        const litPin = 0.55 + 0.45 * (p.lights[i] * 0.5 + p.lights[i + 1] * 0.5);
        const opBack = clamp((0.18 + 0.68 * smoothstep(-26, 26, zBack)) * litPin, 0.14, 0.88);
        const opFront = clamp((0.18 + 0.68 * smoothstep(-26, 26, zFront)) * litPin, 0.14, 0.92);

        const bp = backPinRefs.current[i];
        if (bp) {
          bp.setAttribute("x1", (cx + backPair[0][0]).toFixed(3));
          bp.setAttribute("y1", (cy + backPair[0][1]).toFixed(3));
          bp.setAttribute("x2", (cx + backPair[1][0]).toFixed(3));
          bp.setAttribute("y2", (cy + backPair[1][1]).toFixed(3));
          bp.setAttribute("stroke-width", pinW.toFixed(2));
          bp.setAttribute("stroke-opacity", opBack.toFixed(3));
        }

        const fp = frontPinRefs.current[i];
        if (fp) {
          fp.setAttribute("x1", (cx + frontPair[0][0]).toFixed(3));
          fp.setAttribute("y1", (cy + frontPair[0][1]).toFixed(3));
          fp.setAttribute("x2", (cx + frontPair[1][0]).toFixed(3));
          fp.setAttribute("y2", (cy + frontPair[1][1]).toFixed(3));
          fp.setAttribute("stroke-width", pinW.toFixed(2));
          fp.setAttribute("stroke-opacity", opFront.toFixed(3));
        }
      }

      // Stabilized central gyroscopic jewel
      const tgtCoreR = (small ? 3.2 : 2.8) * (0.82 + 0.18 * w) * (0.74 + 0.58 * eC) * (1 - 0.18 * squeeze);
      const tgtCoreOp = state === "paused" ? 0.46 : clamp(0.28 + 0.68 * eC, 0.2, 0.96);
      p.coreR = damp(p.coreR, tgtCoreR, damping * 1.1, dt);
      p.coreOp = damp(p.coreOp, tgtCoreOp, damping * 1.3, dt);

      if (coreRef.current) {
        coreRef.current.setAttribute("cx", cx.toFixed(2));
        coreRef.current.setAttribute("cy", cy.toFixed(2));
        coreRef.current.setAttribute("r", p.coreR.toFixed(2));
        coreRef.current.setAttribute("fill-opacity", p.coreOp.toFixed(3));
      }

      if (bezelRef.current) {
        const bezelR = clamp(45.2 * (1 - 0.08 * squeeze), 40, 46);
        bezelRef.current.setAttribute("r", bezelR.toFixed(2));
      }
    },
    { state, speed, damping, paused, weight: w, contrast, intensity, cellStep: 0.55 },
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
        {ringIndices.map((i) => (
          <Fragment key={`defs-${i}`}>
            <linearGradient
              id={`${uid}-bg-${i}`}
              ref={(node) => {
                backGradRefs.current[i] = node;
              }}
              x1="20"
              y1="20"
              x2="80"
              y2="80"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="currentColor" stopOpacity="0.32" />
              <stop offset="100%" stopColor="currentColor" stopOpacity="0.16" />
            </linearGradient>
            <linearGradient
              id={`${uid}-fg-${i}`}
              ref={(node) => {
                frontGradRefs.current[i] = node;
              }}
              x1="20"
              y1="20"
              x2="80"
              y2="80"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="currentColor" stopOpacity="0.92" />
              <stop offset="52%" stopColor="currentColor" stopOpacity="0.72" />
              <stop offset="100%" stopColor="currentColor" stopOpacity="0.46" />
            </linearGradient>
          </Fragment>
        ))}
      </defs>

      {/* Quiet circumsphere meridian bezel anchoring radial breathing */}
      <circle
        ref={bezelRef}
        cx="50"
        cy="50"
        r="45.2"
        fill="none"
        stroke="currentColor"
        strokeWidth={small ? 1.05 : 0.72}
        strokeOpacity={0.085}
      />

      {/* Exact back-to-front painter order: outer back -> inner back */}
      {ringIndices.map((i) => (
        <g key={`back-${count}-${i}`}>
          <path
            ref={(node) => {
              backRefs.current[i] = node;
            }}
            fill="none"
            stroke={`url(#${uid}-bg-${i})`}
            strokeWidth={3.2}
            strokeLinecap="butt"
          />
          {i < count - 1 && (
            <line
              ref={(node) => {
                backPinRefs.current[i] = node;
              }}
              stroke="currentColor"
              strokeWidth={1.5}
              strokeOpacity={0.28}
              strokeLinecap="round"
            />
          )}
        </g>
      ))}

      {/* Central stabilized gyroscopic jewel at z = 0 */}
      <circle ref={coreRef} cx="50" cy="50" r="3.6" fill="currentColor" fillOpacity={0.72} />

      {/* Exact back-to-front painter order: inner front -> outer front */}
      {reverseIndices.map((i) => (
        <g key={`front-${count}-${i}`}>
          {i < count - 1 && (
            <line
              ref={(node) => {
                frontPinRefs.current[i] = node;
              }}
              stroke="currentColor"
              strokeWidth={1.5}
              strokeOpacity={0.72}
              strokeLinecap="round"
            />
          )}
          <path
            ref={(node) => {
              frontRefs.current[i] = node;
            }}
            fill="none"
            stroke={`url(#${uid}-fg-${i})`}
            strokeWidth={3.5}
            strokeLinecap="butt"
          />
          <path
            ref={(node) => {
              specRefs.current[i] = node;
            }}
            fill="none"
            stroke="currentColor"
            strokeWidth={1.2}
            strokeOpacity={0.45}
            strokeLinecap="round"
          />
        </g>
      ))}
    </svg>
  );
}
