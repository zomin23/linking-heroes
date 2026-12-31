import { BoxGeometry, Color, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, type Texture } from 'three';
import { column, row } from '../core/grid.ts';
import { HERO_IDS, type HeroId } from '../core/heroes.ts';
import { HERO_COLORS, drawGlyph, pixelTexture } from './pixels.ts';

type Marker = { hero: HeroId; start: number; goal: number; spent: boolean };

/** What the floor should show. The board itself is dark and gray, so any color means something. */
export type FloorState = {
  markers: readonly Marker[];
  /** Tiles used up this round, by the hero who used them. */
  spent: ReadonlyMap<number, HeroId>;
  /** The route being drawn or walked, and everything it will hit. */
  active?: { hero: HeroId; route: readonly number[]; area: ReadonlySet<number>; targets: readonly number[] };
};
export const EMPTY_FLOOR: FloorState = { markers: [], spent: new Map() };

const MAX_TILES = 36;
const TILE = 16;

export const cellPosition = (cell: number, size: number) => ({
  x: column(cell, size) - (size - 1) / 2,
  z: row(cell, size) - (size - 1) / 2,
});

const frame = (pen: (x: number, y: number, w: number, h: number, color: string) => void, width: number, color: string) => {
  pen(0, 0, TILE, width, color);
  pen(0, TILE - width, TILE, width, color);
  pen(0, 0, width, TILE, color);
  pen(TILE - width, 0, width, TILE, color);
};

/** Tile textures are white and gray, then tinted per tile. */
const textures = {
  floor: () => pixelTexture(TILE, TILE, pen => {
    pen(0, 0, TILE, TILE, '#e4e4e4');
    pen(0, 0, TILE, 1, '#ffffff');
    pen(0, 0, 1, TILE, '#ffffff');
    pen(0, TILE - 1, TILE, 1, '#a8a8a8');
    pen(TILE - 1, 0, 1, TILE, '#a8a8a8');
    for (const [x, y] of [[3, 4], [11, 2], [6, 9], [13, 12], [4, 13], [9, 6]]) pen(x, y, 1, 1, '#c8c8c8');
  }),
  route: () => pixelTexture(TILE, TILE, pen => {
    pen(0, 0, TILE, TILE, '#ffffff');
    pen(0, TILE - 1, TILE, 1, '#c0c0c0');
    pen(TILE - 1, 0, 1, TILE, '#c0c0c0');
  }),
  area: () => pixelTexture(TILE, TILE, pen => {
    pen(0, 0, TILE, TILE, '#5c5c5c');
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) if ((x + y) % 8 < 3) pen(x, y, 1, 1, '#c8c8c8');
    frame(pen, 1, '#ffffff');
  }),
  start: () => pixelTexture(TILE, TILE, pen => {
    pen(0, 0, TILE, TILE, '#8c8c8c');
    frame(pen, 2, '#ffffff');
  }),
  spent: () => pixelTexture(TILE, TILE, pen => {
    pen(0, 0, TILE, TILE, '#4a4a4a');
    for (let i = 2; i < TILE - 2; i++) { pen(i, i, 1, 1, '#808080'); pen(TILE - 1 - i, i, 1, 1, '#808080'); }
  }),
  target: () => pixelTexture(TILE, TILE, pen => {
    for (const [x, y] of [[0, 0], [TILE - 5, 0], [0, TILE - 2], [TILE - 5, TILE - 2]]) pen(x, y, 5, 2, '#ffffff');
    for (const [x, y] of [[0, 0], [TILE - 2, 0], [0, TILE - 5], [TILE - 2, TILE - 5]]) pen(x, y, 2, 5, '#ffffff');
  }),
  goal: (hero: HeroId) => pixelTexture(TILE, TILE, pen => {
    pen(0, 0, TILE, TILE, '#3c3c3c');
    frame(pen, 2, '#ffffff');
    drawGlyph(pen, hero, 3, 3, '#ffffff');
  }),
};

/** One kind of tile decoration, drawn on any number of tiles in one call. */
class TileLayer {
  readonly mesh: InstancedMesh<PlaneGeometry, MeshBasicMaterial>;
  private readonly matrix = new Matrix4();
  private readonly color = new Color();

