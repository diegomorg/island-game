import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { CreateIcoSphereVertexData } from '@babylonjs/core/Meshes/Builders/icoSphereBuilder';
import type { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import type { Scene } from '@babylonjs/core/scene';
import { seededRandom } from '../../shared/random';
import { facetedMesh } from '../../shared/mesh';
import { islandHeight, islandPoint } from '../terrain/shape';

// The reference silhouette is the standard; each stable salt changes its details.
function createPalmGeometry(scene: Scene, material: StandardMaterial, salt: number) {
  const random = seededRandom((741 ^ Math.imul(salt, 2654435761)) >>> 0);
  const heightFactor = 0.94 + random() * 0.12;
  const bend = 0.8 + random() * 0.4;
  const sideways = (random() - 0.5) * 0.5;
  const thickness = 0.9 + random() * 0.2;
  const topX = 0.85 * bend;
  const topY = 6.5 * heightFactor;
  const topZ = 0.2 + sideways;
  const tint = (random() - 0.5) * 0.12;
  const trunkPoints: number[] = [];
  const trunkFaces: number[] = [];
  const path = [
    [0, 0, 0, 0.43], [-0.12, 0.65, 0.02, 0.27],
    [-0.38, 1.3, 0.04, 0.30], [-0.52, 1.95, 0.07, 0.23],
    [-0.55, 2.6, 0.09, 0.26], [-0.44, 3.25, 0.12, 0.21],
    [-0.27, 3.9, 0.14, 0.24], [-0.04, 4.55, 0.16, 0.19],
    [0.22, 5.2, 0.18, 0.22], [0.51, 5.85, 0.19, 0.17],
    [0.85, 6.5, 0.2, 0.18],
  ];
  path.forEach(point => {
    const t = point[1] / 6.5;
    point[0] *= bend;
    point[1] *= heightFactor;
    point[2] += sideways * t * t;
    point[3] *= thickness;
  });
  const sides = 6;
  path.forEach(([x, y, z, radius], ring) => {
    for (let side = 0; side < sides; side++) {
      const angle = side / sides * Math.PI * 2;
      trunkPoints.push(x + Math.cos(angle) * radius, y, z + Math.sin(angle) * radius);
      if (ring > 0) {
        const a = (ring - 1) * sides + side;
        const b = (ring - 1) * sides + (side + 1) % sides;
        trunkFaces.push(a, b, b + sides, a, b + sides, a + sides);
      }
    }
  });
  for (let side = 1; side < sides - 1; side++) {
    const top = (path.length - 1) * sides;
    trunkFaces.push(top, top + side, top + side + 1);
  }
  const trunk = facetedMesh(`palm-trunk-${salt}`, trunkPoints, trunkFaces, scene, (_x, y) =>
    Color3.Lerp(Color3.FromHexString('#776448'), Color3.FromHexString('#988160'), y / 6.5));
  trunk.material = material;

  const points: number[] = [];
  const faces: number[] = [];
  const leafCount = 7 + Math.floor(random() * 3);
  const lengths = Array.from({ length: leafCount }, () => 3.1 + random() * 0.75);
  lengths.forEach((length, leaf) => {
    const angle = leaf / lengths.length * Math.PI * 2 + 0.2 + (random() - 0.5) * 0.2;
    const breadth = 0.78 + random() * 0.18;
    const lift = 1.1 + random() * 0.5;
    const drop = 1.95 + random() * 0.6;
    const base = points.length / 3;
    for (let step = 0; step <= 8; step++) {
      const t = step / 8;
      const width = breadth * Math.pow(Math.sin(Math.PI * t), 0.72);
      const reach = length * Math.sin(t * Math.PI * 0.43);
      const arch = lift * Math.sin(Math.PI * t) - drop * t * t;
      for (const side of [-1, 0, 1]) {
        // Alternating inset edge vertices make small triangular splits in the blade.
        const notch = side !== 0 && step > 2 && step < 7 && (step + leaf + side) % 3 === 0 ? 0.68 : 1;
        const lateral = width * side * notch;
        points.push(topX + Math.cos(angle) * reach - Math.sin(angle) * lateral,
          topY + arch - Math.abs(side) * width * 0.48,
          topZ + Math.sin(angle) * reach + Math.cos(angle) * lateral);
      }
      if (step < 8) {
        const a = base + step * 3;
        faces.push(a, a + 3, a + 1, a + 1, a + 3, a + 4,
          a + 1, a + 4, a + 2, a + 2, a + 4, a + 5);
      }
    }
  });
  const foliageColor = (x: number, y: number, z: number) => {
    const sunlit = Math.max(0, Math.min(1, 0.45 + tint + (y - topY) * 0.3 - x * 0.035 + z * 0.02));
    return Color3.Lerp(Color3.FromHexString('#3e702c'), Color3.FromHexString('#85b953'), sunlit);
  };
  const crown = facetedMesh(`palm-fronds-${salt}`, points, faces, scene, foliageColor);
  crown.material = material;
  const nutPoints: number[] = [];
  const nutFaces: number[] = [];
  for (const [nx, ny, nz] of [[0.5, 6.13, -0.12], [1.15, 6.04, 0.05], [0.9, 6.2, 0.62]]) {
    const data = CreateIcoSphereVertexData({ radius: 1, subdivisions: 1, flat: true });
    const offset = nutPoints.length / 3;
    for (let i = 0; i < data.positions!.length; i += 3) {
      nutPoints.push(nx + topX - 0.85 + data.positions![i] * 0.3, ny + topY - 6.5 + data.positions![i + 1] * 0.39,
        nz + topZ - 0.2 + data.positions![i + 2] * 0.3);
    }
    for (const index of data.indices!) nutFaces.push(offset + index);
  }
  const coconuts = facetedMesh(`palm-coconuts-${salt}`, nutPoints, nutFaces, scene,
    () => Color3.FromHexString('#68523d'));
  coconuts.material = material;
  return { trunk, crown, coconuts, points, faces, foliageColor, topX, topY, topZ };
}

// Palms are scattered around the island: each entry is a bearing around the
// centre, a distance inland from the shore, a scale, a rotation and a salt.
const palms: [number, number, number, number, number][] = [
  [8, 12, 1.55, 0.4, 101], [24, 30, 1.4, 1.9, 205],
  [41, 18, 1.68, 0.7, 309], [58, 40, 1.36, 2.6, 412],
  [74, 26, 1.5, 1.2, 518], [92, 14, 1.62, 0.2, 623],
  [112, 44, 1.3, 2.1, 731], [128, 20, 1.46, 1.5, 842],
  [146, 34, 1.72, 0.9, 913], [164, 12, 1.38, 2.9, 1046],
  [183, 28, 1.58, 0.5, 1157], [204, 42, 1.32, 1.7, 1268],
  [222, 16, 1.64, 2.2, 1379], [241, 36, 1.44, 1.1, 1480],
  [262, 22, 1.52, 0.3, 1591], [281, 40, 1.34, 2.4, 1602],
  [302, 18, 1.6, 0.8, 1713], [321, 30, 1.42, 1.6, 1824],
  [338, 14, 1.56, 2.7, 1935], [352, 38, 1.3, 0.6, 2046],
];

export function createPalms(scene: Scene, shadows: ShadowGenerator) {
  const material = new StandardMaterial('palm-matte-vertex-colors', scene);
  material.diffuseColor = Color3.White();
  material.specularColor = Color3.Black();
  material.backFaceCulling = false;
  material.twoSidedLighting = true;

  palms.forEach(([bearing, inland, scale, rotation, salt]) => {
    const point = islandPoint(bearing * Math.PI / 180, inland);
    const geometry = createPalmGeometry(scene, material, salt);
    for (const mesh of [geometry.trunk, geometry.crown, geometry.coconuts]) {
      mesh.position.set(point.x, islandHeight(point.x, point.z) - 0.04, point.z);
      mesh.scaling.setAll(scale);
      mesh.rotation.y = rotation;
      mesh.receiveShadows = true;
      shadows.addShadowCaster(mesh);
    }
  });
}
