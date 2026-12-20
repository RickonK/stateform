"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowUpRight, Check, Copy, Repeat2 } from "lucide-react";
import {
  Stateform,
  STATEFORM_METADATA,
  STATEFORM_STATES,
  STATEFORM_VARIANTS,
  STATEFORM_VARIANT_METADATA,
  type StateformState,
} from "@/registry/stateform";
import { Playback, usePreviewState } from "./controls";
import { previewPath } from "./selection";
import { useInstallCommand } from "./installation";

const SWATCHES = [
  { name: "Mono", tone: "mono" as const, color: undefined, preview: "currentColor" },
  {
    name: "Semantic",
    tone: "semantic" as const,
    color: undefined,
    preview: "conic-gradient(#38bdf8, #34d399, #fbbf24, #a78bfa, #f472b6, #38bdf8)",
  },
  { name: "Emerald", tone: "mono" as const, color: "#34d399", preview: "#34d399" },
  { name: "Amber", tone: "mono" as const, color: "#fbbf24", preview: "#fbbf24" },
  { name: "Sky", tone: "mono" as const, color: "#38bdf8", preview: "#38bdf8" },
  { name: "Indigo", tone: "mono" as const, color: "#818cf8", preview: "#818cf8" },
  { name: "Rose", tone: "mono" as const, color: "#f472b6", preview: "#f472b6" },
] as const;

const dwellMs: Partial<Record<StateformState, number>> = {
  idle: 3600,
  memory: 3600,
  approval: 3000,
  error: 3400,
};

export function Gallery() {
  const installCommand = useInstallCommand("all");
  const [state, selectState] = usePreviewState();
  const [paused, setPaused] = useState(false);
  const [cycle, setCycle] = useState(false);
  const [copied, setCopied] = useState(false);
  const [swatchIndex, setSwatchIndex] = useState(0);

  const swatch = SWATCHES[swatchIndex];

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 1800);
    return () => window.clearTimeout(timer);
  }, [copied]);

  useEffect(() => {
    if (!cycle || paused) return;
    const timer = window.setTimeout(() => {
      const next =
        STATEFORM_STATES[(STATEFORM_STATES.indexOf(state) + 1) % STATEFORM_STATES.length];
      selectState(next);
    }, dwellMs[state] ?? 2400);
    return () => window.clearTimeout(timer);
  }, [cycle, paused, state, selectState]);

  async function copyInstall() {
    try {
      await navigator.clipboard.writeText(installCommand);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <main className="wrap pb-20">
      <section className="hero" aria-label="Introduction">
        <div className="hero-grid">
          <div className="hero-main">
            <h1 className="hero-title">
              Geometric
              <span className="hero-tile" aria-hidden="true">
                <Stateform
                  variant="prism"
                  state={state}
                  paused={paused}
                  size="68%"
                />
              </span>
              states
              <br />
              for every agent.
            </h1>
            <p className="hero-lead">
              {STATEFORM_VARIANTS.length} zero-dependency geometric renderers across{" "}
              {STATEFORM_STATES.length} AI agent states, built with React, TypeScript, Tailwind CSS,
              and shadcn. Install one, copy the code, and make it yours.
            </p>
            <div className="install-bar">
              <div className="install-cmd" title={installCommand}>
                <code>{installCommand}</code>
              </div>
              <button
                className="icon-btn install-copy"
                onClick={copyInstall}
                aria-label={copied ? "Copied install command" : "Copy install command"}
                title={copied ? "Copied" : "Copy install command"}
              >
                {copied ? <Check size={15} /> : <Copy size={15} />}
              </button>
            </div>
          </div>
        </div>
      </section>

      <section id="styles" aria-label="Style gallery">
        <div className="controls-bar">
          <div className="controls-top">
            <div className="swatch-row" role="group" aria-label="Preview color">
              {SWATCHES.map((item, idx) => (
                <button
                  key={item.name}
                  className="swatch-dot"
                  aria-label={item.name}
                  title={item.name}
                  aria-pressed={swatchIndex === idx}
                  style={{
                    background: item.preview === "currentColor" ? "var(--foreground)" : item.preview,
                  }}
                  onClick={() => setSwatchIndex(idx)}
                />
              ))}
            </div>

            <div className="flex items-center gap-2">
              <span className="hidden font-mono text-xs text-muted-foreground sm:inline">
                {STATEFORM_METADATA[state].label} · {STATEFORM_VARIANTS.length} styles
              </span>
              <button
                className="btn"
                aria-pressed={cycle}
                onClick={() => {
                  setCycle(!cycle);
                  if (!cycle) setPaused(false);
                }}
              >
                <Repeat2 size={14} />
                Cycle
              </button>
              <Playback paused={paused} toggle={() => setPaused(!paused)} />
            </div>
          </div>

          <div className="state-rail" role="group" aria-label="Agent states">
            {STATEFORM_STATES.map((id) => (
              <button
                key={id}
                className="state-pill"
                aria-pressed={state === id}
                title={STATEFORM_METADATA[id].description}
                onClick={() => {
                  setCycle(false);
                  selectState(id);
                }}
              >
                {STATEFORM_METADATA[id].label}
              </button>
            ))}
          </div>
        </div>

        <div className="gallery">
          {STATEFORM_VARIANTS.map((variant) => (
            <Link
              id={variant}
              key={variant}
              href={previewPath(state, variant)}
              prefetch={false}
              className="style-card"
            >
              <ArrowUpRight size={14} strokeWidth={1.75} className="style-card-arrow" aria-hidden="true" />
              <div aria-hidden="true" className="style-card-art">
                <Stateform
                  variant={variant}
                  state={state}
                  paused={paused}
                  tone={swatch.tone}
                  color={swatch.color}
                  size={66}
                />
              </div>
              <span className="style-card-label">
                {STATEFORM_VARIANT_METADATA[variant].name}
              </span>
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}
