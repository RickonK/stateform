# Stateform

English · [简体中文](README.zh-CN.md) · [Design guide in Chinese](docs/design.md)

An agent can spend ten seconds thinking, searching, or waiting for your approval. A spinner looks the same in all three cases. Stateform gives each activity a distinct rhythm, so you can tell what changed without looking away from your work.

## The design language

**Shape tells you which agent you're watching. Motion tells you what it's doing.** Pick a shape and keep it throughout a task. In Iris, the blades turn around a steady center as the agent thinks. A search shifts the opening toward one side. When the agent compresses context, the blades close to a pinhole.

![Ten interpretations of thinking, from a grid of shifting tiles to drops of liquid](docs/assets/styles.png)

All ten styles above show `thinking`. Each keeps a different part of its structure fixed. Hex holds every mirror in its grid. Orbit keeps each point on a path. Flux lets drops merge, but preserves the order of their centers.

### A shared rhythm

Start in monochrome. Watch where an action begins, how it travels, and where it stops. The difference between a task in progress and a request for help often comes down to a pause.

| State | What to watch for |
| --- | --- |
| `thinking` | Several regions rise and fall around a quiet center. |
| `searching` | One bright focus sweeps ahead of a short trail. |
| `tool-calling` | A signal travels out, waits at the far end, then returns. |
| `approval` | The shape swells slowly and holds at the peak, waiting for you. |
| `success` | A single wave opens outward and settles. |
| `error` | The motion stops short, recovers, then recoils more gently. |

To see how the styles relate, try `compacting` in three of them. Iris closes its aperture, Nest draws its shells inward, and Flux pulls its drops together. The same inward motion carries the meaning even when the shapes have nothing in common.

### How it works

[The motion engine](registry/stateform/engine/fields.ts) describes activity at a position and time. Each SVG renderer translates that activity into a physical change, such as the height of a column or the angle of a blade. [The clock](registry/stateform/engine/use-clock.ts) blends states, stops offscreen, and picks a still pose when the viewer prefers reduced motion.

Stateform covers [23 agent states](registry/stateform/engine/types.ts) in React and TypeScript. It needs no animation library.

## Use in React

In a project initialized with shadcn, install all ten styles:

```sh
npx shadcn@latest add https://raw.githubusercontent.com/RickonK/stateform/main/public/r/stateform.json
```

```tsx
import { Stateform } from "@/components/stateform";

export function AgentStatus() {
	return <Stateform variant="iris" state="searching" size={32} />;
}
```

For one style, replace `stateform.json` with [its registry file](public/r), such as `stateform-iris.json`. Import `StateformIris` from `@/components/stateform/renderers/iris` and omit `variant`.

## Development

Run `npm ci` and `npm run dev`. Compare styles at `/`, follow a task at `/workflows`, or copy individual examples at `/install`.

After editing [the source](registry/stateform), run `npm run registry:build`, then `npm run test:install` and `npm run test:motion`. The install check also accepts a hosted registry directory via `STATEFORM_REGISTRY_URL`, including the trailing slash.
