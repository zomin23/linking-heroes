import '@fontsource/m-plus-rounded-1c/latin-500.css';
import '@fontsource/m-plus-rounded-1c/latin-800.css';
import './ui/style.css';
import { Game } from './game.ts';

const game = new Game(document.querySelector<HTMLElement>('#app')!);
if (import.meta.env.DEV) Object.assign(window, { game });
