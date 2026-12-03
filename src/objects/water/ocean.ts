import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { Scene } from '@babylonjs/core/scene';
import { createCausticsTexture } from './caustics';
import { beachProfileShader, shoreDistanceShader } from '../terrain/shape';
import { radialDisc } from '../../shared/mesh';

// The water is one continuous sheet around the island. It reaches far enough
// to meet the horizon, and the sea floor underneath comes from the terrain.
const rings = 140;
const sectors = 220;
const innerRadius = 2.4;
const outerRadius = 420;

const waveFunctions = `
vec3 waveSurface(vec2 p, float time) {
  vec3 waves = vec3(0.0);
  float a = dot(p, vec2(0.283, 0.117)) - time * 0.35;
  float b = dot(p, vec2(-0.15, 0.383)) - time * 0.28;
  float c = dot(p, vec2(0.567, -0.2)) + time * 0.22;
  float d = dot(p, vec2(0.05, -0.45)) - time * 0.19;
  waves.x = sin(a) * 0.21 + sin(b) * 0.126 + sin(c) * 0.06 + sin(d) * 0.078;
  waves.yz = cos(a) * 0.21 * vec2(0.283, 0.117)
    + cos(b) * 0.126 * vec2(-0.15, 0.383)
    + cos(c) * 0.06 * vec2(0.567, -0.2)
    + cos(d) * 0.078 * vec2(0.05, -0.45);
  return waves;
}`;

const vertexSource = `
precision highp float;
attribute vec3 position;
uniform mat4 worldViewProjection;
uniform float time;
uniform vec3 cameraPosition;
varying vec3 vPosition;
varying float vSwell;
${waveFunctions}
void main() {
  vec3 p = position;
  // Distant water settles down, so the far sea reads calm instead of
  // aliasing into a lattice of specular sparkles.
  float distanceToCamera = distance(p.xz, cameraPosition.xz);
  float swell = 1.0 - smoothstep(270.0, 960.0, distanceToCamera);
  vSwell = swell;
  p.y = waveSurface(p.xz, time).x * swell;
  vPosition = p;
  gl_Position = worldViewProjection * vec4(p, 1.0);
}`;

