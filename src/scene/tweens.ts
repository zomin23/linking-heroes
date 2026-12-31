export type Easing = (t: number) => number;
export const linear: Easing = t => t;
export const easeOut: Easing = t => 1 - (1 - t) ** 3;
export const easeInOut: Easing = t => t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;

type Tween = { elapsed: number; duration: number; easing: Easing; apply: (t: number) => void; done: () => void };

/** Runs short animations on the render loop, so game code can simply await them. */
export class Tweens {
  private active: Tween[] = [];

  run(seconds: number, apply: (t: number) => void, easing = linear): Promise<void> {
    apply(0);
    return new Promise(done => this.active.push({ elapsed: 0, duration: seconds, easing, apply, done }));
  }

  wait(seconds: number) {
    return this.run(seconds, () => {});
  }

  update(delta: number) {
    for (const tween of [...this.active]) {
      tween.elapsed += delta;
      const t = Math.min(1, tween.elapsed / tween.duration);
      tween.apply(tween.easing(t));
      if (t === 1) {
        this.active.splice(this.active.indexOf(tween), 1);
        tween.done();
      }
    }
  }
}
