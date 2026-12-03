import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import type { Scene } from '@babylonjs/core/scene';
import { seededRandom } from '../../shared/random';

// Tileable cellular light pattern, generated once; animation stays on the GPU.
export function createCausticsTexture(scene: Scene) {
  const size = 512;
  const cells = 12;
  const random = seededRandom(821);
  const centers = Array.from({ length: cells * cells }, () => [random(), random()]);
  const texture = new DynamicTexture('fine-water-caustics', size, scene, true);
  const context = texture.getContext();
  const pixels = context.getImageData(0, 0, size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const px = x / size * cells;
      const py = y / size * cells;
      const cx = Math.floor(px);
      const cy = Math.floor(py);
      let nearest = Infinity;
      let second = Infinity;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const ix = cx + dx;
          const iy = cy + dy;
          const center = centers[((iy + cells) % cells) * cells + (ix + cells) % cells];
          const distance = Math.hypot(ix + center[0] - px, iy + center[1] - py);
          if (distance < nearest) { second = nearest; nearest = distance; }
          else if (distance < second) second = distance;
        }
      }
      const edge = second - nearest;
      const glow = Math.exp(-edge * edge * 1500) * 0.8 + Math.exp(-edge * edge * 80) * 0.2;
      const i = (y * size + x) * 4;
      pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = Math.round(glow * 255);
      pixels.data[i + 3] = 255;
    }
  }
  context.putImageData(pixels, 0, 0);
  texture.update();
  texture.wrapU = texture.wrapV = Texture.WRAP_ADDRESSMODE;
  texture.anisotropicFilteringLevel = 4;
  return texture;
}
