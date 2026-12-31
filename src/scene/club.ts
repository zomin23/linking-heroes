import { AdditiveBlending, BoxGeometry, ConeGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, PlaneGeometry, SphereGeometry } from 'three';
import { pixelTexture } from './pixels.ts';

const GROUND = -0.42;
const LIGHTS = ['#ff4fa3', '#4cc3ff', '#ffd23d', '#a06bff'];

/** Everything around the board. Kept dark, so it never competes with the colors in play. */
export class Club {
  readonly group = new Group();
  private readonly ball: Mesh;
  private readonly beams: Mesh[] = [];
  private readonly spots: Mesh[] = [];
  private readonly speakers: Mesh[] = [];

  constructor() {
    const carpet = pixelTexture(32, 32, pen => {
      pen(0, 0, 32, 32, '#17112b');
      for (let y = 0; y < 32; y += 8) for (let x = 0; x < 32; x += 8) pen(x + (y % 16 ? 4 : 0), y, 2, 2, '#241a42');
    });
    carpet.wrapS = carpet.wrapT = 1000;
    carpet.repeat.set(16, 16);
    const ground = new Mesh(new PlaneGeometry(44, 44).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map: carpet }));
    ground.position.y = GROUND;

    const mirrors = pixelTexture(32, 16, pen => {
      const tones = ['#5a5f94', '#8d95cc', '#c3cbf5', '#ffffff', '#7a6fc0'];
      for (let y = 0; y < 16; y++) for (let x = 0; x < 32; x++) pen(x, y, 1, 1, tones[(x * 73 + y * 151 + x * y * 31) % 97 % tones.length]);
    });
    this.ball = new Mesh(new SphereGeometry(0.55, 16, 10), new MeshBasicMaterial({ map: mirrors }));
    this.group.add(ground, this.ball);

    LIGHTS.forEach((color, i) => {
      const glow = (opacity: number) => new MeshBasicMaterial({ color, transparent: true, opacity, blending: AdditiveBlending, depthWrite: false, side: DoubleSide });
      const beam = new Mesh(new ConeGeometry(0.8, 9, 8, 1, true).translate(0, -4.5, 0), glow(0.09));
      this.beams.push(beam);
      this.group.add(beam);
      for (let n = 0; n < 4; n++) {
        const spot = new Mesh(new PlaneGeometry(0.28, 0.28).rotateX(-Math.PI / 2), glow(0.3));
        spot.userData = { radius: 1.6 + ((n * 4 + i) % 9) * 0.5, angle: (i + n * 4) * 0.83 };
        this.spots.push(spot);
        this.group.add(spot);
      }
    });

    const side = new MeshBasicMaterial({ color: '#1c1433' }), top = new MeshBasicMaterial({ color: '#33265a' });
    const front = new MeshBasicMaterial({ map: pixelTexture(20, 30, pen => {
      pen(0, 0, 20, 30, '#2a1f4a');
      pen(0, 0, 20, 1, '#4a3a7a');
      const cone = (cx: number, cy: number, r: number, color: string) => {
        for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
          const d = Math.hypot(x, y);
          if (d <= r + 0.3) pen(cx + x, cy + y, 1, 1, d > r - 1 ? color : d < r * 0.35 ? '#4a3a7a' : '#100b20');
        }
      };
      cone(10, 7, 4, '#3a86b8');
      cone(10, 20, 7, '#b83a78');
    }) });
    for (const sign of [-1, 1]) {
      const speaker = new Mesh(new BoxGeometry(1, 1.5, 0.7).translate(0, 0.75, 0), [side, side, top, side, front, side]);
      speaker.userData.sign = sign;
      this.speakers.push(speaker);
      this.group.add(speaker);
    }
  }

  resize(size: number) {
    const back = -size / 2;
    this.ball.position.set(0, 1.2, back - 1.7);
    this.beams.forEach((beam, i) => beam.position.set((i - 1.5) * size * 0.45, 5, back - 2.5));
    for (const speaker of this.speakers) {
      speaker.position.set(speaker.userData.sign * size * 0.4, GROUND, back - 1);
      speaker.rotation.y = -speaker.userData.sign * 0.25;
    }
    for (const spot of this.spots) spot.userData.reach = spot.userData.radius + size * 0.62;
  }

  update(time: number) {
    // Stepped, to match the characters.
    const beat = Math.floor(time * 12) / 12;
    this.ball.rotation.y = beat * 0.5;
    this.beams.forEach((beam, i) => { beam.rotation.z = Math.sin(beat * 0.6 + i * 1.7) * 0.4; });
    for (const spot of this.spots) {
      const angle = spot.userData.angle + beat * 0.16;
      spot.position.set(Math.cos(angle) * spot.userData.reach, GROUND + 0.01, Math.sin(angle) * spot.userData.reach);
    }
    const thump = (beat * 112 / 60) % 1 < 0.2 ? 1.04 : 1;
    for (const speaker of this.speakers) speaker.scale.setScalar(thump);
  }
}
