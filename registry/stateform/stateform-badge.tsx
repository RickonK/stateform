"use client";

import { STATEFORM_METADATA } from "./engine/fields";
import {
  resolveState,
  type StateformProps,
} from "./engine/types";
import { Stateform } from "./stateform";

export interface StateformBadgeProps extends Omit<StateformProps, "size"> {
  /** Custom status label (defaults to the canonical state's label) */
  label?: string;
  /** Icon size in px (default 18) */
  iconSize?: number;
}

/**
 * Zero-dependency drop-in AI agent status pill pairing any Stateform geometry
 * with a crisp monospace status readout.
 */
export function StateformBadge({
  state,
  label,
  iconSize = 18,
  variant = "lattice",
  tone = "semantic",
  className,
  style,
  ...rest
}: StateformBadgeProps) {
  const canonical = resolveState(state);
  const meta = STATEFORM_METADATA[canonical];

  return (
    <span
      className={
        "inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 font-mono text-xs tracking-tight text-foreground " +
        (className ?? "")
      }
      style={style}
    >
      <Stateform
        state={canonical}
        variant={variant}
        tone={tone}
        size={iconSize}
        {...rest}
      />
      <span>{label ?? meta.label}</span>
    </span>
  );
}
