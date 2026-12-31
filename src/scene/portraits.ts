import { DirectionalLight, HemisphereLight, PerspectiveCamera, Scene, WebGLRenderer } from 'three';
import { HERO_IDS, type HeroId } from '../core/heroes.ts';
import { poseHero } from './dances.ts';
import { heroModel } from './hero-models.ts';
import { Character } from './rig.ts';

/** Takes a photo of every hero once, for the party bar and the choice cards. */
export function takePortraits(): Record<HeroId, string> {
  const renderer = new WebGLRenderer({ antialias: true, alpha: true });
  renderer.setSize(256, 256);
  const camera = new PerspectiveCamera(24, 1, 0.1, 10);
  camera.position.set(0.35, 0.95, 2);
  camera.lookAt(0, 0.77, 0);
  const portraits = {} as Record<HeroId, string>;
  for (const id of HERO_IDS) {
    const scene = new Scene();
    const sun = new DirectionalLight('#fff4e6', 2.1);
    sun.position.set(-2.5, 4, 5);
    const character = new Character(heroModel(id));
    character.body.rotation.x = 0;
    poseHero(character, 0, 'idle');
    character.joints.head.rotation.set(0, 0.1, 0);
    scene.add(new HemisphereLight('#ffffff', '#a08cff', 1.5), sun, character.root);
    renderer.render(scene, camera);
    portraits[id] = renderer.domElement.toDataURL();
  }
  renderer.dispose();
  renderer.forceContextLoss();
  return portraits;
}
