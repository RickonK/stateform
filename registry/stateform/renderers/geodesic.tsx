"use client";

import { createRef, useId, useMemo, useRef } from "react";
import {
  alignment,
  compression,
  executionBeat,
  handoff,
  STATEFORM_METADATA,
} from "../engine/fields";
import { clamp, damp, smoothstep } from "../engine/math";
import { useRotation } from "../engine/rotation";
import type { StateformRendererProps, StateformState } from "../engine/types";
import { useStateformClock } from "../engine/use-clock";

// Velocity-integrated pitch rates (around X axis) so the polyhedron tumbles
// vertically across Y as well as spinning horizontally, without angle jumps.
const PITCH_RATES: Partial<Record<StateformState, number>> = {
  thinking: 0.68,
  searching: 0.56,
  reading: 0.84,
  uploading: -0.92,
  executing: 0.48,
  verifying: 0.42,
  delegating: 0.36,
  browsing: 0.28,
  planning: 0.22,
  coding: 0.16,
};

type Vec3 = [number, number, number];

interface PolyFaceDef {
  /** Outward unit face normal in body frame */
  normal: Vec3;
  /** Face centroid on the unit polyhedron (|centroid| = inradius) */
  centroid: Vec3;
  /** Vertex offsets relative to centroid (perpendicular to normal) */
  offsets: Vec3[];
  /** Balanced 2-bank parity (+1 / -1) for alternating beats and alignment */
  parity: number;
}

interface PolyFaceState {
  radius: number;
  scale: number;
  light: number;
}

function dot3(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function cross3(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function normalize3(v: Vec3): Vec3 {
  const len = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / len, v[1] / len, v[2] / len];
}

function sub3(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function rotateX(v: Vec3, rad: number): Vec3 {
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return [v[0], v[1] * c - v[2] * s, v[1] * s + v[2] * c];
}

/**
 * Deterministic balanced 2-bank coloring (+1 / -1) maximizing opposite-sign
 * face adjacencies so parity beats alternate crisply across any Platonic solid.
 */
function assignBalancedParity(normals: Vec3[], cosNeighborThreshold: number): number[] {
  const n = normals.length;
  const adj: number[][] = Array.from({ length: n }, () => []);
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      if (dot3(normals[i], normals[j]) > cosNeighborThreshold) {
        adj[i].push(j);
        adj[j].push(i);
      }
    }
  }
  const color = Array.from({ length: n }, (_, i) => (i % 2 === 0 ? 1 : -1));
  // Local swap search preserves exact 50/50 balance while maximizing cut edges.
  for (let pass = 0; pass < 6; pass++) {
    let improved = false;
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        if (color[i] === color[j]) continue;
        let sameBefore = 0;
        let sameAfter = 0;
        for (const nb of adj[i]) {
          if (nb === j) continue;
          if (color[nb] === color[i]) sameBefore++;
          if (color[nb] === color[j]) sameAfter++;
        }
        for (const nb of adj[j]) {
          if (nb === i) continue;
          if (color[nb] === color[j]) sameBefore++;
          if (color[nb] === color[i]) sameAfter++;
        }
        if (sameAfter < sameBefore) {
          const tmp = color[i];
          color[i] = color[j];
          color[j] = tmp;
          improved = true;
        }
      }
    }
    if (!improved) break;
  }
  return color;
}

function makeFaceDef(verts: Vec3[], parity: number): PolyFaceDef {
  const m = verts.length;
  let cx = 0;
  let cy = 0;
  let cz = 0;
  for (const v of verts) {
    cx += v[0];
    cy += v[1];
    cz += v[2];
  }
  const centroid: Vec3 = [cx / m, cy / m, cz / m];
  const normal = normalize3(centroid);

  // Guarantee outward counter-clockwise winding relative to normal.
  const ordered = verts.slice();
  const w = cross3(sub3(ordered[1], ordered[0]), sub3(ordered[2], ordered[0]));
  if (dot3(w, normal) < 0) ordered.reverse();

  return {
    normal,
    centroid,
    offsets: ordered.map((v) => sub3(v, centroid)),
    parity,
  };
}

/**
 * Generates exact unit-sphere Platonic polyhedra aligned symmetrically to the Y axis:
 *   8  -> Regular Octahedron (8 equilateral triangles)
 *   12 -> Regular Dodecahedron (12 regular pentagons, dual of icosahedron)
 *   20 -> Regular Icosahedron (20 equilateral triangles)
 */
