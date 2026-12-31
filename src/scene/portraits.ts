import { DirectionalLight, HemisphereLight, PerspectiveCamera, Scene, WebGLRenderer } from 'three';
import { HERO_IDS, type HeroId } from '../core/heroes.ts';
import { Character } from './character.ts';
import type { Model, ModelId } from './models.ts';

/** Takes a small photo of every hero, for the party bar and the choice cards. */
export function takePortraits(models: Record<ModelId, Model>): Record<HeroId, string> {
  const renderer = new WebGLRenderer({ alpha: true });
  renderer.setSize(72, 72);
  const camera = new PerspectiveCamera(20, 1, 0.1, 10);
  camera.position.set(0.3, 1.24, 1.75);
  camera.lookAt(0, 1.17, 0);
  const portraits = {} as Record<HeroId, string>;
  for (const id of HERO_IDS) {
    const scene = new Scene();
    const character = new Character(models[id], 0);
    character.freeze('idle');
    scene.add(...lights(), character.root);
    renderer.render(scene, camera);
    portraits[id] = renderer.domElement.toDataURL();
    character.dispose();
  }
  renderer.dispose();
  renderer.forceContextLoss();
  return portraits;
}

export function lights() {
  const sun = new DirectionalLight('#fff4e6', 2.1);
  sun.position.set(-2.5, 6, 5);
  return [new HemisphereLight('#ffffff', '#b8a8ff', 1.7), sun];
}
