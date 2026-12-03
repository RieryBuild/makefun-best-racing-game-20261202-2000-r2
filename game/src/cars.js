// Car blueprints: top-down silhouette parts per wing type, so the 8 cars
// read apart by shape as well as colour/number (r1's C4 caveat). Units are
// pixels in car-local space (length 44, width 22, nose at +x).
// Each part: [x, y, w, h, radius, colour-key] — colour-key 'body' | 'accent'
// | 'glass' | 'tyre'. The renderer draws them rotated to the heading.
export const CAR_SHAPE = {
  length: 44, width: 22,
  // [x, y, w, h] rectangles, x along the car (nose +), y across.
  body: { x: -22, y: -11, w: 44, h: 22, r: 7 },
  cabin: { x: -8, y: -8, w: 16, h: 16, r: 4 },
  nose: { x: 14, y: -9, w: 8, h: 18, r: 3 },
  // Rear wing / lip / none, per wing type.
  wing: {
    gt: { x: -24, y: -13, w: 5, h: 26, r: 2 },   // full GT wing + endplates
    lip: { x: -22, y: -11, w: 4, h: 22, r: 2 },  // small lip spoiler
    none: null,
  },
  // Accent stripe down the centre (colour-key 'accent').
  stripe: { x: -20, y: -2.5, w: 40, h: 5, r: 2 },
  // Wheels (4, colour-key 'tyre').
  wheels: [
    { x: 12, y: -12, w: 8, h: 5 }, { x: 12, y: 7, w: 8, h: 5 },
    { x: -14, y: -12, w: 8, h: 5 }, { x: -14, y: 7, w: 8, h: 5 },
  ],
};
// Headlight dots (front) and taillight bar (rear), drawn as small rects.
export const CAR_LIGHTS = {
  head: [{ x: 20, y: -7, w: 3, h: 3 }, { x: 20, y: 4, w: 3, h: 3 }],
  tail: { x: -23, y: -8, w: 2, h: 16 },
};
