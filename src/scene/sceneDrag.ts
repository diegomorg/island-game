import type { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Plane } from '@babylonjs/core/Maths/math.plane';
import '@babylonjs/core/Culling/ray';
import type { Scene } from '@babylonjs/core/scene';

export function enableSceneDrag(scene: Scene, camera: ArcRotateCamera, canvas: HTMLCanvasElement) {
  const identity = Matrix.Identity();
  const destination = camera.target.clone();
  const velocity = Vector3.Zero();
  const glideVelocity = Vector3.Zero();
  let lastMoveTime = 0;
  const acceleration = Vector3.Zero();
  const step = Vector3.Zero();
  let active = false;
  let lastX = 0;
  let lastY = 0;
  let worldPerPixel = 0;
  const stop = () => {
    velocity.setAll(0);
    glideVelocity.setAll(0);
    destination.copyFrom(camera.target);
    active = false;
  };
  let pointerId: number | undefined;
  let anchor: Vector3 | undefined;
  let plane = new Plane(0, 1, 0, 0);

  const coordinates = (event: PointerEvent) => {
    const bounds = canvas.getBoundingClientRect();
    return { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
  };
  const down = (event: PointerEvent) => {
    stop();
    if (event.pointerType !== 'mouse' || event.button !== 0 || pointerId !== undefined) return;
    const { x, y } = coordinates(event);
    camera.inertialAlphaOffset = camera.inertialBetaOffset = camera.inertialRadiusOffset = 0;
    camera.getViewMatrix(true);
    const hit = scene.pick(x, y, mesh => mesh.isVisible && mesh.name !== 'sky-dome', false, camera);
    plane = new Plane(0, 1, 0, -(hit?.pickedPoint?.y ?? 0));
    const ray = scene.createPickingRay(x, y, identity, camera);
    const distance = ray.intersectsPlane(plane);
    if (distance === null) return;
    anchor = ray.origin.add(ray.direction.scale(distance));
    lastX = event.clientX;
    lastY = event.clientY;
    lastMoveTime = event.timeStamp;
    worldPerPixel = 0;
    pointerId = event.pointerId;
    canvas.setPointerCapture(pointerId);
  };
  const move = (event: PointerEvent) => {
    if (event.pointerId !== pointerId || !anchor) return;
    // Some browsers emit a final stationary move while releasing capture.
    // It must not overwrite the last real movement's release velocity.
    if (event.clientX === lastX && event.clientY === lastY) return;
    const { x, y } = coordinates(event);
    camera.getViewMatrix(true);
    const ray = scene.createPickingRay(x, y, identity, camera);
    const distance = ray.intersectsPlane(plane);
    if (distance === null) return;
    const point = ray.origin.add(ray.direction.scale(distance));
    // The clicked point defines the destination. A damped spring follows
    // it in the render loop instead of snapping the camera on pointermove.
    const delta = anchor.subtract(point);
    const pixels = Math.hypot(event.clientX - lastX, event.clientY - lastY);
    const nextDestination = camera.target.add(delta);
    const elapsed = Math.max(0.008, (event.timeStamp - lastMoveTime) / 1000);
    // Measure the gesture using two rays from the same camera pose. This
    // keeps its impulse independent of the spring's current lag or drift.
    const bounds = canvas.getBoundingClientRect();
    const previousRay = scene.createPickingRay(lastX - bounds.left, lastY - bounds.top, identity, camera);
    const previousDistance = previousRay.intersectsPlane(plane);
    if (previousDistance !== null) {
      previousRay.direction.scaleToRef(previousDistance, step);
      step.addInPlace(previousRay.origin).subtractInPlace(point);
      if (pixels > 0) worldPerPixel = step.length() / pixels;
      const smoothing = 1 - Math.exp(-elapsed / 0.045);
      glideVelocity.scaleInPlace(1 - smoothing).addInPlace(step.scale(0.4 * smoothing / elapsed));
      const maxSpeed = worldPerPixel * 48 / 0.16;
      const speed = glideVelocity.length();
      if (speed > maxSpeed && speed > 0) glideVelocity.scaleInPlace(maxSpeed / speed);
    }
    lastMoveTime = event.timeStamp;
    destination.copyFrom(nextDestination);
    active = true;
    lastX = event.clientX;
    lastY = event.clientY;
  };
  const end = (event: PointerEvent) => {
    if (event.pointerId !== pointerId) return;
    // Finishing input never stops or restarts the animation. The same
    // spring and decaying impulse keep running regardless of button state.
    pointerId = undefined;
    anchor = undefined;
    if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
  };
  scene.onBeforeRenderObservable.add(() => {
    if (!active) return;
    // Slightly underdamped: a subtle elastic settle, without repeated bouncing.
    const frequency = 18;
    const damping = 0.82;
    const elapsed = Math.min(scene.getEngine().getDeltaTime(), 50) / 1000;
    const steps = Math.max(1, Math.ceil(elapsed * 120));
    const dt = elapsed / steps;
    for (let i = 0; i < steps; i++) {
      const decay = Math.exp(-dt / 0.16);
      glideVelocity.scaleToRef(0.16 * (1 - decay), step);
      destination.addInPlace(step);
      glideVelocity.scaleInPlace(decay);
      destination.subtractToRef(camera.target, acceleration);
      acceleration.scaleInPlace(frequency * frequency);
      velocity.scaleToRef(2 * damping * frequency, step);
      acceleration.subtractInPlace(step);
      acceleration.scaleToRef(dt, step);
      velocity.addInPlace(step);
      velocity.scaleToRef(dt, step);
      camera.target.addInPlace(step);
    }
    if (Vector3.DistanceSquared(camera.target, destination) < 0.000001
      && velocity.lengthSquared() < 0.0001
      && glideVelocity.lengthSquared() < 0.0001) {
      camera.target.copyFrom(destination);
      velocity.setAll(0);
      active = false;
    }
  });
  const lostCapture = (event: PointerEvent) => {
    // Losing capture only ends input; it must never erase the animation.
    queueMicrotask(() => {
      if (pointerId === event.pointerId) end(event);
    });
  };
  canvas.addEventListener('wheel', stop, { passive: true });
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', end, true);
  canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('lostpointercapture', lostCapture);
  scene.onDisposeObservable.add(() => {
    if (pointerId !== undefined && canvas.hasPointerCapture(pointerId)) canvas.releasePointerCapture(pointerId);
    canvas.removeEventListener('wheel', stop);
    canvas.removeEventListener('pointerdown', down);
    canvas.removeEventListener('pointermove', move);
    canvas.removeEventListener('pointerup', end, true);
    canvas.removeEventListener('pointercancel', end);
    canvas.removeEventListener('lostpointercapture', lostCapture);
  });
  return stop;
}
