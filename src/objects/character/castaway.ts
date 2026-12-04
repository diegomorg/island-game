import { ImportMeshAsync } from '@babylonjs/core/Loading/sceneLoader';
import type { AnimationGroup } from '@babylonjs/core/Animations/animationGroup';
import '@babylonjs/loaders/glTF/2.0/glTFLoader';
import type { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Scene } from '@babylonjs/core/scene';
import { Jump } from './jump';
import { groundFootprint, moveOnIsland, supportHeight, type GroundPoint, type Obstacle, type SurfacePoint } from './locomotion';

const modelUrl = new URL('../../characters/castaway.glb', import.meta.url).href;
type Clip = 'Idle' | 'Walk' | 'Jump' | 'Land';

export async function createCastaway(scene: Scene, shadows: ShadowGenerator, canvas: HTMLCanvasElement,
  position: Vector3) {
  const model = await ImportMeshAsync(modelUrl, scene, { pluginExtension: '.glb' });
  const root = new TransformNode('castaway-controller', scene);
  root.position = position;
  root.rotation.y = Math.PI;
  // Keep the loader's handedness conversion on its root, under our controller.
  for (const mesh of model.meshes) {
    if (!mesh.parent) mesh.parent = root;
    mesh.isPickable = false;
    if (mesh.getTotalVertices() > 0) {
      mesh.receiveShadows = true;
      shadows.addShadowCaster(mesh);
      // Keep this single skinned mesh visible when a pose exceeds its rest bounds.
      mesh.refreshBoundingInfo({ applySkeleton: true });
      mesh.alwaysSelectAsActiveMesh = true;
    }
  }
  const clips = new Map<Clip, AnimationGroup>();
  for (const name of ['Idle', 'Walk', 'Jump', 'Land'] as const) {
    const group = model.animationGroups.find(group => group.name === name);
    if (!group) throw new Error(`Missing character animation: ${name}`);
    group.stop();
    group.enableBlending = true;
    group.blendingSpeed = 0.12;
    clips.set(name, group);
  }
  let activeClip: Clip | undefined;
  let activeGroup: AnimationGroup | undefined;
  const play = (name: Clip, speed: number, reducedMotion: boolean) => {
    if (name !== activeClip) {
      activeGroup?.stop();
      activeClip = name;
      activeGroup = clips.get(name)!;
      activeGroup.start(name === 'Idle' || name === 'Walk', speed);
    }
    activeGroup!.speedRatio = speed;
    if (name === 'Idle' && reducedMotion) {
      activeGroup!.goToFrame(activeGroup!.from);
      activeGroup!.pause();
    } else if (!activeGroup!.isPlaying && (name === 'Idle' || name === 'Walk')) {
      activeGroup!.play(true);
    }
  };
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
  let wasGrounded = true;
  let landingTime = 0;
  return (dt: number, _time: number, reducedMotion: boolean) => {
    const horizontal = Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('ArrowLeft'));
    const vertical = Number(keys.has('KeyW') || keys.has('ArrowUp')) - Number(keys.has('KeyS') || keys.has('ArrowDown'));
    scene.activeCamera?.getDirectionToRef(localForward, forward);
    const length = Math.hypot(forward.x, forward.z) || 1;
    const fx = forward.x / length;
    const fz = forward.z / length;
    const beforeX = position.x;
    const beforeZ = position.z;
    const stepHeight = jump.grounded ? 0.65 : 0;
    const distance = moveOnIsland(position, fz * horizontal + fx * vertical,
      -fx * horizontal + fz * vertical, dt, obstacles, stepHeight);
    position.y = jump.update(position.y, supportHeight(position.x, position.z, position.y, obstacles, stepHeight), dt);
    if (distance > 0) {
      const yaw = Math.atan2(position.x - beforeX, position.z - beforeZ);
      const difference = Math.atan2(Math.sin(yaw - root.rotation.y), Math.cos(yaw - root.rotation.y));
      root.rotation.y += difference * (1 - Math.exp(-dt * 16));
    }
    if (!wasGrounded && jump.grounded) landingTime = 0.24;
    wasGrounded = jump.grounded;
    if (!jump.grounded) {
      landingTime = 0;
      play('Jump', 1.35, reducedMotion);
    } else if (landingTime > 0 && distance === 0) {
      play('Land', 2.5, reducedMotion);
      landingTime = Math.max(0, landingTime - dt);
    } else {
      landingTime = 0;
      play(distance > 0 ? 'Walk' : 'Idle', distance > 0 ? distance / Math.max(dt, 0.001) / 4.8 : 1, reducedMotion);
    }
  };
}
