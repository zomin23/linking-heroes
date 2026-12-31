import { HEROES, type HeroId } from '../core/heroes.ts';
import { describeReward, type Reward } from '../core/rewards.ts';
import type { Run } from '../core/run.ts';
import { HERO_LOOKS } from '../scene/hero-models.ts';
import { element } from './dom.ts';

const REWARD_ICONS: Record<Reward['kind'], string> = { heal: '🍔', damage: '🔊', health: '💖', solo: '🌟', revive: '🎤' };

/** Full-screen moments between fights. */
export class Screens {
  private readonly panel = element('section', 'screen');

  constructor(root: HTMLElement, private readonly portraits: Record<HeroId, string>) {
    this.panel.hidden = true;
    root.append(this.panel);
  }

  title(best: number, start: () => void) {
    const logo = element('h1', 'logo');
    logo.append(element('span', '', 'Linking'), element('span', '', 'Heroes'));
    const heading = element('div');
    heading.append(logo, element('p', 'tagline', best ? `Best run: ${best} stages` : 'Link up. Knock the disco dead.'));
    this.show('title', heading, this.button('Play', start));
  }

  rewards(run: Run, choose: (index: number) => void) {
    this.choices('Pick a reward', run.rewards.map(reward => {
      const { title, text } = describeReward(reward);
      return { title, text, icon: element('span', 'icon', REWARD_ICONS[reward.kind]) };
    }), choose);
  }

  recruits(run: Run, choose: (index: number) => void) {
    this.choices('Someone wants to join', run.recruits.map(id => {
      const { name, patternText, health, damage } = HEROES[id];
      const icon = element('img', 'icon');
      icon.src = this.portraits[id];
      icon.alt = '';
      return { title: name, text: `${patternText}. ${health} HP, ${damage} damage.`, icon, color: HERO_LOOKS[id].color };
    }), choose);
  }

  defeat(run: Run, best: number, again: () => void) {
    this.show('defeat', element('h2', '', 'The party\'s over'),
      element('p', '', `You cleared ${run.cleared} ${run.cleared === 1 ? 'stage' : 'stages'}. Best run: ${best}.`), this.button('Play again', again));
  }

  private choices(title: string, options: { title: string; text: string; icon: HTMLElement; color?: string }[], choose: (index: number) => void) {
    const list = element('div', 'choices');
    options.forEach((option, index) => {
      const button = element('button', 'choice');
      button.type = 'button';
      if (option.color) button.style.setProperty('--hero', option.color);
      const text = element('span', 'choice-text');
      text.append(element('b', '', option.title), element('span', '', option.text));
      button.append(option.icon, text);
      button.addEventListener('click', () => { this.hide(); choose(index); }, { once: true });
      list.append(button);
    });
    this.show('choose', element('h2', '', title), list);
  }

  private button(label: string, action: () => void) {
    const button = element('button', 'primary', label);
    button.type = 'button';
    button.addEventListener('click', () => { this.hide(); action(); }, { once: true });
    return button;
  }

  private show(kind: string, ...content: HTMLElement[]) {
    this.panel.dataset.kind = kind;
    this.panel.replaceChildren(...content);
    this.panel.hidden = false;
  }

  private hide() {
    this.panel.hidden = true;
  }
}
