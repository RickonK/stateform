# Stateform

English · [简体中文](README.zh-CN.md)

React SVG indicators for 23 AI agent states. Choose one of 10 styles, then change `state` as your agent works. The renderers share a motion clock and need no animation library.

![Ten Stateform styles showing the thinking state](docs/assets/styles.png)

## Install

Run the commands in **your React TypeScript app**, not in the Stateform repository. If the app has no `components.json`, run `npx shadcn@latest init` first. The examples assume `@/` points to your project root or `src/`.

Download one JSON file from [public/r](public/r) into your app's root. Use the **Download raw file** button on GitHub. You need repository access if the repository is private. The JSON contains the source files, so you don't need to run a server.

### All styles

Choose [stateform.json](public/r/stateform.json) to switch styles with `variant` or use a text badge.

```sh
npx shadcn@latest add ./stateform.json
```

```tsx
import { Stateform, StateformBadge } from "@/components/stateform";

export function AgentStatus() {
	return (
		<>
			<Stateform state="thinking" variant="iris" size={32} />
			<StateformBadge state="searching" variant="orbit" label="Searching files" />
		</>
	);
}
```

### One style

Choose a file from the table. For example, install [stateform-iris.json](public/r/stateform-iris.json) to get Iris and its engine files only.

```sh
npx shadcn@latest add ./stateform-iris.json
```

```tsx
import { StateformIris } from "@/components/stateform/renderers/iris";

export function AgentStatus() {
	return <StateformIris state="thinking" size={32} />;
}
```

For another style, replace `iris` in the file name and import path. Use the named export in the same row. A single style does **not** install `@/components/stateform/index.ts`, `Stateform`, or `StateformBadge`.

| Style ID | Registry file | Named export |
| --- | --- | --- |
| `lattice` | [stateform-lattice.json](public/r/stateform-lattice.json) | `StateformLattice` |
| `prism` | [stateform-prism.json](public/r/stateform-prism.json) | `StateformPrism` |
| `nest` | [stateform-nest.json](public/r/stateform-nest.json) | `StateformNest` |
| `mondrian` | [stateform-mondrian.json](public/r/stateform-mondrian.json) | `StateformMondrian` |
| `hex` | [stateform-hex.json](public/r/stateform-hex.json) | `StateformHex` |
| `isometric` | [stateform-isometric.json](public/r/stateform-isometric.json) | `StateformIsometric` |
| `signal` | [stateform-signal.json](public/r/stateform-signal.json) | `StateformSignal` |
| `orbit` | [stateform-orbit.json](public/r/stateform-orbit.json) | `StateformOrbit` |
| `iris` | [stateform-iris.json](public/r/stateform-iris.json) | `StateformIris` |
| `flux` | [stateform-flux.json](public/r/stateform-flux.json) | `StateformFlux` |

The CLI copies editable files into `components/stateform/` or `src/components/stateform/`. You can delete the downloaded JSON afterward. Styles share engine files. Review any local edits before accepting an overwrite.

### Install from the gallery

To preview the animations first, [run the gallery](#development). Open `/install` and choose a style and package manager. Run the copied command in your app while the gallery is running. For example, if the gallery runs on port 3000, choose **one** command:

```sh
npx shadcn@latest add http://localhost:3000/r/stateform-iris.json
pnpm dlx shadcn@latest add http://localhost:3000/r/stateform-iris.json
bunx --bun shadcn@latest add http://localhost:3000/r/stateform-iris.json
```

Use the address your terminal can reach. If the URL returns a sign-in page or HTML instead of JSON, use the local file method.

## Component options

Only `state` is required. Pass a state from the table to any renderer. `Stateform` and `StateformBadge` also accept [aliases](registry/stateform/engine/types.ts), such as `reasoning` for `thinking` and `done` for `success`.

| Activity | States |
| --- | --- |
| Presence and input | `idle`, `listening`, `uploading`, `paused` |
| Context and memory | `reading`, `memory`, `compacting` |
| Reasoning | `thinking`, `planning`, `verifying` |
| Retrieval | `searching`, `browsing` |
| Execution | `streaming`, `coding`, `executing`, `tool-calling`, `delegating` |
| Human input | `approval`, `asking` |
| Outcome | `success`, `warning`, `error`, `cancelled` |

- Set `size` in pixels or CSS units. `Stateform` defaults to 32 pixels and `variant="lattice"`. The badge uses `iconSize` instead and defaults to 18 pixels. Its pill styling uses Tailwind CSS.
- Use `color` to override `currentColor`. The full package supports `tone="semantic"` for state colors. Set `aria-label` on `Stateform` or `ariaLabel` on a single renderer.
- Adjust `speed`, `damping`, `weight`, `contrast`, and `intensity`. Each style has its own [density options](registry/stateform/engine/fields.ts).
- Set `paused` to freeze the current frame. Use `state="paused"` to show that the agent paused. Offscreen indicators stop updating. Reduced motion shows a static pose.

## Development

With Node.js 22 or newer and npm, run these commands in the cloned **Stateform repository**:

```sh
npm ci
npm run dev
```

Open the address printed by Next.js. Browse styles at `/`, try state sequences at `/workflows`, or copy commands at `/install`.

Edit [registry/stateform](registry/stateform) and [registry.json](registry.json), then regenerate `public/r/` and run the checks:

```sh
npm run registry:build
npm run test:install
npm run test:motion
npm run typecheck
npm run build
```

`test:install` runs the shadcn CLI in temporary projects, compiles the installed examples, and renders each style in every state. It removes the projects when it finishes. See the [design guide in Chinese](docs/design.md) for keyframes and instructions for adding a style.
