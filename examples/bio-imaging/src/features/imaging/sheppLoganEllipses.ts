/** Single ellipse component of the procedural 256x256 Shepp-Logan phantom. */
interface PhantomEllipse {
  readonly cx: number;
  readonly cy: number;
  readonly rx: number;
  readonly ry: number;
  readonly angleDeg: number;
  readonly delta: number;
  readonly zScale?: number;
}

/** Standard 10-ellipse Shepp-Logan head phantom definition. */
export const SHEPP_LOGAN_ELLIPSES: ReadonlyArray<PhantomEllipse> = Object.freeze([
  {
    cx: 0,
    cy: 0,
    rx: 0.69,
    ry: 0.92,
    angleDeg: 0,
    delta: 1.0,
  },
  {
    cx: 0,
    cy: -0.0184,
    rx: 0.6624,
    ry: 0.874,
    angleDeg: 0,
    delta: -0.8,
  },
  {
    cx: 0.22,
    cy: 0,
    rx: 0.11,
    ry: 0.31,
    angleDeg: -18,
    delta: -0.2,
    zScale: 0.35,
  },
  {
    cx: -0.22,
    cy: 0,
    rx: 0.16,
    ry: 0.41,
    angleDeg: 18,
    delta: -0.2,
    zScale: 0.35,
  },
  {
    cx: 0,
    cy: 0.35,
    rx: 0.21,
    ry: 0.25,
    angleDeg: 0,
    delta: 0.15,
    zScale: 0.45,
  },
  {
    cx: 0,
    cy: 0.1,
    rx: 0.046,
    ry: 0.046,
    angleDeg: 0,
    delta: 0.22,
    zScale: 0.6,
  },
  {
    cx: 0,
    cy: -0.1,
    rx: 0.046,
    ry: 0.046,
    angleDeg: 0,
    delta: 0.18,
    zScale: 0.6,
  },
  {
    cx: -0.08,
    cy: -0.605,
    rx: 0.046,
    ry: 0.023,
    angleDeg: 0,
    delta: 0.25,
    zScale: 0.5,
  },
  {
    cx: 0,
    cy: -0.605,
    rx: 0.023,
    ry: 0.023,
    angleDeg: 0,
    delta: 0.25,
    zScale: 0.5,
  },
  {
    cx: 0.06,
    cy: -0.605,
    rx: 0.023,
    ry: 0.046,
    angleDeg: 0,
    delta: 0.25,
    zScale: 0.5,
  },
]);
