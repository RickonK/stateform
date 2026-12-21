import type { CSSProperties } from "react";

export const STATEFORM_DOMAINS = [
  { id: "presence", label: "Presence", zhLabel: "待命与输入" },
  { id: "context", label: "Context & Memory", zhLabel: "上下文与记忆" },
  { id: "cognition", label: "Cognition", zhLabel: "认知与决策" },
  { id: "perception", label: "Perception", zhLabel: "检索与感知" },
  { id: "execution", label: "Execution", zhLabel: "执行与协作" },
  { id: "hitl", label: "Human-in-the-Loop", zhLabel: "人机协同" },
  { id: "outcome", label: "Outcome", zhLabel: "终态与健康" },
] as const;

export type StateformDomain = (typeof STATEFORM_DOMAINS)[number]["id"];

export const STATEFORM_STATES = [
  // 1. Presence & Input
  "idle",
  "listening",
  "uploading",
  "paused",
  // 2. Context & Memory
  "reading",
  "memory",
  "compacting",
  // 3. Cognition & Planning
  "thinking",
  "planning",
  "verifying",
  // 4. Perception & Retrieval
  "searching",
  "browsing",
  // 5. Execution & Orchestration
  "streaming",
  "coding",
  "executing",
  "tool-calling",
  "delegating",
  // 6. Human-in-the-Loop
  "approval",
  "asking",
  // 7. Outcome & Health
  "success",
  "warning",
  "error",
  "cancelled",
] as const;

export type StateformState = (typeof STATEFORM_STATES)[number];

export const STATEFORM_STATE_ALIASES: Record<string, StateformState> = {
  ready: "idle",
  reasoning: "thinking",
  plan: "planning",
  verify: "verifying",
  testing: "verifying",
  search: "searching",
  web: "browsing",
  read: "reading",
  ingest: "uploading",
  upload: "uploading",
  recall: "memory",
  remember: "memory",
  compress: "compacting",
  summarize: "compacting",
  generating: "streaming",
  typing: "streaming",
  writing: "coding",
  editing: "coding",
  running: "executing",
  terminal: "executing",
  tool: "tool-calling",
  mcp: "tool-calling",
  subagent: "delegating",
  swarm: "delegating",
  waiting: "approval",
  confirm: "approval",
  clarifying: "asking",
  done: "success",
  completed: "success",
  stalled: "warning",
  retrying: "warning",
  failed: "error",
  aborted: "cancelled",
};

export type StateformStateInput =
  | StateformState
  | keyof typeof STATEFORM_STATE_ALIASES;

export const STATEFORM_VARIANTS = [
  "lattice",
  "prism",
  "nest",
  "mondrian",
  "hex",
  "isometric",
  "signal",
  "orbit",
  "iris",
  "flux",
  "strata",
  "geodesic",
  "gimbal",
  "mobius",
] as const;

export type StateformVariant = (typeof STATEFORM_VARIANTS)[number];

export type StateformTone = "mono" | "semantic";

export interface StateformStateMeta {
  id: StateformState;
  domain: StateformDomain;
  label: string;
  zhLabel: string;
  description: string;
  formula: string;
  /** Lamé superellipse exponent n: 1 = diamond (L1), 2 = circle (L2), 5+ = square (L∞) */
  metricN: number;
  /** Semantic color token used only when tone="semantic" */
  semanticColor: string;
}

export interface StateformVariantMeta {
  id: StateformVariant;
  name: string;
  zhName: string;
  tagline: string;
  geometry: string;
  densityOptions: readonly number[];
  defaultDensity: number;
  densityLabel: string;
}

export interface FieldSample {
  /** Normalized scalar field energy in [0, 1] */
  e: number;
  /** Normalized corner radius ratio in [0.12, 0.5] (0.5 = circle, 0.14 = crisp square) */
  rx: number;
  /** Cell orientation angle in degrees (e.g. 0° or 45° diamond) */
  rot: number;
}

export interface StateformRendererProps {
  state: StateformState;
  size?: number | string;
  speed?: number;
  damping?: number;
  weight?: number;
  density?: number;
  contrast?: number;
  intensity?: number;
  paused?: boolean;
  color?: string;
  className?: string;
  style?: CSSProperties;
  ariaLabel?: string;
}

export interface StateformProps {
  /** Canonical AI agent state (or semantic alias like "reasoning", "tool", "swarm") */
  state: StateformStateInput;
  /** Geometric projection style */
  variant?: StateformVariant;
  /** Pixel size or CSS dimension */
  size?: number | string;
  /** Time multiplier (0.25 - 3.0) */
  speed?: number;
  /** Physical transition damping stiffness (3 - 24) */
  damping?: number;
  /** Geometric mass / stroke weight multiplier (0.6 - 1.35) */
  weight?: number;
  /** Resolution / density tier for the active geometry */
  density?: number;
  /** Energy curve contrast sharpness (0.5 - 1.5) */
  contrast?: number;
  /** Real-time activity modulation (0 - 1, e.g. audio level or token throughput) */
  intensity?: number;
  /** "mono" inherits currentColor; "semantic" tints outcome/HITL/active states subtly */
  tone?: StateformTone;
  /** Custom CSS color override */
  color?: string;
  /** Freeze simulation time */
  paused?: boolean;
  className?: string;
  style?: CSSProperties;
  "aria-label"?: string;
}

export function resolveState(input: StateformStateInput): StateformState {
  if ((STATEFORM_STATES as readonly string[]).includes(input)) {
    return input as StateformState;
  }
  return STATEFORM_STATE_ALIASES[input] ?? "idle";
}