function buildPolyhedron(tier: 8 | 12 | 20): PolyFaceDef[] {
  if (tier === 8) {
    const faces: PolyFaceDef[] = [];
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const verts: Vec3[] = [
            [sx, 0, 0],
            [0, sy, 0],
            [0, 0, sz],
          ];
          faces.push(makeFaceDef(verts, sx * sy * sz));
        }
      }
    }
    return faces;
  }

  // Build unit Icosahedron vertices and align a vertex pair strictly along ±Y.
  const phi = (1 + Math.sqrt(5)) / 2;
  const alignTilt = -Math.atan2(1, phi);
  const rawIcoVerts: Vec3[] = [
    [0, 1, phi],
    [0, -1, phi],
    [0, 1, -phi],
    [0, -1, -phi],
    [1, phi, 0],
    [-1, phi, 0],
    [1, -phi, 0],
    [-1, -phi, 0],
    [phi, 0, 1],
    [-phi, 0, 1],
    [phi, 0, -1],
    [-phi, 0, -1],
  ].map((v) => rotateX(normalize3(v as Vec3), alignTilt));

  // Discover all 20 equilateral triangular faces (unit edge length ≈ 1.0515).
  const icoTriIndices: [number, number, number][] = [];
  const maxEdgeSq = 1.16 * 1.16;
  for (let a = 0; a < 12; a++) {
    for (let b = a + 1; b < 12; b++) {
      const ab = sub3(rawIcoVerts[a], rawIcoVerts[b]);
      if (dot3(ab, ab) > maxEdgeSq) continue;
      for (let c = b + 1; c < 12; c++) {
        const ac = sub3(rawIcoVerts[a], rawIcoVerts[c]);
        const bc = sub3(rawIcoVerts[b], rawIcoVerts[c]);
        if (dot3(ac, ac) <= maxEdgeSq && dot3(bc, bc) <= maxEdgeSq) {
          icoTriIndices.push([a, b, c]);
        }
      }
    }
  }

  if (tier === 20) {
    const normals = icoTriIndices.map(([a, b, c]) =>
      normalize3([
        rawIcoVerts[a][0] + rawIcoVerts[b][0] + rawIcoVerts[c][0],
        rawIcoVerts[a][1] + rawIcoVerts[b][1] + rawIcoVerts[c][1],
        rawIcoVerts[a][2] + rawIcoVerts[b][2] + rawIcoVerts[c][2],
      ]),
    );
    const parities = assignBalancedParity(normals, 0.72);
    return icoTriIndices.map(([a, b, c], i) =>
      makeFaceDef([rawIcoVerts[a], rawIcoVerts[b], rawIcoVerts[c]], parities[i]),
    );
  }

  // tier === 12: Dodecahedron as exact dual of the Icosahedron.
  // Each of the 12 icosahedron vertices becomes the normal of a pentagonal face,
  // whose 5 vertices are the normalized centroids of the 5 incident triangles.
  const dualVerts: Vec3[] = icoTriIndices.map(([a, b, c]) =>
    normalize3([
      rawIcoVerts[a][0] + rawIcoVerts[b][0] + rawIcoVerts[c][0],
      rawIcoVerts[a][1] + rawIcoVerts[b][1] + rawIcoVerts[c][1],
      rawIcoVerts[a][2] + rawIcoVerts[b][2] + rawIcoVerts[c][2],
    ]),
  );

  const parities = assignBalancedParity(rawIcoVerts, 0.4);
  const faces: PolyFaceDef[] = [];
  for (let k = 0; k < 12; k++) {
    const n = rawIcoVerts[k];
    const refAxis: Vec3 = Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const t1 = normalize3(cross3(refAxis, n));
    const t2 = cross3(n, t1);

    const ring: Array<{ v: Vec3; angle: number }> = [];
    for (let f = 0; f < icoTriIndices.length; f++) {
      const tri = icoTriIndices[f];
      if (tri[0] === k || tri[1] === k || tri[2] === k) {
        const v = dualVerts[f];
        ring.push({ v, angle: Math.atan2(dot3(v, t2), dot3(v, t1)) });
      }
    }
    ring.sort((a, b) => a.angle - b.angle);
    faces.push(makeFaceDef(ring.map((item) => item.v), parities[k]));
  }
  return faces;
}

function resolveTier(density: number): 8 | 12 | 20 {
  if (density <= 10) return 8;
  if (density >= 16) return 20;
  return 12;
}

/**
 * Computes 3×3 rotation matrix R = Rz(roll) * Rx(pitch) * Ry(yaw)
 * as a 9-element row-major tuple.
 */
