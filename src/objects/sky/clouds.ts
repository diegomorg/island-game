import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { CreateIcoSphereVertexData } from '@babylonjs/core/Meshes/Builders/icoSphereBuilder';
import '@babylonjs/core/Meshes/instancedMesh';
import type { Scene } from '@babylonjs/core/scene';
import { facetedMesh } from '../../shared/mesh';

// Overlapping lobes share a level underside, while taller off-center lobes
// give each silhouette the layered cumulus shape of assets/nuvens-c.png.
const lobes = [
  [-2.5, 0.55, 0.0, 1.3, 0.85, 1.0],
  [-1.2, 0.85, 0.15, 1.65, 1.2, 1.25],
  [0.45, 1.45, 0.35, 1.8, 1.95, 1.35],
  [1.95, 0.65, 0.25, 1.35, 1.0, 1.0],
  [2.9, 0.35, -0.15, 0.9, 0.65, 0.85],
  [-1.65, 0.4, -0.85, 1.15, 0.7, 0.85],
  [0.0, 0.5, -0.95, 1.4, 0.95, 1.05],
  [1.55, 0.3, -0.85, 1.1, 0.6, 0.85],
];

export function createClouds(scene: Scene) {
  const material = new StandardMaterial('cool-cloud-white', scene);
  material.diffuseColor = Color3.FromHexString('#edf6ff');
  material.emissiveColor = Color3.FromHexString('#263b50');
  material.specularColor = Color3.Black();

  const points: number[] = [];
  const faces: number[] = [];
  lobes.forEach(([x, y, z, rx, ry, rz], lobe) => {
    const data = CreateIcoSphereVertexData({ radius: 1, subdivisions: 2, flat: true });
    const vertices = data.positions!;
    const offset = points.length / 3;
    const angle = lobe * 0.63;
    for (let i = 0; i < vertices.length; i += 3) {
      const px = vertices[i] * Math.cos(angle) - vertices[i + 2] * Math.sin(angle);
      const pz = vertices[i] * Math.sin(angle) + vertices[i + 2] * Math.cos(angle);
      points.push(x + px * rx, Math.max(-0.25, y + vertices[i + 1] * ry), z + pz * rz);
    }
    for (const index of data.indices!) faces.push(offset + index);
  });

  const underside = Color3.FromHexString('#8fb9d9');
  const white = Color3.FromHexString('#ffffff');
  const source = facetedMesh('faceted-cumulus', points, faces, scene, (_x, y) =>
    Color3.Lerp(underside, white, Math.max(0, Math.min(1, (y + 0.25) / 1.9))));
  source.material = material;
  source.isVisible = false;
  source.isPickable = false;

  // World-space positions: larger foreground clouds and a loose rear sky layer.
  const placements = [
    [-105, 90, 72, 7.2, -0.15], [54, 93, 78, 8.4, 0.25],
    [132, 81, 102, 5.4, 0.7], [-141, 84, 132, 5.7, 0.35],
    [-57, 87, 138, 6.3, -0.45], [18, 81, 144, 6.9, 0.1],
    [93, 84, 147, 6.0, -0.3], [-102, 75, 177, 4.8, 0.5],
    [57, 76, 183, 5.1, -0.65],
  ];
  const clouds = placements.map(([x, y, z, size, rotation], i) => {
    const cloud = source.createInstance(`cloud-${i}`);
    cloud.position.set(x, y * 1.5, z);
    cloud.scaling.set(size * (i % 2 ? 1.1 : 1), size * (i % 2 ? 0.85 : 1), size);
    cloud.rotation.y = rotation;
    cloud.isPickable = false;
    return { cloud, x, y: y * 1.5 };
  });
  return (time: number) => clouds.forEach(({ cloud, x, y }, i) => {
    cloud.position.x = x + Math.sin(time * 0.035 + i) * 1.2;
    cloud.position.y = y + Math.sin(time * 0.1 + i) * 0.12;
  });
}
