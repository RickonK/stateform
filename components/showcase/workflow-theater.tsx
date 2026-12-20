"use client";

import { useEffect, useState } from "react";
import { ChevronDown, Play, Pause, RotateCcw } from "lucide-react";
import {
  Stateform,
  StateformBadge,
  STATEFORM_VARIANTS,
  STATEFORM_VARIANT_METADATA,
  type StateformState,
  type StateformVariant,
} from "@/registry/stateform";
import { CopyButton } from "./controls";

interface WorkflowStep {
  state: StateformState;
  title: string;
  detail: string;
  durationMs: number;
}

interface WorkflowPreset {
  id: string;
  name: string;
  steps: WorkflowStep[];
}

const WORKFLOWS: WorkflowPreset[] = [
  {
    id: "coding",
    name: "Coding agent",
    steps: [
      {
        state: "idle",
        title: "Session Ready",
        detail: "Awaiting user task in workspace",
        durationMs: 1800,
      },
      {
        state: "reading",
        title: "Reading Context",
        detail: "Loading tsconfig.json, registry/stateform/engine/*",
        durationMs: 2200,
      },
      {
        state: "searching",
        title: "Searching Codebase",
        detail: "Scanning 42 symbols across renderers & hooks",
        durationMs: 2200,
      },
      {
        state: "thinking",
        title: "Reasoning",
        detail: "Evaluating interpolation stability & SVG path budget",
        durationMs: 2400,
      },
      {
        state: "planning",
        title: "Planning Steps",
        detail: "Decomposing implementation into 4 atomic edits",
        durationMs: 2200,
      },
      {
        state: "coding",
        title: "Editing Files",
        detail: "Writing patch to registry/stateform/renderers/nest.tsx",
        durationMs: 2400,
      },
      {
        state: "executing",
        title: "Running Build",
        detail: "Executing `npm run typecheck && npm run build`",
        durationMs: 2200,
      },
      {
        state: "verifying",
        title: "Verifying Output",
        detail: "Checking 60fps convergence across 23 states",
        durationMs: 2200,
      },
      {
        state: "approval",
        title: "Waiting for Approval",
        detail: "Permission gate: publish updated registry artifacts?",
        durationMs: 2600,
      },
      {
        state: "success",
        title: "Task Complete",
        detail: "All checks passed with zero runtime dependencies",
        durationMs: 2600,
      },
    ],
  },
  {
    id: "context",
    name: "Context and memory",
    steps: [
      {
        state: "listening",
        title: "Listening",
        detail: "Capturing live prompt & voice stream",
        durationMs: 2200,
      },
      {
        state: "uploading",
        title: "Ingesting Attachments",
        detail: "Parsing 3 design references & spec PDF",
        durationMs: 2400,
      },
      {
        state: "reading",
        title: "Parsing Context",
        detail: "Extracting architecture constraints & token tables",
        durationMs: 2200,
      },
      {
        state: "memory",
        title: "Memory Recall & Write",
        detail: "Syncing project conventions with long-term memory",
        durationMs: 2600,
      },
      {
        state: "compacting",
        title: "Compacting Context",
        detail: "Folding 128k context window → 14k dense summary",
        durationMs: 2800,
      },
      {
        state: "thinking",
        title: "Synthesizing Answer",
        detail: "Aligning response structure with updated memory",
        durationMs: 2200,
      },
      {
        state: "streaming",
        title: "Streaming Response",
        detail: "Emitting structured explanation at 94 tok/s",
        durationMs: 2400,
      },
      {
        state: "success",
        title: "Turn Completed",
        detail: "Context compacted and state persisted cleanly",
        durationMs: 2400,
      },
    ],
  },
  {
    id: "swarm",
    name: "Multi-agent recovery",
    steps: [
      {
        state: "planning",
        title: "Orchestrating Plan",
        detail: "Splitting audit into 3 parallel worker slices",
        durationMs: 2200,
      },
      {
        state: "delegating",
        title: "Delegating to Swarm",
        detail: "Spawning researcher, verifier & UI tester agents",
        durationMs: 2500,
      },
      {
        state: "tool-calling",
        title: "Invoking MCP Tools",
        detail: "Calling schema validator & visual snapshot runner",
        durationMs: 2400,
      },
      {
        state: "browsing",
        title: "Browsing Target",
        detail: "Inspecting live local preview at localhost:3000",
        durationMs: 2400,
      },
      {
        state: "warning",
        title: "Rate Limit Warning",
        detail: "Upstream throttle detected — backing off 1.2s",
        durationMs: 2200,
      },
      {
        state: "error",
        title: "Tool Call Failed",
        detail: "Transient socket reset on worker #2",
        durationMs: 2200,
      },
      {
        state: "asking",
        title: "Clarifying Scope",
        detail: "Confirming fallback strategy with operator",
        durationMs: 2400,
      },
      {
        state: "verifying",
        title: "Re-verifying Result",
        detail: "Worker retry succeeded — diff verified",
        durationMs: 2200,
      },
      {
        state: "success",
        title: "Swarm Converged",
        detail: "All 3 worker results merged without conflict",
        durationMs: 2600,
      },
    ],
  },
];

