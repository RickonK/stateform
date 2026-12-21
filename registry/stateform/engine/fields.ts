import { clamp, posMod, shapeEnergy, smoothstep } from "./math";
import type {
  FieldSample,
  StateformState,
  StateformStateMeta,
  StateformVariant,
  StateformVariantMeta,
} from "./types";

export const STATEFORM_METADATA: Record<StateformState, StateformStateMeta> = {
  // 1. Presence & Input
  idle: {
    id: "idle",
    domain: "presence",
    label: "Idle",
    zhLabel: "待命就绪",
    description: "Low-energy radial equilibrium breathing calmly at rest.",
    formula: "exp(-r² / (0.64 + 0.14·breath(t)))",
    metricN: 2.0,
    semanticColor: "#a1a1aa",
  },
  listening: {
    id: "listening",
    domain: "presence",
    label: "Listening",
    zhLabel: "接收聆听",
    description: "Inward-converging acoustic waves responsive to live intensity.",
    formula: "0.5 + 0.5·cos(5r + 4.4t) · env(r)",
    metricN: 2.0,
    semanticColor: "#38bdf8",
  },
  uploading: {
    id: "uploading",
    domain: "presence",
    label: "Uploading",
    zhLabel: "附件摄入",
    description: "Ascending chevron wavefront ingesting multimodal payloads.",
    formula: "cos(5.2·(v − 0.52|u|) + 4.8t) · exp(-0.65u²)",
    metricN: 1.45,
    semanticColor: "#38bdf8",
  },
  paused: {
    id: "paused",
    domain: "presence",
    label: "Paused",
    zhLabel: "挂起暂停",
    description: "Suspended structural stasis holding context with minimal energy.",
    formula: "0.36·exp(-d∞²/0.95) + 0.26·frame(d∞)",
    metricN: 3.6,
    semanticColor: "#71717a",
  },

  // 2. Context & Memory
  reading: {
    id: "reading",
    domain: "context",
    label: "Reading",
    zhLabel: "读取上下文",
    description: "Top-to-bottom horizontal scanline parsing files and context.",
    formula: "exp(-((v - y_scan(t))/0.34)²) · lineMod(u)",
    metricN: 4.4,
    semanticColor: "#60a5fa",
  },
  memory: {
    id: "memory",
    domain: "context",
    label: "Memory",
    zhLabel: "记忆读写",
    description: "Bidirectional L₁ crystalline resonance writing and recalling memory.",
    formula: "cos(4.2·d₁ - 3.1·sin(1.5t)) · crystal(45°)",
    metricN: 1.08,
    semanticColor: "#c084fc",
  },
  compacting: {
    id: "compacting",
    domain: "context",
    label: "Compacting",
    zhLabel: "上下文压缩",
    description: "Periodic L∞ boundary implosion folding context into a dense core.",
    formula: "shell(d∞, 1.14 - 0.76·p(t)) + coreFold(p)",
    metricN: 5.6,
    semanticColor: "#818cf8",
  },

  // 3. Cognition & Planning
  thinking: {
    id: "thinking",
    domain: "cognition",
    label: "Thinking",
    zhLabel: "深度推理",
    description: "Two-arm Archimedes spiral wave representing internal reasoning.",
    formula: "focus(r,t) + 0.39·falloff(r)·sin(2θ − 3.5r + 3.8t)",
    metricN: 2.1,
    semanticColor: "#a78bfa",
  },
  planning: {
    id: "planning",
    domain: "cognition",
    label: "Planning",
    zhLabel: "任务规划",
    description: "Three ordered tiers build up, hold their place and clear together.",
    formula: "fill(row, t) + lead(row, u, t)",
    metricN: 5.2,
    semanticColor: "#60a5fa",
  },
  verifying: {
    id: "verifying",
    domain: "cognition",
    label: "Verifying",
    zhLabel: "自检校验",
    description: "Three-fold symmetric harmonic lock calibrating tests and assertions.",
    formula: "triad(θ, t) → ring(r, lock(t))",
    metricN: 2.8,
    semanticColor: "#2dd4bf",
  },

  // 4. Perception & Retrieval
  searching: {
    id: "searching",
    domain: "perception",
    label: "Searching",
    zhLabel: "定向检索",
    description: "Angular radar sweep probing codebase, vector stores, or web.",
    formula: "sweep(θ − 3.2t) + trail + centerBeacon",
    metricN: 2.0,
    semanticColor: "#22d3ee",
  },
  browsing: {
    id: "browsing",
    domain: "perception",
    label: "Browsing",
    zhLabel: "网页操控",
    description: "Focusing rectangular viewport traversing external pages and DOM.",
    formula: "boxFocus(u - x_t(t), v - y_t(t)) · L∞",
    metricN: 4.8,
    semanticColor: "#38bdf8",
  },

  // 5. Execution & Orchestration
  streaming: {
    id: "streaming",
    domain: "execution",
    label: "Streaming",
    zhLabel: "流式生成",
    description: "Rhythmic left-to-right token flux flowing smoothly outward.",
    formula: "exp(-v²/0.72) · flow(4.4u − 5.2t + offset(v))",
    metricN: 3.4,
    semanticColor: "#e4e4e7",
  },
  coding: {
    id: "coding",
    domain: "execution",
    label: "Coding",
    zhLabel: "编写修改",
    description: "A cursor writes three strokes per line, then advances to the next row.",
    formula: "ink(u, L(v,t)) + cursor(u − L(v,t))",
    metricN: 5.0,
    semanticColor: "#34d399",
  },
  executing: {
    id: "executing",
    domain: "execution",
    label: "Executing",
    zhLabel: "执行命令",
    description: "High-cadence orthogonal clockwork parity pulse for shell/build runs.",
    formula: "parity(cos(πu)·cos(πv)) · beat(t)",
    metricN: 5.4,
    semanticColor: "#fbbf24",
  },
  "tool-calling": {
    id: "tool-calling",
    domain: "execution",
    label: "Tool Calling",
    zhLabel: "工具调用",
    description: "Counter-phase twin dipole handshake bridging external MCP/API tools.",
    formula: "ports(±0.64) + packet(u − 0.64·handoff(t), v)",
    metricN: 2.6,
    semanticColor: "#f472b6",
  },
  delegating: {
    id: "delegating",
    domain: "execution",
    label: "Delegating",
    zhLabel: "多智能体分发",
    description: "A central pulse fans out along three branches to parallel workers.",
    formula: "core(r) + branches(3θ) · wave(4.4r − 4.2t)",
    metricN: 1.14,
    semanticColor: "#818cf8",
  },

  // 6. Human-in-the-Loop
  approval: {
    id: "approval",
    domain: "hitl",
    label: "Approval",
    zhLabel: "等待审批",
    description: "A measured swell held briefly before release.",
    formula: "hold(t) · falloff(r)",
    metricN: 3.2,
    semanticColor: "#f59e0b",
  },
  asking: {
    id: "asking",
    domain: "hitl",
    label: "Asking",
    zhLabel: "追问澄清",
    description: "Open resonant inquiry ring inviting user clarification or input.",
    formula: "ring(r ≈ 0.62) · openArc(θ, t) + corePulse",
    metricN: 2.0,
    semanticColor: "#fbbf24",
  },

  // 7. Outcome & Health
  success: {
    id: "success",
    domain: "outcome",
    label: "Success",
    zhLabel: "执行完成",
    description: "Motion gathers, opens in a single outward wave and settles in unison.",
    formula: "gather(t) + release(t − 0.34r)",
    metricN: 2.2,
    semanticColor: "#10b981",
  },
  warning: {
    id: "warning",
    domain: "outcome",
    label: "Warning",
    zhLabel: "异常预警",
    description: "A regular, sustained pulse travels inward.",
    formula: "pulse(t + 0.28r)",
    metricN: 2.7,
    semanticColor: "#f59e0b",
  },
  error: {
    id: "error",
    domain: "outcome",
    label: "Error",
    zhLabel: "失败中断",
    description: "An abrupt stop, a hesitant restart and a softer recoil before resting.",
    formula: "stop(t + 0.12r) + retry(t + 0.12r)",
    metricN: 2.8,
    semanticColor: "#ef4444",
  },
  cancelled: {
    id: "cancelled",
    domain: "outcome",
    label: "Cancelled",
    zhLabel: "已取消",
    description: "Motion recedes from the edge and settles at low intensity.",
    formula: "release(t + 0.28r)",
    metricN: 2.5,
    semanticColor: "#71717a",
  },
};

