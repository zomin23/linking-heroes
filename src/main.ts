import '@fontsource/m-plus-rounded-1c/latin-500.css';
import '@fontsource/m-plus-rounded-1c/latin-800.css';
import './ui/style.css';
import { Game } from './game.ts';
import { loadModels } from './scene/models.ts';

const root = document.querySelector<HTMLElement>('#app')!;
root.innerHTML = '<p class="loading">Loading…</p>';
try {
  const models = await loadModels();
  root.replaceChildren();
  const game = new Game(root, models);
  if (import.meta.env.DEV) Object.assign(window, { game });
} catch (error) {
  root.innerHTML = '<p class="loading">The game couldn\'t load. Check your connection and reload the page.</p>';
  throw error;
}
