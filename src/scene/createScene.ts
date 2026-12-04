import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent';
import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera';
import type { Engine } from '@babylonjs/core/Engines/engine';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Scene } from '@babylonjs/core/scene';
import { createCastaway } from '../objects/character/castaway';
import { islandHeight } from '../objects/terrain/shape';
import { createIsland } from '../objects/terrain/island';
import { createOcean } from '../objects/water/ocean';
import { createSky, skyPalette } from '../objects/sky/sky';

import { createMinimap } from '../ui/minimap';

export async function createScene(engine: Engine, canvas: HTMLCanvasElement, minimap: HTMLElement) {
  const scene = new Scene(engine);
  scene.clearColor = Color4.FromHexString('#d5e6eaff');

  const camera = new ArcRotateCamera('orbit', -Math.PI / 2.6, Math.PI / 2.62, 365, new Vector3(0, 4, 0), scene);
  camera.lowerRadiusLimit = 18;
  camera.upperRadiusLimit = 460;
  camera.lowerBetaLimit = 0.15;
  camera.upperBetaLimit = Math.PI / 2 - 0.08;
  camera.wheelDeltaPercentage = 0.01;
  camera.pinchDeltaPercentage = 0.01;
  camera.panningSensibility = 0;
  // The open ocean reaches far past the island, so the view needs a deep range.
  camera.minZ = 1;
  camera.maxZ = 2600;
  // Orbit around the character with the right mouse button.
  camera.attachControl(false, false, 0);
  camera.inputs.removeByType('ArcRotateCameraKeyboardMoveInput');
  const rotateInput = camera.movement.input.getEntry('pointer', 'rotate');
  if (rotateInput) rotateInput.button = 2;
  camera.storeState();

  const ambient = new HemisphericLight('sky', new Vector3(0, 1, 0), scene);
  ambient.intensity = 0.6;
  ambient.diffuse = Color3.FromHexString('#f6f1d7');
  ambient.groundColor = Color3.FromHexString('#476261');
  const sunDirection = new Vector3(0.6, -1, 0.5).normalize();
  const sun = new DirectionalLight('afternoon-sun', sunDirection, scene);
  sun.position.set(-24, 36, -20);
  sun.diffuse = Color3.FromHexString('#ffe3b0');
  sun.intensity = 1.05;
  const shadows = new ShadowGenerator(2048, sun);
  shadows.usePercentageCloserFiltering=true;shadows.bias=0.003;shadows.normalBias=0.025;shadows.setDarkness(0.3);
  // A fixed frustum covers the whole island, so no shadow boundary cuts the sand.
  sun.autoUpdateExtends = false;
  sun.orthoLeft = -168; sun.orthoRight = 168; sun.orthoTop = 168; sun.orthoBottom = -168;
  // The depth range must span the whole diorama too, otherwise the map ends
  // inside the beach and leaves a visible crease across the sand.
  sun.autoCalcShadowZBounds = false;
  sun.shadowMinZ = -270; sun.shadowMaxZ = 270;
  // The sea only covers the area the camera can work with; the fog takes the
  // outer edge of the water into the haze, so the world never reaches a far
  // horizon and reads as if it is revealed as the camera moves.
  scene.fogMode = Scene.FOGMODE_LINEAR;
  scene.fogColor = skyPalette.haze;
  scene.fogStart = camera.radius + 77;
  scene.fogEnd = camera.radius + 301;
  createSky(scene, sunDirection.scale(-1));
  const animateOcean = createOcean(scene);  createIsland(scene, shadows);
  const characterPosition = new Vector3(16, islandHeight(16, -38), -38);
  const updateCastaway = await createCastaway(scene, shadows, canvas, characterPosition);
  const updateMinimap = createMinimap(minimap);
  const focusCharacter = () => {
    camera.inertialAlphaOffset = camera.inertialBetaOffset = camera.inertialRadiusOffset = 0;
    camera.target.copyFrom(characterPosition);
    camera.target.y += 2.6;
    camera.radius = 28;
    camera.beta = 1.12;
    canvas.focus({ preventScroll: true });
  };
  focusCharacter();
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let time = 0;
  scene.onBeforeRenderObservable.add(() => {
    const dt = Math.min(engine.getDeltaTime(), 50) / 1000;
    if (!reducedMotion.matches) time += dt;
    updateCastaway(dt, time, reducedMotion.matches);
    updateMinimap(characterPosition.x, characterPosition.z);
    camera.target.set(characterPosition.x, characterPosition.y + 2.6, characterPosition.z);
    // The haze follows the camera, so the visible patch of water always ends
    // in fog rather than in a line on the water.
    scene.fogStart = camera.radius + 77;
    scene.fogEnd = camera.radius + 301;

    animateOcean(time);

  });

  return { scene, focusCharacter, resetCamera: () => {
    camera.restoreState();
    camera.target.set(characterPosition.x, characterPosition.y + 2.6, characterPosition.z);
    canvas.focus({ preventScroll: true });
  } };
}
