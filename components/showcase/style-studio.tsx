"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, Repeat2 } from "lucide-react";
import {
  Stateform,
  STATEFORM_METADATA,
  STATEFORM_STATES,
  STATEFORM_VARIANTS,
  STATEFORM_VARIANT_METADATA,
  type StateformState,
  type StateformVariant,
  type StateformProps,
} from "@/registry/stateform";
import { CopyButton, Playback, usePreviewState } from "./controls";
import { Customize, defaults } from "./customize";
import { previewPath } from "./selection";
import { rendererExample, installCommandFor } from "./installation";

const DESCRIPTIONS = {
  lattice: "A grid of dots that shift between circles, squares and diamonds.",
  prism: "Triangular facets light up in waves across a six-sided crystal.",
  nest: "Concentric rings stretch, rotate and contract around a solid core.",
  mondrian: "A mosaic of rectangles that trade space as the agent works.",
  hex: "A honeycomb of hexagons that pulse in expanding rings.",
  isometric: "A field of three-dimensional columns that rise and fall in sequence.",
  signal: "Vertical strokes trace the changing shape of a signal.",
  orbit: "Points travel along tilted orbits that expand and contract around a core.",
  iris: "Interlocking aperture blades pivot around a ring, dilating, rippling and locking around a central void.",
  flux: "Liquid drops draw together, merge and drift apart.",
  strata: "Translucent superellipse wafers levitate, compress, shear and rotate along a central spine.",
  geodesic: "Articulated 3D polyhedral plates tumble, tilt and breathe radially along their surface normals.",
  gimbal: "Nested concentric 3D rings pivot smoothly on orthogonal trunnions with gyroscopic inertia.",
  mobius: "A single unbroken 3D Möbius band twists, breathes and glides across continuous fold-split curves.",
} satisfies Record<StateformVariant, string>;

// Give slow gestures time to finish before advancing the showcase.
const dwellMs: Partial<Record<StateformState, number>> = {
  idle: 4800,
  memory: 4600,
  approval: 3200,
  error: 4100,
};

const PANELS = ["States", "Customize", "Code"] as const;

function componentCode(props: StateformProps & { variant: StateformVariant; state: StateformState }) {
  const base = defaults(props.variant);
  const lines = [`state="${props.state}"`, `size={${props.size}}`];
  for (const key of ["speed", "weight", "damping", "density", "contrast", "intensity"] as const) {
    if (props[key] !== base[key]) lines.push(`${key}={${props[key]}}`);
  }
  const color = props.color ?? (props.tone === "semantic" ? STATEFORM_METADATA[props.state].semanticColor : undefined);
  if (color) lines.push(`color="${color}"`);
  if (props.paused) lines.push("paused");
  return rendererExample(props.variant, lines.join(" "));
}

