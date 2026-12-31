import { BoxGeometry, CircleGeometry, ConeGeometry, CylinderGeometry, IcosahedronGeometry, Shape, ShapeGeometry, SphereGeometry, TorusGeometry } from 'three';

/** Shared low-poly building blocks, all roughly one unit in size and scaled where they're used. */
export const box = new BoxGeometry(1, 1, 1);
export const ball = new SphereGeometry(1, 14, 10);
export const gem = new IcosahedronGeometry(1, 0);
export const lump = new IcosahedronGeometry(1, 1);
export const cone = new ConeGeometry(1, 1, 5);
export const disc = new CircleGeometry(1, 14);
export const hairCap = new SphereGeometry(1, 9, 5, 0, Math.PI * 2, 0, Math.PI * 0.56);
export const hoop = new TorusGeometry(1, 0.22, 5, 12);
export const tube = (top: number, bottom: number, height: number, sides = 7) => new CylinderGeometry(top, bottom, height, sides);

export function star(points: number, inner: number) {
  const shape = new Shape();
  for (let i = 0; i < points * 2; i++) {
    const angle = Math.PI / 2 + i * Math.PI / points, radius = i % 2 ? inner : 1;
    if (i) shape.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
    else shape.moveTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
  }
  shape.closePath();
  return new ShapeGeometry(shape);
}
