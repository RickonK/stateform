import { useRef } from "react";
import { damp } from "./math";
import type { StateformState } from "./types";
import type { ClockTick } from "./use-clock";

// Keep directional transfers from spinning the drops away from their destination.
const rates: Partial<Record<StateformState, number>> = {
  thinking: 1.05,
  searching: 1.12,
  executing: 0.85,
  planning: 0.46,
  coding: 0.28,
  verifying: 0.48,
  delegating: 0.32,
  browsing: 0.24,
};

export function useRotation(state: StateformState, damping: number, rate: number) {
  const motion = useRef({ angle: 0.35 * rate, velocity: 0 });
  return ({ step, dt, t }: ClockTick) => {
    const m = motion.current;
    const brake = state === "error" ? 24 : 8;
    const velocity = state === "memory" ? 0.62 * Math.cos(1.5 * t) : (rates[state] ?? 0);
    m.velocity = damp(m.velocity, velocity, (damping * brake) / 11, dt);
    m.angle = (m.angle + step * rate * m.velocity) % (2 * Math.PI);
    return m.angle;
  };
}