function buildRotationMatrix(
  pitch: number,
  yaw: number,
  roll: number,
): [number, number, number, number, number, number, number, number, number] {
  const cx = Math.cos(pitch);
  const sx = Math.sin(pitch);
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const cz = Math.cos(roll);
  const sz = Math.sin(roll);

  // M = Rx * Ry
  const m00 = cy;
  const m01 = 0;
  const m02 = sy;
  const m10 = sx * sy;
  const m11 = cx;
  const m12 = -sx * cy;
  const m20 = -cx * sy;
  const m21 = sx;
  const m22 = cx * cy;

  // R = Rz * M
  return [
    cz * m00 - sz * m10,
    cz * m01 - sz * m11,
    cz * m02 - sz * m12,
    sz * m00 + cz * m10,
    sz * m01 + cz * m11,
    sz * m02 + cz * m12,
    m20,
    m21,
    m22,
  ];
}

function applyMat3(
  m: [number, number, number, number, number, number, number, number, number],
  v: Vec3,
): Vec3 {
  return [
    m[0] * v[0] + m[1] * v[1] + m[2] * v[2],
    m[3] * v[0] + m[4] * v[1] + m[5] * v[2],
    m[6] * v[0] + m[7] * v[1] + m[8] * v[2],
  ];
}

// Upper-left-front directional key light for monochrome 3D Lambertian shading.
const KEY_LIGHT: Vec3 = normalize3([-0.42, -0.56, 0.72]);
const CAM_DIST = 4.6;

/**
 * Articulated 3D Geodesic / Platonic Shell — polygonal plates breathing
 * radially along their 3D surface normals inside a quiet circumsphere datum.
 *
 * Invariant: every plate remains strictly inside its own convex solid-angle
 * cone from the polyhedron's center (p = r_i * (c_i + s_i * (v_ij - c_i))),
 * guaranteeing zero 3D interpenetration across all densities (8 / 12 / 20)
 * and arbitrary mid-transition interruptions.
 */
