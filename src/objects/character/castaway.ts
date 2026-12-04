import type { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { CreateIcoSphere } from '@babylonjs/core/Meshes/Builders/icoSphereBuilder';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Scene } from '@babylonjs/core/scene';
import { Jump } from './jump';
import { groundFootprint, moveOnIsland, supportHeight, type GroundPoint, type Obstacle, type SurfacePoint } from './locomotion';

function buildCastaway(scene: Scene, shadows: ShadowGenerator, position: Vector3) {
  const root = new TransformNode('castaway-controller', scene);
  root.position = position;
  const body = new TransformNode('castaway-body', scene);
  body.parent = root;
  body.scaling.setAll(1.4);

  const material = (name: string, color: string) => {
    const result = new StandardMaterial(`castaway-${name}`, scene);
    result.diffuseColor = Color3.FromHexString(color);
    result.specularColor = Color3.Black();
    return result;
  };
  const skin = material('skin', '#c68d62');
  const shirt = material('shirt', '#eee2be');
  const shorts = material('shorts', '#527b88');
  const hair = material('hair', '#49352b');
  const dark = material('details', '#342b26');

  // One base box and one faceted sphere per material; parts are instances.
  const boxes = new Map<StandardMaterial, ReturnType<typeof CreateBox>>();
  const spheres = new Map<StandardMaterial, ReturnType<typeof CreateIcoSphere>>();
  const part = (name: string, parent: TransformNode, mat: StandardMaterial,
    size: [number, number, number], at: [number, number, number], rounded = false) => {
    const sources = rounded ? spheres : boxes;
    let source = sources.get(mat);
    if (!source) {
      source = rounded
        ? CreateIcoSphere(`castaway-base-sphere-${mat.name}`, { radius: 0.5, subdivisions: 1, flat: true }, scene)
        : CreateBox(`castaway-base-box-${mat.name}`, { size: 1 }, scene);
      source.material = mat;
      source.isVisible = false;
      sources.set(mat, source);
    }
    const mesh = source.createInstance(`castaway-${name}`);
    mesh.parent = parent;
    mesh.scaling.set(...size);
    mesh.position.set(...at);
    mesh.receiveShadows = true;
    shadows.addShadowCaster(mesh);
    return mesh;
  };
  const joint = (name: string, parent: TransformNode, x: number, y: number, z = 0) => {
    const node = new TransformNode(`castaway-${name}`, scene);
    node.parent = parent;
    node.position.set(x, y, z);
    return node;
  };

  const torso = CreateCylinder('castaway-torso', {
    height: 1.05, diameterTop: 1.15, diameterBottom: 0.9, tessellation: 6,
  }, scene);
  torso.parent = body;
  torso.position.y = 2.02;
  torso.scaling.z = 0.65;
  torso.material = shirt;
  torso.receiveShadows = true;
  shadows.addShadowCaster(torso);
  part('waistband', body, shorts, [0.94, 0.22, 0.64], [0, 1.47, 0]);
  part('collar', body, skin, [0.35, 0.3, 0.34], [0, 2.6, 0]);
  const head = joint('head-pivot', body, 0, 3.1);
  part('head', head, skin, [1.14, 1.22, 1.04], [0, 0, 0], true);
  part('nose', head, skin, [0.2, 0.2, 0.18], [0, -0.06, 0.49], true);
  for (const side of [-1, 1]) {
    part(`ear-${side}`, head, skin, [0.22, 0.32, 0.26], [side * 0.53, -0.02, 0], true);
    part(`eye-${side}`, head, dark, [0.075, 0.095, 0.045], [side * 0.21, 0.07, 0.455]);
    part(`brow-${side}`, head, hair, [0.16, 0.05, 0.045], [side * 0.21, 0.22, 0.44]);
  }
  part('hair-cap', head, hair, [1.16, 0.58, 1.08], [0, 0.43, -0.04], true);
  part('hair-back', head, hair, [1.04, 0.6, 0.28], [0, 0.16, -0.4]);
  const fringe = part('fringe', head, hair, [0.78, 0.23, 0.3], [-0.13, 0.34, 0.4]);
  fringe.rotation.z = -0.15;

  const arms: TransformNode[] = [];
  const elbows: TransformNode[] = [];
  const legs: TransformNode[] = [];
  const knees: TransformNode[] = [];
  for (const side of [-1, 1]) {
    const arm = joint(`shoulder-${side}`, body, side * 0.67, 2.4);
    part(`sleeve-${side}`, arm, shirt, [0.39, 0.43, 0.47], [0, -0.16, 0]);
    part(`upper-arm-${side}`, arm, skin, [0.27, 0.42, 0.3], [0, -0.47, 0]);
    const elbow = joint(`elbow-${side}`, arm, 0, -0.63);
    part(`forearm-${side}`, elbow, skin, [0.26, 0.5, 0.28], [0, -0.22, 0]);
    part(`hand-${side}`, elbow, skin, [0.32, 0.32, 0.32], [0, -0.5, 0], true);
    arms.push(arm);
    elbows.push(elbow);
    const hip = joint(`hip-${side}`, body, side * 0.27, 1.4);
    part(`short-leg-${side}`, hip, shorts, [0.45, 0.55, 0.59], [0, -0.24, 0]);
    part(`thigh-${side}`, hip, skin, [0.29, 0.35, 0.33], [0, -0.54, 0]);
    const knee = joint(`knee-${side}`, hip, 0, -0.68);
    part(`shin-${side}`, knee, skin, [0.26, 0.54, 0.28], [0, -0.23, 0]);
    part(`foot-${side}`, knee, skin, [0.35, 0.19, 0.57], [0, -0.61, 0.12]);
    legs.push(hip);
    knees.push(knee);
  }
  return { root, body, head, arms, elbows, legs, knees };
}