  constructor(texture: Texture | null, private readonly height: number, scale = 0.94) {
    this.mesh = new InstancedMesh(new PlaneGeometry(scale, scale).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map: texture, alphaTest: 0.5 }), MAX_TILES);
    this.mesh.frustumCulled = false;
    this.mesh.setColorAt(0, this.color);
    this.mesh.count = 0;
  }

  show(tiles: Iterable<readonly [cell: number, color: string]>, size: number) {
    let count = 0;
    for (const [cell, color] of tiles) {
      const { x, z } = cellPosition(cell, size);
      this.mesh.setMatrixAt(count, this.matrix.makeTranslation(x, this.height, z));
      this.mesh.setColorAt(count++, this.color.set(color));
    }
    this.mesh.count = count;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor!.needsUpdate = true;
  }
}

export class BoardFloor {
  readonly group = new Group();
  private size = 0;
  private state = EMPTY_FLOOR;
  private deck?: Mesh;
  private readonly deckMaterial = new MeshBasicMaterial({ color: '#0f0c1c' });
  private readonly floor = new TileLayer(textures.floor(), 0);
  private readonly spent = new TileLayer(textures.spent(), 0.004);
  private readonly area = new TileLayer(textures.area(), 0.008);
  private readonly start = new TileLayer(textures.start(), 0.012);
  private readonly route = new TileLayer(textures.route(), 0.016, 1);
  private readonly goals = new Map(HERO_IDS.map(id => [id, new TileLayer(textures.goal(id), 0.02)]));
  private readonly target = new TileLayer(textures.target(), 0.026, 1);
  private readonly flashes = new TileLayer(null, 0.03, 1);
  private readonly links = new InstancedMesh(new PlaneGeometry(1.14, 0.14).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: '#ffffff' }), MAX_TILES);

  constructor() {
    this.links.frustumCulled = false;
    this.links.count = 0;
    this.flashes.mesh.material.transparent = true;
    this.flashes.mesh.material.alphaTest = 0;
    this.group.add(this.links);
    for (const layer of [this.floor, this.spent, this.area, this.start, this.route, ...this.goals.values(), this.target, this.flashes]) this.group.add(layer.mesh);
  }

  resize(size: number) {
    if (size === this.size) return;
    this.size = size;
    if (this.deck) { this.group.remove(this.deck); this.deck.geometry.dispose(); }
    this.deck = new Mesh(new BoxGeometry(size + 0.2, 0.4, size + 0.2), this.deckMaterial);
    this.deck.position.y = -0.21;
    this.group.add(this.deck);
    this.floor.show(Array.from({ length: size * size }, (_, cell) => [cell, (column(cell, size) + row(cell, size)) % 2 ? '#3b3950' : '#302e43'] as const), size);
  }

  show(state: FloorState) {
    this.state = state;
    const { size } = this;
    const { markers, spent, active } = state;
    const waiting = markers.filter(marker => !marker.spent);
    const color = active ? HERO_COLORS[active.hero] : '';
    const onRoute = new Set(active?.route);
    this.spent.show([...spent].map(([cell, hero]) => [cell, HERO_COLORS[hero]]), size);
    this.area.show([...active?.area ?? []].filter(cell => !onRoute.has(cell)).map(cell => [cell, color]), size);
    this.route.show([...onRoute].map(cell => [cell, color]), size);
    // Markers stay readable inside someone else's attack area, and turn white when a route covers them.
    this.start.show(waiting.filter(({ start }) => !onRoute.has(start)).map(({ start, hero }) => [start, HERO_COLORS[hero]]), size);
    for (const [hero, layer] of this.goals) {
      layer.show(waiting.filter(marker => marker.hero === hero).map(({ goal }) => [goal, onRoute.has(goal) ? '#ffffff' : HERO_COLORS[hero]]), size);
    }
    this.target.show((active?.targets ?? []).map(cell => [cell, '#ffffff']), size);
    this.drawLinks(active?.route ?? []);
  }

  /** 0–1: how brightly the attacked tiles flash. */
  flash(strength: number) {
    this.flashes.mesh.material.opacity = strength;
    this.flashes.show(strength ? [...this.state.active?.area ?? []].map(cell => [cell, '#ffffff']) : [], this.size);
  }

  private drawLinks(route: readonly number[]) {
    this.links.count = Math.max(0, route.length - 1);
    for (let i = 1; i < route.length; i++) {
      const a = cellPosition(route[i - 1], this.size), b = cellPosition(route[i], this.size);
      const matrix = new Matrix4().makeRotationY(a.z === b.z ? 0 : Math.PI / 2);
      this.links.setMatrixAt(i - 1, matrix.setPosition((a.x + b.x) / 2, 0.018, (a.z + b.z) / 2));
    }
    this.links.instanceMatrix.needsUpdate = true;
  }
}
