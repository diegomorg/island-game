import { Engine } from '@babylonjs/core/Engines/engine';
import { createScene } from './scene/createScene';
import './main.css';

const canvas = document.querySelector<HTMLCanvasElement>('#scene')!;
const status = document.querySelector<HTMLParagraphElement>('#status')!;
const focusButton = document.querySelector<HTMLButtonElement>('#focus-character')!;
const resetButton = document.querySelector<HTMLButtonElement>('#reset-camera')!;

let engine: Engine | undefined;
let disposeScene: (() => void) | undefined;
let startupCancelled = false;

// Register cleanup before model loading can yield to a hot update.
if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    startupCancelled = true;
    disposeScene?.();
    engine?.dispose();
  });
}

try {
  engine = new Engine(canvas, true, { stencil: true });
  if (engine.webGLVersion < 2) {
    throw new Error('WebGL 2 is required');
  }

  const { scene, resetCamera, focusCharacter } = await createScene(engine, canvas, document.querySelector<HTMLElement>('#minimap')!);
  if (startupCancelled) {
    scene.dispose();
    throw new Error('Scene startup cancelled by hot update');
  }
  const resize = () => engine?.resize();
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  window.addEventListener('resize', resize);
  resetButton.addEventListener('click', resetCamera);
  focusButton.addEventListener('click', focusCharacter);

  engine.runRenderLoop(() => scene.render());
  status.hidden = true;

  disposeScene = () => {
    observer.disconnect();
    window.removeEventListener('resize', resize);
    resetButton.removeEventListener('click', resetCamera);
    focusButton.removeEventListener('click', focusCharacter);
    scene.dispose();
  };
} catch (error) {
  engine?.dispose();
  if (!startupCancelled) {
    status.textContent = 'Não foi possível carregar o jogo. Verifique a conexão, WebGL 2 e a aceleração gráfica do navegador.';
    resetButton.disabled = true;
    focusButton.disabled = true;
    console.error('Scene initialization failed:', error);
  }
}