export function createCastaway(scene: Scene, shadows: ShadowGenerator, canvas: HTMLCanvasElement,
  position: Vector3) {
  const rig = buildCastaway(scene, shadows, position);
  const obstacles: Obstacle[] = [];
  for (const mesh of scene.meshes) {
    if (!mesh.isVisible || !/^(coastal-rock-|palm-boulder-\d|weathered-dune-rock-|palm-trunk-)/.test(mesh.name)) continue;
    const matrix = mesh.computeWorldMatrix(true);
    const positions = mesh.getVerticesData(VertexBuffer.PositionKind);
    if (!positions) continue;
    let minY = Infinity, maxY = -Infinity;
    for (let i = 1; i < positions.length; i += 3) {
      minY = Math.min(minY, positions[i]);
      maxY = Math.max(maxY, positions[i]);
    }
    const points: GroundPoint[] = [];
    const point = new Vector3();
    const world = new Vector3();
    // Use the bottom portion, not the farthest extent of a leaning trunk or rock.
    const cutoff = minY + (maxY - minY) * (mesh.name.startsWith('palm-trunk-') ? 0.12 : 0.3);
    for (let i = 0; i < positions.length; i += 3) {
      if (positions[i + 1] > cutoff) continue;
      point.set(positions[i], positions[i + 1], positions[i + 2]);
      Vector3.TransformCoordinatesToRef(point, matrix, world);
      points.push({ x: world.x, z: world.z });
    }
    const footprint = groundFootprint(points);
    const indices = mesh.getIndices();
    if (footprint.length < 3 || !indices) continue;
    const vertices: SurfacePoint[] = [];
    for (let i = 0; i < positions.length; i += 3) {
      point.set(positions[i], positions[i + 1], positions[i + 2]);
      Vector3.TransformCoordinatesToRef(point, matrix, world);
      vertices.push({ x: world.x, y: world.y, z: world.z });
    }
    obstacles.push({ footprint, triangles: Array.from(indices, index => vertices[index]) });
  }
  const keys = new Set<string>();
  const jump = new Jump();
  const controls = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight', 'Space']);
  const down = (event: KeyboardEvent) => {
    if (event.target !== canvas || !controls.has(event.code) || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    if (event.code === 'Space') {
      if (!event.repeat && !keys.has('Space')) jump.start();
      keys.add('Space');
      return;
    }
    keys.add(event.code);
  };
  const up = (event: KeyboardEvent) => { keys.delete(event.code); };
  const clear = () => keys.clear();
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  window.addEventListener('blur', clear);
  canvas.addEventListener('blur', clear);
  document.addEventListener('visibilitychange', clear);
  scene.onDisposeObservable.add(() => {
    window.removeEventListener('keydown', down);
    window.removeEventListener('keyup', up);
    window.removeEventListener('blur', clear);
    canvas.removeEventListener('blur', clear);
    document.removeEventListener('visibilitychange', clear);
  });
  const forward = new Vector3();
  const localForward = new Vector3(0, 0, 1);
  let phase = 0;
  let blend = 0;
  let stepBend = 0;
  rig.root.rotation.y = Math.PI;
  return (dt: number, time: number, reducedMotion: boolean) => {
    const horizontal = Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('ArrowLeft'));
    const vertical = Number(keys.has('KeyW') || keys.has('ArrowUp')) - Number(keys.has('KeyS') || keys.has('ArrowDown'));
    scene.activeCamera?.getDirectionToRef(localForward, forward);
    const length = Math.hypot(forward.x, forward.z) || 1;
    const fx = forward.x / length;
    const fz = forward.z / length;
    const beforeX = position.x;
    const beforeZ = position.z;
    const previousHeight = position.y;
    const stepHeight = jump.grounded ? 0.65 : 0;
    const distance = moveOnIsland(position, fz * horizontal + fx * vertical,
      -fx * horizontal + fz * vertical, dt, obstacles, stepHeight);
    position.y = jump.update(position.y, supportHeight(position.x, position.z, position.y, obstacles, stepHeight), dt);
    if (jump.grounded && distance > 0 && position.y - previousHeight > 0.025) {
      stepBend = Math.min(1, stepBend + (position.y - previousHeight) * 3);
    }
    stepBend *= Math.exp(-dt * 6);
    if (distance > 0) {
      const yaw = Math.atan2(position.x - beforeX, position.z - beforeZ);
      const difference = Math.atan2(Math.sin(yaw - rig.root.rotation.y), Math.cos(yaw - rig.root.rotation.y));
      rig.root.rotation.y += difference * (1 - Math.exp(-dt * 16));
      phase += distance * Math.PI * 2 / 4.8;
    }
    blend += ((distance > 0 ? 1 : 0) - blend) * (1 - Math.exp(-dt * 14));
    rig.body.position.y = Math.abs(Math.sin(phase)) * 0.055 * blend;
    rig.body.rotation.z = Math.sin(phase) * 0.025 * blend;
    rig.body.scaling.y = 1.4 * (1 + (reducedMotion ? 0 : Math.sin(time * 1.8) * 0.007 * (1 - blend)));
    for (let i = 0; i < 2; i++) {
      const stride = Math.sin(phase + i * Math.PI);
      rig.legs[i].rotation.x = (stride * 0.48 - Math.max(0, -stride) * stepBend * 0.2) * blend;
      rig.knees[i].rotation.x = Math.max(0, -stride) * (0.6 + stepBend * 0.6) * blend;
      rig.arms[i].rotation.x = -stride * 0.4 * blend - 0.06;
      rig.arms[i].rotation.z = i === 0 ? -0.08 : 0.08;
      rig.elbows[i].rotation.x = -0.12 - Math.max(0, stride) * 0.18 * blend;
    }
    rig.head.rotation.y = reducedMotion ? 0 : Math.sin(time * 0.7) * 0.035 * (1 - blend);
  };
}