export function WorkflowTheater() {
  const [workflow, setWorkflow] = useState(WORKFLOWS[0]);
  const [variant, setVariant] = useState<StateformVariant>("lattice");
  const [stepIdx, setStepIdx] = useState(0);
  const [playing, setPlaying] = useState(true);
  const activeStep = workflow.steps[stepIdx];

  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(() => {
      setStepIdx((prev) => (prev + 1) % workflow.steps.length);
    }, activeStep.durationMs);
    return () => window.clearTimeout(timer);
  }, [playing, workflow, activeStep]);

  function restart() {
    setStepIdx(0);
    setPlaying(true);
  }

  const snippet = `<StateformBadge state="${activeStep.state}" variant="${variant}" tone="mono" label="${activeStep.title}" />`;

  return (
    <>
      <div className="toolbar flex-wrap gap-3">
        <div className="select-wrap">
          <select
            aria-label="Workflow"
            value={workflow.id}
            onChange={(e) => {
              setWorkflow(WORKFLOWS.find((w) => w.id === e.target.value) ?? WORKFLOWS[0]);
              restart();
            }}
          >
            {WORKFLOWS.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
          <ChevronDown size={15} />
        </div>
        <div className="select-wrap">
          <select
            aria-label="Style"
            value={variant}
            onChange={(e) =>
              setVariant(STATEFORM_VARIANTS.find((id) => id === e.target.value) ?? "lattice")
            }
          >
            {STATEFORM_VARIANTS.map((id) => (
              <option key={id} value={id}>
                {STATEFORM_VARIANT_METADATA[id].name}
              </option>
            ))}
          </select>
          <ChevronDown size={15} />
        </div>
      </div>
      <div className="studio-layout">
        <section className="stage" aria-label="Workflow preview">
          <div className="flex items-center justify-between">
            <StateformBadge
              state={activeStep.state}
              variant={variant}
              tone="mono"
              label={activeStep.title}
            />
            <span className="font-mono text-xs text-muted-foreground">
              {stepIdx + 1} / {workflow.steps.length}
            </span>
          </div>
          <div className="flex flex-col items-center gap-3">
            <Stateform
              state={activeStep.state}
              variant={variant}
              size="clamp(90px, 19svh, 170px)"
            />
            <p className="min-h-10 text-center text-sm text-muted-foreground">
              {activeStep.detail}
            </p>
          </div>
          <div className="flex gap-2">
            <button className="btn" onClick={() => setPlaying(!playing)}>
              {playing ? <Pause size={14} /> : <Play size={14} />}
              {playing ? "Pause" : "Play"}
            </button>
            <button aria-label="Restart" title="Restart" className="btn square" onClick={restart}>
              <RotateCcw size={15} />
            </button>
            <div className="ml-auto">
              <CopyButton text={snippet} label="Copy badge" />
            </div>
          </div>
        </section>
        <section className="inspector steps" aria-label="Workflow steps">
          {workflow.steps.map((step, index) => (
            <button
              key={step.state}
              className="choice"
              aria-pressed={stepIdx === index}
              onClick={() => {
                setPlaying(false);
                setStepIdx(index);
              }}
            >
              <span className="font-mono text-xs text-muted-foreground">
                {String(index + 1).padStart(2, "0")}
              </span>
              {step.title}
              <span className="ml-auto font-mono text-xs text-muted-foreground">{step.state}</span>
            </button>
          ))}
        </section>
      </div>
    </>
  );
}