export function StateformGeodesic({
  state,
  size = 32,
  speed = 1,
  damping = 11,
  weight = 1,
  density = 12,
  contrast = 1,
  intensity = 1,
  paused = false,
  color,
  className,
  style,
  ariaLabel,
}: StateformRendererProps) {
  const tier = resolveTier(density);
  const gradId = useId();
  const bezelRef = useRef<SVGCircleElement>(null);
  const rotate = useRotation(state, damping, 0.72);
  const pitchRotor = useRef({ angle: 0, velocity: 0 });

  const faces = useMemo(() => buildPolyhedron(tier), [tier]);
  const count = faces.length;

  const backSlots = useMemo(
    () => Array.from({ length: count }, () => createRef<SVGPathElement>()),
    [count],
  );
  const frontSlots = useMemo(
    () => Array.from({ length: count }, () => createRef<SVGPathElement>()),
    [count],
  );

  const faceStates = useRef<PolyFaceState[]>([]);
  if (faceStates.current.length !== count) {
    faceStates.current = faces.map(() => ({ radius: 0.94, scale: 0.84, light: 0.45 }));
  }

  // Sculptural 3/4 default pose so even static/paused frames read immediately in 3D.
  const pose = useRef({
    pitch: -0.32,
    yawOffset: 0.12,
    roll: 0.08,
    dx: 0,
    dy: 0,
    bezelR: 45.2,
    bezelOp: 0.085,
  });

  const w = clamp(weight, 0.6, 1.35);
  const small = typeof size === "number" && size <= 32;

  // Precompute static SSR/initial frame so there is no empty flash before hydration.
  const initialFrame = useMemo(() => {
    const mat = buildRotationMatrix(-0.32, 0.37, 0.08);
    const baseRadius = 37.6;
    const fScale = tier === 8 ? 0.85 : tier === 12 ? 0.84 : 0.83;
    const back: string[] = [];
    const front: string[] = [];
    for (const def of faces) {
      const rotNormal = applyMat3(mat, def.normal);
      const rotCentroid = applyMat3(mat, def.centroid);
      let d = "";
      for (let j = 0; j < def.offsets.length; j++) {
        const rotOff = applyMat3(mat, def.offsets[j]);
        const px3 = 0.94 * (rotCentroid[0] + fScale * rotOff[0]);
        const py3 = 0.94 * (rotCentroid[1] + fScale * rotOff[1]);
        const pz3 = 0.94 * (rotCentroid[2] + fScale * rotOff[2]);
        const persp = (CAM_DIST / (CAM_DIST - pz3)) * baseRadius;
        d +=
          j === 0
            ? `M${(px3 * persp).toFixed(2)} ${(py3 * persp).toFixed(2)}`
            : `L${(px3 * persp).toFixed(2)} ${(py3 * persp).toFixed(2)}`;
      }
      d += "Z";
      const depthZ = 0.94 * rotCentroid[2];
      const viewDot =
        rotNormal[0] * -rotCentroid[0] * 0.94 +
        rotNormal[1] * -rotCentroid[1] * 0.94 +
        rotNormal[2] * (CAM_DIST - depthZ);
      if (viewDot >= 0) front.push(d);
      else back.push(d);
    }
    return { back, front };
  }, [faces, tier]);

  const svgRef = useStateformClock(
    (tick) => {
      const { t, step, dt, sample } = tick;
      const spin = rotate(tick);
      const amp = 0.35 + 0.65 * clamp(intensity, 0, 1);
      const meta = STATEFORM_METADATA[state];

      const squeeze = state === "compacting" ? compression(t) * amp : 0;
      const transfer = state === "tool-calling" ? handoff(t) * amp : 0;
      const beat = state === "executing" ? executionBeat(t) * amp : 0;
      const lock = state === "verifying" ? alignment(t) : 0;
      const centerE = sample(0, 0).e;
      const resolving = meta.domain === "outcome" || state === "approval";

      // Integrate vertical tumble (pitch around X) strictly with `step` (never `dt`)
      // so interruptions and reversals brake smoothly from the live 3D orientation.
      const pr = pitchRotor.current;
      const pitchBrake = state === "error" ? 24 : 8;
      const targetPitchVel =
        state === "memory"
          ? 0.58 * Math.cos(1.5 * t)
          : state === "verifying"
            ? (PITCH_RATES.verifying ?? 0) * (1 - lock)
            : (PITCH_RATES[state] ?? 0);
      pr.velocity = damp(pr.velocity, targetPitchVel, (damping * pitchBrake) / 11, dt);
      pr.angle = (pr.angle + step * pr.velocity) % (2 * Math.PI);

      // 3D whole-body orientation & vertical/horizontal translation responding to state semantics.
      // Continuous 3D tumbling comes from velocity-integrated `spin` (yaw) and `pr.angle` (pitch);
      // bounded offsets add expressive gaze, tilt, and Y-axis float/recoil without wrap jumps.
      let targetPitchOffset = -0.32;
      let targetYawOffset = 0.12;
      let targetRoll = 0.08;
      let targetDx = 0;
      let targetDy = 0;

      switch (state) {
        case "idle":
          targetPitchOffset = -0.3 + 0.14 * Math.sin((2 * Math.PI * t) / 4.8) * amp;
          targetYawOffset = 0.12 + 0.12 * Math.sin((2 * Math.PI * t) / 9.6) * amp;
          targetDy = -3.6 * (centerE - 0.5) * amp;
          break;
        case "listening":
          targetPitchOffset = -0.28 + 0.12 * (centerE - 0.5) * amp;
          targetDy = -3.2 * (centerE - 0.5) * amp;
          break;
        case "uploading": {
          const topE = sample(0, -0.75).e;
          const botE = sample(0, 0.75).e;
          targetPitchOffset = -0.38 + 0.18 * (topE - botE) * amp;
          targetDy = -5.6 * (topE - botE) * amp - 2.0 * amp;
          break;
        }
        case "paused":
          targetPitchOffset = -0.3;
          targetYawOffset = 0.1;
          targetRoll = 0;
          break;
        case "reading": {
          const topE = sample(0, -0.75).e;
          const botE = sample(0, 0.75).e;
          targetPitchOffset = -0.28 + 0.26 * (botE - topE) * amp;
          targetDy = 5.8 * (botE - topE) * amp;
          break;
        }
        case "memory":
          targetPitchOffset = -0.28 + 0.18 * Math.sin(t * 1.5) * amp;
          targetRoll = 0.14 * Math.sin(t * 1.5) * amp;
          targetDy = -4.2 * Math.sin(t * 1.5) * amp;
          break;
        case "compacting":
          targetPitchOffset = -0.32 + 0.14 * squeeze;
          targetRoll = 0.06 * (1 - squeeze);
          targetDy = 2.8 * squeeze;
          break;
        case "thinking":
          targetPitchOffset = -0.3 + 0.24 * Math.sin(t * 0.92) * amp;
          targetRoll = 0.18 * Math.cos(t * 0.68) * amp;
          targetDy = -4.2 * Math.sin(t * 1.65) * amp;
          break;
        case "planning": {
          const topE = sample(0, -0.75).e;
          const botE = sample(0, 0.75).e;
          targetPitchOffset = -0.24 + 0.18 * (botE - topE) * amp;
          targetRoll = 0;
          targetDy = 5.4 * (botE - topE) * amp;
          break;
        }
        case "coding": {
          const topE = sample(0, -0.75).e;
          const botE = sample(0, 0.75).e;
          const leftE = sample(-0.75, 0).e;
          const rightE = sample(0.75, 0).e;
          targetPitchOffset = -0.24 + 0.14 * (botE - topE) * amp;
          targetYawOffset = 0.1 + 0.24 * (rightE - leftE) * amp;
          targetRoll = 0;
          targetDx = 3.2 * (rightE - leftE) * amp;
          targetDy = 5.0 * (botE - topE) * amp;
          break;
        }
        case "verifying":
          targetPitchOffset = -0.3 + 0.14 * (1 - lock) * amp;
          targetRoll = 0.14 * (1 - lock) * amp;
          targetDy = -3.8 * (1 - lock) * Math.sin((2 * Math.PI * t) / 1.96) * amp;
          break;
        case "searching": {
          const bx = Math.cos(t * 3.2);
          const by = Math.sin(t * 3.2);
          targetPitchOffset = -0.28 + 0.26 * by * amp;
          targetYawOffset = 0.12 + 0.22 * bx * amp;
          targetDx = 4.2 * bx * amp;
          targetDy = 4.2 * by * amp;
          break;
        }
        case "browsing": {
          const fx = Math.sin(t * 1.35);
          const fy = Math.cos(t * 0.95);
          targetPitchOffset = -0.28 + 0.32 * fy * amp;
          targetYawOffset = 0.12 + 0.38 * fx * amp;
          targetDx = 5.0 * fx * amp;
          targetDy = 5.0 * fy * amp;
          break;
        }
        case "streaming": {
          const leftE = sample(-0.75, 0).e;
          const rightE = sample(0.75, 0).e;
          targetPitchOffset = -0.28 + 0.08 * Math.sin(t * 2.8) * amp;
          targetYawOffset = 0.12 + 0.26 * (rightE - leftE) * amp;
          targetDx = 2.8 * (rightE - leftE) * amp;
          targetDy = -2.4 * Math.sin(t * 2.8) * amp;
          break;
        }
        case "executing":
          targetPitchOffset = -0.28 + 0.14 * beat;
          targetRoll = 0.08 * beat;
          targetDy = -4.2 * beat;
          break;
        case "tool-calling":
          targetPitchOffset = -0.26 - 0.14 * (1 - transfer * transfer) * amp;
          targetYawOffset = 0.12 + 0.42 * transfer;
          targetDx = 8.0 * transfer;
          // Parabolic lift as the shell arcs between left and right ports
          targetDy = -3.8 * (1 - transfer * transfer) * amp;
          break;
        case "delegating":
          targetPitchOffset = -0.32 + 0.14 * Math.sin(t * 2.1) * amp;
          targetDy = -3.6 * (centerE - 0.45) * amp;
          break;
        case "approval":
          targetPitchOffset = -0.28 - 0.12 * centerE * amp;
          targetDy = -4.2 * (centerE - 0.42) * amp;
          break;
        case "asking":
          // Inquisitive upward-right gaze lift once per cycle
          targetPitchOffset = -0.24 - 0.34 * centerE * amp;
          targetYawOffset = 0.12 + 0.36 * centerE * amp;
          targetRoll = -0.14 * centerE * amp;
          targetDx = 3.6 * centerE * amp;
          targetDy = -5.6 * centerE * amp;
          break;
        case "success":
          targetPitchOffset = -0.32 - 0.1 * (centerE - 0.5);
          targetDy = -3.8 * (centerE - 0.5) * amp;
          break;
        case "warning":
          targetPitchOffset = -0.32 + 0.12 * (centerE - 0.5);
          targetDy = -3.2 * (centerE - 0.5) * amp;
          break;
        case "error": {
          const recoil = clamp((0.64 - centerE) / 0.42, 0, 1);
          targetPitchOffset = -0.32 + 0.22 * recoil;
          targetRoll = 0.18 * recoil;
          targetDy = 5.2 * recoil;
          break;
        }
        case "cancelled":
          targetPitchOffset = -0.24 + 0.14 * (1 - centerE);
          targetDy = 3.0 * (1 - centerE);
          break;
        default:
          break;
      }

      targetDx = clamp(targetDx, -8.2, 8.2);
      targetDy = clamp(targetDy, -7.2, 7.2);

      const p = pose.current;
      const bodyRate = state === "error" ? damping * 1.45 : damping * 0.92;
      // Gravity-weighted Y response: downward drops respond crisper than upward floats.
      const yRate =
        state === "error"
          ? damping * 1.45
          : targetDy > p.dy
            ? damping * 1.28
            : damping * 0.96;
      p.pitch = damp(p.pitch, targetPitchOffset, bodyRate, dt);
      p.yawOffset = damp(p.yawOffset, targetYawOffset, bodyRate, dt);
      p.roll = damp(p.roll, targetRoll, bodyRate, dt);
      p.dx = damp(p.dx, targetDx, damping * 1.08, dt);
      p.dy = damp(p.dy, targetDy, yRate, dt);

      // Keep total projection safely inside the 100×100 viewport across all shifts.
      const shiftMag = Math.hypot(p.dx, p.dy);
      const baseRadius = clamp(37.6 + 1.4 * (w - 1) - shiftMag * 0.48, 31.4, 39.2);
      const mat = buildRotationMatrix(pr.angle + p.pitch, spin + p.yawOffset, p.roll);

      // Update quiet circumsphere datum hairline.
      const targetBezelR =
        state === "compacting"
          ? 45.2 - 5.0 * squeeze
          : state === "cancelled"
            ? 40.5 + 3.0 * centerE
            : state === "error"
              ? 45.2 - 3.6 * clamp((0.64 - centerE) / 0.42, 0, 1)
              : 45.2;
      const targetBezelOp =
        state === "compacting"
          ? 0.075 + 0.14 * squeeze
          : state === "paused" || state === "cancelled"
            ? 0.06
            : 0.075 + 0.045 * centerE;
      p.bezelR = damp(p.bezelR, targetBezelR, bodyRate, dt);
      p.bezelOp = damp(p.bezelOp, targetBezelOp, damping, dt);
      if (bezelRef.current) {
        bezelRef.current.setAttribute("r", p.bezelR.toFixed(2));
        bezelRef.current.setAttribute("stroke-opacity", p.bezelOp.toFixed(3));
      }

      // Seam clearance & stroke budget scaled cleanly across sizes, weights, and tiers.
      const tierScale = tier === 8 ? 0.87 : tier === 12 ? 0.86 : 0.85;
      const baseFaceScale = clamp(
        tierScale + (w - 1) * 0.12 - (small ? 0.045 : 0),
        0.72,
        0.92,
      );
      const baseStroke =
        (small ? 1.85 : 1.18) * (tier === 20 ? 0.82 : tier === 12 ? 0.94 : 1.06) * w;

      const lightRelease =
        state === "searching" || state === "streaming" || state === "reading"
          ? 0.52
          : state === "executing" || state === "coding"
            ? 1.24
            : 0.8;

      const frontDraw: Array<{
        z: number;
        d: string;
        fillOp: number;
        strokeOp: number;
        sw: number;
      }> = [];
      const backDraw: Array<{
        z: number;
        d: string;
        fillOp: number;
        strokeOp: number;
        sw: number;
      }> = [];

      const states = faceStates.current;

      for (let i = 0; i < count; i++) {
        const def = faces[i];
        const cur = states[i];
        const rotNormal = applyMat3(mat, def.normal);
        const rotCentroid = applyMat3(mat, def.centroid);

        // Sample the canonical [-1, 1]^2 field at the face's projected 2D position.
        const u = clamp(rotNormal[0] * 0.88, -1, 1);
        const v = clamp(rotNormal[1] * 0.88, -1, 1);
        const rawE = sample(u, v).e;
        const crisp = smoothstep(0.05, 0.94, rawE);

        // Radial shell radius (1.0 = canonical circumsphere).
        let targetR = 0.84 + 0.25 * crisp;
        let targetScale = baseFaceScale * (0.9 + 0.13 * crisp);
        let targetLight = crisp;

        switch (state) {
          case "paused":
            targetR = 0.92;
            targetScale = baseFaceScale * 0.94;
            targetLight = 0.36;
            break;
          case "compacting":
            // Pulls plates cleanly inward to seal seams into a dense crystal core
            targetR = 0.98 - 0.3 * squeeze;
            targetScale = clamp(baseFaceScale + 0.075 * squeeze, 0.74, 0.955);
            targetLight = 0.28 + 0.68 * squeeze;
            break;
          case "executing": {
            const drive = def.parity * beat;
            targetR = clamp(0.95 + 0.15 * drive, 0.76, 1.12);
            targetScale = clamp(baseFaceScale * (0.94 + 0.08 * drive), 0.72, 0.94);
            targetLight = clamp(0.48 + 0.46 * drive, 0.12, 1);
            break;
          }
          case "verifying": {
            const stagger = (1 - lock) * def.parity * 0.12 * amp;
            targetR = clamp(0.94 + 0.09 * lock + stagger, 0.78, 1.12);
            targetScale = clamp(baseFaceScale * (0.91 + 0.09 * lock), 0.74, 0.94);
            targetLight = clamp(0.24 + 0.72 * lock + 0.26 * (1 - lock) * crisp, 0.14, 1);
            break;
          }
          case "delegating": {
            const ang = Math.atan2(rotNormal[1], rotNormal[0]);
            const triad = 0.5 + 0.5 * Math.cos(3 * ang + Math.PI / 2);
            const lobe = triad * crisp;
            targetR = 0.85 + 0.26 * lobe;
            targetScale = baseFaceScale * (0.9 + 0.12 * lobe);
            targetLight = clamp(0.18 + 0.82 * lobe, 0.14, 1);
            break;
          }
          case "success":
            targetR = 0.76 + 0.32 * crisp;
            targetScale = clamp(baseFaceScale * (0.9 + 0.11 * crisp), 0.74, 0.95);
            targetLight = clamp(0.22 + 0.78 * crisp, 0.18, 1);
            break;
          case "warning":
            targetR = 1.04 - 0.2 * crisp;
            targetLight = clamp(0.22 + 0.76 * crisp, 0.18, 1);
            break;
          case "error": {
            const recoil = clamp((0.64 - rawE) / 0.42, 0, 1);
            const rattle = def.parity * 0.055 * recoil;
            targetR = clamp(0.98 - 0.26 * recoil + rattle, 0.68, 1.08);
            targetScale = clamp(baseFaceScale * (0.96 - 0.08 * recoil), 0.72, 0.94);
            targetLight = clamp(0.18 + 0.72 * rawE, 0.14, 1);
            break;
          }
          case "cancelled":
            targetR = 0.72 + 0.2 * crisp;
            targetScale = baseFaceScale * (0.86 + 0.08 * crisp);
            targetLight = 0.14 + 0.34 * crisp;
            break;
          default:
            if (resolving) {
              targetR = 0.8 + 0.28 * crisp;
            }
            break;
        }

        // Material physics: retraction pulls crisper than expansion; light leads mass.
        const rRate =
          state === "executing" || state === "coding"
            ? 1.38
            : targetR < cur.radius
              ? 1.32
              : 0.96;
        const lRate = targetLight > cur.light ? 1.6 : lightRelease;

        cur.radius = damp(cur.radius, clamp(targetR, 0.66, 1.13), damping * rRate, dt);
        cur.scale = damp(cur.scale, clamp(targetScale, 0.7, 0.955), damping * 0.88, dt);
        cur.light = damp(cur.light, targetLight, damping * lRate, dt);

        // Project every vertex of plate i: p = r_i * (c_i + s_i * (v_ij - c_i)).
        // Homothety keeps every plate strictly inside its own Voronoi cone.
        let pathD = "";
        for (let j = 0; j < def.offsets.length; j++) {
          const rotOff = applyMat3(mat, def.offsets[j]);
          const px3 = cur.radius * (rotCentroid[0] + cur.scale * rotOff[0]);
          const py3 = cur.radius * (rotCentroid[1] + cur.scale * rotOff[1]);
          const pz3 = cur.radius * (rotCentroid[2] + cur.scale * rotOff[2]);

          const persp = (CAM_DIST / (CAM_DIST - pz3)) * baseRadius;
          const sx = p.dx + px3 * persp;
          const sy = p.dy + py3 * persp;
          pathD += j === 0 ? `M${sx.toFixed(2)} ${sy.toFixed(2)}` : `L${sx.toFixed(2)} ${sy.toFixed(2)}`;
        }
        pathD += "Z";

        const depthZ = cur.radius * rotCentroid[2];
        // Back-face test in camera view space (camera at +Z looking toward origin).
        const viewDot =
          rotNormal[0] * -rotCentroid[0] * cur.radius +
          rotNormal[1] * -rotCentroid[1] * cur.radius +
          rotNormal[2] * (CAM_DIST - depthZ);

        if (viewDot >= 0) {
          // Front-facing plate: crisp directional Lambertian lighting + field luminance.
          const lambert = clamp(dot3(rotNormal, KEY_LIGHT), 0, 1);
          const shade = 0.44 + 0.56 * lambert;
          const lit = clamp(cur.light * shade + 0.12 * lambert, 0, 1);
          const rimLit = Math.pow(clamp(cur.light, 0, 1), 0.78);

          const fillOp = clamp(
            (small ? 0.16 : 0.09) + (small ? 0.78 : 0.84) * lit,
            0.09,
            0.94,
          );
          const strokeOp = clamp(
            (small ? 0.34 : 0.22) + (small ? 0.66 : 0.78) * rimLit,
            0.2,
            0.99,
          );
          const sw = baseStroke * (0.84 + 0.34 * rimLit);

          frontDraw.push({ z: depthZ, d: pathD, fillOp, strokeOp, sw });
        } else {
          // Back-facing plate: whisper-quiet translucent shell giving true 3D volume.
          const depthFactor = clamp((depthZ + 1.1) / 1.2, 0.25, 1);
          const fillOp = (small ? 0.025 : 0.035 + 0.045 * cur.light) * depthFactor;
          const strokeOp = (small ? 0.07 : 0.09 + 0.09 * cur.light) * depthFactor;
          const sw = baseStroke * 0.6;

          backDraw.push({ z: depthZ, d: pathD, fillOp, strokeOp, sw });
        }
      }

      // Painter's algorithm: draw farthest plates first inside each hemisphere.
      backDraw.sort((a, b) => a.z - b.z);
      frontDraw.sort((a, b) => a.z - b.z);

      for (let i = 0; i < count; i++) {
        const backEl = backSlots[i].current;
        if (backEl) {
          const item = backDraw[i];
          if (item) {
            backEl.setAttribute("d", item.d);
            backEl.setAttribute("fill-opacity", item.fillOp.toFixed(3));
            backEl.setAttribute("stroke-opacity", item.strokeOp.toFixed(3));
            backEl.setAttribute("stroke-width", item.sw.toFixed(2));
          } else {
            backEl.setAttribute("d", "");
          }
        }

        const frontEl = frontSlots[i].current;
        if (frontEl) {
          const item = frontDraw[i];
          if (item) {
            frontEl.setAttribute("d", item.d);
            frontEl.setAttribute("fill-opacity", item.fillOp.toFixed(3));
            frontEl.setAttribute("stroke-opacity", item.strokeOp.toFixed(3));
            frontEl.setAttribute("stroke-width", item.sw.toFixed(2));
          } else {
            frontEl.setAttribute("d", "");
          }
        }
      }
    },
    { state, speed, damping, paused, weight: w, contrast, intensity, cellStep: 1.4 / Math.sqrt(count) },
  );

  const dim = typeof size === "number" ? `${size}px` : size;

  return (
    <svg
      ref={svgRef}
      viewBox="-50 -50 100 100"
      width={dim}
      height={dim}
      role="status"
      aria-label={ariaLabel ?? `AI state: ${state}`}
      className={className}
      style={{ display: "block", overflow: "visible", color, ...style }}
    >
      <defs>
        <linearGradient id={gradId} x1="-42" y1="-42" x2="42" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="currentColor" stopOpacity="1" />
          <stop offset="100%" stopColor="currentColor" stopOpacity="0.58" />
        </linearGradient>
      </defs>

      {/* Quiet circumsphere datum hairline anchoring radial expansion and compression */}
      <circle
        ref={bezelRef}
        cx="0"
        cy="0"
        r="45.2"
        fill="none"
        stroke="currentColor"
        strokeWidth={small ? 1.05 : 0.7}
        strokeOpacity="0.085"
      />

      {/* Back hemisphere plates (painter-ordered) */}
      <g fill="currentColor" stroke="currentColor" strokeLinejoin="round">
        {backSlots.map((ref, i) => (
          <path
            key={`back-${tier}-${i}`}
            ref={ref}
            d={initialFrame.back[i] ?? ""}
            fillOpacity={initialFrame.back[i] ? 0.04 : 0}
            strokeOpacity={initialFrame.back[i] ? 0.1 : 0}
            strokeWidth={0.7}
          />
        ))}
      </g>

      {/* Front hemisphere plates (painter-ordered) */}
      <g fill={`url(#${gradId})`} stroke="currentColor" strokeLinejoin="round">
        {frontSlots.map((ref, i) => (
          <path
            key={`front-${tier}-${i}`}
            ref={ref}
            d={initialFrame.front[i] ?? ""}
            fillOpacity={initialFrame.front[i] ? 0.42 : 0}
            strokeOpacity={initialFrame.front[i] ? 0.65 : 0}
            strokeWidth={1.2}
          />
        ))}
      </g>
    </svg>
  );
}
