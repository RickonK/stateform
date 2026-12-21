"use client";

import { STATEFORM_METADATA, STATEFORM_VARIANT_METADATA } from "./engine/fields";
import { resolveState, type StateformProps } from "./engine/types";
import { StateformIris } from "./renderers/iris";
import { StateformFlux } from "./renderers/flux";
import { StateformGeodesic } from "./renderers/geodesic";
import { StateformGimbal } from "./renderers/gimbal";
import { StateformMobius } from "./renderers/mobius";
import { StateformStrata } from "./renderers/strata";
import { StateformHex } from "./renderers/hex";
import { StateformIsometric } from "./renderers/isometric";
import { StateformOrbit } from "./renderers/orbit";
import { StateformSignal } from "./renderers/signal";
import { StateformLattice } from "./renderers/lattice";
import { StateformMondrian } from "./renderers/mondrian";
import { StateformNest } from "./renderers/nest";
import { StateformPrism } from "./renderers/prism";

export function Stateform({
  state,
  variant = "lattice",
  size = 32,
  speed = 1,
  damping = 11,
  weight = 1,
  density,
  contrast = 1,
  intensity = 1,
  tone = "mono",
  color,
  paused = false,
  className,
  style,
  "aria-label": ariaLabel,
}: StateformProps) {
  const canonicalState = resolveState(state);
  const variantMeta = STATEFORM_VARIANT_METADATA[variant];
  const resolvedDensity = density ?? variantMeta.defaultDensity;
  const resolvedColor =
    color ??
    (tone === "semantic"
      ? STATEFORM_METADATA[canonicalState].semanticColor
      : undefined);

  const shared = {
    state: canonicalState,
    size,
    speed,
    damping,
    weight,
    density: resolvedDensity,
    contrast,
    intensity,
    paused,
    color: resolvedColor,
    className,
    style,
    ariaLabel,
  };

  switch (variant) {
    case "prism":
      return <StateformPrism {...shared} />;
    case "nest":
      return <StateformNest {...shared} />;
    case "mondrian":
      return <StateformMondrian {...shared} />;
    case "hex":
      return <StateformHex {...shared} />;
    case "isometric":
      return <StateformIsometric {...shared} />;
    case "signal":
      return <StateformSignal {...shared} />;
    case "orbit":
      return <StateformOrbit {...shared} />;
    case "iris":
      return <StateformIris {...shared} />;
    case "flux":
      return <StateformFlux {...shared} />;
    case "strata":
      return <StateformStrata {...shared} />;
    case "geodesic":
      return <StateformGeodesic {...shared} />;
    case "gimbal":
      return <StateformGimbal {...shared} />;
    case "mobius":
      return <StateformMobius {...shared} />;
    case "lattice":
    default:
      return <StateformLattice {...shared} />;
  }
}