export const STATEFORM_VARIANT_METADATA: Record<StateformVariant, StateformVariantMeta> = {
  lattice: {
    id: "lattice",
    name: "Lattice",
    zhName: "耦合晶格",
    tagline: "Orthogonal squircle matrix coupling circle, square, and 45° diamond.",
    geometry: "N×N orthogonal grid",
    densityOptions: [3, 5, 7, 9],
    defaultDensity: 5,
    densityLabel: "Grid N×N",
  },
  prism: {
    id: "prism",
    name: "Prism",
    zhName: "三角棱镜",
    tagline: "Equilateral triangular tessellation inside a chamfered hexagonal crystal.",
    geometry: "6-fold triangular mosaic",
    densityOptions: [1, 2, 3],
    defaultDensity: 2,
    densityLabel: "Subdivision",
  },
  nest: {
    id: "nest",
    name: "Nest",
    zhName: "超椭圆嵌套",
    tagline: "Unbroken concentric Lamé shells morphing continuously across L₁ / L₂ / L∞.",
    geometry: "Core + K superellipses",
    densityOptions: [3, 4, 5],
    defaultDensity: 3,
    densityLabel: "Shells",
  },
  mondrian: {
    id: "mondrian",
    name: "Mondrian",
    zhName: "比例切块",
    tagline: "Area-conserving architectural subdivisions driven by marginal energy.",
    geometry: "K×K proportional tiles",
    densityOptions: [3, 4],
    defaultDensity: 3,
    densityLabel: "Divisions",
  },
  hex: {
    id: "hex",
    name: "Hex",
    zhName: "蜂巢主镜",
    tagline: "Closest-packed hexagonal mirror cluster inspired by precision optics.",
    geometry: "7 / 19 / 37 hex rings",
    densityOptions: [1, 2, 3],
    defaultDensity: 2,
    densityLabel: "Rings",
  },
  isometric: {
    id: "isometric",
    name: "Isometric",
    zhName: "2.5D 轴测柱",
    tagline: "Pure SVG 2.5D architectural heightfield with three-tone monochrome shading.",
    geometry: "N×N extruded pillars",
    densityOptions: [3, 4, 5],
    defaultDensity: 3,
    densityLabel: "Columns",
  },
  signal: {
    id: "signal",
    name: "Signal",
    zhName: "波形短线",
    tagline: "Vertical strokes trace the changing shape of a signal.",
    geometry: "Vertical waveform",
    densityOptions: [7, 9, 13],
    defaultDensity: 9,
    densityLabel: "Bars",
  },
  orbit: {
    id: "orbit",
    name: "Orbit",
    zhName: "倾斜轨道",
    tagline: "Points travel along tilted orbits that expand and contract around a core.",
    geometry: "Projected elliptical orbits",
    densityOptions: [2, 3, 4],
    defaultDensity: 3,
    densityLabel: "Orbits",
  },
  iris: {
    id: "iris",
    name: "Iris",
    zhName: "精密光圈",
    tagline: "Interlocking aperture blades pivot around a ring, dilating, rippling and locking around a central void.",
    geometry: "Cyclic shutter blades",
    densityOptions: [5, 6, 8],
    defaultDensity: 6,
    densityLabel: "Blades",
  },
  flux: {
    id: "flux",
    name: "Flux",
    zhName: "液滴",
    tagline: "Liquid drops draw together, merge and drift apart.",
    geometry: "Metaball contour",
    densityOptions: [2, 3, 4],
    defaultDensity: 3,
    densityLabel: "Drops",
  },
  strata: {
    id: "strata",
    name: "Strata",
    zhName: "浮层",
    tagline: "Translucent superellipse wafers levitate, shear and morph along a vertical spine.",
    geometry: "2.5D stacked Lamé wafers",
    densityOptions: [3, 4, 5],
    defaultDensity: 4,
    densityLabel: "Layers",
  },
  geodesic: {
    id: "geodesic",
    name: "Geodesic",
    zhName: "测地穹",
    tagline: "Articulated 3D polyhedral plates tumble and breathe radially along their surface normals.",
    geometry: "8 / 12 / 20-face 3D shell",
    densityOptions: [8, 12, 20],
    defaultDensity: 12,
    densityLabel: "Faces",
  },
  gimbal: {
    id: "gimbal",
    name: "Gimbal",
    zhName: "万向仪",
    tagline: "Nested concentric 3D rings pivot on orthogonal trunnions with smooth arc depth occlusion.",
    geometry: "2 / 3 / 4 hinged 3D rings",
    densityOptions: [2, 3, 4],
    defaultDensity: 3,
    densityLabel: "Rings",
  },
  mobius: {
    id: "mobius",
    name: "Mobius",
    zhName: "莫比乌斯环",
    tagline: "A single unbroken 3D Möbius band twists, swells and ripples as silky fold-split Bézier sheets.",
    geometry: "1 / 3 / 5-twist 3D band",
    densityOptions: [1, 3, 5],
    defaultDensity: 3,
    densityLabel: "Twists",
  },
};

