import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { Scene } from '@babylonjs/core/scene';

// Separate triangle vertices give each facet its own normal and color.
export function facetedMesh(
  name: string, points: number[], triangles: number[], scene: Scene,
  colorAt: (x: number, y: number, z: number) => Color3,
) {
  const positions: number[] = [];
  const indices: number[] = [];
  const colors: number[] = [];
  const uvs: number[] = [];
  for (let i = 0; i < triangles.length; i += 3) {
    const face = triangles.slice(i, i + 3);
    const center = [0, 0, 0];
    for (const index of face) {
      for (let axis = 0; axis < 3; axis++) center[axis] += points[index * 3 + axis] / 3;
    }
    const color = colorAt(center[0], center[1], center[2]);
    for (const index of face) {
      const [x, y, z] = points.slice(index * 3, index * 3 + 3);
      indices.push(indices.length);
      positions.push(x, y, z);
      colors.push(color.r, color.g, color.b, 1);
      uvs.push(x / 3, z / 3);
    }
  }
  const mesh = new Mesh(name, scene);
  const data = new VertexData();
  const normals: number[] = [];
  VertexData.ComputeNormals(positions, indices, normals);
  data.positions = positions;
  data.indices = indices;
  data.normals = normals;
  data.colors = colors;
  data.uvs = uvs;
  data.applyToMesh(mesh);
  return mesh;
}

// A radial grid: dense near the centre, stretching towards the horizon. It
// lets the sea floor and the water reach far away without wasting triangles.
export function radialDisc(rings: number, sectors: number, innerRadius: number, outerRadius: number,
  heightAt: (x: number, z: number) => number, centerX = 0, centerZ = 0) {
  const points: number[] = [], triangles: number[] = [];
  const growth = Math.pow(outerRadius / innerRadius, 1 / rings);
  points.push(centerX, heightAt(centerX, centerZ), centerZ);
  for (let ring = 1; ring <= rings; ring++) {
    const radius = innerRadius * Math.pow(growth, ring);
    for (let sector = 0; sector < sectors; sector++) {
      const angle = sector / sectors * Math.PI * 2;
      const x = centerX + Math.cos(angle) * radius;
      const z = centerZ + Math.sin(angle) * radius;
      points.push(x, heightAt(x, z), z);
    }
  }
  for (let sector = 0; sector < sectors; sector++) {
    triangles.push(0, 1 + sector, 1 + (sector + 1) % sectors);
  }
  for (let ring = 1; ring < rings; ring++) {
    const inner = 1 + (ring - 1) * sectors;
    const outer = 1 + ring * sectors;
    for (let sector = 0; sector < sectors; sector++) {
      const next = (sector + 1) % sectors;
      triangles.push(inner + sector, outer + sector, inner + next);
      triangles.push(inner + next, outer + sector, outer + next);
    }
  }
  return { points, triangles };
}

