import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import type { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import { createCoastalRocks } from '../rocks/rocks';
import { createPalms } from '../vegetation/palm';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import type { Scene } from '@babylonjs/core/scene';
import { islandCenterX, islandCenterZ, islandHeight } from './shape';
import { seededRandom } from '../../shared/random';
import { radialDisc } from '../../shared/mesh';

// A radial grid keeps the detail around the island and stretches it towards the
// horizon, so the sea floor can reach far away without wasting triangles.
const rings = 160;
const sectors = 220;
const innerRadius = 2.4;
const outerRadius = 440;

export function createIsland(scene: Scene, shadows: ShadowGenerator) {
  const random = seededRandom(741);
  const sandMaterial = new StandardMaterial('coastal-ground', scene);
  const textureSize = 512;
  const sandTexture = new DynamicTexture('sand-grain', textureSize, scene, true);
  const context = sandTexture.getContext();
  const pixels = context.getImageData(0, 0, textureSize, textureSize);
  // Value noise on a wrapping lattice: every tile ends exactly where it starts,
  // so the repeated sand texture shows no seam on the open beach.
  const periodicNoise = (cells: number) => {
    const table: number[] = [];
    for (let i = 0; i < cells * cells; i++) table.push(random());
    const cell = (cx: number, cy: number) => table[(cy % cells) * cells + (cx % cells)];
    return (u: number, v: number) => {
      const x = u * cells, y = v * cells;
      const x0 = Math.floor(x), y0 = Math.floor(y);
      const fx = x - x0, fy = y - y0;
      const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
      const top = cell(x0, y0) + (cell(x0 + 1, y0) - cell(x0, y0)) * ux;
      const bottom = cell(x0, y0 + 1) + (cell(x0 + 1, y0 + 1) - cell(x0, y0 + 1)) * ux;
      return top + (bottom - top) * uy;
    };
  };
  const coarse = periodicNoise(8);
  const fine = periodicNoise(32);
  for (let y = 0; y < textureSize; y++) {
    for (let x = 0; x < textureSize; x++) {
      const u = x / textureSize;
      const v = y / textureSize;
      // One soft dune swell per tile; finer ripples would alias into moire.
      const dune = Math.sin(u * Math.PI * 2 + Math.sin(v * Math.PI * 2) * 0.8) * 0.35;
      const grain = (coarse(u, v) * 0.6 + fine(u, v) * 0.4 - 0.5) * 5;
      const i = (y * textureSize + x) * 4;
      pixels.data[i] = 239 + dune + grain;
      pixels.data[i + 1] = 222 + dune + grain;
      pixels.data[i + 2] = 188 + dune + grain;
      pixels.data[i + 3] = 255;
    }
  }
  context.putImageData(pixels, 0, 0);
  sandTexture.update();
  // Dynamic textures clamp by default, which stretches every tile edge into a
  // visible grid across the beach. The sand repeats, so it must wrap.
  sandTexture.wrapU = sandTexture.wrapV = Texture.WRAP_ADDRESSMODE;
  sandTexture.anisotropicFilteringLevel = 16;
  sandMaterial.diffuseTexture = sandTexture;
  sandMaterial.specularColor = Color3.Black();

  const disc = radialDisc(rings, sectors, innerRadius, outerRadius, islandHeight, islandCenterX, islandCenterZ);
  const points = disc.points;
  const triangles = disc.triangles;

  const terrain = new Mesh('island-seabed', scene);
  const data = new VertexData();
  const normals: number[] = [], colors: number[] = [], uvs: number[] = [];
  VertexData.ComputeNormals(points, triangles, normals);
  const drySand = Color3.FromHexString('#eed7a8');
  const wetSand = Color3.FromHexString('#c2b48c');
  const deepSand = Color3.FromHexString('#5f6249');
  for (let i = 0; i < points.length; i += 3) {
    const [x, y, z] = points.slice(i, i + 3);
    let color: Color3;
    if (y >= 0.4) color = drySand;
    else if (y >= 0) color = Color3.Lerp(wetSand, drySand, y / 0.4);
    else color = Color3.Lerp(wetSand, deepSand, Math.min(1, -y / 6));
    colors.push(color.r, color.g, color.b, 1);
    uvs.push(x / 18, z / 18);
  }
  data.positions = points; data.indices = triangles; data.normals = normals; data.colors = colors; data.uvs = uvs;
  data.applyToMesh(terrain); terrain.material = sandMaterial; terrain.receiveShadows = true;
  createCoastalRocks(scene, shadows, random);
  createPalms(scene, shadows);
}