export function StyleStudio({ variant }: { variant: StateformVariant }) {
  const [state, selectState] = usePreviewState(variant);
  const [panel, setPanel] = useState<(typeof PANELS)[number]>("States");
  const [paused, setPaused] = useState(false);
  const [cycle, setCycle] = useState(false);
  const [settings, setSettings] = useState(() => defaults(variant));
  const { live, swatch, ...values } = settings;
  const meta = STATEFORM_VARIANT_METADATA[variant];
  const position = STATEFORM_VARIANTS.indexOf(variant);
  const count = STATEFORM_VARIANTS.length;
  const neighbor = (step: number) => STATEFORM_VARIANTS[(position + step + count) % count];
  const props = {
    ...values,
    state,
    variant,
    paused,
    tone: swatch.name === "Semantic" ? "semantic" : "mono",
    color: swatch.color,
  } satisfies StateformProps;

  const code = componentCode(props);
  const installCommand = installCommandFor(variant);

  useEffect(() => {
    if (!cycle || paused) return;
    const timer = window.setTimeout(
      () => {
        selectState(
          STATEFORM_STATES[(STATEFORM_STATES.indexOf(state) + 1) % STATEFORM_STATES.length],
        );
      },
      Math.max(1600, (dwellMs[state] ?? 2800) / values.speed),
    );
    return () => window.clearTimeout(timer);
  }, [cycle, paused, state, selectState, values.speed]);

  useEffect(() => {
    if (!live || paused) return;
    const timer = window.setInterval(() => {
      const t = performance.now() / 1000;
      const intensity = 0.52 + 0.28 * Math.sin(t * 3.1) + 0.16 * Math.sin(t * 7.3);
      setSettings((prev) => ({ ...prev, intensity: Number(intensity.toFixed(2)) }));
    }, 50);
    return () => window.clearInterval(timer);
  }, [live, paused]);

  return (
    <main className="wrap studio">
      <div className="flex items-center justify-between">
        <Link className="text-action" href={previewPath(state)}>
          <ArrowLeft size={16} /> All styles
        </Link>
        <nav className="flex items-center gap-2" aria-label="Browse styles">
          <span className="mr-2 font-mono text-xs text-muted-foreground">
            {String(position + 1).padStart(2, "0")} / {String(count).padStart(2, "0")}
          </span>
          {[-1, 1].map((step) => {
            const id = neighbor(step);
            const name = STATEFORM_VARIANT_METADATA[id].name;
            return (
              <Link
                className="btn square"
                key={id}
                href={previewPath(state, id)}
                title={name}
                aria-label={`${step === 1 ? "Next" : "Previous"} style, ${name}`}
              >
                {step === 1 ? <ChevronRight size={17} /> : <ChevronLeft size={17} />}
              </Link>
            );
          })}
        </nav>
      </div>
      <div className="page-heading">
        <h1>{meta.name}</h1>
        <p className="description">{DESCRIPTIONS[variant]}</p>
      </div>
      <div className="studio-layout">
        <section className="stage" aria-label={`${meta.name} preview`}>
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2.5 text-sm font-medium">
              <span className="live-dot" />
              {STATEFORM_METADATA[state].label}
            </h2>
            <div className="flex gap-2">
              <button
                className="btn"
                aria-pressed={cycle}
                onClick={() => {
                  setCycle(!cycle);
                  if (!cycle) setPaused(false);
                }}
              >
                <Repeat2 size={16} />
                Cycle
              </button>
              <Playback paused={paused} toggle={() => setPaused(!paused)} />
            </div>
          </div>
          <div className="hero-art">
            <Stateform {...props} />
          </div>
          <div className="flex items-center justify-center gap-6" aria-hidden="true">
            {[16, 24, 32].map((size) => (
              <div key={size} className="flex items-center gap-2 font-mono text-xs">
                <Stateform {...props} size={size} />
                <span className="text-muted-foreground">{size}px</span>
              </div>
            ))}
          </div>
        </section>
        <section className="inspector" aria-label="Preview options">
          <div className="panel-buttons">
            {PANELS.map((name) => (
              <button key={name} aria-pressed={panel === name} onClick={() => setPanel(name)}>
                {name}
                {name === "States" && (
                  <span className="ml-1.5 font-mono text-xs text-muted-foreground">
                    {STATEFORM_STATES.length}
                  </span>
                )}
              </button>
            ))}
          </div>
          {panel === "States" && (
            <div className="state-grid">
              {STATEFORM_STATES.map((id) => (
                <button
                  className="choice"
                  key={id}
                  aria-pressed={id === state}
                  onClick={() => {
                    setCycle(false);
                    selectState(id);
                  }}
                >
                  {STATEFORM_METADATA[id].label}
                </button>
              ))}
            </div>
          )}
          {panel === "Customize" && (
            <Customize
              variant={variant}
              settings={settings}
              update={(changes) => setSettings((prev) => ({ ...prev, ...changes }))}
            />
          )}
          {panel === "Code" && (
            <div className="space-y-5">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Install {meta.name}</span>
                  <CopyButton text={installCommand} label="Copy CLI" />
                </div>
                <pre className="code-block">
                  <code>{installCommand}</code>
                </pre>
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>React component</span>
                  <CopyButton text={code} label="Copy JSX" />
                </div>
                <pre className="code-block">
                  <code>{code}</code>
                </pre>
              </div>
              <Link className="text-action" href="/install">
                Installation guide <ArrowRight size={15} />
              </Link>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
