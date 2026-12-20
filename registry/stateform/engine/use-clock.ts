"use client";

import { useEffect, useRef } from "react";
import { evalField, motionPhase, type EvalFieldOptions } from "./fields";
import { smoothstep } from "./math";
import type { FieldSample, StateformState } from "./types";

export interface ClockTick {
  /** Local motion phase and its increment, including changes of tempo. */
  t: number;
  step: number;
  /** Elapsed simulation time for the renderer's damping. */
  dt: number;
  sample: (u: number, v: number) => FieldSample;
}

interface ClockOptions extends EvalFieldOptions {
  state: StateformState;
  speed: number;
  damping: number;
  paused: boolean;
  weight: number;
}

// Choose a legible instant for a static preview. One-shots use their
// final pose, while a scan, a pause between steps or a recoil has its own frame.
const stillTime: Partial<Record<StateformState, number>> = {
  idle: 1.72,
  listening: 0.78,
  uploading: 1.23,
  reading: 0.86,
  planning: 1.12,
  verifying: 1.23,
  searching: 0.48,
  coding: 0.98,
  executing: 0.4,
  "tool-calling": 0.82,
  delegating: 0.89,
  asking: 0.72,
  warning: 0.24,
  error: 0.35,
};

interface Tail {
  state: StateformState;
  time: number;
  duration: number;
}

function sampler(
  options: ClockOptions,
  t: number,
  time: number,
  tail: Tail | null,
): ClockTick["sample"] {
  const { state } = options;
  if (!tail) return (u, v) => evalField(state, u, v, t, options);

  // The outgoing field coasts to a stop. Blend before projecting onto the
  // geometry so every piece keeps its own position, including during a retry.
  const p = time / tail.duration;
  const mix = smoothstep(0, 1, p);
  const previous = motionPhase(tail.state, tail.time + time * (1 - p / 2));
  return (u, v) => {
    const a = evalField(tail.state, u, v, previous, options);
    const b = evalField(state, u, v, t, options);
    return {
      e: a.e + (b.e - a.e) * mix,
      rx: a.rx + (b.rx - a.rx) * mix,
      rot: a.rot + (b.rot - a.rot) * mix,
    };
  };
}

export function useStateformClock(onTick: (tick: ClockTick) => void, options: ClockOptions) {
  const svgRef = useRef<SVGSVGElement>(null);
  const wake = useRef<(() => void) | null>(null);
  const cbRef = useRef(onTick);
  cbRef.current = onTick;
  const optsRef = useRef(options);
  optsRef.current = options;

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    let rafId: number | null = null;
    let inView = typeof IntersectionObserver === "undefined";
    let last: number | null = null;
    let previous: ClockOptions | undefined;
    let tail: Tail | null = null;
    let time = 0;
    let phase = 0;
    let reduced = mq.matches;

    // Wake on entry, prop changes or a preference change. A sleeping icon
    // owns no outstanding frame and never accumulates a large time step.
    const schedule = () => {
      if (!inView || document.hidden) {
        if (rafId !== null) window.cancelAnimationFrame(rafId);
        rafId = null;
        last = null;
      } else if (rafId === null) {
        rafId = window.requestAnimationFrame(loop);
      }
    };

    const loop = (now: number) => {
      rafId = null;

      const options = optsRef.current;
      const { state, speed, paused } = options;
      const elapsed = last === null ? 0 : Math.max(0, Math.min(0.05, (now - last) / 1000));
      last = now;
      const changed = previous?.state !== state;
      const frozen = paused || mq.matches;
      const reset = changed || (!reduced && mq.matches);
      reduced = mq.matches;
      const redraw =
        previous?.weight !== options.weight ||
        previous?.cellStep !== options.cellStep ||
        previous?.contrast !== options.contrast ||
        previous?.intensity !== options.intensity;

      // Pause on the exact frame. A different selection still gets a complete,
      // static pose when the user has disabled motion.
      if (frozen && !reset && !redraw) {
        last = null;
        return;
      }
      const dt = frozen ? Infinity : elapsed * speed;
      if (reset) {
        // If a short-lived action is interrupted, start with the renderer's
        // actual damped pose instead of replaying a field it never reached.
        tail =
          previous && !tail && !frozen
            ? {
                state: previous.state,
                time,
                duration: state === "error" ? 0.1 : state === "success" ? 0.34 : 0.26,
              }
            : null;
        time = frozen ? (stillTime[state] ?? 1.65) : 0;
      } else if (!frozen) {
        time += dt;
      }
      if (tail && time >= tail.duration) tail = null;
      // Once the field is constant, allow the slowest rotor (0.32×
      // damping) to coast for over seven time constants before sleeping.
      const finite = state === "paused" || state === "cancelled" || state === "success";
      const settled = finite && time >= 1.65 + 24 / options.damping;
      const t = motionPhase(state, time);
      cbRef.current({
        t,
        step: changed || frozen ? 0 : t - phase,
        dt: previous && !settled ? dt : Infinity,
        sample: sampler(options, t, time, tail),
      });
      phase = t;
      previous = options;
      if (!frozen && !settled) schedule();
      else last = null;
    };

    const observer =
      typeof IntersectionObserver === "undefined"
        ? null
        : new IntersectionObserver(([entry]) => {
            inView = entry.isIntersecting;
            schedule();
          });
    if (svgRef.current) observer?.observe(svgRef.current);
    wake.current = schedule;
    mq.addEventListener("change", schedule);
    document.addEventListener("visibilitychange", schedule);
    return () => {
      wake.current = null;
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      observer?.disconnect();
      mq.removeEventListener("change", schedule);
      document.removeEventListener("visibilitychange", schedule);
    };
  }, []);

  useEffect(() => {
    wake.current?.();
  }, [
    options.state,
    options.speed,
    options.damping,
    options.paused,
    options.cellStep,
    options.weight,
    options.contrast,
    options.intensity,
  ]);

  return svgRef;
}