const fragmentSource = `
precision highp float;
varying vec3 vPosition;
varying float vSwell;
uniform float time;
uniform vec3 cameraPosition;
uniform vec3 fogColor;
uniform float fogStart;
uniform float fogEnd;
uniform sampler2D causticsSampler;
${waveFunctions}
${shoreDistanceShader}
${beachProfileShader}
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 cell = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(cell), hash(cell + vec2(1.0, 0.0)), f.x),
    mix(hash(cell + vec2(0.0, 1.0)), hash(cell + vec2(1.0)), f.x), f.y);
}
float cloudField(vec2 p) {
  return noise(p) * 0.55 + noise(p * 2.03 + 7.0) * 0.28 + noise(p * 4.1 + 19.0) * 0.17;
}
void main() {
  vec2 p = vPosition.xz;
  float distanceToShore = shoreDistance(p);
  float waterDepth = max(0.0, vPosition.y - beachHeight(distanceToShore));
  // Clip the sheet against the island so no water covers the sand.
  if (waterDepth <= 0.001) discard;
  float depth = smoothstep(0.15, 5.4, waterDepth);
  vec3 color = mix(vec3(0.52, 0.82, 0.73), vec3(0.09, 0.33, 0.45), depth);
  vec3 wave = waveSurface(p, time);
  vec2 slope = wave.yz * vSwell;
  // Small traveling ripples soften reflections without changing the silhouette.
  slope += cos(dot(p, vec2(1.333, 0.833)) - time * 1.1) * vec2(0.096, 0.063) * vSwell;
  vec3 normal = normalize(vec3(-slope.x, 1.0, -slope.y));
  vec3 sun = normalize(vec3(-0.6, 1.0, -0.5));
  float light = max(dot(normal, sun), 0.0);
  color *= 0.93 + light * 0.09;
  vec3 viewDirection = normalize(cameraPosition - vPosition);
  float fresnel = pow(1.0 - max(dot(normal, viewDirection), 0.0), 4.0);
  vec3 reflected = reflect(-viewDirection, normal);
  vec2 skyUV = reflected.xz / max(0.22, abs(reflected.y)) * 1.8;
  float cloud = smoothstep(0.42, 0.85, cloudField(skyUV * 0.12 + vec2(time * 0.008, 0.0)));
  // Reflected sky follows the gradient dome: pale haze low, deep blue high.
  vec3 skyTint = mix(vec3(0.76, 0.85, 0.88), vec3(0.38, 0.56, 0.72), clamp(reflected.y * 1.7, 0.0, 1.0));
  vec3 sky = mix(skyTint, vec3(0.95, 0.94, 0.86), cloud);
  color = mix(color, sky, 0.06 + fresnel * 0.2 + depth * cloud * 0.03);
  float shine = pow(max(dot(normal, normalize(sun + viewDirection)), 0.0), 48.0);
  color += vec3(1.0, 0.95, 0.8) * shine * 0.09;
  color += vec3(0.025, 0.055, 0.045) * smoothstep(0.02, 0.24, wave.x);
  // Two slowly warped layers avoid the old regular, oversized loops.
  vec2 warp = vec2(sin(p.y * 0.3 + time * 0.3), cos(p.x * 0.267 - time * 0.25)) * 0.035;
  float fine = texture2D(causticsSampler, p * 0.015 + warp + vec2(time * 0.003, -time * 0.002)).r;
  float detail = texture2D(causticsSampler, p * 0.025 - warp + vec2(-time * 0.002, time * 0.003)).r;
  float caustic = max(fine * 0.85, detail * 0.35) * (0.6 + noise(p * 0.267) * 0.4);
  float visibility = mix(0.8, 0.0, depth) * (1.0 - fresnel * 0.6);
  color += vec3(0.38, 0.44, 0.34) * caustic * visibility;
  // Foam rides the shoreline, where the water thins out over the sand.
  float shoreBand = 1.0 - smoothstep(0.0, 4.5, waterDepth);
  float wash = 0.5 + 0.5 * sin(distanceToShore * 0.8 - time * 0.8 + noise(p * 0.47) * 4.0);
  float foam = shoreBand * smoothstep(0.35, 0.9, wash) * smoothstep(0.2, 0.8, noise(p * 0.67));
  color = mix(color, vec3(0.94, 0.97, 0.88), foam * 0.6);
  float alpha = mix(0.10, 0.88, depth);
  alpha = clamp(alpha + fresnel * 0.2 + shine * 0.08 + foam * 0.25 + caustic * visibility * 0.12, 0.0, 0.94);
  // Custom shaders do not get the scene fog for free: the water fades into
  // the haze so the edge of the visible patch never reads as a line.
  float fogDistance = distance(vPosition, cameraPosition);
  float fogFactor = clamp((fogEnd - fogDistance) / max(fogEnd - fogStart, 0.001), 0.0, 1.0);
  color = mix(fogColor, color, fogFactor);
  alpha = mix(1.0, alpha, fogFactor);
  gl_FragColor = vec4(color, alpha);
}`;

export function createOcean(scene: Scene) {
  const disc = radialDisc(rings, sectors, innerRadius, outerRadius, () => 0);
  const surface = new Mesh('ocean-surface', scene);
  const data = new VertexData();
  data.positions = disc.points;
  data.indices = disc.triangles;
  data.applyToMesh(surface);
  const water = new ShaderMaterial('moving-turquoise-water', scene, { vertexSource, fragmentSource }, {
    attributes: ['position'],
    uniforms: ['worldViewProjection', 'time', 'cameraPosition', 'fogColor', 'fogStart', 'fogEnd'],
    needAlphaBlending: true,
    samplers: ['causticsSampler'],
  });
  water.setColor3('fogColor', scene.fogColor);
  water.setFloat('fogStart', scene.fogStart);
  water.setFloat('fogEnd', scene.fogEnd);
  water.setTexture('causticsSampler', createCausticsTexture(scene));
  surface.material = water;
  surface.alwaysSelectAsActiveMesh = true;

  return (time: number) => {
    water.setFloat('time', time);
    water.setColor3('fogColor', scene.fogColor);
    water.setFloat('fogStart', scene.fogStart);
    water.setFloat('fogEnd', scene.fogEnd);
    if (scene.activeCamera) water.setVector3('cameraPosition', scene.activeCamera.globalPosition);
  };
}
