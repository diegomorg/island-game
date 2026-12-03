import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { Scene } from '@babylonjs/core/scene';

// One palette drives the dome, the haze at the horizon, and the fog, so the
// scene reads as a single continuous environment instead of a flat backdrop.
export const skyPalette = {
  zenith: Color3.FromHexString('#2f6fbe'),
  horizon: Color3.FromHexString('#d5e6ea'),
  haze: Color3.FromHexString('#a9cdd4'),
  sea: Color3.FromHexString('#2f6f79'),
};

const vertexSource = `
precision highp float;
attribute vec3 position;
uniform mat4 worldViewProjection;
varying vec3 vDirection;
void main() {
  vDirection = position;
  gl_Position = worldViewProjection * vec4(position, 1.0);
}`;

const fragmentSource = `
precision highp float;
varying vec3 vDirection;
uniform vec3 zenith;
uniform vec3 horizon;
uniform vec3 haze;
uniform vec3 sea;
uniform vec3 sunDirection;
void main() {
  vec3 direction = normalize(vDirection);
  float height = clamp(direction.y, -1.0, 1.0);
  // Sky above the horizon fades from pale haze into deeper blue.
  vec3 sky = mix(horizon, zenith, pow(clamp(height, 0.0, 1.0), 0.7));
  // Below the horizon the dome carries the open sea, hazed near the skyline.
  vec3 water = mix(haze, sea, 1.0 - smoothstep(-0.35, 0.0, height));
  float below = 1.0 - smoothstep(-0.05, 0.01, height);
  vec3 color = mix(sky, water, below);
  float sun = max(dot(direction, normalize(sunDirection)), 0.0);
  color += vec3(1.0, 0.94, 0.78) * pow(sun, 240.0) * 1.1;
  color += vec3(1.0, 0.88, 0.66) * pow(sun, 9.0) * 0.15;
  gl_FragColor = vec4(color, 1.0);
}`;

export function createSky(scene: Scene, sunDirection: Vector3) {
  const dome = CreateSphere('sky-dome', { diameter: 2400, segments: 24 }, scene);
  const material = new ShaderMaterial('gradient-sky', scene, { vertexSource, fragmentSource }, {
    attributes: ['position'],
    uniforms: ['worldViewProjection', 'zenith', 'horizon', 'haze', 'sea', 'sunDirection'],
  });
  material.setColor3('zenith', skyPalette.zenith);
  material.setColor3('horizon', skyPalette.horizon);
  material.setColor3('haze', skyPalette.haze);
  material.setColor3('sea', skyPalette.sea);
  material.setVector3('sunDirection', sunDirection);
  material.backFaceCulling = false;
  dome.material = material;
  // The dome rides with the camera, so it must never be frustum culled.
  dome.infiniteDistance = true;
  dome.alwaysSelectAsActiveMesh = true;
  dome.isPickable = false;
  dome.applyFog = false;
  return dome;
}
