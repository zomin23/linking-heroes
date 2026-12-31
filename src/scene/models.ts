import { AnimationClip, DataTexture, FrontSide, InterpolateDiscrete, Material, Mesh, MeshBasicMaterial, MeshStandardMaterial, MeshToonMaterial, NearestFilter, RedFormat, SkinnedMesh, SRGBColorSpace, Texture, type Group } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import discoZombie from '../assets/disco-zombie.glb?url';
import moss from '../assets/moss.glb?url';
import nim from '../assets/nim.glb?url';
import rill from '../assets/rill.glb?url';
import sable from '../assets/sable.glb?url';
import type { HeroId } from '../core/heroes.ts';
import type { EnemyKind } from '../core/run.ts';

export type ModelId = HeroId | EnemyKind;
export type ClipName = 'idle' | 'run' | 'attack' | 'hurt' | 'down' | 'done';
export type Model = { scene: Group; clips: Map<string, AnimationClip>; skin: Material; face: Texture };

const FILES: Record<ModelId, string> = { rill, nim, moss, sable, 'disco-zombie': discoZombie };

/** The rows of the face texture, as painted by art/characters.py. */
export const EXPRESSIONS = ['open', 'blink', 'fierce', 'done'] as const;
export type Expression = (typeof EXPRESSIONS)[number];

/** Two hard light steps on top of the painted pixels. */
const lightSteps = new DataTexture(new Uint8Array([165, 255]), 2, 1, RedFormat);
lightSteps.minFilter = lightSteps.magFilter = NearestFilter;
lightSteps.needsUpdate = true;

export const inkMaterial = new MeshBasicMaterial({ color: '#1c1030', side: FrontSide });
export const flashMaterial = new MeshBasicMaterial({ color: '#ffffff', side: FrontSide });

/** Models built by art/build.py. Load them once, then clone them per character. */
export async function loadModels(): Promise<Record<ModelId, Model>> {
  const loader = new GLTFLoader();
  const entries = await Promise.all(Object.entries(FILES).map(async ([id, url]) => [id, prepare(await loader.loadAsync(url))] as const));
  return Object.fromEntries(entries) as Record<ModelId, Model>;
}

function prepare({ scene, animations }: { scene: Group; animations: AnimationClip[] }): Model {
  let skin: Material = inkMaterial, face = new Texture();
  scene.traverse(node => {
    if (!(node instanceof Mesh)) return;
    if (node instanceof SkinnedMesh) node.frustumCulled = false;
    const source = node.material as MeshStandardMaterial;
    if (source.name === 'ink') {
      node.material = inkMaterial;
      return;
    }
    const { map } = source;
    if (map) {
      map.magFilter = map.minFilter = NearestFilter;
      map.generateMipmaps = false;
      map.colorSpace = SRGBColorSpace;
      map.needsUpdate = true;
    }
    if (source.name === 'face' && map) {
      // Faces are never shaded: stray shadows would cut across the eyes. Each character gets their own copy.
      node.name = 'face';
      face = map;
      return;
    }
    node.name = 'skin';
    skin = node.material = new MeshToonMaterial({ map, gradientMap: lightSteps });
  });
  // Every frame is held until the next one, like a sprite sheet.
  for (const clip of animations) for (const track of clip.tracks) track.setInterpolation(InterpolateDiscrete);
  return { scene, clips: new Map(animations.map(clip => [clip.name, clip])), skin, face };
}
