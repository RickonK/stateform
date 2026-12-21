---
version: alpha
name: Stateform
description: One clock. A field of energy, curvature and orientation. Fourteen geometric projections.
colors:
  light:
    background: "#ffffff"
    foreground: "#09090b"
    surface: "#f5f5f7"
    surface-hover: "#ededf0"
    surface-elevated: "#ffffff"
    muted-foreground: "#686870"
    blue: "#1769b7"
  dark:
    background: "#000000"
    foreground: "#f5f5f7"
    surface: "#0b0b0c"
    surface-hover: "#121214"
    surface-elevated: "#111113"
    muted-foreground: "#7c7c85"
    blue: "#84c6ff"
rounded:
  control: 9px
  panel: 16px
motion:
  thumb: { duration: 120ms, timingFunction: ease }
  choice: { duration: 140ms, timingFunction: ease }
  control: { duration: 160ms, timingFunction: ease }
  card: { duration: 180ms, timingFunction: ease }
  specimen: { duration: 240ms, timingFunction: ease }
---

# Stateform · The beauty of mathematical order

A satellite stays on its ellipse. A column keeps its foot. A drop joins another drop without losing its place in the rotation. **Geometry determines what survives. State determines what changes, where it begins and when it stops. Optical and kinetic craft determine whether the object feels alive.**

![Ten animated interpretations of thinking, with shifting facets, rising columns, orbiting points, and merging drops.](docs/assets/styles.gif)

