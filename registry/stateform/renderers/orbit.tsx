"use client";

import { createRef, useMemo, useRef } from "react";
import { alignment, compression, executionBeat, handoff } from "../engine/fields";
import { clamp, damp, dampAngle } from "../engine/math";
import type { StateformRendererProps, StateformState } from "../engine/types";
import { useStateformClock } from "../engine/use-clock";

// Integrate velocity instead of jumping to a prescribed azimuth. Changing
// state can brake or reverse a satellite wherever it is along its own orbit.
function angularVelocity(state: StateformState, t: number) {
  switch (state) {
    case "reading":
      return 1.4;
    case "uploading":
      return -1.85;
    case "streaming":
      return 2.4;
    case "searching":
      return 3.2;
    case "memory":
      return 2.1 * Math.cos(t * 1.5);
    case "listening":
      return 0.58 * Math.cos(t * 4.4);
    case "idle":
      return 0.14;
    case "thinking":
      return 1.85;
    case "planning":
      return 1.12;
    case "coding":
      return 1.65;
    case "executing":
      return 2.18;
    case "verifying":
      return 1.9 * (1 - alignment(t));
    case "browsing":
      return 0.74;
    case "delegating":
      return 0.62;
    default:
      return 0;
  }
}

export function StateformOrbit({
  state,
  size = 32,
  speed = 1,
  damping = 11,
  weight = 1,
  density = 3,
  contrast = 1,
  intensity = 1,
  paused = false,
  color,
  className,
  style,
  ariaLabel,
}: StateformRendererProps) {
  const count = clamp(Math.round(density), 2, 4);
  const core = useRef<SVGCircleElement>(null);
  const energy = useRef(0.5);
  const drive = useRef({ angle: 0, velocity: 0 });
  const tracks = useMemo(
    () =>
      Array.from({ length: count }, (_, index) => {
        const axis = (index * Math.PI) / count - Math.PI / 2;
        return {
          index,
          axis,
          group: createRef<SVGGElement>(),
          tilt: (axis * 180) / Math.PI,
          ellipse: createRef<SVGEllipseElement>(),
          dot: createRef<SVGCircleElement>(),
          major: 40,
          minor: 15,
          light: 0.5,
          offset: 0,
          radius: 4.5,
        };
      }),
    [count],
  );

  const svgRef = useStateformClock(
    ({ t, dt, step, sample }) => {
      // A shared phase prevents satellites from bunching up as they brake.
      // A bounded offset lets each track respond to its own local energy.
      const rotor = drive.current;
      const brake = state === "error" ? 2.4 : state === "success" ? 0.32 : 0.8;
      rotor.velocity = damp(rotor.velocity, angularVelocity(state, t), damping * brake, dt);
      rotor.angle = (rotor.angle + step * rotor.velocity) % (2 * Math.PI);
      const center = sample(0, 0).e;
      const squeeze = state === "compacting" ? compression(t) : 0;
      const locked = state === "verifying" ? alignment(t) : 0;
      const transfer = state === "tool-calling" ? handoff(t) : 0;
      const beat = state === "executing" ? executionBeat(t) : 0;
      energy.current = damp(energy.current, center, damping, dt);
      core.current?.setAttribute("r", ((4.2 + 3.8 * energy.current) * weight).toFixed(2));
      for (const track of tracks) {
        const { axis, index } = track;
        const group = track.group.current;
        const path = track.ellipse.current;
        const dot = track.dot.current;
        if (!group || !path || !dot) continue;
        const base = (axis * 180) / Math.PI;
        const tilt = state === "thinking" ? base + 18 * Math.sin(t * 1.4) : base;
        track.tilt = dampAngle(track.tilt, tilt, damping, dt);
        const x = Math.cos((track.tilt * Math.PI) / 180);
        const y = Math.sin((track.tilt * Math.PI) / 180);
        group.setAttribute("transform", `rotate(${track.tilt.toFixed(2)})`);
        const a = sample(x * 0.75, y * 0.75).e;
        const b = sample(-x * 0.75, -y * 0.75).e;
        const equator = sample(-y * 0.42, x * 0.42).e;
        const pole = (a + b) / 2;
        const major = 27 + pole * 15 - 11 * squeeze + 3 * beat * (index % 2 ? 1 : -1);
        const minor = Math.min(major * 0.8, 11 + 9 * equator + 3 * center + 7 * locked);
        track.major = damp(track.major, major, damping, dt);
        track.minor = damp(track.minor, minor, damping, dt);
        track.light = damp(track.light, 0.17 + 0.79 * pole, damping, dt);
        const offset = state === "error" ? 1.45 * (pole - 0.56) : 0.32 * (a - b) + 0.92 * transfer;
        track.offset = damp(track.offset, offset, damping, dt);
        const theta = rotor.angle + index * Math.PI + track.offset;
        const px = track.major * Math.cos(theta);
        const py = track.minor * Math.sin(theta);
        const local = sample((px * x - py * y) / 44, (px * y + py * x) / 44).e;
        path.setAttribute("rx", track.major.toFixed(2));
        path.setAttribute("ry", track.minor.toFixed(2));
        path.setAttribute("stroke-opacity", track.light.toFixed(3));
        dot.setAttribute("cx", px.toFixed(2));
        dot.setAttribute("cy", py.toFixed(2));
        track.radius = damp(track.radius, 2.9 + 2.7 * local, damping, dt);
        dot.setAttribute("r", Math.min(49 - track.major, track.radius * weight).toFixed(2));
        dot.setAttribute("opacity", (0.52 + 0.48 * track.light).toFixed(3));
      }
    },
    { state, speed, damping, paused, weight, contrast, intensity, cellStep: 0.46 / count },
  );

  return (
    <svg
      ref={svgRef}
      viewBox="0 0 100 100"
      width={size}
      height={size}
      role="status"
      aria-label={ariaLabel ?? `AI state: ${state}`}
      className={className}
      style={{ display: "block", color, ...style }}
      fill="currentColor"
    >
      <g transform="translate(50 50)">
        {tracks.map(({ index, axis, group, ellipse, dot }) => (
          <g key={index} ref={group} transform={`rotate(${(axis * 180) / Math.PI})`}>
            <ellipse
              ref={ellipse}
              rx="40"
              ry="15"
              fill="none"
              stroke="currentColor"
              strokeWidth={(count === 4 ? 2.5 : 3.1) * weight}
              strokeOpacity="0.5"
            />
            <circle ref={dot} cx={index % 2 ? -40 : 40} r={4.5 * weight} />
          </g>
        ))}
        <circle ref={core} r={6 * weight} />
      </g>
    </svg>
  );
}
