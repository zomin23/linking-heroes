import {
  AdditiveBlending, BoxGeometry, CircleGeometry, Color, ConeGeometry, DoubleSide, Group, IcosahedronGeometry, InstancedMesh, Matrix4, Mesh,
  MeshBasicMaterial, MeshLambertMaterial, MeshToonMaterial, PlaneGeometry, RingGeometry,
} from 'three';
import { column, row } from '../core/grid.ts';
import { PartBuilder } from './parts.ts';
import { box, disc, tube } from './shapes.ts';

/** How the board should be lit right now. Colors are the acting hero's. */
export type FloorState = {
  route: readonly number[];
  area: ReadonlySet<number>;
  color: string;
  /** Tiles used up this round, with the color of the hero who used them. */
  spent: ReadonlyMap<number, string>;
};
export const DARK_FLOOR: FloorState = { route: [], area: new Set(), color: '#ffffff', spent: new Map() };

const HUES = [0.72, 0.8, 0.88, 0.62];
const SPENT = new Color('#2b2838');
const WHITE = new Color('#ffffff');
const TILE_HEIGHT = 0.16;
const LINK = new PlaneGeometry(1, 0.13).rotateX(-Math.PI / 2);

export const cellPosition = (cell: number, size: number) => ({
  x: column(cell, size) - (size - 1) / 2,
  z: row(cell, size) - (size - 1) / 2,
});

export class DanceFloor {
  readonly group = new Group();
  state = DARK_FLOOR;
  /** 0–1 white flash over the attacked tiles. */
  flash = 0;
  private size = 0;
  private tiles?: InstancedMesh;
  private deck?: Mesh;
  private readonly tileMaterial = new MeshBasicMaterial();
  private readonly deckMaterial = new MeshToonMaterial({ color: '#4a2a78' });
  private readonly links = new InstancedMesh(LINK, new MeshBasicMaterial({ color: '#fffbe8' }), 40);
  private readonly color = new Color();
  private readonly accent = new Color();

  constructor() {
    this.links.frustumCulled = false;
    this.links.count = 0;
    this.group.add(this.links);
  }

  resize(size: number) {
    if (size === this.size) return;
    this.size = size;
    if (this.tiles) { this.group.remove(this.tiles); this.tiles.geometry.dispose(); this.tiles.dispose(); }
    if (this.deck) { this.group.remove(this.deck); this.deck.geometry.dispose(); }
    this.tiles = new InstancedMesh(new BoxGeometry(0.93, TILE_HEIGHT, 0.93), this.tileMaterial, size * size);
    for (let cell = 0; cell < size * size; cell++) {
      const { x, z } = cellPosition(cell, size);
      this.tiles.setMatrixAt(cell, new Matrix4().makeTranslation(x, -TILE_HEIGHT / 2, z));
    }
    this.deck = new Mesh(new BoxGeometry(size + 0.3, 0.4, size + 0.3), this.deckMaterial);
    this.deck.position.y = -0.27;
    this.group.add(this.deck, this.tiles);
  }

  update(time: number) {
    if (!this.tiles) return;
    const { route, area, color, spent } = this.state;
    const onRoute = new Set(route);
    this.accent.set(color);
    for (let cell = 0; cell < this.size ** 2; cell++) {
      const x = column(cell, this.size), y = row(cell, this.size);
      // Slow waves of club light, kept dim so routes always stand out.
      const wave = 0.5 + 0.5 * Math.sin(time * 1.7 + x * 0.9 - y * 1.3);
      this.color.setHSL(HUES[(x + y * 3) % HUES.length], 0.55, 0.2 + ((x + y) % 2) * 0.05 + wave * 0.06);
      const user = spent.get(cell);
      if (user) this.color.set(user).lerp(SPENT, 0.82);
      if (area.has(cell)) this.color.lerp(this.accent, 0.5 + 0.12 * Math.sin(time * 7));
      if (onRoute.has(cell)) this.color.copy(this.accent);
      if (this.flash && area.has(cell)) this.color.lerp(WHITE, this.flash);
      this.tiles.setColorAt(cell, this.color);
    }
    if (this.tiles.instanceColor) this.tiles.instanceColor.needsUpdate = true;
    this.drawLinks(route);
  }

  private drawLinks(route: readonly number[]) {
    this.links.count = Math.max(0, route.length - 1);
    for (let i = 1; i < route.length; i++) {
      const a = cellPosition(route[i - 1], this.size), b = cellPosition(route[i], this.size);
      const matrix = new Matrix4().makeRotationY(a.z === b.z ? 0 : Math.PI / 2);
      matrix.setPosition((a.x + b.x) / 2, 0.02, (a.z + b.z) / 2);
      this.links.setMatrixAt(i - 1, matrix);
    }
    this.links.instanceMatrix.needsUpdate = true;
  }
}

const inkMaterial = new MeshBasicMaterial({ color: '#1c1030', side: DoubleSide });

