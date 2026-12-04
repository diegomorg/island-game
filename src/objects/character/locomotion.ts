import { islandHeight, shoreDistance } from '../terrain/shape';

export interface GroundPoint { x: number; z: number }
export interface SurfacePoint extends GroundPoint { y: number }
export interface Obstacle { footprint: readonly GroundPoint[]; triangles: readonly SurfacePoint[] }

// Highest triangle under the sample, including sloping low-poly rock faces.
export function obstacleHeight(x: number, z: number, obstacle: Obstacle) {
  let height = -Infinity;
  const triangles = obstacle.triangles;
  for (let i = 0; i + 2 < triangles.length; i += 3) {
    const a = triangles[i], b = triangles[i + 1], c = triangles[i + 2];
    const denominator = (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z);
    if (Math.abs(denominator) < 1e-9) continue;
    const u = ((b.z - c.z) * (x - c.x) + (c.x - b.x) * (z - c.z)) / denominator;
    const v = ((c.z - a.z) * (x - c.x) + (a.x - c.x) * (z - c.z)) / denominator;
    const w = 1 - u - v;
    if (u >= -1e-6 && v >= -1e-6 && w >= -1e-6) height = Math.max(height, u * a.y + v * b.y + w * c.y);
  }
  return height;
}

export function supportHeight(x: number, z: number, feetY: number, obstacles: readonly Obstacle[], stepHeight = 0) {
  let support = islandHeight(x, z);
  for (const obstacle of obstacles) {
    const top = obstacleHeight(x, z, obstacle);
    // Only land on surfaces approached from above, never snap onto a wall.
    if (top <= feetY + 0.05 + stepHeight && top > support) support = top;
  }
  return support;
}

// Convex footprint from the lower part of an object's actual geometry.
export function groundFootprint(points: GroundPoint[]): GroundPoint[] {
  points.sort((a, b) => a.x - b.x || a.z - b.z);
  const cross = (a: GroundPoint, b: GroundPoint, c: GroundPoint) =>
    (b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x);
  const lower: GroundPoint[] = [];
  const upper: GroundPoint[] = [];
  for (const point of points) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], point) <= 0) lower.pop();
    lower.push(point);
  }
  for (let i = points.length - 1; i >= 0; i--) {
    const point = points[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], point) <= 0) upper.pop();
    upper.push(point);
  }
  lower.pop(); upper.pop();
  return lower.concat(upper);
}

export interface GroundPosition { x: number; y: number; z: number }

const bodyRadius = 0.7;
const walkSpeed = 9;

function canStand(x: number, z: number, feetY: number, obstacles: readonly Obstacle[], stepHeight: number) {
  if (shoreDistance(x, z) < 4) return false;
  for (const obstacle of obstacles) {
    const polygon = obstacle.footprint;
    if (polygon.length < 3) continue;
    let inside = false;
    let near = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
      const a = polygon[j], b = polygon[i];
      if ((a.z > z) !== (b.z > z) && x < (b.x - a.x) * (z - a.z) / (b.z - a.z) + a.x) inside = !inside;
      const dx = b.x - a.x, dz = b.z - a.z;
      const lengthSquared = dx * dx + dz * dz;
      const t = lengthSquared ? Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / lengthSquared)) : 0;
      const closestX = a.x + t * dx, closestZ = a.z + t * dz;
      if ((x - closestX) ** 2 + (z - closestZ) ** 2 < bodyRadius ** 2
        && obstacleHeight(closestX, closestZ, obstacle) > feetY + 0.05 + stepHeight) near = true;
    }
    if (near || (inside && obstacleHeight(x, z, obstacle) > feetY + 0.05 + stepHeight)) return false;
  }
  return true;
}

// A small grounded controller, independent of the character's meshes and rig.
export function moveOnIsland(position: GroundPosition, directionX: number, directionZ: number,
  dt: number, obstacles: readonly Obstacle[], stepHeight = 0) {
  const length = Math.hypot(directionX, directionZ);
  if (length === 0) return 0;
  const distance = walkSpeed * Math.min(Math.max(dt, 0), 0.05);
  const dx = directionX / length * distance;
  const dz = directionZ / length * distance;
  const startX = position.x;
  const startZ = position.z;
  // Resolve axes separately so the player can slide along a rock or the coast.
  if (canStand(position.x + dx, position.z, position.y, obstacles, stepHeight)) position.x += dx;
  if (canStand(position.x, position.z + dz, position.y, obstacles, stepHeight)) position.z += dz;
  return Math.hypot(position.x - startX, position.z - startZ);
}
