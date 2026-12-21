# Stateform

English · [简体中文](README.zh-CN.md) · [Live gallery](https://stateform.vercel.app) · [Workflows](https://stateform.vercel.app/workflows)

Stateform is a React collection of animated indicators for AI agents. Each style starts with one geometric rule. The same shape morphs continuously between 23 states.

## The mathematics of changing shape

How does a diamond become a circle, then a square?

In [Nest](https://stateform.vercel.app/styles/nest?state=memory), every outline is a superellipse. Set both radii to 1 and a single exponent determines the curve:

$$
|x|^n + |y|^n = 1
$$

At $n = 1$, four straight edges form a diamond. As $n$ increases, the corners soften and the edges bow outward. At $n = 2$, the curve is a perfect circle. Increase $n$ further and the sides flatten again, forming a rounded square.

![Nest morphs from a diamond through a circle to a rounded square as the exponent rises from 1.08 to 5.6, then reverses.](docs/assets/nest.gif)

The animation moves between the [target exponents](registry/stateform/engine/fields.ts) for five states. Size and orientation stay fixed so you can see what the exponent does. In Nest, switch from Memory to Compacting. Switch to Idle before the corners finish forming. The curve starts rounding out from wherever you interrupted it. **The beauty of this transition is that one equation draws both endpoints and every frame in between.**

## Ten styles, ten geometric rules

All ten styles below show `thinking`. The same pulse travels across crystal facets, lifts a field of columns, or draws a thin neck between two drops.

![Ten animated interpretations of thinking, with shifting facets, rising columns, orbiting points, and merging drops.](docs/assets/styles.gif)

| Style | How the shape changes |
| --- | --- |
| [Lattice](https://stateform.vercel.app/styles/lattice) | Each cell stays on a grid point. Reduce its corner radius and rotate it 45° to turn a dot into a diamond. |
| [Prism](https://stateform.vercel.app/styles/prism) | Equilateral triangles tile a hexagon. Opposing facets brighten at slightly different rates, sending a glint across the surface. |
| [Nest](https://stateform.vercel.app/styles/nest) | Nested superellipses share an exponent. The gaps expand and contract in sequence, carrying a ripple outward. |
| [Mondrian](https://stateform.vercel.app/styles/mondrian) | Rows and columns trade shares of the available space while the outer frame stays fixed. |
| [Hex](https://stateform.vercel.app/styles/hex) | Hexagonal mirrors form rings around a center. Each mirror grows in place and lingers in the light as it shrinks. |
| [Isometric](https://stateform.vercel.app/styles/isometric) | Each column takes its height from the intensity at its base. A wave across a plane becomes a ridge in relief. |
| [Signal](https://stateform.vercel.app/styles/signal) | Each column becomes one stroke. Its length follows the signal strength and its center follows the distribution of that signal. |
| [Orbit](https://stateform.vercel.app/styles/orbit) | Each point follows an ellipse even as the axes tilt and change length. |
| [Iris](https://stateform.vercel.app/styles/iris) | Neighboring blades share a dividing line. Move the edges inward and the central polygon closes to a pinhole. |
| [Flux](https://stateform.vercel.app/styles/flux) | Each drop contributes a field that fades with distance. Trace one contour of the sum and two drops join as they approach. |

[Switch the gallery to Compacting](https://stateform.vercel.app/?state=compacting). Iris narrows its aperture, Nest draws its shells inward, and Flux pulls its drops together. You can see the same inward gesture in monochrome. Stateform inherits the text color by default and uses React, TypeScript, and SVG without an animation library.

## Use in React

In a project initialized with shadcn, install all ten styles:

```sh
npx shadcn@latest add https://stateform.vercel.app/r/stateform.json
```

```tsx
import { Stateform } from "@/components/stateform";

export function AgentStatus() {
	return <Stateform variant="iris" state="searching" size={32} />;
}
```

For a single style, [choose a renderer](https://stateform.vercel.app/install) and copy its install command and React example.

## Development

Run `npm ci` and `npm run dev`. Compare styles at `/`, follow a task at `/workflows`, or copy individual examples at `/install`.

After editing [the source](registry/stateform), run `npm run registry:build`, then `npm run test:install` and `npm run test:motion`. The install check also accepts a hosted registry directory via `STATEFORM_REGISTRY_URL`, including the trailing slash.