export interface EvalFieldOptions {
  /** Normalized cell spacing for sampling the field (defaults to 0.45) */
  cellStep?: number;
  /** Energy contrast curve sharpness (default 1.0) */
  contrast?: number;
  /** Real-time activity modulation 0..1 (default 1.0) */
  intensity?: number;
}

// Smooth attack and release with zero velocity at both ends.
function pulse(t: number, start: number, peak: number, end: number) {
  return smoothstep(start, peak, t) * (1 - smoothstep(peak, end, t));
}

// Preserve elapsed time across beats. A fast advance followed by a real
// dwell also lets rotors stop exactly when the corresponding pattern holds.
function steps(t: number, interval: number, travel: number) {
  const beat = Math.floor(t / interval);
  return interval * (beat + smoothstep(0, travel, t - beat * interval));
}

const planStep = 0.62;
const keystroke = 0.19;
const stroke = 0.48;

// Interpolate only at the seams. A moving dot or bead can cross a row
// boundary without switching instantly to a different keystroke.
function tier(v: number) {
  return smoothstep(-0.42, -0.25, v) + smoothstep(0.25, 0.42, v);
}

function codeLine(row: number, u: number, t: number) {
  const beat = posMod(t / keystroke - 4 * row, 12);
  const start = row === 1 ? -0.45 : -0.8;
  const end = row === 0 ? 0.72 : row === 1 ? 0.38 : 0.58;
  const progress = Math.min(1, beat / 3) * (1 - smoothstep(10, 12, beat));
  const head = start + (end - start) * progress;
  const active = smoothstep(0, 0.45, beat) * (1 - smoothstep(3, 4, beat));
  const cursor = Math.exp(-(((u - head) / 0.29) ** 2)) * active;
  const ink = smoothstep(start - 0.29, start, u) * smoothstep(head + 0.16, head - 0.16, u);
  return (0.48 + 0.14 * active) * ink + 0.65 * cursor;
}

