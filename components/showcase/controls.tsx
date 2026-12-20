"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Copy, Pause, Play } from "lucide-react";
import { type StateformState, type StateformVariant } from "@/registry/stateform";
import { useSearchParams } from "next/navigation";
import { parseState, previewPath } from "./selection";

export function usePreviewState(variant?: StateformVariant) {
  const state = parseState(useSearchParams().get("state"));
  const selectState = useCallback(
    (next: StateformState) => {
      window.history.replaceState(null, "", previewPath(next, variant));
    },
    [variant],
  );
  return [state, selectState] as const;
}

export function Playback({ paused, toggle }: { paused: boolean; toggle: () => void }) {
  const label = paused ? "Play animation" : "Pause animation";
  return (
    <button className="btn square" aria-label={label} onClick={toggle} title={label}>
      {paused ? <Play size={14} fill="currentColor" /> : <Pause size={14} fill="currentColor" />}
    </button>
  );
}

export function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [message, setMessage] = useState("");
  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(() => setMessage(""), 1800);
    return () => window.clearTimeout(timer);
  }, [message]);

  return (
    <button
      className="btn"
      aria-live="polite"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setMessage("Copied");
        } catch {
          setMessage("Copy failed");
        }
      }}
    >
      {message === "Copied" ? <Check size={15} /> : <Copy size={15} />}
      {message || label}
    </button>
  );
}
