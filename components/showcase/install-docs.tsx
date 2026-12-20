"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { CopyButton } from "./controls";
import { rendererExample, useInstallCommand } from "./installation";
import {
  STATEFORM_VARIANTS,
  STATEFORM_VARIANT_METADATA,
  type StateformVariant,
} from "@/registry/stateform";

const PM_RUNNERS = [
  { id: "npx", label: "npm", prefix: "npx shadcn@latest add" },
  { id: "pnpm", label: "pnpm", prefix: "pnpm dlx shadcn@latest add" },
  { id: "bun", label: "bun", prefix: "bunx --bun shadcn@latest add" },
] as const;

const PROPS_SPEC = [
  {
    name: "state",
    type: "StateformStateInput",
    def: "required",
    desc: "23 canonical agent states + aliases (reasoning, tool, swarm, compress...)",
  },
  {
    name: "variant",
    type: STATEFORM_VARIANTS.map((id) => `"${id}"`).join(" | "),
    def: `"lattice"`,
    desc: "Mathematical geometric projection style",
  },
  {
    name: "size",
    type: "number | string",
    def: "32",
    desc: "SVG viewport dimension (crisp from 16px to 512px)",
  },
  { name: "speed", type: "number", def: "1", desc: "Time-scale multiplier (0.25 – 3.0)" },
  {
    name: "damping",
    type: "number",
    def: "11",
    desc: "Physical exponential damping stiffness (3 fluid – 24 snappy)",
  },
  {
    name: "weight",
    type: "number",
    def: "1",
    desc: "Geometric mass / stroke weight multiplier (0.6 – 1.35)",
  },
  {
    name: "density",
    type: "number",
    def: "per-variant",
    desc: "Number of elements or subdivisions for the selected style",
  },
  {
    name: "contrast",
    type: "number",
    def: "1",
    desc: "S-curve shaping of foreground vs dormant field energy (0.5 – 1.5)",
  },
  {
    name: "intensity",
    type: "number",
    def: "1",
    desc: "Live modulation signal 0..1 (wire to audio level or token stream)",
  },
  {
    name: "tone",
    type: `"mono" | "semantic"`,
    def: `"mono"`,
    desc: "Inherit currentColor or apply subtle semantic status tint",
  },
  { name: "color", type: "string", def: "currentColor", desc: "Override the indicator color" },
  {
    name: "paused",
    type: "boolean",
    def: "false",
    desc: "Freeze the current frame. A state change shows a static pose.",
  },
];

const EXAMPLE = `import { Stateform } from "@/components/stateform";

export function AgentStatus() {
  return <Stateform state="thinking" variant="lattice" size={32} />;
}`;

const FIELD_EXAMPLE = `import { evalField, type StateformState } from "@/components/stateform";

export function sample(state: StateformState, u: number, v: number, t: number) {
  const { e, rx, rot } = evalField(state, u, v, t);
  return { scale: 0.2 + e * 0.8, rx, rot, opacity: 0.15 + e * 0.85 };
}`;

export function InstallDocs() {
  const [runner, setRunner] = useState<(typeof PM_RUNNERS)[number]>(PM_RUNNERS[0]);
  const [target, setTarget] = useState<"all" | StateformVariant>("all");
  const command = useInstallCommand(target, runner.prefix);
  const example = target === "all" ? EXAMPLE : rendererExample(target);

  return (
    <>
      <section>
        <div className="toolbar flex-wrap gap-3">
          <div className="select-wrap">
            <select
              aria-label="Package"
              value={target}
              onChange={(e) =>
                setTarget(STATEFORM_VARIANTS.find((id) => id === e.target.value) ?? "all")
              }
            >
              <option value="all">All styles</option>
              {STATEFORM_VARIANTS.map((id) => (
                <option key={id} value={id}>
                  {STATEFORM_VARIANT_METADATA[id].name} only
                </option>
              ))}
            </select>
            <ChevronDown size={15} />
          </div>
          <div className="ml-auto flex gap-1">
            {PM_RUNNERS.map((pm) => (
              <button
                className="choice px-3 py-1.5"
                key={pm.id}
                onClick={() => setRunner(pm)}
                aria-pressed={runner.id === pm.id}
              >
                {pm.label}
              </button>
            ))}
          </div>
        </div>
        <div className="code-block flex items-center justify-between gap-4">
          <code className="break-all">{command}</code>
          <CopyButton text={command} />
        </div>
      </section>
      <section className="my-9">
        <div className="toolbar">
          <h2>Usage</h2>
          <CopyButton text={example} />
        </div>
        <pre className="code-block">
          <code>{example}</code>
        </pre>
      </section>
      {target === "all" && (
        <>
          <details>
            <summary>Stateform props</summary>
            <table className="my-5 w-full text-left text-sm">
              <thead>
                <tr>
                  <th>Prop</th>
                  <th>Default</th>
                  <th>Description</th>
                </tr>
              </thead>
              <tbody>
                {PROPS_SPEC.map((prop) => (
                  <tr key={prop.name}>
                    <td>
                      <code title={prop.type}>{prop.name}</code>
                    </td>
                    <td>
                      <code>{prop.def}</code>
                    </td>
                    <td>{prop.desc}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
          <details>
            <summary>Custom renderers</summary>
            <div className="toolbar gap-4">
              <p className="text-sm text-muted-foreground">
                Use coordinates from −1 to 1 and time in seconds to sample any state.
              </p>
              <CopyButton text={FIELD_EXAMPLE} />
            </div>
            <pre className="code-block">
              <code>{FIELD_EXAMPLE}</code>
            </pre>
          </details>
        </>
      )}
    </>
  );
}
