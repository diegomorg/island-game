// The scene is a bounded patch of open water with a single island at its
// centre. Everything else is water, so the island shape is the only thing
// that defines the land.

// Island placement and proportions, in world units.
export const islandCenterX = 0;
export const islandCenterZ = 0;
export const islandRadiusX = 115.2;
export const islandRadiusZ = 90;

// How many world units one unit of the normalised shape represents.
export const shoreScale = 90;

// The coastline wobbles so the island never reads as an ellipse.
function coastWobble(angle: number) {
  return 1
    + 0.15 * Math.sin(angle * 3 + 0.6)
    + 0.09 * Math.sin(angle * 5 - 1.1)
    + 0.05 * Math.sin(angle * 8 + 2.3);
}

// Signed distance to the shoreline, positive inland and negative offshore.
export function shoreDistance(x: number, z: number) {
  const dx = (x - islandCenterX) / islandRadiusX;
  const dz = (z - islandCenterZ) / islandRadiusZ;
  const angle = Math.atan2(dz, dx);
  const radius = Math.hypot(dx, dz) / coastWobble(angle);
  return (1 - radius) * shoreScale;
}

export const shoreDistanceShader = `
float shoreDistance(vec2 p) {
  vec2 d = (p - vec2(${islandCenterX.toFixed(1)}, ${islandCenterZ.toFixed(1)}))
    / vec2(${islandRadiusX.toFixed(1)}, ${islandRadiusZ.toFixed(1)});
  float angle = atan(d.y, d.x);
  float wobble = 1.0 + 0.15 * sin(angle * 3.0 + 0.6)
    + 0.09 * sin(angle * 5.0 - 1.1) + 0.05 * sin(angle * 8.0 + 2.3);
  return (1.0 - length(d) / wobble) * ${shoreScale.toFixed(1)};
}`;

// The beach profile crosses sea level continuously: it rises inland and drops
// away into the deep water.
export function beachHeight(distance: number) {
  return distance >= 0
    ? 3.15 * (1 - Math.exp(-distance / 18))
    : -30 * (1 - Math.exp(distance / 72));
}

export const beachProfileShader = `
float beachHeight(float distance) {
  return distance >= 0.0 ? 3.15 * (1.0 - exp(-distance / 18.0))
    : -30.0 * (1.0 - exp(distance / 72.0));
}`;

// Gentle inland relief, faded out before it reaches the shoreline.
export function islandRelief(x: number, z: number) {
  const inland = Math.max(0, Math.min(1, shoreDistance(x, z) / 42));
  const mask = inland * inland * (3 - 2 * inland);
  const hills =
    12.3 * Math.exp(-(((x + 33) ** 2) / 720 + ((z - 12) ** 2) / 540)) +
    8.8 * Math.exp(-(((x - 39) ** 2) / 630 + ((z + 21) ** 2) / 495)) +
    5.7 * Math.exp(-(((x + 9) ** 2) / 1350 + ((z - 48) ** 2) / 990));
  return hills * mask;
}

export function islandHeight(x: number, z: number) {
  return beachHeight(shoreDistance(x, z)) + islandRelief(x, z);
}

// A point on the island at a given bearing and inland distance, used to
// scatter palms and rocks around the shore.
export function islandPoint(angle: number, inlandDistance: number) {
  const radius = coastWobble(angle) * (1 - inlandDistance / shoreScale);
  return {
    x: islandCenterX + Math.cos(angle) * radius * islandRadiusX,
    z: islandCenterZ + Math.sin(angle) * radius * islandRadiusZ,
  };
}