export function motionPhase(state: StateformState, t: number) {
  switch (state) {
    case "listening":
      return t + 0.07 * Math.sin(3.1 * t);
    case "uploading":
      return t - 0.085 * Math.sin(4.8 * t);
    case "thinking":
      return 0.78 * t + 0.25 * Math.sin(1.65 * t) - 0.085 * Math.sin(0.83 * t);
    case "planning":
      return steps(t, planStep, 0.38);
    case "coding":
      return steps(t, keystroke, 0.125);
    case "executing":
      return steps(t, stroke, 0.28);
    case "verifying":
      return t + 0.21 * Math.sin((2 * Math.PI * t) / 1.96);
    case "searching":
      return t + 0.19 * Math.sin(3.2 * t);
    case "browsing":
      return 0.8 * t + 0.16 * Math.sin(2.1 * t);
    case "memory":
      return 0.91 * t;
    case "streaming":
      return t + 0.045 * Math.sin(2.8 * t) + 0.015 * Math.sin(5.6 * t);
    case "delegating":
      return t - 0.08 * Math.sin(4.2 * t);
    default:
      return t;
  }
}

// Project the same events onto shapes that cannot show a whole 2D wave.
export function compression(t: number) {
  const cycle = posMod(t, 2.6);
  return smoothstep(0.12, 1.42, cycle) * (1 - smoothstep(1.86, 2.6, cycle));
}

export function handoff(t: number) {
  const cycle = posMod(t, 2.16);
  return 2 * (smoothstep(0.18, 0.84, cycle) - smoothstep(1.31, 1.95, cycle)) - 1;
}

export function executionBeat(t: number) {
  return -Math.cos((Math.PI * t) / stroke);
}

export function alignment(t: number) {
  const cycle = posMod(t, 1.96);
  return smoothstep(0.64, 1.04, cycle) * (1 - smoothstep(1.26, 1.96, cycle));
}

