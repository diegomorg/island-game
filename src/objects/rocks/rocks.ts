import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { CreateIcoSphereVertexData } from '@babylonjs/core/Meshes/Builders/icoSphereBuilder';
import '@babylonjs/core/Meshes/instancedMesh';
import type { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import type { Scene } from '@babylonjs/core/scene';
import { facetedMesh } from '../../shared/mesh';
import { seededRandom } from '../../shared/random';
import { islandHeight, islandPoint } from '../terrain/shape';

export function createCoastalRocks(scene: Scene, shadows: ShadowGenerator, random: () => number) {
  const material = new StandardMaterial('warm-gray-coastal-stone', scene);
  material.diffuseColor = Color3.White();
  material.specularColor = Color3.Black();

  // Broad, staggered rings form leaning crags rather than rounded boulders.
  // The buried bottom ring keeps the silhouettes grounded on sloping sand.
  const sources = [0, 1, 2].map(variant => {
    const points: number[] = [];
    const faces: number[] = [];
    const sides = 7;
    const rings = [
      [-0.18, 0.87, 0], [0.18, 1, -0.1],
      [0.65, 0.81, 0.08], [1.08, 0.52, 0.25],
    ];
    rings.forEach(([height, radius, lean], ring) => {
      for (let side = 0; side < sides; side++) {
        const angle = side / sides * Math.PI * 2;
        const irregularity = 1 + Math.sin(side * 2.3 + variant * 1.7) * 0.16;
        const x = Math.cos(angle) * radius * irregularity + lean;
        const z = Math.sin(angle) * radius * (0.78 + 0.08 * variant);
        const y = height + (ring === 0 ? 0 : Math.sin(side * 1.8 + variant) * 0.12);
        points.push(x, y, z);
        if (ring > 0) {
          const a = (ring - 1) * sides + side;
          const b = (ring - 1) * sides + (side + 1) % sides;
          faces.push(a, b, b + sides, a, b + sides, a + sides);
        }
      }
    });
    for (let side = 1; side < sides - 1; side++) {
      faces.push(0, side + 1, side);
      const top = (rings.length - 1) * sides;
      faces.push(top, top + side, top + side + 1);
    }
    const source = facetedMesh(`coastal-crag-${variant}`, points, faces, scene, (x, y, z) => {
      // Cool stone with a warm sunlit crown, so the crags never read as sand.
      const warmFace = Math.max(0, Math.min(1, 0.28 + y * 0.3 + Math.sin(x * 3 + z * 2 + variant) * 0.14));
      return Color3.Lerp(Color3.FromHexString('#8d8f8c'), Color3.FromHexString('#bdb5a6'), warmFace);
    });
    source.material = material;
    source.isVisible = false;
    source.receiveShadows = true;
    return source;
  });

  // Crags sit in loose clusters around the island instead of one mountain.
  // Each cluster has a bearing, a distance inland, and rocks offset from it.
  const cragClusters: [number, number, number[][]][] = [
    [14, 24, [[5.7, 7.0, 7.5, 9.7, 6.6, 0.4], [3.5, 3.1, 4.4, 5.1, 3.5, 1.3], [1.8, -2.0, 2.4, 2.2, 2.0, 2.4]]],
    [38, 16, [[-4.8, 5.3, 6.2, 7.3, 5.3, 0.8], [4.2, -3.5, 3.7, 3.5, 3.1, 2.2], [0.9, 1.8, 1.8, 1.5, 1.5, 1.4]]],
    [62, 34, [[5.3, -6.2, 6.6, 7.9, 5.7, 1.1], [-3.1, 4.8, 3.3, 3.1, 2.6, 0.3], [2.4, 1.2, 2.2, 1.7, 1.8, 2.6]]],
    [88, 20, [[-6.2, -4.8, 5.7, 6.2, 4.8, 1.6], [4.8, 4.0, 4.0, 3.3, 3.3, 0.6], [1.3, -2.7, 2.0, 1.8, 1.8, 2.8]]],
    [116, 42, [[4.4, 5.7, 4.8, 5.7, 4.4, 0.2], [-4.0, -3.1, 3.1, 2.6, 2.6, 1.9], [2.2, 2.9, 1.8, 1.6, 1.6, 0.8]]],
    [144, 12, [[-3.5, 4.0, 3.5, 3.3, 3.1, 1.2], [2.7, -2.2, 2.0, 1.8, 1.8, 0.4]]],
    [172, 30, [[5.3, 4.4, 5.7, 6.2, 4.8, 2.1], [-3.5, 3.5, 3.1, 2.9, 2.7, 1.1], [1.5, -1.8, 1.6, 1.4, 1.5, 0.3]]],
    [206, 18, [[-4.8, -3.5, 4.4, 4.4, 3.7, 0.9], [3.5, 3.1, 2.9, 2.4, 2.4, 2.5]]],
    [248, 36, [[4.0, 4.4, 4.4, 4.8, 4.0, 1.4], [-3.1, -2.4, 2.6, 2.2, 2.2, 0.7]]],
    [296, 22, [[-4.4, 3.5, 4.8, 5.3, 4.4, 2.2], [3.1, -2.7, 2.4, 2.0, 2.0, 0.5]]],
  ];
  let rockIndex = 0;
  cragClusters.forEach(([bearing, inland, rocks]) => {
    const base = islandPoint(bearing * Math.PI / 180, inland);
    rocks.forEach(([offsetX, offsetZ, width, height, depth, rotation]) => {
      const x = base.x + offsetX;
      const z = base.z + offsetZ;
      const rock = sources[rockIndex % sources.length].createInstance(`coastal-rock-${rockIndex}`);
      rock.scaling.set(width, height, depth);
      rock.position.set(x, islandHeight(x, z) - 0.06, z);
      rock.rotation.y = rotation + (random() - 0.5) * 0.15;
      rock.receiveShadows = true;
      shadows.addShadowCaster(rock);
      rockIndex++;
    });
  });

  // Separate boulder geometry: broad, broken silhouettes rather than mini crags.
  const boulderMaterial = new StandardMaterial('palm-boulder-matte', scene);
  boulderMaterial.diffuseColor = Color3.White();
  boulderMaterial.specularColor = Color3.Black();
  const boulders = [0, 1, 2].map(variant => {
    const data = CreateIcoSphereVertexData({ radius: 1, subdivisions: 1, flat: true });
    const points: number[] = [];
    for (let i = 0; i < data.positions!.length; i += 3) {
      const [x, y, z] = Array.from(data.positions!.slice(i, i + 3));
      const uneven = 1 + Math.sin(x * 4 + z * 3 + variant * 1.7) * 0.18;
      points.push(x * uneven * 1.15 + y * 0.2,
        Math.max(-0.12, y * (0.7 + variant * 0.06) + 0.5), z * uneven * 0.9);
    }
    const source = facetedMesh(`palm-boulder-shape-${variant}`, points, Array.from(data.indices!), scene,
      (x, y, z) => Color3.Lerp(Color3.FromHexString('#77765b'), Color3.FromHexString('#b7ad85'),
        Math.max(0, Math.min(1, 0.3 + y * 0.5 + Math.sin(x * 2 + z + variant) * 0.12))));
    source.material = boulderMaterial;
    source.isVisible = false;
    source.receiveShadows = true;
    return source;
  });
  // Small boulders gather at the foot of the crag clusters.
  const boulderClusters: [number, number, number[][]][] = [
    [20, 28, [[3.1, -3.5, 1.5, 1.4, 1.4, 0.4], [5.7, 2.7, 0.9, 0.7, 0.8, 1.3], [0.9, 1.3, 0.7, 0.5, 0.6, 2.1]]],
    [66, 38, [[-2.7, 4.0, 1.3, 1.1, 1.2, 0.9], [1.8, -3.1, 0.8, 0.6, 0.7, 2.4]]],
    [124, 24, [[4.0, 3.1, 1.7, 1.5, 1.5, 0.2], [-1.3, -4.0, 0.9, 0.7, 0.7, 1.7]]],
    [180, 42, [[-2.9, -2.7, 1.2, 1.0, 1.1, 1.5], [2.2, 2.7, 0.7, 0.6, 0.6, 0.6]]],
    [254, 26, [[3.3, 2.4, 1.1, 0.9, 0.9, 2.0], [-1.5, -2.9, 0.7, 0.5, 0.6, 1.2]]],
  ];
  const groups = boulderClusters.flatMap(([bearing, inland, rocks]) => {
    const base = islandPoint(bearing * Math.PI / 180, inland);
    return rocks.map(([offsetX, offsetZ, width, height, depth, rotation]) =>
      [base.x + offsetX, base.z + offsetZ, width, height, depth, rotation] as number[]);
  });
  groups.forEach(([x, z, width, height, depth, rotation], i) => {
    const rock = boulders[i % boulders.length].createInstance(`palm-boulder-${i}`);
    rock.position.set(x, islandHeight(x, z) - 0.04, z);
    rock.scaling.set(width, height, depth);
    rock.rotation.y = rotation;
    rock.receiveShadows = true;
    shadows.addShadowCaster(rock);
  });

  // One oversized instance of the existing crag, with detached angular pieces.
  // Each fragment has its own salt; this group never consumes the coast RNG.
  const weatheredCluster = [
    [-33, 12, 19, 26, 17, 0.6, 48101],
    [-16, 8, 6, 7, 5, 1.2, 48217],
    [-22, -2, 4.8, 4, 4.2, 2.1, 48331],
    [-44, -2, 5, 5.4, 4.5, 0.3, 48449],
    [-48, 22, 4, 3, 3.2, 1.8, 48563],
    [-31, 29, 6, 4.2, 4.5, 2.7, 48677],
    [-13, 15, 2.3, 1.9, 2.1, 0.7, 48781],
    [-20, -6, 1.8, 1.3, 1.5, 2.4, 48893],
  ];
  for (const [x, z, width, height, depth, rotation, salt] of weatheredCluster) {
    const detail = seededRandom(salt);
    const source = sources[Math.floor(detail() * sources.length)];
    const rock = source.createInstance(`weathered-dune-rock-${salt}`);
    rock.position.set(x, islandHeight(x, z) - 0.15, z);
    rock.scaling.set(width, height, depth);
    rock.rotation.y = rotation + (detail() - 0.5) * 0.12;
    rock.receiveShadows = true;
    shadows.addShadowCaster(rock);
  }

}
