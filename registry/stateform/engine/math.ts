/**
 * Pure zero-dependency mathematical primitives for Stateform.
 */

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge0 === edge1) return x < edge0 ? 0 : 1;
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Frame-rate independent exponential damping */
export function damp(
  current: number,
  target: number,
  lambda: number,
  dt: number
): number {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

/** Shortest-arc angular damping in degrees */
export function dampAngle(
  currentDeg: number,
  targetDeg: number,
  lambda: number,
  dt: number
): number {
  const diff = ((((targetDeg - currentDeg) % 360) + 540) % 360) - 180;
  return currentDeg + diff * (1 - Math.exp(-lambda * dt));
}

/** Always-positive modulo */
export function posMod(x: number, n: number): number {
  return ((x % n) + n) % n;
}

/** Apply contrast S-curve shaping around 0.5 */
export function shapeEnergy(raw: number, contrast: number): number {
  const c = clamp(raw, 0, 1);
  if (Math.abs(contrast - 1) < 0.01) return c;
  // Contrast > 1 sharpens curve; < 1 softens curve
  const k = clamp(contrast, 0.4, 2.0);
  if (c <= 0.5) {
    return 0.5 * Math.pow(c * 2, k);
  }
  return 1 - 0.5 * Math.pow((1 - c) * 2, k);
}

/**
 * Generates an unbroken closed SVG path for a Lamé Superellipse:
 *   |x / a|^n + |y / b|^n = 1
 * n = 1.0 -> sharp L1 diamond
 * n = 2.0 -> pure L2 circle
 * n >= 5  -> crisp L∞ architectural rounded square
 */
export function buildSuperellipsePath(
  cx: number,
  cy: number,
  a: number,
  b: number,
  n: number,
  rotDeg = 0,
  samples = 72
): string {
  const exp = 2 / Math.max(0.85, n);
  const rad = (rotDeg * Math.PI) / 180;
  const cr = Math.cos(rad);
  const sr = Math.sin(rad);
  let d = "";
  for (let i = 0; i < samples; i++) {
    const th = (i / samples) * Math.PI * 2;
    const ct = Math.cos(th);
    const st = Math.sin(th);
    const lx = Math.sign(ct) * Math.pow(Math.abs(ct), exp) * a;
    const ly = Math.sign(st) * Math.pow(Math.abs(st), exp) * b;
    const x = cx + lx * cr - ly * sr;
    const y = cy + lx * sr + ly * cr;
    d += `${i === 0 ? "M" : "L"}${x.toFixed(2)},${y.toFixed(2)}`;
  }
  return d + "Z";
}

/** Regular flat-top / pointy-top hexagon SVG polygon points centered at (0, 0) */
export function buildHexPoints(radius: number, rotationDeg = -30): string {
  const pts: string[] = [];
  for (let k = 0; k < 6; k++) {
    const a = ((k * 60 + rotationDeg) * Math.PI) / 180;
    pts.push(`${(Math.cos(a) * radius).toFixed(2)},${(Math.sin(a) * radius).toFixed(2)}`);
  }
  return pts.join(" ");
}
