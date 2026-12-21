"use client";

import { useId, useMemo, useRef } from "react";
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

type Vec2 = [number, number];
type Vec3 = [number, number, number];
type Mat3 = [number, number, number, number, number, number, number, number, number];

const TAU = Math.PI * 2;
const LIGHT_3D: Vec3 = [-0.46, -0.58, 0.67];
const LIGHT_2D_X = -0.62;
const LIGHT_2D_Y = -0.785;

const MAX_SHEETS = 6;
const RING_SAMPLES = 12;
const SCAN_STEPS = 144;
const SHEET_STATIONS = 14;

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

function projectPoint(p: Vec3, cx: number, cy: number): Vec2 {
  const cam = 195;
  const s = cam / (cam - p[2]);
  return [cx + p[0] * s, cy + p[1] * s];
}

/**
 * C¹-continuous SVG cubic Bézier spline via Catmull-Rom tangents.
 */
function smoothSpline(pts: Vec2[], moveFirst: boolean, closed = false): string {
  const n = pts.length;
  if (n === 0) return "";
  let d = moveFirst
    ? `M${pts[0][0].toFixed(2)},${pts[0][1].toFixed(2)}`
    : `L${pts[0][0].toFixed(2)},${pts[0][1].toFixed(2)}`;
  if (n === 1) return d;
  if (n === 2) {
    return `${d} L${pts[1][0].toFixed(2)},${pts[1][1].toFixed(2)}`;
  }

  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const p0 = closed ? pts[(i - 1 + n) % n] : pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = closed ? pts[(i + 1) % n] : pts[i + 1];
    const p3 = closed ? pts[(i + 2) % n] : pts[Math.min(n - 1, i + 2)];

    const c1x = p1[0] + (p2[0] - p0[0]) / 6;
    const c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6;
    const c2y = p2[1] - (p3[1] - p1[1]) / 6;

    d += ` C${c1x.toFixed(2)},${c1y.toFixed(2)} ${c2x.toFixed(2)},${c2y.toFixed(2)} ${p2[0].toFixed(2)},${p2[1].toFixed(2)}`;
  }
  return closed ? `${d} Z` : d;
}

/**
 * Smooth periodic Catmull-Rom interpolation across the 12 damped ring samples
 * so energy flows continuously around the Möbius loop with zero jitter.
 */
function sampleRingEnergy(ringE: number[], angle: number): number {
  const n = ringE.length;
  const f = (posMod(angle, TAU) / TAU) * n;
  const i1 = Math.floor(f) % n;
  const u = f - Math.floor(f);
  const y0 = ringE[(i1 - 1 + n) % n];
  const y1 = ringE[i1];
  const y2 = ringE[(i1 + 1) % n];
  const y3 = ringE[(i1 + 2) % n];

  const u2 = u * u;
  const u3 = u2 * u;
  const val =
    0.5 *
    (2 * y1 +
      (-y0 + y2) * u +
      (2 * y0 - 5 * y1 + 4 * y2 - y3) * u2 +
      (-y0 + 3 * y1 - 3 * y2 + y3) * u3);
  return clamp(val, 0, 1);
}

/**
 * Resolve density to an odd half-twist count so every tier is a true
 * non-orientable one-sided Möbius surface: 1 (classic), 3 (tri-fold), 5 (braided).
 */
function resolveHalfTwists(density: number): number {
  if (density <= 2) return 1;
  if (density >= 4) return 5;
  return 3;
}

interface SheetDraw {
  zAvg: number;
  fillPath: string;
  fillRule: "nonzero" | "evenodd";
  edgeTop: string;
  edgeBot: string;
  spinePath: string;
  gx0: number;
  gy0: number;
  gx1: number;
  gy1: number;
  op0: number;
  op1: number;
  op2: number;
  rimOp: number;
  spineOp: number;
}

/**
 * Sculptural 3D Möbius Band — an unbroken non-orientable topological ribbon
 * whose twists, longitudinal light waves, and out-of-plane silk undulations
 * glide continuously around the loop.
 *
 * Cuts occur strictly at bisected zeros of the exact 2D projected signed ribbon
 * area σ(θ) = t_2D × b_2D = 0 under a bounded 3D sculptural tilt, guaranteeing
 * constant sheet count, zero bow-tie flips, and zero gradient strobing.
 */
