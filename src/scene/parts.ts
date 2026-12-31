import {
  BackSide, BufferAttribute, BufferGeometry, Color, DataTexture, DoubleSide, Euler, Group, Matrix4, Mesh, MeshBasicMaterial,
  MeshToonMaterial, NearestFilter, Quaternion, RedFormat, Vector3, type ColorRepresentation,
} from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

export type Triple = [number, number, number];
export type Placement = { at?: Triple; rotate?: Triple; scale?: Triple };
type SolidOptions = Placement & { /** Soft shading instead of facets, for faces. */ smooth?: boolean; outline?: number };

/** Three hard light steps: this is what makes the shading read as anime. */
const lightSteps = new DataTexture(new Uint8Array([120, 195, 255]), 3, 1, RedFormat);
lightSteps.minFilter = lightSteps.magFilter = NearestFilter;
lightSteps.needsUpdate = true;

export const toonMaterial = new MeshToonMaterial({ vertexColors: true, gradientMap: lightSteps });
export const flashMaterial = new MeshBasicMaterial({ color: '#ffffff' });
const flatMaterial = new MeshBasicMaterial({ vertexColors: true, side: DoubleSide });
const outlineMaterial = new MeshBasicMaterial({ color: '#1c1030', side: BackSide });

const DEFAULT_OUTLINE = 0.014;

function matrixOf({ at = [0, 0, 0], rotate = [0, 0, 0], scale = [1, 1, 1] }: Placement) {
  return new Matrix4().compose(new Vector3(...at), new Quaternion().setFromEuler(new Euler(...rotate, 'YXZ')), new Vector3(...scale));
}

function paint(geometry: BufferGeometry, color: ColorRepresentation) {
  const { r, g, b } = new Color(color);
  const count = geometry.getAttribute('position').count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) colors.set([r, g, b], i * 3);
  geometry.setAttribute('color', new BufferAttribute(colors, 3));
  return geometry;
}

/** A slightly inflated copy whose back faces show as an ink line around the part. */
function outlineOf(source: BufferGeometry, width: number) {
  const bare = new BufferGeometry();
  bare.setAttribute('position', source.getAttribute('position').clone());
  if (source.index) bare.setIndex(source.index.clone());
  const hull = mergeVertices(bare, 1e-4);
  hull.computeVertexNormals();
  const position = hull.getAttribute('position'), normal = hull.getAttribute('normal');
  for (let i = 0; i < position.count; i++) {
    position.setXYZ(i, position.getX(i) + normal.getX(i) * width, position.getY(i) + normal.getY(i) * width, position.getZ(i) + normal.getZ(i) * width);
  }
  return hull.toNonIndexed();
}

/** Collects simple shapes and merges them into a few meshes, so a character stays cheap to draw on a phone. */
export class PartBuilder {
  private solids: BufferGeometry[] = [];
  private flats: BufferGeometry[] = [];
  private outlines: BufferGeometry[] = [];

  /** A shaded shape with an ink outline. */
  solid(shape: BufferGeometry, color: ColorRepresentation, { smooth = false, outline = DEFAULT_OUTLINE, ...placement }: SolidOptions = {}) {
    const placed = shape.clone().applyMatrix4(matrixOf(placement));
    if (outline) this.outlines.push(outlineOf(placed, outline));
    const geometry = placed.index ? placed.toNonIndexed() : placed;
    geometry.deleteAttribute('uv');
    if (!smooth) geometry.computeVertexNormals();
    this.solids.push(paint(geometry, color));
    return this;
  }

  /** An unlit shape: eyes, glasses, glowing bits. */
  flat(shape: BufferGeometry, color: ColorRepresentation, placement: Placement = {}) {
    const placed = shape.clone().applyMatrix4(matrixOf(placement));
    const geometry = placed.index ? placed.toNonIndexed() : placed;
    geometry.deleteAttribute('uv');
    this.flats.push(paint(geometry, color));
    return this;
  }

  build(): Group {
    const group = new Group();
    if (this.solids.length) {
      const mesh = new Mesh(mergeGeometries(this.solids), toonMaterial);
      mesh.name = 'solid';
      group.add(mesh);
    }
    if (this.flats.length) group.add(new Mesh(mergeGeometries(this.flats), flatMaterial));
    if (this.outlines.length) group.add(new Mesh(mergeGeometries(this.outlines), outlineMaterial));
    return group;
  }
}