[01 Form & Craft](#01-form--craft) · [02 Engineering Axioms](#02-engineering-axioms) · [03 Time & Field](#03-time--field) · [04 States & Rhythm](#04-states--rhythm) · [05 The Fourteen Geometries](#05-the-fourteen-geometries) · [06 Exhibition](#06-exhibition) · [07 Admission](#07-admission)

## 01 Form & Craft

Passing mathematical and continuity checks is only the floor. A projection that obeys every axiom can still look mechanical, timid, or foreign if it lacks visual substance. Every Stateform projection must satisfy six aesthetic principles alongside its invariants.

1. **Physical, optical, or architectural archetype — never a chart or UI glyph.** Each projection must read as a self-contained geometric instrument: faceted crystal (`Prism`), telescope primary mirror (`Hex`), camera shutter (`Iris`), isometric masonry (`Isometric`), nested superellipse shells (`Nest`), planetary ellipses (`Orbit`), liquid metaballs (`Flux`), architectural subdivision (`Mondrian`), or a lens-shaped acoustic wave (`Signal`). Reject raw data plots (polylines, sparklines, bar charts), menu icons (`≡`), or literal status pictograms (checkmarks, crosses, exclamation marks).
2. **Cohesive silhouette on a shared `100 × 100` stage.** Every renderer uses a `100 × 100` viewBox (`0 0 100 100` or `-50 -50 100 100`) with a centered focal mass and intentional outer contour—circular, hexagonal, framed square, isometric cluster, or an organic envelope such as Signal's `√(1 − u²)` lens. Avoid flat, edge-to-edge stacks of uniform strokes that leave no sculptural silhouette.
3. **Generous dynamic range.** Geometry must visibly breathe, open, contract, tilt, or fuse. Never compress motion into tiny sub-pixel twitches merely to make a non-collision bound trivial to prove. Solve separation through real geometric invariants—convex support cones (`Iris`), rotated footprint caps (`Lattice`), shared optical centroid (`Nest`), area-conserving subdivision (`Mondrian`), or continuous iso-surfaces (`Flux`).
4. **Monochrome ink with optical depth.** Stateform renders in `currentColor`, and the geometric silhouette alone must remain legible if opacity is flattened. **This does not mean flat, uniform 100% strokes.** Every projection layers optical hierarchy onto its geometry:
   * Wide luminance modulation across parts (typically `0.14–1.0` opacity) so energy reads as light traveling across form;
   * Directional shading, linear gradients, or stepped facet tones (`Isometric`, `Iris`);
   * Whisper-quiet architectural scaffolds (`0.075–0.10` stroke opacity in `Prism`, `Hex`, `Mondrian`, `Iris`) that anchor expansion and compression without competing with active mass;
   * Variable stroke weight or chamfered edges where the material invites it (`Nest`, `Prism`, `Hex`).
5. **Material physics and layered response.** Avoid naive one-channel linear mapping (`y = a + b · e`) with one uniform damping constant everywhere. Give the geometry a tactile response:
   * Shape raw field energy with `smoothstep` where crisp contrast helps the surface read cleanly;
   * Use asymmetric attack/release or gravity (`Hex` opens promptly and leaves an optical afterglow; `Signal` rises faster than it falls; `Isometric` drops under gravity faster than it lifts);
   * Stagger damping across channels (`Lattice` lets light and corner curvature lead mass and rotation; `Prism` offsets opposing triangle polarities) to create natural follow-through;
   * Pair whole-body motion with local deformation (`Nest` centroid drift + shell ripple; `Flux` bulk drift + drop radii; `Iris` aperture shift + per-blade modulation).
6. **Expressive across all 7 state domains.** Do not design a projection around two or three test states and let the other twenty collapse into noise. Verify that radial (`idle`, `listening`, `success`, `warning`, `error`), rotational (`thinking`, `searching`, `verifying`, `delegating`), directional (`reading`, `uploading`, `streaming`, `tool-calling`), and stepped (`planning`, `coding`, `executing`) states each translate into a clear, graceful movement.

## 02 Engineering Axioms

Read each row as a mandatory engineering constraint and its immediate rejection criterion. **M** denotes [motion tests](scripts/check-motion.ts); **V** denotes visual inspection across live playback, theme toggles, and sizes.

| Law | Required observation | Anti-law · reject on sight | Witness |
| --- | --- | --- | --- |
| A1 · Field continuity | Sample `[-1, 1]²` smoothly. Moving a probe across a seam changes channels continuously within tolerance. | A row index snaps to a different gesture at a boundary. | M bounds. Field review. |
| A2 · Phase | Within one state, later time yields equal or greater phase `t`. Integrate continuous angles with `step`, never `dt`. | Rewind the clock to reverse an orbit, or integrate distance with `dt`. | M phase. Clock review. |
| A3 · Interruption | At fixed layout and controls, a zero-elapsed switch preserves every displayed coordinate, including rapid repeated retries. | Reset internal pose refs on a state key. | V rapid retry & interruption. |
| A4 · Structure | Name the geometric invariant that survives every state and the bounded freedoms that move. | Swap geometry or overlay a checkmark/cross on outcome states. | Code review. V occlusion. |
| A5 · One ink, layered light | Render solely in `currentColor`. Dynamic motion must survive equalized opacity *and* use tonal depth so the mark feels optical rather than flat. | A stationary warning only flashes, or flat 100% strokes strip away all tonal craft. | V silhouette & full-render comparison. |
| A6 · Scale & weight | Every offered density retains its defining parts and balanced proportion at `16`, `24`, `32 px` and `200 px` studio scale across both weight limits (`0.6–1.35`). | Seams collapse, satellites clip, or strokes look chunky at large scale. | V multi-size & theme check. |
| A7 · Stillness | Pause freezes the exact frame. Reduced motion and frozen state changes render a clock-selected representative pose with an accessible status label. | Hide the outcome in a transient frame or require playback to identify state. | M final fields. V reduced motion & pause. |

## 03 Time & Field

**Coordinates.** Right is positive `u`, down is positive `v`, sampled over `[-1, 1]²`. Let $\tau$ be local simulation seconds and $t = \mathrm{motionPhase}(\mathrm{state}, \tau)$. The [field](registry/stateform/engine/fields.ts) returns `(e, rx, rot)` in `[0, 1]`, `[0.12, 0.5]`, and finite degrees. `shapeEnergy` clips energy before applying contrast and leaves `rx` and `rot` untouched.

**Continuity & stepped time.** Target fields stay continuous across spatial seams. For stepped states (`planning`, `coding`, `executing`), each beat advances by a cubic smoothstep over its travel time and holds for the dwell; a held target still permits damped motion to finish settling. For `thinking`, phase modulation varies perceived speed while keeping the instantaneous rate strictly positive.

**Integration.** The [clock](registry/stateform/engine/use-clock.ts) caps frame deltas at `0.05 s` before multiplying by `speed`. Use `step` for phase/angle increments and `dt` for [damping](registry/stateform/engine/math.ts). For current coordinate $x$, target $y$, and positive rate $\lambda$:

$$
x' = x + (y - x)(1 - e^{-\lambda\,dt}).
$$

This convex update preserves any shared interval of $x$ and $y$. For angles, `dampAngle` resolves the shortest difference in $[-180^\circ, 180^\circ)$. Default damping is `11`; renderers scale it by material-specific response factors.

| Clock event | Phase increment (`step`) | Response (`dt`) |
| --- | --- | --- |
| First paint or frozen redraw | `0` | `dt = Infinity` snaps immediately to the target. Never integrate distance with `dt`. |
| Live state switch | `0` | Retain the actual pose as $x$. Positive `dt` redirects smoothly from where the shape is. |
| Held beat | `0` | Positive `dt` lets damped coordinates finish approaching the target. |
| Pause without edits | No tick | Hold the exact current frame. Frozen state changes or reduced motion select `S` below. |
| Settled finite state | Last delta unless changed/frozen | Snap residual damping at `1.65 + 24 / damping` s, then sleep. |

**Handoff.** With no active tail, a live switch starts a transition tail of duration $D$ chosen by the destination state. For new local time $\tau < D$ and outgoing elapsed time $a$:

$$
p = \tau / D,\quad w = p^2(3 - 2p),\quad b = a + \tau(1 - p/2),\quad F = (1 - w)F_{\mathrm{old}}(b) + wF_{\mathrm{new}}(\tau).
$$

All three channels blend linearly before geometric projection. A second interruption during the tail discards the previous tail and feeds the new field immediately; continuity is carried by the renderer's retained pose.

## 04 States & Rhythm

![Energy at the center and edge. Success peaks at the center first. Warning peaks at the edge first. Error recoils twice, then weakens.](docs/assets/outcomes.svg)

*Plate 01 · Read left to right. Success reaches the center first and rests high. Warning arrives at the edge first on a steady repeat. Error recoils deeply, hesitates, recoils shallower, and attenuates on subsequent reminders. All three use the same axes and default field settings before damping.*

* **T**: joint repeat period in simulation seconds of the undamped field (`open` has no common repeat; `*` marks repeat after error's first full-strength cycle). Only `paused`, `success`, and `cancelled` sleep at rest.
* **G**: persistent spatial symmetries about the origin (`C` = rotation, `D` = dihedral, `u`/`v` = mirror across that axis, `1` = none).
* **n**: `metricN`, the target Lamé superellipse exponent used by `Nest` ($\left|x/a\right|^n + \left|y/b\right|^n = 1$).
* **E**: measured `[min…max]` energy range on a 21 × 21 grid at 60 Hz over `[0, 20] s`.
* **D / S**: incoming handoff tail duration and static still-frame time in simulation seconds (`S` defaults to `1.65`).

| State | T | G | n | E | D | S | Gesture · operative field term |
| --- | --- | --- | --- | --- | --- | --- | --- |
| idle | 4.8 | radial | 2 | 0.018…1.000 | 0.26 | 1.72 | Short inhale, longer return, rest · `pulse(cycle, 0, 1.72, 4.52)` |
| listening | 20π | radial | 2 | 0.000…1.000 | 0.26 | 0.78 | Inward rings with alternating strength · `r * 5.0 + t * 4.4` |
| uploading | 2π/4.8 | u | 1.45 | 0.000…1.000 | 0.26 | 1.23 | Rising chevron · `v - 0.52 * Math.abs(u)` |
| paused | static | D4 | 3.6 | 0.177…0.473 | 0.26 | 1.65 | Fixed square shell · `(dInf - 0.72) / 0.22` |
| reading | open | 1 | 4.4 | 0.100…1.000 | 0.26 | 0.86 | Scan down, wrap · `posMod(t * 0.54, 1)` |
| memory | 2π/1.365 | D4 | 1.08 | 0.000…1.000 | 0.26 | 1.65 | Reverse along diamond strata · `d1 * 4.2 - tide` |
| compacting | 2.6 | D4 | 5.6 | 0.010…1.000 | 0.26 | 1.65 | Contract square boundary, hold, release · `1.14 - 0.76 * p` |
| thinking | 1000π | C2 | 2.1 | 0.030…1.000 | 0.26 | 1.65 | Two spiral arms around a quiet center · `ang * 2 - r * 3.5 + t * 3.8` |
| planning | 2.48 | 1 | 5.2 | 0.130…1.000 | 0.26 | 1.12 | Build three tiers, clear together · `posMod(t / planStep, 4)` |
| verifying | 1.96 | C3 | 2.8 | 0.090…1.000 | 0.26 | 1.23 | Three probes meet and lock on one ring · `alignment(t)` |
| searching | 2π/3.2 | 1 | 2 | 0.140…0.944 | 0.26 | 0.48 | Single radar sweep with trailing light · `ang - t * 3.2` |
| browsing | 100π | 1 | 4.8 | 0.100…1.000 | 0.26 | 1.65 | Translate a square focus window · `Math.max(Math.abs(u - fx), Math.abs(v - fy))` |
| streaming | 5π | 1 | 3.4 | 0.000…1.000 | 0.26 | 1.65 | Continuous rightward transport · `u * 4.4 - t * 5.2 + rowOffset` |
| coding | 2.28 | 1 | 5 | 0.100…1.000 | 0.26 | 0.98 | Three strokes, carriage return, next row · `posMod(t / keystroke - 4 * row, 12)` |
| executing | 0.96 | D4 | 5.4 | 0.124…0.936 | 0.26 | 0.4 | Exchange opposing banks with dwell · `Math.cos(u * Math.PI) * Math.cos(v * Math.PI)` |
| tool-calling | 2.16 | v | 2.6 | 0.101…1.000 | 0.26 | 0.82 | Send, wait at far port, return · `handoff(t)` |
| delegating | 2π/4.2 | D3 | 1.14 | 0.100…1.000 | 0.26 | 0.89 | Three outward branches · `r * 4.4 - t * 4.2` |
| approval | 3.2 | radial | 3.2 | 0.266…0.800 | 0.26 | 1.65 | Rise, hold a calm plateau, release · `1 - smoothstep(1.7, 2.8, cycle)` |
| asking | 2.8 | 1 | 2 | 0.120…1.000 | 0.26 | 0.72 | Lift an open arc once per cycle · `ang + 1.42 - 0.72 * response` |
| success | once | radial | 2.2 | 0.355…0.999 | 0.34 | 1.65 | Gather, bloom outward once, rest high · `t - 0.34 * r` |
| warning | 1.65 | radial | 2.7 | 0.360…0.836 | 0.26 | 0.24 | Repeat inward at constant strength · `posMod(t + 0.28 * r, 1.65)` |
| error | 2.85* | radial | 2.8 | 0.132…0.640 | 0.1 | 0.35 | Stop, recover, shallower recoil, attenuate · `t < 2.85 ? 1 : 0.62` |
| cancelled | once | radial | 2.5 | 0.275…0.630 | 0.26 | 1.65 | Recede from the edge, rest low · `smoothstep(0, 0.8, t - 0.28 * (Math.SQRT2 - r))` |

### State discrimination checks

Every projection should preserve the distinguishing rhythm within each confusable group:

| Confusable group | Decisive behavior to preserve |
| --- | --- |
| Planning / coding / executing | Planning accumulates 3 tiers then clears together (beat `0.62 s`). Coding advances one active row with keystrokes (`0.19 s`). Executing exchanges opposing banks with clean dwell (`0.48 s`). |
| Reading / uploading / streaming | Distinct transport axis: downward scan (`reading`), upward chevron (`uploading`), rightward flow (`streaming`). |
| Listening / compacting / memory | Inward circular ripples (`listening`), hold at peak compression `[1.42, 1.86] s` (`compacting`), reversing diamond strata (`memory`). |
| Searching / thinking / browsing | Single directional beam (`searching`), C2 two-arm spiral (`thinking`), translating square focus (`browsing`). |
| Verifying / delegating / tool-calling | Angular contrast locks to symmetry (`verifying`), three outward lobes (`delegating`), packet crosses origin and dwells at `u = 0.64` (`tool-calling`). |
| Approval / asking / warning / error | Calm held plateau (`approval`), asymmetric open lift (`asking`), steady inward repeat (`warning`), double recoil with `0.62×` attenuation (`error`). |
| Success / cancelled / paused | Outward bloom resting bright (`success`), edge-first recession resting low (`cancelled`), constant geometric stasis from entry (`paused`). |

## 05 The Fourteen Geometries

**One clock, one field, shared events.** The kernel owns phase, field evaluation, handoff, and shared semantic events (`compression`, `handoff`, `executionBeat`, `alignment`, plus `useRotation`). Each projection chooses its physical archetype, sample layout, structural constraints, optical layering, and material damping. When a projection needs an event that spatial averaging would erase (such as parity in `Signal` or compression lock in `Nest` and `Iris`), read the shared kernel helper rather than inventing an independent local rhythm.

| Projection | Tiers (default) | Archetype & Invariant → Freedoms | Optical & Kinetic Craft |
| --- | --- | --- | --- |
| [Lattice](registry/stateform/renderers/lattice.tsx) | 3/5/7/9 (`5`) | **Dot/diamond matrix.** Fixed square grid centers → side, corner radius `rx`, rotation `rot` (footprint capped to `0.92 · stepPx`). | Consumes all 3 field channels (`e`, `rx`, `rot`); light and curvature (`1.5×`) lead mass (`1.0×`), with crisper beat response (`1.38×`). |
| [Prism](registry/stateform/renderers/prism.tsx) | 1/2/3 (`2`) | **Faceted crystal hexagon.** Six triangular sectors with fixed centroids and alternating polarity → scale & twist. | Etched `0.08` chamber scaffold; chamfered facets; light (`1.85×` / `1.2×` by polarity) sweeps across faces before they unfold (`0.85×`). |
| [Nest](registry/stateform/renderers/nest.tsx) | 3/4/5 (`3`) | **Nested Lamé shells + core.** Closed concentric superellipses → axes, exponent `n`, turn, stroke width, depth-scaled centroid drift. | Continuous diamond↔circle↔square morphing; solid core anchors nested strokes; varying stroke width and opacity propagate radial ripples. |
| [Mondrian](registry/stateform/renderers/mondrian.tsx) | 3/4 (`3`) | **De Stijl architectural grid.** Fixed outer square and row/column order → normalized shares & joint gap width. | Hairline outer frame (`0.10`); locks one axis during linear scans; when rows move together, joint gaps breathe to preserve outer dimension. |
| [Hex](registry/stateform/renderers/hex.tsx) | 1/2/3 (`2`) | **Optical primary mirror cluster.** Fixed axial honeycomb sites → mirror scale & luminance. | Etched `0.075` housing; asymmetric attack (`1.45×`) and optical afterglow release (`0.46×` on sweeps, `1.12×` on crisp beats). |
| [Isometric](registry/stateform/renderers/isometric.tsx) | 3/4/5 (`3`) | **2.5D architectural pillar matrix.** Fixed feet, 3 faces per column, painter's order (`r + c`) → pillar lift height. | Three-tone directional monochrome shading (top/left/right); gravity response makes columns fall (`1.38×`) faster than they rise (`0.88×`). |
| [Signal](registry/stateform/renderers/signal.tsx) | 7/9/13 (`9`) | **Lens-enveloped acoustic columns.** One vertical rounded path per column → endpoints from column power & energy centroid. | Circular outer silhouette (`√(1 − u²)`); fast attack (`1.65×`), gentler decay (`0.9×`); energy centroid carries vertical scans cleanly. |
| [Orbit](registry/stateform/renderers/orbit.tsx) | 2/3/4 (`3`) | **Planetary orbital assembly.** One satellite bound to each tilted ellipse around a core → axes, tilt, integrated azimuth, bounded offset, radii. | Velocity-integrated braking & reversal (zero jumps); distinct track opacity vs bright satellites + pulsing core. |
| [Iris](registry/stateform/renderers/iris.tsx) | 5/6/8 (`6`) | **Camera aperture shutter.** Cyclic blade neighbors sharing an outer rim and uniform spiral seams → convex support distances, aperture drift, rim radius, spin. | Linear gradient fill, outer bezel hairline (`0.10`), stepped shingle tones (`facetTone`), and 8-pass support-cone projection guaranteeing convexity. |
| [Flux](registry/stateform/renderers/flux.tsx) | 2/3/4 (`3`) | **Liquid metaball contour.** Ordered drop sources around a moving center → reach, drop radius, spin, iso-surface topology ($\sum (R_i / d_i)^4 = 1$). | Marching-squares contour smoothly fuses and splits drops with saddle disambiguation; bulk flow pairs with local surface tension. |
| [Strata](registry/stateform/renderers/strata.tsx) | 3/4/5 (`4`) | **Floating architectural wafers.** Stacked translucent Lamé slabs along a vertical spine in bottom-to-top painter's order → elevation, scale, horizontal shear, exponent `n`, in-plane twist. | Diagonal gradient fill + beveled underside thickness + bright luminous rim; light leads mass (`1.55×`), gravity pulls falling wafers faster (`1.34×`), and a quiet `0.09` datum spine anchors stack compression. |
| [Geodesic](registry/stateform/renderers/geodesic.tsx) | 8/12/20 (`12`) | **Articulated 3D Platonic shell.** Fixed unit polyhedron faces (octahedron, dodecahedron, icosahedron) moving strictly inside their convex Voronoi cones → radial lift, plate scale, 3D orientation (`pitch`, `yaw`, `roll`), bounded gaze drift. | Perspective projection + back-to-front painter's sorting; directional Lambertian shading + diagonal gradient on front plates, translucent back hemisphere, and a quiet `0.085` circumsphere bezel. |
| [Gimbal](registry/stateform/renderers/gimbal.tsx) | 2/3/4 (`3`) | **3D armillary gyroscope.** Strictly nested concentric spherical rings ($R_0 > R_1 > \dots > R_{K-1}$) hinged on alternating orthogonal trunnion axes → hierarchical 3D yaw/pitch/roll/hinges, radial breathing, bounded gaze drift. | Exact analytic elliptical half-arcs (back/front split at $z = 0$) with zero polygon facets; directional per-ring gradients + specular front rim, orthogonal pivot pins, stabilized core jewel, and outer-to-inner inertial cascade damping. |
| [Mobius](registry/stateform/renderers/mobius.tsx) | 1/3/5 (`3`) | **Unbroken 3D Möbius band.** Single non-orientable topological strip with odd half-twists ($1, 3, 5$) → 3D orientation, continuous twist phase, local radial swell & ribbon width, bounded gaze drift. | Decomposed strictly at physical silhouette folds ($n_z = 0$) into C¹ Catmull-Rom cubic Bézier sheets with zero facet seams; back-to-front painter's sorting, per-sheet 3-stop directional gradients, luminous dual rims, and a quiet `0.08` bezel. |

### Key geometric invariants

* **Orbit.** In each track's local coordinates (undoing group rotation), each satellite `(px, py)` stays on its ellipse: `(px / major)² + (py / minor)² = 1`.
* **Iris.** For $N$ equally spaced blade normals, neighboring supports satisfy $r_{i-1} + r_{i+1} \ge 2 r_i \cos(2\pi / N)$ before constructing blade paths so seams stay disjoint across interruptions.
* **Flux.** Source order is preserved around the moving center; contour loop count may change freely as drops fuse and separate.
* **Geodesic.** Every plate vertex is placed by homothety $\mathbf{p}_{i,j} = r_i(\mathbf{c}_i + s_i(\mathbf{v}_{i,j} - \mathbf{c}_i))$ with $s_i \le 0.955$, keeping every plate strictly inside its own convex solid-angle cone so plates never interpenetrate in 3D across interruptions.
* **Gimbal.** Concentric rings occupy disjoint spherical radii $R_0 > R_1 > \dots > R_{K-1}$; at any 2D screen crossing $(x, y)$, orthographic depth satisfies $|z_{\mathrm{outer}}| > |z_{\mathrm{inner}}|$, so splitting each circle analytically at $z = 0$ guarantees exact back-to-front occlusion with zero 3D collision or polygonal faceting.
* **Mobius.** Odd half-twist counts ($k \in \{1, 3, 5\}$) preserve a single non-orientable band whose boundary edges swap smoothly across $\theta = 2\pi$; sheet cuts occur strictly at exact silhouette folds ($n_z(\theta) = 0$) so smooth spline fills never exhibit artificial mid-surface seams.

## 06 Exhibition

The gallery compares structures under one state; the studio compares states within one structure. Keep preview color, playback, and selection independent. Site CSS timings apply only to UI controls, never to the specimen's simulation clock. Governed by [globals.css](app/globals.css) and [layout.tsx](app/layout.tsx):

| Element | Construction | Failure |
| --- | --- | --- |
| Grid | Center `min(1100px, calc(100% - 40px))`. Five square cards per row; at `1024`, `760`, `520 px` use four, three, two (at `760 px`, gutter `16 px`). | A breakpoint changes a specimen's density. |
| Studio | Sticky stage beside a `clamp(380px, 40%, 460px)` inspector; stack at `860 px`. Compare live marks at `16`, `24`, and `32 px`. | Controls obscure the comparison. |
| Type | Geist Pixel Square for brand name and `h1` (`-0.04em` tracking, `1.08` leading); Geist Sans for prose/controls; system mono for commands and code. | Pixel font used for instructions or data values. |
| Tones | Dark on first visit; restore stored light preference. Specimens on `surface`, labels in `muted-foreground`, active ink in `foreground`, inverse pair for selection/primary action. | Color alone identifies a state. |
| Controls | Standard buttons `36 px` high; invert pressed choices; preserve `aria-pressed`, `2 px` focus outline (`3 px` offset). Card hover/focus lifts `2 px` and scales art to `1.08`. | Keyboard focus disappears or mutates state. |
| Motion | Reduced motion disables CSS transitions and smooth scrolling; the clock independently selects static poses. | A CSS animation impersonates the field or delays a status change. |

The [studio](components/showcase/customize.tsx) exposes `speed` (`0.25…3`), `weight` (`0.6…1.35`), `contrast` (`0.5…1.5`), `damping` (`3…24`), and `intensity` (`0…1`). Component defaults are `size` 32 px (or renderer default), `tone = "mono"`, unit multipliers, and `damping = 11`. Explicit `color` overrides `tone="semantic"`.

## 07 Admission

Before adding a new projection, ask one question first: **can you name the new physical/optical object and the verb that separates it from the existing ten?** Changing count belongs in `density`; changing thickness belongs in `weight`.

1. **Design the object before the proof.** Define the physical/optical archetype, its `100 × 100` framing and outer silhouette, its geometric invariant, its primary motion, and its secondary optical/kinetic craft (luminance range, shading or hairline scaffold, attack/release or staggered damping). Reject anything that reads like a sparkline, bar chart, or generic menu icon.
2. **Verify full-domain expressiveness.** Check how the projection behaves across radial (`idle`, `success`, `warning`, `error`), rotational (`thinking`, `searching`, `verifying`), directional (`reading`, `uploading`, `streaming`, `tool-calling`), and discrete-beat (`planning`, `coding`, `executing`) states. Prefer shared kernel helpers over duplicated local frequencies.
3. **Stress-test transitions and limits.** In monochrome, run `thinking → searching → executing → error → thinking → success → idle`. Interrupt `success` mid-bloom with `error`, then return to `thinking`. Confirm zero-jump redirection, pause freeze, frozen state change, reduced motion, and `intensity` scaling across all densities and weight limits (`0.6–1.35`).
4. **Critique side-by-side in the gallery.** View the new projection in the gallery *alongside all ten existing styles* at `16`, `24`, `32 px`, and `200 px` on both dark and light themes, including a constant-opacity silhouette check. If it looks flat, timid, mechanical, or out of family next to `Prism`, `Nest`, `Iris`, `Orbit`, and `Flux`, redesign it—do not ship it just because tests pass.
5. **Register and verify.** Extend [types.ts](registry/stateform/engine/types.ts), [fields.ts](registry/stateform/engine/fields.ts), [stateform.tsx](registry/stateform/stateform.tsx), [index.ts](registry/stateform/index.ts), [style-studio.tsx](components/showcase/style-studio.tsx), [layout.tsx](app/layout.tsx), [registry.json](registry.json), `README.md`, and `README.zh-CN.md`. Run:
   ```sh
   npm run registry:build
   npm run test:motion
   npm run typecheck
   npm run build
   ```
