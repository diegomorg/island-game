import { islandCenterX, islandCenterZ, islandPoint, islandRelief, shoreDistance } from '../objects/terrain/shape';

export function createMinimap(map: HTMLElement) {
  const canvas = map.querySelector('canvas')!;
  const marker = map.querySelector<HTMLElement>('.map-marker')!;
  const context = canvas.getContext('2d');
  if (!context) return () => {};

  // Fit the complete shoreline inside the compass ring with uniform world scale.
  let radius = 0;
  for (let i = 0; i < 360; i++) {
    const p = islandPoint(i * Math.PI / 180, 0);
    radius = Math.max(radius, Math.hypot(p.x - islandCenterX, p.z - islandCenterZ));
  }
  radius *= 1.13;
  const size = canvas.width;
  const scale = size / (2 * radius);
  const pixels = context.createImageData(size, size);
  const palette = [
    [39, 78, 83], [56, 107, 111], [102, 151, 145], [231, 205, 150],
    [199, 187, 131], [163, 168, 114], [130, 149, 102], [104, 130, 91],
  ];
  for (let row = 0; row < size; row++) {
    const z = islandCenterZ + (size / 2 - row - 0.5) / scale;
    for (let col = 0; col < size; col++) {
      const x = islandCenterX + (col + 0.5 - size / 2) / scale;
      const shore = shoreDistance(x, z);
      const band = shore < -10 ? 0 : shore < -3 ? 1 : shore < 0 ? 2 : shore < 7 ? 3 :
        4 + Math.min(3, Math.floor(islandRelief(x, z) / 3));
      const offset = (row * size + col) * 4;
      pixels.data.set(palette[band], offset);
      pixels.data[offset + 3] = 255;
    }
  }
  context.putImageData(pixels, 0, 0);
  map.hidden = false;
  let lastX = NaN, lastZ = NaN;
  return (x: number, z: number) => {
    if (x === lastX && z === lastZ) return;
    marker.style.left = (50 + (x - islandCenterX) * 50 / radius) + '%';
    marker.style.top = (50 - (z - islandCenterZ) * 50 / radius) + '%';
    lastX = x;
    lastZ = z;
  };
}
