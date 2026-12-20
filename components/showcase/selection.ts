import { STATEFORM_STATES, type StateformState, type StateformVariant } from "@/registry/stateform";

export const DEFAULT_STATE = "thinking";

export function parseState(value: unknown) {
  return STATEFORM_STATES.find((id) => id === value) ?? DEFAULT_STATE;
}

export function previewPath(state: StateformState, variant?: StateformVariant) {
  const path = variant ? `/styles/${variant}` : "/";
  return state === DEFAULT_STATE ? path : `${path}?state=${state}`;
}