/**
 * Single Source of Truth: Pure mathematical scalar & morphology field
 * evaluated over normalized coordinates (u, v) in [-1, 1]^2 at local motion phase t.
 */
export function evalField(
  state: StateformState,
  u: number,
  v: number,
  t: number,
  options?: EvalFieldOptions,
): FieldSample {
  const cellStep = options?.cellStep ?? 0.45;
  const contrast = options?.contrast ?? 1.0;
  const intensity = clamp(options?.intensity ?? 1.0, 0, 1);

  const r = Math.hypot(u, v);
  const d1 = Math.abs(u) + Math.abs(v);
  const dInf = Math.max(Math.abs(u), Math.abs(v));
  const ang = Math.atan2(v, u);

  // Intensity gently scales dynamic oscillation amplitude without flattening structure
  const amp = 0.35 + 0.65 * intensity;

  let sample: FieldSample;

  switch (state) {
    // 1. Presence & Input
    case "idle": {
      // Shorter inhale, longer exhale.
      const cycle = posMod(t, 4.8);
      const breath = (2 * pulse(cycle, 0, 1.72, 4.52) - 1) * amp;
      const e = Math.exp(-(r * r) / (0.64 + breath * 0.14));
      sample = { e, rx: 0.5, rot: 0 };
      break;
    }
    case "listening": {
      const wave = 0.5 + 0.5 * Math.cos(r * 5.0 + t * 4.4);
      const strength = 0.76 + 0.24 * Math.sin(t * 2.2 + r * 2.5);
      const env = Math.exp(-(r * r) * 0.55);
      const center = Math.exp(-(r * r) * 6) * (0.25 + 0.2 * amp);
      const e = clamp(center + wave * strength * env * amp, 0, 1);
      sample = { e, rx: 0.5, rot: 0 };
      break;
    }
    case "uploading": {
      const front = v - 0.52 * Math.abs(u);
      const wave = 0.5 + 0.5 * Math.cos(front * 5.2 + t * 4.8);
      const focus = Math.exp(-(u * u) * 0.65);
      const e = Math.pow(wave, 1.45) * (0.26 + 0.74 * focus) * amp;
      sample = { e, rx: 0.22 + 0.28 * (1 - e), rot: 45 * e };
      break;
    }
    case "paused": {
      const core = Math.exp(-(dInf * dInf) / 0.95) * 0.36;
      const ring = Math.exp(-Math.pow((dInf - 0.72) / 0.22, 2)) * 0.26;
      sample = { e: clamp(core + ring, 0.08, 0.62), rx: 0.28, rot: 0 };
      break;
    }

    // 2. Context & Memory
    case "reading": {
      // Wrap the tail of the departing line while the next one enters.
      const scanY = -1.25 + 2.5 * posMod(t * 0.54, 1);
      const distance = posMod(v - scanY + 1.25, 2.5) - 1.25;
      const band = Math.exp(-Math.pow(distance / 0.34, 2));
      const trail = Math.exp(-Math.pow((distance + 0.36) / 0.24, 2)) * 0.28;
      const mod = 0.88 + 0.12 * Math.cos(u * 3.5 - t * 4.2);
      sample = { e: 0.1 + 0.9 * clamp((band * mod + trail) * amp, 0, 1), rx: 0.22, rot: 0 };
      break;
    }
    case "memory": {
      const tide = Math.sin(t * 1.5) * 3.1;
      const strata = 0.5 + 0.5 * Math.cos(d1 * 4.2 - tide);
      const axis = 0.22 * smoothstep(cellStep * 0.55, 0, Math.min(Math.abs(u), Math.abs(v)));
      const core = Math.exp(-r * r * 5.0) * 0.42;
      sample = { e: clamp((strata * 0.76 + axis + core) * amp, 0, 1), rx: 0.14, rot: 45 };
      break;
    }
    case "compacting": {
      const p = compression(t);
      const bound = 1.14 - 0.76 * p;
      const shell = Math.exp(-Math.pow((dInf - bound) / 0.29, 2));
      const inside = smoothstep(bound + 0.2, bound - 0.2, dInf) * (0.35 + 0.65 * p);
      sample = {
        e: clamp(Math.max(shell, inside) * (0.4 + 0.6 * amp), 0, 1),
        rx: 0.15 + 0.3 * (1 - p),
        rot: 0,
      };
      break;
    }

    // 3. Cognition & Planning
    case "thinking": {
      // A calm center anchors the two arms. The whole spiral inhales as
      // the rotation slows, visible even when sampled around a full circle.
      const focus = 0.55 + 0.13 * Math.sin(1.9 * t - 0.8 * r);
      const spiral = Math.sin(ang * 2 - r * 3.5 + t * 3.8);
      const e = (focus + 0.39 * smoothstep(0, 0.42, r) * spiral) * amp;
      sample = { e, rx: 0.48 - 0.3 * e, rot: e * 45 };
      break;
    }
    case "planning": {
      // Lay down three tiers, retaining completed work until the last
      // tier lands. The fourth beat clears the plan as a unit.
      const beat = posMod(t / planStep, 4);
      const row = tier(v);
      const age = beat - row - 0.16 * (u + 1);
      const fill = smoothstep(0, 0.64, age) * (1 - smoothstep(3, 4, beat));
      const lead = pulse(age, 0, 0.64, 1.52);
      const e = 0.13 + (0.47 * fill + 0.4 * lead) * amp;
      sample = { e, rx: 0.46 - 0.32 * fill, rot: 0 };
      break;
    }
    case "verifying": {
      // Three probes converge on the same ring, then separate again.
      const lock = alignment(t);
      const angle = ang * 3 + (2 * Math.PI * t) / 1.96;
      const triad = 0.5 + 0.5 * Math.cos(angle);
      const radius = 0.65 + 0.23 * (1 - lock) * Math.sin(angle);
      const ring = Math.exp(-(((r - radius) / 0.32) ** 2));
      const core = Math.exp(-r * r * 7) * (0.36 + 0.54 * lock);
      const probe = 0.16 + 0.8 * (triad + (1 - triad) * lock);
      const e = 0.09 + amp * (core + ring * probe * smoothstep(0, 0.28, r));
      sample = { e, rx: 0.37 - 0.21 * lock, rot: 45 * (1 - lock) };
      break;
    }

    // 4. Perception & Retrieval
    case "searching": {
      const beam = Math.cos(ang - t * 3.2);
      const tail = Math.max(0, Math.cos(ang - t * 3.2 + 0.85));
      const sweep = 0.8 * Math.pow(Math.max(0, beam), 5) + 0.2 * tail;
      const lit =
        0.14 + 0.86 * Math.max(0.67 * Math.exp(-r * r * 9), sweep * smoothstep(0, 0.36, r));
      sample = { e: lit * amp, rx: 0.5, rot: 0 };
      break;
    }
    case "browsing": {
      // Smoothly focusing viewport box moving across the field
      const fx = Math.sin(t * 1.35) * 0.44;
      const fy = Math.cos(t * 0.95) * 0.44;
      const boxD = Math.max(Math.abs(u - fx), Math.abs(v - fy));
      const frame = Math.exp(-Math.pow((boxD - 0.38) / 0.18, 2));
      const fill = smoothstep(0.42, 0.15, boxD) * 0.55;
      sample = { e: clamp((0.1 + 0.9 * Math.max(frame, fill)) * amp, 0, 1), rx: 0.18, rot: 0 };
      break;
    }

    // 5. Execution & Orchestration
    case "streaming": {
      const rowOffset = Math.sin(v * 3.2) * 0.65;
      const flow = 0.5 + 0.5 * Math.cos(u * 4.4 - t * 5.2 + rowOffset);
      const band = Math.exp(-(v * v) / 0.72);
      const e = clamp(Math.pow(flow, 1.35) * (0.3 + 0.7 * band) * amp, 0, 1);
      sample = { e, rx: 0.32, rot: 0 };
      break;
    }
    case "coding": {
      // Each row gets three keystrokes and a carriage return. The cursor
      // leads the ink. Other lines stay legible while the active line grows.
      const row = tier(v);
      const low = Math.floor(row);
      const a = codeLine(low, u, t);
      const ink = row === low ? a : a + (codeLine(low + 1, u, t) - a) * (row - low);
      sample = { e: 0.1 + ink * amp, rx: 0.14 + 0.24 * smoothstep(0.48, 1, ink), rot: 0 };
      break;
    }
    case "executing": {
      // Opposing groups trade load even on a sparse 3 × 3 grid.
      const parity = Math.cos(u * Math.PI) * Math.cos(v * Math.PI);
      const drive = Math.tanh(2.6 * parity) * executionBeat(t);
      sample = { e: 0.1 + (0.43 + 0.41 * drive) * amp, rx: 0.16, rot: 0 };
      break;
    }
    case "tool-calling": {
      const x = handoff(t);
      const radius = 0.64;
      const packet = Math.exp(-(((u - radius * x) / 0.39) ** 2) - (v / 0.46) ** 2);
      const ports = Math.exp(-(((Math.abs(u) - radius) / 0.37) ** 2) - (v / 0.61) ** 2);
      const bridge = Math.exp(-((v / 0.24) ** 2)) * smoothstep(0.9, 0.4, Math.abs(u));
      const e = 0.1 + (0.22 * ports + 0.14 * bridge + 0.77 * packet) * amp;
      sample = { e, rx: 0.19 + 0.24 * packet, rot: 45 * (1 - packet) };
      break;
    }
    case "delegating": {
      const core = Math.exp(-r * r * 7.5);
      const ripple = 0.5 + 0.5 * Math.cos(r * 4.4 - t * 4.2);
      const branches = 0.74 + 0.26 * Math.cos(3 * ang + Math.PI / 2);
      const wave = branches * ripple ** 1.6 * smoothstep(0, 0.4, r);
      const e = 0.1 + amp * (core * (0.62 + 0.27 * ripple) + 0.9 * wave);
      sample = { e, rx: 0.38 - 0.24 * core, rot: 45 };
      break;
    }

    // 6. Human-in-the-Loop
    case "approval": {
      const cycle = posMod(t, 3.2);
      const hold = smoothstep(0, 0.88, cycle) * (1 - smoothstep(1.7, 2.8, cycle));
      sample = { e: 0.45 - 0.13 * r + 0.35 * hold * amp, rx: 0.34, rot: 0 };
      break;
    }
    case "asking": {
      // A tilted open arc lifts once, then waits for a reply.
      const response = pulse(posMod(t, 2.8), 0.08, 0.72, 1.76);
      const ring = Math.exp(-(((r - 0.61 - 0.11 * response) / 0.3) ** 2));
      const arc = 0.55 + 0.45 * Math.cos(ang + 1.42 - 0.72 * response);
      const dot = Math.exp(-r * r * 9) * (0.29 + 0.65 * response);
      const e = 0.12 + amp * Math.max(ring * arc * (0.62 + 0.29 * response), dot);
      sample = { e, rx: 0.48, rot: 0 };
      break;
    }

    // 7. Outcome & Health
    // Radial delays carry the rhythm through every geometry, independent of
    // the number or orientation of its samples.
    case "success": {
      const gather = pulse(t, 0, 0.24, 0.48);
      const local = t - 0.34 * r;
      const rise = smoothstep(0.22, 0.55, local);
      const crest = pulse(local, 0.22, 0.53, 1.12);
      const e = 0.49 - 0.135 * amp * gather + (0.29 - 0.045 * r) * rise + 0.22 * amp * crest;
      sample = { e, rx: 0.27 + 0.11 * rise + 0.12 * crest * amp, rot: 0 };
      break;
    }
    case "warning": {
      const cycle = posMod(t + 0.28 * r, 1.65);
      const swell = pulse(cycle, 0, 0.4, 1.32);
      sample = { e: 0.36 + 0.04 * r + 0.42 * amp * swell, rx: 0.32, rot: 0 };
      break;
    }
    case "error": {
      const cycle = posMod(t - 0.12 * (Math.SQRT2 - r), 2.85);
      const stop = smoothstep(0.06, 0.21, cycle) * (1 - smoothstep(0.34, 0.56, cycle));
      const retry = pulse(cycle, 0.56, 0.74, 1.36);
      // Keep subsequent reminders subdued if a failure stays onscreen.
      const force = t < 2.85 ? 1 : 0.62;
      const recoil = (stop + 0.57 * retry) * force;
      const e = 0.64 - 0.105 * r - 0.36 * amp * recoil;
      sample = { e, rx: 0.24 - 0.1 * amp * recoil, rot: 0 };
      break;
    }
    case "cancelled": {
      const fade = smoothstep(0, 0.8, t - 0.28 * (Math.SQRT2 - r));
      sample = { e: 0.36 - 0.06 * r + 0.27 * (1 - fade) * amp, rx: 0.38, rot: 0 };
      break;
    }
  }

  return {
    e: shapeEnergy(sample.e, contrast),
    rx: sample.rx,
    rot: sample.rot,
  };
}