/** The marker under a hero and their matching ring: same color and same shape. */
export function floorMarker(color: string, sides: number, ring: boolean): Mesh {
  const spin = sides === 3 ? Math.PI / 2 : 0;
  const geometry = ring ? new RingGeometry(0.27, 0.42, sides, 1, spin) : new RingGeometry(0.35, 0.42, sides, 1, spin);
  const marker = new Mesh(geometry.rotateX(-Math.PI / 2), new MeshBasicMaterial({ color, side: DoubleSide }));
  marker.position.y = 0.03;
  // An ink edge keeps the ring visible when the route paints its tile the same color.
  const edge = new Mesh(new RingGeometry(ring ? 0.22 : 0.32, 0.47, sides, 1, spin).rotateX(-Math.PI / 2), inkMaterial);
  edge.position.y = -0.006;
  marker.add(edge);
  return marker;
}

/** Everything around the board: the club itself. */
export class Club {
  readonly group = new Group();
  private readonly ball = new Group();
  private readonly beams: Mesh[] = [];
  private readonly spots: Mesh[] = [];
  private readonly speakers: Group[] = [];

  constructor() {
    const ground = new Mesh(new CircleGeometry(24, 40).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: '#1d1138' }));
    ground.position.y = -0.48;
    this.group.add(ground);

    const mirror = new Mesh(new IcosahedronGeometry(0.62, 2), new MeshLambertMaterial({ color: '#b9c4f5', flatShading: true }));
    const grid = new Mesh(new IcosahedronGeometry(0.628, 2), new MeshBasicMaterial({ color: '#7f6bd0', wireframe: true }));
    this.ball.add(mirror, grid);
    this.group.add(this.ball);

    for (const [i, color] of ['#ff4fa3', '#4cc3ff', '#ffd23d', '#a06bff'].entries()) {
      const beam = new Mesh(new ConeGeometry(0.9, 9, 14, 1, true).translate(0, -4.5, 0),
        new MeshBasicMaterial({ color, transparent: true, opacity: 0.1, blending: AdditiveBlending, depthWrite: false, side: DoubleSide }));
      this.beams.push(beam);
      this.group.add(beam);
      for (let n = 0; n < 5; n++) {
        const spot = new Mesh(new CircleGeometry(0.16 + n * 0.03, 8).rotateX(-Math.PI / 2),
          new MeshBasicMaterial({ color, transparent: true, opacity: 0.4, blending: AdditiveBlending, depthWrite: false }));
        spot.userData = { radius: 3.4 + ((n * 4 + i) % 9) * 0.55, angle: (i + n * 4) * 0.83 };
        this.spots.push(spot);
        this.group.add(spot);
      }
    }

    for (const side of [-1, 1]) {
      const speaker = new PartBuilder()
        .solid(box, '#3a2466', { at: [0, 0.8, 0], scale: [1.1, 1.6, 0.8], outline: 0.03 })
        .solid(tube(0.38, 0.38, 0.08, 12), '#ff4fa3', { at: [0, 0.5, 0.42], rotate: [Math.PI / 2, 0, 0], outline: 0.02 })
        .flat(disc, '#1c1030', { at: [0, 0.5, 0.47], scale: [0.28, 0.28, 1] })
        .solid(tube(0.22, 0.22, 0.08, 12), '#4cc3ff', { at: [0, 1.2, 0.42], rotate: [Math.PI / 2, 0, 0], outline: 0.02 })
        .flat(disc, '#1c1030', { at: [0, 1.2, 0.47], scale: [0.14, 0.14, 1] })
        .build();
      speaker.userData.side = side;
      this.speakers.push(speaker);
      this.group.add(speaker);
    }
  }

  resize(size: number) {
    const back = -size / 2;
    this.ball.position.set(0, 1.5, back - 1.9);
    this.beams.forEach((beam, i) => beam.position.set((i - 1.5) * size * 0.4, 5, back - 2.5));
    for (const speaker of this.speakers) {
      speaker.position.set(speaker.userData.side * (size * 0.36), -0.48, back - 1.1);
      speaker.rotation.y = -speaker.userData.side * 0.25;
    }
    for (const spot of this.spots) spot.userData.reach = spot.userData.radius + size / 2 - 2;
  }

  update(time: number) {
    this.ball.rotation.y = time * 0.5;
    this.beams.forEach((beam, i) => { beam.rotation.z = Math.sin(time * 0.6 + i * 1.7) * 0.4; });
    for (const spot of this.spots) {
      const angle = spot.userData.angle + time * 0.16;
      spot.position.set(Math.cos(angle) * spot.userData.reach, -0.46, Math.sin(angle) * spot.userData.reach);
    }
    const thump = 1 + 0.035 * Math.max(0, Math.sin(time * Math.PI * 112 / 30)) ** 4;
    for (const speaker of this.speakers) speaker.scale.setScalar(thump);
  }
}
