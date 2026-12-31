import { canReachGoal } from '../core/board.ts';
import { HEROES, HERO_IDS, type HeroId } from '../core/heroes.ts';
import type { Hit, Run } from '../core/run.ts';
import { HERO_COLORS, glyphUrl } from '../scene/pixels.ts';
import type { World, Zone } from '../scene/world.ts';
import { element } from './dom.ts';

type Preview = { hits: Hit[]; cutOff: HeroId[] };
type EnemyLabel = { root: HTMLElement; hp: HTMLElement; fill: HTMLElement; loss: HTMLElement; attack: HTMLElement; bubble: HTMLElement };

/** The in-battle interface: stage, party bar, and labels that follow the zombies. */
export class Hud {
  private readonly stage = element('div', 'stage');
  private readonly message = element('div', 'hint');
  private readonly labels = element('div', 'labels');
  private readonly party = element('div', 'party');
  private readonly top = element('header', 'top');
  private readonly glyphs = Object.fromEntries(HERO_IDS.map(id => [id, glyphUrl(id)])) as Record<HeroId, string>;
  private readonly enemyLabels = new Map<number, EnemyLabel>();
  private readonly warnings = new Map<HeroId, HTMLElement>();

  constructor(private readonly root: HTMLElement, private readonly portraits: Record<HeroId, string>) {
    this.top.append(this.stage, element('div', 'build', __BUILD__));
    this.message.hidden = true;
    root.append(this.labels, this.top, this.message, this.party);
  }

  /** The part of the screen the board may fill. */
  boardZone(): Zone {
    const { clientWidth, clientHeight } = this.root;
    const top = this.top.offsetTop + this.top.offsetHeight + 28;
    const bottom = clientHeight - this.party.offsetTop + 34;
    const width = Math.min(clientWidth - 16, 620);
    return { left: (clientWidth - width) / 2, top, width, height: clientHeight - top - bottom };
  }

  update(run: Run, active?: HeroId, preview?: Preview) {
    this.stage.textContent = `Stage ${run.stage}`;
    this.updateParty(run, undefined, active, preview?.cutOff);
    this.updateEnemies(run, preview?.hits ?? []);
    this.updateWarnings(preview?.cutOff ?? []);
  }

  updateParty(run: Run, shownHp?: Map<HeroId, number>, active?: HeroId, cutOff: HeroId[] = []) {
    this.party.replaceChildren(...run.party.map(hero => {
      const hp = shownHp?.get(hero.id) ?? hero.hp;
      const lane = run.board.lanes.find(l => l.hero === hero.id);
      const stuck = run.phase === 'battle' && lane && !lane.spent && !canReachGoal(run.board, lane);
      const card = element('div', 'card');
      card.style.setProperty('--hero', HERO_COLORS[hero.id]);
      card.dataset.state = hp <= 0 ? 'down' : cutOff.includes(hero.id) || stuck ? 'blocked' : active === hero.id ? 'active' : lane?.spent ? 'spent' : 'ready';
      const portrait = element('img');
      portrait.src = this.portraits[hero.id];
      portrait.alt = '';
      const info = element('div', 'card-info');
      const bar = element('div', 'bar'), fill = element('i');
      fill.style.width = `${hp / hero.maxHp * 100}%`;
      bar.append(fill, element('span', '', `${hp}/${hero.maxHp}`));
      info.append(element('b', '', HEROES[hero.id].name), bar);
      const glyph = element('img', 'glyph');
      glyph.src = this.glyphs[hero.id];
      glyph.alt = '';
      card.append(portrait, glyph, info, element('span', 'power', `${hero.damage}`));
      return card;
    }));
  }

  private updateEnemies(run: Run, hits: Hit[]) {
    for (const [id, label] of this.enemyLabels) {
      if (run.enemies[id]?.hp > 0) continue;
      label.root.remove();
      this.enemyLabels.delete(id);
    }
    for (const enemy of run.enemies) {
      if (enemy.hp <= 0) continue;
      const label = this.enemyLabels.get(enemy.id) ?? this.addEnemyLabel(enemy.id);
      const hit = hits.find(h => h.enemy === enemy.id);
      const left = enemy.hp - (hit?.damage ?? 0);
      label.hp.textContent = `${enemy.hp}`;
      label.fill.style.width = `${left / enemy.maxHp * 100}%`;
      label.loss.style.width = `${(hit?.damage ?? 0) / enemy.maxHp * 100}%`;
      label.attack.textContent = `${enemy.damage}`;
      label.bubble.hidden = !hit;
      label.bubble.textContent = hit?.lethal ? 'KO' : `${hit?.damage ?? ''}`;
      label.bubble.classList.toggle('lethal', !!hit?.lethal);
    }
  }

  private addEnemyLabel(id: number): EnemyLabel {
    const root = element('div', 'enemy');
    const attack = element('span', 'attack'), bar = element('div', 'bar'), fill = element('i'), loss = element('i', 'loss'), hp = element('span');
    const bubble = element('div', 'bubble');
    bar.append(fill, loss, hp);
    root.append(attack, bar);
    this.labels.append(root, bubble);
    const label = { root, hp, fill, loss, attack, bubble };
    // The bubble floats over the head, away from the bar, so it's removed with it.
    root.remove = () => { Element.prototype.remove.call(root); bubble.remove(); };
    this.enemyLabels.set(id, label);
    return label;
  }

  private updateWarnings(cutOff: HeroId[]) {
    for (const [id, mark] of this.warnings) if (!cutOff.includes(id)) { mark.remove(); this.warnings.delete(id); }
    for (const id of cutOff) {
      if (this.warnings.has(id)) continue;
      const mark = element('div', 'warning', '!');
      this.warnings.set(id, mark);
      this.labels.append(mark);
    }
  }

  /** Keeps labels attached to the characters. Runs every frame. */
  follow(world: World) {
    const place = (node: HTMLElement, point?: { x: number; y: number }) => {
      node.style.visibility = point ? '' : 'hidden';
      if (point) node.style.transform = `translate(${point.x}px, ${point.y}px) translate(-50%, -50%)`;
    };
    for (const [id, label] of this.enemyLabels) {
      place(label.root, world.enemyScreen(id, 'feet'));
      place(label.bubble, world.enemyScreen(id, 'head'));
    }
    for (const [id, mark] of this.warnings) place(mark, world.heroScreen(id));
  }

  popEnemy(world: World, id: number, text: string) { this.pop(world.enemyScreen(id, 'head'), text, 'dealt'); }
  popHero(world: World, id: HeroId, text: string) { this.pop(world.heroScreen(id), text, 'taken'); }

  private pop(point: { x: number; y: number } | undefined, text: string, kind: string) {
    if (!point) return;
    const node = element('div', `pop ${kind}`, text);
    node.style.left = `${point.x}px`;
    node.style.top = `${point.y}px`;
    node.addEventListener('animationend', () => node.remove());
    this.labels.append(node);
  }

  banner(text: string) {
    const node = element('div', 'banner', text);
    node.addEventListener('animationend', () => node.remove());
    this.root.append(node);
  }

  hint(text = '') {
    this.message.textContent = text;
    this.message.hidden = !text;
  }
}