export function StateformMobius({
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
  const halfTwists = resolveHalfTwists(density);
  const uid = useId();
  const w = clamp(weight, 0.6, 1.35);
  const small = typeof size === "number" && size <= 32;
  const rotate = useRotation(state, damping, 1.0);

  // Persistent damped pose for seamless zero-jump state transitions (A3)
  const pose = useRef({
    spin: 0.25,
    twistPhase: 0.4,
    flowPhase: 0.0,
    spinVel: 0,
    twistVel: 0,
    flowVel: 0,
    tiltX: 0.34,
    tiltY: -0.14,
    waveAmp: 2.6,
    swell: 1,
    widthScale: 1,
    shiftX: 0,
    shiftY: 0,
    ringE: Array.from({ length: RING_SAMPLES }, () => 0.52),
  });

  const sheetPool = useMemo(() => Array.from({ length: MAX_SHEETS }, (_, i) => i), []);
  const fillRefs = useRef<(SVGPathElement | null)[]>([]);
  const rimTopRefs = useRef<(SVGPathElement | null)[]>([]);
  const rimBotRefs = useRef<(SVGPathElement | null)[]>([]);
  const spineRefs = useRef<(SVGPathElement | null)[]>([]);
  const gradRefs = useRef<(SVGLinearGradientElement | null)[]>([]);
  const bezelRef = useRef<SVGCircleElement>(null);

  const svgRef = useStateformClock(
    (tick) => {
      const { t, step, dt, sample } = tick;
      const baseSpin = rotate(tick);
      const amp = 0.35 + 0.65 * clamp(intensity, 0, 1);
      const p = pose.current;

      const lock = state === "verifying" ? alignment(t) : 0;
      const squeeze = state === "compacting" ? compression(t) * amp : 0;
      const execB = state === "executing" ? executionBeat(t) * amp : 0;
      const ho = state === "tool-calling" ? handoff(t) * amp : 0;

      // Update 12 damped circular energy samples smoothly
      const isPaused = STATEFORM_METADATA[state].id === "paused";
      const releaseMul =
        state === "searching" || state === "streaming" || state === "reading"
          ? 0.56
          : state === "executing" || state === "coding"
            ? 1.25
            : 0.85;

      let eSumAll = 0;
      let gxAcc = 0;
      let gyAcc = 0;
      for (let m = 0; m < RING_SAMPLES; m++) {
        const ang = (m / RING_SAMPLES) * TAU;
        const ca = Math.cos(ang);
        const sa = Math.sin(ang);
        const rawE = isPaused ? 0.42 : sample(0.76 * ca, 0.76 * sa).e;
        const crisp = smoothstep(0.05, 0.95, rawE);
        const rate = crisp > p.ringE[m] ? 1.55 : releaseMul;
        p.ringE[m] = damp(p.ringE[m], crisp, damping * rate, dt);
        eSumAll += p.ringE[m];
        gxAcc += p.ringE[m] * ca;
        gyAcc += p.ringE[m] * sa;
      }
      const eAvg = eSumAll / RING_SAMPLES;
      const eC = sample(0, 0).e;
      const gradX = clamp((gxAcc / RING_SAMPLES) * 2.4, -1, 1);
      const gradY = clamp((gyAcc / RING_SAMPLES) * 2.4, -1, 1);

      // Co-directional fluid kinematics:
      // Twist phase advances briskly with a minus sign in φ = (k/2)θ - twistPhase
      // so the sculpted folds glide smoothly IN THE SAME DIRECTION as spin rather
      // than cancelling out, paired with a traveling silk undulation (flowPhase).
      let tgtSpinRate = 0.42;
      let tgtTwistRate = 1.65;
      let tgtFlowRate = 2.0;
      let tgtWaveAmp = 2.6 * amp;
      let tgtTiltX = 0.34 + gradY * 0.2 * amp;
      let tgtTiltY = -0.14 - gradX * 0.2 * amp;
      let tgtSwell = 1;
      let tgtWidth = 1;
      let tgtShiftX = 0;
      let tgtShiftY = 0;

      switch (state) {
        case "idle": {
          tgtSpinRate = 0.22;
          tgtTwistRate = 0.82;
          tgtFlowRate = 1.1;
          tgtWaveAmp = 2.0 * amp;
          tgtTiltX = 0.3 + 0.08 * Math.sin(t * 1.31) * amp;
          tgtTiltY = -0.14 + 0.07 * Math.cos(t * 1.31) * amp;
          tgtSwell = 0.93 + 0.1 * eC;
          tgtWidth = 0.9 + 0.18 * eC;
          break;
        }
        case "listening": {
          tgtSpinRate = 0.3;
          tgtTwistRate = 1.35;
          tgtFlowRate = 2.4;
          tgtWaveAmp = 3.2 * amp;
          tgtTiltX = 0.28 + 0.12 * Math.sin(t * 2.2) * amp;
          tgtTiltY = -0.12 * Math.cos(t * 2.2) * amp;
          tgtSwell = 0.91 + 0.14 * eAvg;
          tgtWidth = 0.86 + 0.26 * eAvg;
          break;
        }
        case "uploading": {
          tgtSpinRate = 0.26;
          tgtTwistRate = 2.35;
          tgtFlowRate = 3.1;
          tgtWaveAmp = 3.4 * amp;
          tgtTiltX = -0.36 - 0.1 * Math.sin(t * 2.4) * amp;
          tgtTiltY = 0;
          tgtShiftY = -2.4 * amp;
          break;
        }
        case "paused": {
          tgtSpinRate = 0;
          tgtTwistRate = 0;
          tgtFlowRate = 0;
          tgtWaveAmp = 0.8;
          tgtTiltX = 0.34;
          tgtTiltY = -0.14;
          tgtSwell = 0.93;
          tgtWidth = 0.86;
          break;
        }
        case "reading": {
          const scan = Math.sin(posMod(t * 0.54, 1) * TAU);
          tgtSpinRate = 0.18;
          tgtTwistRate = 1.15;
          tgtFlowRate = 1.9;
          tgtWaveAmp = 2.8 * amp;
          tgtTiltX = 0.38 * scan * amp;
          tgtTiltY = -0.1;
          tgtShiftY = 2.8 * gradY * amp;
          break;
        }
        case "memory": {
          const tide = Math.cos(t * 1.5);
          tgtSpinRate = 0.45 * tide;
          tgtTwistRate = 2.1 * tide;
          tgtFlowRate = 2.2 * tide;
          tgtWaveAmp = 3.2 * amp;
          tgtTiltX = 0.32 + 0.14 * Math.sin(t * 1.5) * amp;
          tgtTiltY = 0.2 * tide * amp;
          break;
        }
        case "compacting": {
          tgtSpinRate = 0.3 * (1 - 0.82 * squeeze);
          tgtTwistRate = 1.2 * (1 - 0.85 * squeeze);
          tgtFlowRate = 1.5 * (1 - 0.85 * squeeze);
          tgtWaveAmp = 2.6 * (1 - 0.85 * squeeze) * amp;
          tgtTiltX = 0.22 + 0.28 * squeeze;
          tgtTiltY = 0;
          tgtSwell = 1 - 0.27 * squeeze;
          tgtWidth = 1 - 0.22 * squeeze;
          break;
        }
        case "thinking": {
          tgtSpinRate = 0.52;
          tgtTwistRate = 2.15;
          tgtFlowRate = 2.6;
          tgtWaveAmp = 3.2 * amp;
          tgtTiltX = 0.34 + 0.13 * Math.sin(t * 1.1) * amp;
          tgtTiltY = -0.16 + 0.13 * Math.cos(t * 0.88) * amp;
          break;
        }
        case "planning": {
          const beat = posMod(t / 0.62, 4);
          const clear = 1 - smoothstep(3, 4, beat);
          const built =
            (smoothstep(0, 0.56, beat) +
              smoothstep(1, 1.56, beat) +
              smoothstep(2, 2.56, beat)) /
            3;
          tgtSpinRate = 0.38;
          tgtTwistRate = 1.75;
          tgtFlowRate = 2.1;
          tgtWaveAmp = (1.6 + 1.8 * built * clear) * amp;
          tgtTiltX = 0.44 - 0.26 * built * clear;
          tgtTiltY = -0.14 * (1 - 0.6 * built * clear);
          tgtSwell = 0.9 + 0.14 * built * clear;
          tgtWidth = 0.88 + 0.22 * built * clear;
          break;
        }
        case "verifying": {
          tgtSpinRate = 0.72 * (1 - 0.9 * lock);
          tgtTwistRate = 2.0 * (1 - 0.92 * lock);
          tgtFlowRate = 2.2 * (1 - 0.9 * lock);
          tgtWaveAmp = 3.0 * (1 - lock) * amp;
          tgtTiltX = 0.42 * (1 - lock) + 0.08 * lock;
          tgtTiltY = -0.22 * (1 - lock);
          tgtSwell = 0.95 + 0.08 * lock;
          tgtWidth = 0.92 + 0.16 * lock;
          break;
        }
        case "searching": {
          tgtSpinRate = 0.85;
          tgtTwistRate = 1.85;
          tgtFlowRate = 2.8;
          tgtWaveAmp = 2.8 * amp;
          tgtTiltX = 0.34 * Math.sin(t * 1.6) * amp;
          tgtTiltY = 0.34 * Math.cos(t * 1.6) * amp;
          break;
        }
        case "browsing": {
          const fx = Math.sin(t * 1.35) * 0.44;
          const fy = Math.cos(t * 0.95) * 0.44;
          tgtSpinRate = 0.28;
          tgtTwistRate = 1.25;
          tgtFlowRate = 1.6;
          tgtWaveAmp = 2.2 * amp;
          tgtTiltX = 0.18 + fy * 0.56 * amp;
          tgtTiltY = -fx * 0.56 * amp;
          tgtShiftX = fx * 6.0 * amp;
          tgtShiftY = fy * 6.0 * amp;
          break;
        }
        case "streaming": {
          tgtSpinRate = 0.88;
          tgtTwistRate = 2.95;
          tgtFlowRate = 3.8;
          tgtWaveAmp = 3.6 * amp;
          tgtTiltX = 0.26;
          tgtTiltY = -0.22 * amp;
          break;
        }
        case "coding": {
          const cyc = (posMod(t / 0.19, 12) / 12) * TAU;
          tgtSpinRate = 0.48;
          tgtTwistRate = 2.1;
          tgtFlowRate = 2.5;
          tgtWaveAmp = 2.4 * amp;
          tgtTiltX = 0.24 + 0.18 * Math.sin(cyc) * amp;
          tgtTiltY = -0.18 * Math.cos(cyc) * amp;
          break;
        }
        case "executing": {
          tgtSpinRate = 0.28;
          tgtTwistRate = 1.35;
          tgtFlowRate = 1.8;
          tgtWaveAmp = 2.8 * amp;
          tgtTiltX = 0.14 + 0.34 * execB;
          tgtTiltY = -0.24 * execB;
          tgtWidth = 0.94 + 0.16 * Math.abs(execB);
          break;
        }
        case "tool-calling": {
          tgtSpinRate = 0.26;
          tgtTwistRate = 1.55;
          tgtFlowRate = 2.2;
          tgtWaveAmp = 2.6 * amp;
          tgtTiltX = 0.26;
          tgtTiltY = -0.34 * ho;
          tgtShiftX = ho * 6.4;
          break;
        }
        case "delegating": {
          tgtSpinRate = 0.62;
          tgtTwistRate = 2.25;
          tgtFlowRate = 2.9;
          tgtWaveAmp = 3.4 * amp;
          tgtTiltX = 0.3;
          tgtTiltY = -0.12;
          tgtSwell = 0.95 + 0.08 * Math.sin(t * 2.1) * amp;
          break;
        }
        case "approval": {
          const cycle = posMod(t, 3.2);
          const hold = smoothstep(0, 0.88, cycle) * (1 - smoothstep(1.7, 2.8, cycle)) * amp;
          tgtSpinRate = 0.18 * (1 - 0.7 * hold);
          tgtTwistRate = 0.72 * (1 - 0.7 * hold);
          tgtFlowRate = 0.9 * (1 - 0.7 * hold);
          tgtWaveAmp = 2.0 * (1 - 0.65 * hold) * amp;
          tgtTiltX = 0.38 * (1 - 0.62 * hold);
          tgtTiltY = -0.16 * (1 - 0.62 * hold);
          tgtSwell = 0.93 + 0.1 * hold;
          tgtWidth = 0.9 + 0.18 * hold;
          break;
        }
        case "asking": {
          const lift =
            smoothstep(0.08, 0.72, posMod(t, 2.8)) *
            (1 - smoothstep(0.72, 1.76, posMod(t, 2.8))) *
            amp;
          tgtSpinRate = 0.28;
          tgtTwistRate = 1.15;
          tgtFlowRate = 1.4;
          tgtWaveAmp = (2.0 + 1.4 * lift) * amp;
          tgtTiltX = 0.34 - 0.32 * lift;
          tgtTiltY = -0.22 * lift;
          tgtShiftX = 1.8 * lift;
          tgtShiftY = -2.8 * lift;
          break;
        }
        case "success": {
          const rise = smoothstep(0.18, 0.8, t);
          tgtSpinRate = 0.65 * (1 - rise);
          tgtTwistRate = 1.8 * (1 - rise);
          tgtFlowRate = 2.0 * (1 - rise);
          tgtWaveAmp = 2.8 * (1 - 0.75 * rise) * amp;
          tgtTiltX = 0.42 * (1 - rise) + 0.16 * rise;
          tgtTiltY = -0.18 * (1 - rise) - 0.06 * rise;
          tgtSwell = 0.93 + 0.11 * eC;
          tgtWidth = 0.9 + 0.2 * eC;
          break;
        }
        case "warning": {
          const cycle = posMod(t, 1.65);
          const swell = smoothstep(0, 0.4, cycle) * (1 - smoothstep(0.4, 1.32, cycle)) * amp;
          tgtSpinRate = 0.26;
          tgtTwistRate = 1.15;
          tgtFlowRate = 1.8;
          tgtWaveAmp = (2.0 + 1.6 * swell) * amp;
          tgtTiltX = 0.28 + 0.18 * swell;
          tgtTiltY = -0.14;
          tgtSwell = 0.93 + 0.09 * swell;
          break;
        }
        case "error": {
          const cycle = posMod(t, 2.85);
          const stop = smoothstep(0.06, 0.21, cycle) * (1 - smoothstep(0.34, 0.56, cycle));
          const retry = smoothstep(0.56, 0.74, cycle) * (1 - smoothstep(0.74, 1.36, cycle));
          const force = t < 2.85 ? 1 : 0.62;
          const rec = (stop + 0.57 * retry) * force * amp;
          tgtSpinRate = 0.08;
          tgtTwistRate = 0.32;
          tgtFlowRate = 0.45;
          tgtWaveAmp = 1.4 * amp;
          tgtTiltX = 0.22 + 0.32 * rec;
          tgtTiltY = 0.3 * rec;
          tgtSwell = 1 - 0.18 * rec;
          tgtWidth = 1 - 0.24 * rec;
          tgtShiftX = -2.6 * rec;
          break;
        }
        case "cancelled": {
          const fade = smoothstep(0, 0.85, t);
          tgtSpinRate = 0.14 * (1 - fade);
          tgtTwistRate = 0.45 * (1 - fade);
          tgtFlowRate = 0.6 * (1 - fade);
          tgtWaveAmp = 2.2 * (1 - 0.8 * fade) * amp;
          tgtTiltX = 0.28 + 0.16 * fade;
          tgtTiltY = -0.1;
          tgtSwell = 0.96 - 0.15 * fade;
          tgtWidth = 0.92 - 0.24 * fade;
          break;
        }
      }

      // Enforce exact fold-stability bound on combined 3D tilt magnitude
      const maxTilt = halfTwists === 1 ? 0.34 : 0.54;
      const tiltMag = Math.hypot(tgtTiltX, tgtTiltY);
      if (tiltMag > maxTilt) {
        const s = maxTilt / tiltMag;
        tgtTiltX *= s;
        tgtTiltY *= s;
      }

      // Integrate continuous phases strictly with `step` (A2)
      const brake = state === "error" ? 2.2 : 0.85;
      p.spinVel = damp(p.spinVel, tgtSpinRate, damping * brake, dt);
      p.twistVel = damp(p.twistVel, tgtTwistRate, damping * brake, dt);
      p.flowVel = damp(p.flowVel, tgtFlowRate, damping * brake, dt);

      if (!Number.isFinite(dt)) {
        p.spin = 0.25 + 0.45 * baseSpin + 0.32 * t * tgtSpinRate;
        p.twistPhase = 0.4 + 0.55 * t * tgtTwistRate;
        p.flowPhase = 0.6 * t * tgtFlowRate;
      } else {
        p.spin = (p.spin + step * p.spinVel) % TAU;
        p.twistPhase = (p.twistPhase + step * p.twistVel) % TAU;
        p.flowPhase = (p.flowPhase + step * p.flowVel) % TAU;
      }

      const crispMul = state === "executing" || state === "coding" || state === "error" ? 1.25 : 1.0;
      p.tiltX = damp(p.tiltX, tgtTiltX, damping * 0.92 * crispMul, dt);
      p.tiltY = damp(p.tiltY, tgtTiltY, damping * 0.92 * crispMul, dt);
      p.waveAmp = damp(p.waveAmp, tgtWaveAmp, damping * 0.9, dt);
      p.swell = damp(p.swell, tgtSwell, damping * 1.05, dt);
      p.widthScale = damp(p.widthScale, tgtWidth, damping * 1.1, dt);
      p.shiftX = damp(p.shiftX, tgtShiftX, damping * 0.92, dt);
      p.shiftY = damp(p.shiftY, tgtShiftY, damping * 0.92, dt);

      const liveMag = Math.hypot(p.tiltX, p.tiltY);
      const tiltScale = liveMag > maxTilt ? maxTilt / liveMag : 1;
      const M = mulMat(
        rotX(p.tiltX * tiltScale),
        mulMat(rotY(p.tiltY * tiltScale), rotZ(p.spin)),
      );

      const cx = 50 + p.shiftX;
      const cy = 50 + p.shiftY;
      const baseR = (halfTwists === 5 ? 30.8 : halfTwists === 1 ? 29.0 : 30.0) * p.swell;
      const baseHW =
        (halfTwists === 5 ? 6.2 : halfTwists === 1 ? 7.8 : 7.2) *
        (0.8 + 0.2 * w) *
        p.widthScale;
      const waveAmp = p.waveAmp;

      // Continuous surface evaluator with fluid silk undulation + co-directional twist flow
      const evalSurface = (theta: number) => {
        const ct = Math.cos(theta);
        const st = Math.sin(theta);
        const e = sampleRingEnergy(p.ringE, theta + p.spin);
        // Traveling fluid crest glides along the ribbon band itself
        const flowRipple = 0.5 + 0.5 * Math.sin(2 * theta - p.flowPhase);
        const R = baseR * (0.89 + 0.17 * e + 0.03 * flowRipple);
        const hw = baseHW * (0.68 + 0.58 * e);
        const zWave = waveAmp * Math.sin(2 * theta - p.flowPhase * 0.85);
        // Minus sign so folds glide smoothly WITH +spin instead of cancelling out
        const phi = (halfTwists * 0.5) * theta - p.twistPhase;
        const cp = Math.cos(phi);
        const sp = Math.sin(phi);

        const pTop3 = applyMat(M, [(R + hw * cp) * ct, (R + hw * cp) * st, zWave + hw * sp]);
        const pBot3 = applyMat(M, [(R - hw * cp) * ct, (R - hw * cp) * st, zWave - hw * sp]);
        const pMid3 = applyMat(M, [R * ct, R * st, zWave]);

        const top = projectPoint(pTop3, cx, cy);
        const bot = projectPoint(pBot3, cx, cy);
        const mid = projectPoint(pMid3, cx, cy);

        // Smooth symmetric double-sided reflectance (zero sign-flip flash)
        const nWorld = applyMat(M, [-sp * ct, -sp * st, cp]);
        const face = Math.tanh(nWorld[2] * 4);
        const lambert = clamp(
          ((nWorld[0] * face * LIGHT_3D[0] +
            nWorld[1] * face * LIGHT_3D[1] +
            Math.abs(nWorld[2]) * LIGHT_3D[2]) +
            1) *
            0.5,
          0,
          1,
        );

        return { top, bot, mid, z: pMid3[2], lambert, e, flowRipple };
      };

      const evalSigma = (theta: number): number => {
        const eps = 1e-3;
        const a = evalSurface(theta - eps);
        const b = evalSurface(theta + eps);
        const c = evalSurface(theta);
        const tx = b.mid[0] - a.mid[0];
        const ty = b.mid[1] - a.mid[1];
        const bx = c.top[0] - c.bot[0];
        const by = c.top[1] - c.bot[1];
        return tx * by - ty * bx;
      };

      // Locate exact bisected zeros of σ(θ) = 0 on [0, 2π)
      const roots: number[] = [];
      let prevSig = evalSigma(0);
      for (let i = 1; i <= SCAN_STEPS; i++) {
        const thHi = (i / SCAN_STEPS) * TAU;
        const sig = evalSigma(thHi);
        if ((prevSig >= 0 && sig < 0) || (prevSig < 0 && sig >= 0)) {
          let lo = ((i - 1) / SCAN_STEPS) * TAU;
          let hi = thHi;
          let slo = prevSig;
          for (let b = 0; b < 10; b++) {
            const mid = (lo + hi) * 0.5;
            const sm = evalSigma(mid);
            if ((slo >= 0 && sm >= 0) || (slo < 0 && sm < 0)) {
              lo = mid;
              slo = sm;
            } else {
              hi = mid;
            }
          }
          roots.push((lo + hi) * 0.5);
        }
        prevSig = sig;
      }

      const sheets: SheetDraw[] = [];

      if (halfTwists === 1 && roots.length === 1) {
        const r0 = roots[0];
        const boundary: Vec2[] = [];
        const spinePts: Vec2[] = [];
        const N1 = 44;
        let zSum = 0;
        let eSum = 0;
        let lSum = 0;
        let cxAcc = 0;
        let cyAcc = 0;
        let minProj = Infinity;
        let maxProj = -Infinity;

        for (let i = 0; i < N1; i++) {
          const th = r0 + (i / N1) * TAU * 2;
          const s = evalSurface(th);
          boundary.push(s.top);
          if (i < N1 / 2) spinePts.push(s.mid);
          zSum += s.z;
          eSum += s.e;
          lSum += s.lambert;
          cxAcc += s.mid[0];
          cyAcc += s.mid[1];
          const pr = s.top[0] * LIGHT_2D_X + s.top[1] * LIGHT_2D_Y;
          if (pr < minProj) minProj = pr;
          if (pr > maxProj) maxProj = pr;
        }

        const midX = cxAcc / N1;
        const midY = cyAcc / N1;
        const span = Math.max(12, (maxProj - minProj) * 0.5);
        const eMean = eSum / N1;
        const lMean = lSum / N1;
        const baseBright = (0.5 + 0.44 * lMean) * (0.46 + 0.64 * eMean);
        const op0 = clamp(baseBright * 1.2 + 0.14, 0.22, 0.94);
        const op1 = clamp(baseBright * 0.76, 0.15, 0.68);
        const op2 = clamp(baseBright * 0.34, 0.09, 0.38);

        const closedLoop = smoothSpline(boundary, true, true);
        sheets.push({
          zAvg: zSum / N1,
          fillPath: closedLoop,
          fillRule: "evenodd",
          edgeTop: closedLoop,
          edgeBot: "",
          spinePath: smoothSpline(spinePts, true, true),
          gx0: midX + span * LIGHT_2D_X,
          gy0: midY + span * LIGHT_2D_Y,
          gx1: midX - span * LIGHT_2D_X,
          gy1: midY - span * LIGHT_2D_Y,
          op0,
          op1,
          op2,
          rimOp: clamp(op0 * 0.86 + 0.12, 0.22, 0.96),
          spineOp: clamp(0.16 + 0.36 * eMean, 0.1, 0.52),
        });
      } else if (roots.length >= 2) {
        const count = Math.min(roots.length, MAX_SHEETS);
        for (let j = 0; j < count; j++) {
          const th0 = roots[j];
          const th1 = j + 1 < roots.length ? roots[j + 1] : roots[0] + TAU;
          const topPts: Vec2[] = [];
          const botPts: Vec2[] = [];
          const midPts: Vec2[] = [];

          let zSum = 0;
          let eStart = 0;
          let eMid = 0;
          let eEnd = 0;
          let lSum = 0;
          let flowMid = 0;

          for (let i = 0; i <= SHEET_STATIONS; i++) {
            const frac = i / SHEET_STATIONS;
            const th = th0 + frac * (th1 - th0);
            const s = evalSurface(th);
            topPts.push(s.top);
            botPts.push(s.bot);
            midPts.push(s.mid);
            zSum += s.z;
            lSum += s.lambert;

            // Smooth longitudinal energy projection along the sheet (start -> mid -> end)
            // so traveling light waves glide continuously from fold to fold with zero flicker.
            const tone = s.e * (0.72 + 0.28 * s.flowRipple);
            const wStart = Math.max(0, 1 - frac * 2);
            const wEnd = Math.max(0, frac * 2 - 1);
            const wMid = 1 - Math.abs(frac * 2 - 1);
            eStart += tone * wStart;
            eMid += tone * wMid;
            eEnd += tone * wEnd;
            flowMid += s.flowRipple * wMid;
          }

          const nPts = SHEET_STATIONS + 1;
          const zAvg = zSum / nPts;
          const lMean = lSum / nPts;
          const normS = SHEET_STATIONS * 0.25 + 0.5;
          const normM = SHEET_STATIONS * 0.5 + 0.5;
          const litStart = clamp(eStart / normS, 0, 1);
          const litMid = clamp(eMid / normM, 0, 1);
          const litEnd = clamp(eEnd / normS, 0, 1);
          const fMid = clamp(flowMid / normM, 0, 1);

          const depth = smoothstep(-28, 28, zAvg);
          const env = (0.3 + 0.58 * depth) * (0.5 + 0.5 * lMean);

          // Gradient runs smoothly along the sheet's own continuous fold-to-fold tangent
          // so brightness visibly streams along the Möbius ribbon from lobe to lobe!
          const pA = midPts[0];
          const pB = midPts[midPts.length - 1];
          let gx0 = pA[0];
          let gy0 = pA[1];
          let gx1 = pB[0];
          let gy1 = pB[1];
          if (Math.hypot(gx1 - gx0, gy1 - gy0) < 4) {
            gx0 = pA[0] + 10 * LIGHT_2D_X;
            gy0 = pA[1] + 10 * LIGHT_2D_Y;
            gx1 = pA[0] - 10 * LIGHT_2D_X;
            gy1 = pA[1] - 10 * LIGHT_2D_Y;
          }

          // Taper slightly into shadowed folds at ends while glowing brightly through the flowing belly
          const op0 = clamp(env * (0.38 + 0.88 * litStart), 0.1, 0.92);
          const op1 = clamp(env * (0.52 + 1.08 * litMid) + 0.1 * depth * fMid, 0.16, 0.96);
          const op2 = clamp(env * (0.38 + 0.88 * litEnd), 0.1, 0.92);
          const rimOp = clamp(Math.max(op0, op1, op2) * 0.88 + 0.14 * depth, 0.18, 0.98);
          const spineOp = clamp(env * (0.28 + 0.65 * fMid * litMid), 0.08, 0.58);

          const botRev = [...botPts].reverse();
          const fillPath = `${smoothSpline(topPts, true)} ${smoothSpline(botRev, false)} Z`;
          const edgeTop = smoothSpline(topPts, true);
          const edgeBot = smoothSpline(botPts, true);
          const spinePath = smoothSpline(midPts, true);

          sheets.push({
            zAvg,
            fillPath,
            fillRule: "nonzero",
            edgeTop,
            edgeBot,
            spinePath,
            gx0,
            gy0,
            gx1,
            gy1,
            op0,
            op1,
            op2,
            rimOp,
            spineOp,
          });
        }
      }

      // Sort sheets back-to-front by smooth depth
      sheets.sort((a, b) => a.zAvg - b.zAvg);

      const rimWidth = (small ? 1.45 : 0.92) * (0.78 + 0.22 * w);
      const spineWidth = (small ? 0.95 : 0.68) * (0.78 + 0.22 * w);

      for (let i = 0; i < MAX_SHEETS; i++) {
        const fillEl = fillRefs.current[i];
        const rimT = rimTopRefs.current[i];
        const rimB = rimBotRefs.current[i];
        const spine = spineRefs.current[i];
        const grad = gradRefs.current[i];

        const s = sheets[i];
        if (!s) {
          if (fillEl) fillEl.setAttribute("d", "");
          if (rimT) rimT.setAttribute("d", "");
          if (rimB) rimB.setAttribute("d", "");
          if (spine) spine.setAttribute("d", "");
          continue;
        }

        if (grad) {
          grad.setAttribute("x1", s.gx0.toFixed(2));
          grad.setAttribute("y1", s.gy0.toFixed(2));
          grad.setAttribute("x2", s.gx1.toFixed(2));
          grad.setAttribute("y2", s.gy1.toFixed(2));
          const stops = grad.children;
          if (stops.length >= 3) {
            stops[0].setAttribute("stop-opacity", s.op0.toFixed(3));
            stops[1].setAttribute("stop-opacity", s.op1.toFixed(3));
            stops[2].setAttribute("stop-opacity", s.op2.toFixed(3));
          }
        }

        if (fillEl) {
          fillEl.setAttribute("d", s.fillPath);
          fillEl.setAttribute("fill-rule", s.fillRule);
        }
        if (rimT) {
          rimT.setAttribute("d", s.edgeTop);
          rimT.setAttribute("stroke-width", rimWidth.toFixed(2));
          rimT.setAttribute("stroke-opacity", s.rimOp.toFixed(3));
        }
        if (rimB) {
          rimB.setAttribute("d", s.edgeBot);
          rimB.setAttribute("stroke-width", (rimWidth * 0.84).toFixed(2));
          rimB.setAttribute("stroke-opacity", (s.rimOp * 0.8).toFixed(3));
        }
        if (spine) {
          spine.setAttribute("d", s.spinePath);
          spine.setAttribute("stroke-width", spineWidth.toFixed(2));
          spine.setAttribute("stroke-opacity", s.spineOp.toFixed(3));
        }
      }

      if (bezelRef.current) {
        const bezelR = clamp(45.2 * (1 - 0.08 * squeeze), 40, 46);
        bezelRef.current.setAttribute("r", bezelR.toFixed(2));
      }
    },
    { state, speed, damping, paused, weight: w, contrast, intensity, cellStep: 0.5 },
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
        {sheetPool.map((i) => (
          <linearGradient
            key={`mg-${i}`}
            id={`${uid}-s-${i}`}
            ref={(node) => {
              gradRefs.current[i] = node;
            }}
            x1="20"
            y1="20"
            x2="80"
            y2="80"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="currentColor" stopOpacity="0.46" />
            <stop offset="50%" stopColor="currentColor" stopOpacity="0.86" />
            <stop offset="100%" stopColor="currentColor" stopOpacity="0.42" />
          </linearGradient>
        ))}
      </defs>

      {/* Quiet circular architectural bezel anchoring the floating Möbius band */}
      <circle
        ref={bezelRef}
        cx="50"
        cy="50"
        r="45.2"
        fill="none"
        stroke="currentColor"
        strokeWidth={small ? 1.05 : 0.72}
        strokeOpacity={0.08}
      />

      {/* Painter-ordered silky Bézier sheets with flowing optical spine */}
      {sheetPool.map((i) => (
        <g key={`sheet-${i}`}>
          <path
            ref={(node) => {
              fillRefs.current[i] = node;
            }}
            fill={`url(#${uid}-s-${i})`}
          />
          <path
            ref={(node) => {
              spineRefs.current[i] = node;
            }}
            fill="none"
            stroke="currentColor"
            strokeWidth={0.7}
            strokeOpacity={0.34}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            ref={(node) => {
              rimTopRefs.current[i] = node;
            }}
            fill="none"
            stroke="currentColor"
            strokeWidth={0.92}
            strokeOpacity={0.72}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            ref={(node) => {
              rimBotRefs.current[i] = node;
            }}
            fill="none"
            stroke="currentColor"
            strokeWidth={0.78}
            strokeOpacity={0.56}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      ))}
    </svg>
  );
}
