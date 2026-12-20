import { RotateCcw } from "lucide-react";
import { STATEFORM_VARIANT_METADATA, type StateformVariant } from "@/registry/stateform";

const SWATCHES = [
  { name: "Mono", color: undefined },
  { name: "Semantic", color: undefined },
  { name: "Cyan", color: "#38bdf8" },
  { name: "Emerald", color: "#34d399" },
  { name: "Amber", color: "#fbbf24" },
  { name: "Violet", color: "#a78bfa" },
] as const;

const CONTROLS = [
  { key: "size", label: "Size", min: 16, max: 240, step: 4, unit: "px" },
  { key: "speed", label: "Speed", min: 0.25, max: 3, step: 0.05, unit: "×" },
  { key: "weight", label: "Weight", min: 0.6, max: 1.35, step: 0.05 },
  { key: "contrast", label: "Contrast", min: 0.5, max: 1.5, step: 0.05 },
  { key: "damping", label: "Damping", min: 3, max: 24, step: 1 },
  { key: "intensity", label: "Intensity", min: 0, max: 1, step: 0.01 },
] as const;

export type Settings = Record<(typeof CONTROLS)[number]["key"] | "density", number> & {
  swatch: (typeof SWATCHES)[number];
  live: boolean;
};

export function defaults(variant: StateformVariant): Settings {
  return {
    size: 200,
    speed: 1,
    weight: 1,
    contrast: 1,
    damping: 11,
    intensity: 1,
    density: STATEFORM_VARIANT_METADATA[variant].defaultDensity,
    swatch: SWATCHES[0],
    live: false,
  };
}

export function Customize({
  variant,
  settings,
  update,
}: {
  variant: StateformVariant;
  settings: Settings;
  update: (changes: Partial<Settings>) => void;
}) {
  const meta = STATEFORM_VARIANT_METADATA[variant];
  return (
    <div className="settings">
      <div className="flex items-center justify-between">
        Color
        <div className="flex gap-1.5">
          {SWATCHES.map((swatch) => (
            <button
              key={swatch.name}
              className="swatch"
              aria-label={swatch.name}
              title={swatch.name}
              aria-pressed={settings.swatch === swatch}
              style={{
                background:
                  swatch.name === "Semantic"
                    ? "conic-gradient(#38bdf8,#34d399,#fbbf24,#a78bfa,#38bdf8)"
                    : (swatch.color ?? "currentColor"),
              }}
              onClick={() => update({ swatch })}
            />
          ))}
        </div>
      </div>
      <div className="flex items-center justify-between gap-2">
        {meta.densityLabel}
        <div className="flex gap-1">
          {meta.densityOptions.map((density) => (
            <button
              key={density}
              className="choice"
              aria-pressed={settings.density === density}
              onClick={() => update({ density })}
            >
              {density}
            </button>
          ))}
        </div>
      </div>
      {CONTROLS.map((control) => {
        const { key, label, min, max, step } = control;
        return (
          <div className="slider" key={key}>
            <div className="flex items-center gap-3">
              <label htmlFor={key}>{label}</label>
              {key === "intensity" && (
                <button
                  className="text-xs text-muted-foreground hover:text-foreground aria-pressed:text-foreground aria-pressed:underline"
                  aria-pressed={settings.live}
                  onClick={() => update({ live: !settings.live })}
                >
                  {settings.live ? "Stop signal" : "Simulate signal"}
                </button>
              )}
              <span className="ml-auto font-mono text-xs text-muted-foreground">
                {settings[key]}
                {"unit" in control && control.unit}
              </span>
            </div>
            <input
              className="instrument-slider"
              id={key}
              type="range"
              min={min}
              max={max}
              step={step}
              value={settings[key]}
              onChange={(e) =>
                update({
                  [key]: e.target.valueAsNumber,
                  ...(key === "intensity" && { live: false }),
                })
              }
            />
          </div>
        );
      })}
      <button className="text-action self-start" onClick={() => update(defaults(variant))}>
        <RotateCcw size={14} /> Reset settings
      </button>
    </div>
  );
}
