import type { Reward } from '../core/rewards.ts';
import { pixelCanvas } from '../scene/pixels.ts';

const COLORS: Record<string, string> = {
  K: '#1c1030', W: '#ffffff', Y: '#ffd23d', O: '#f08a24', B: '#9a4a22', G: '#6ccf3c', R: '#ff4058', P: '#ff8fae', D: '#b81f44', S: '#8f8aa8', L: '#d8d6e8', C: '#22b8ff',
};

const ICONS: Record<Reward['kind'], string[]> = {
  heal: [
    '..............', '...KKKKKKKK...', '..KOOWOOOOOK..', '.KOOOOOOWOOOK.', '.KOWOOOOOOOOK.', '.KKKKKKKKKKKK.', 'KGGGGGGGGGGGGK',
    '.KYYKRRRRKYYK.', '.KBBBBBBBBBBK.', '.KBBBBBBBBBBK.', '.KKKKKKKKKKKK.', '.KOOOOOOOOOOK.', '..KKKKKKKKKK..', '..............',
  ],
  damage: [
    '..............', '......KK....C.', '.....KLK.C..C.', '....KLLK..C..C', '.KKKLLLK..C..C', 'KSSKLLLK.C.C.C', 'KSSKLLLK.C.C.C',
    'KSSKLLLK.C.C.C', 'KSSKLLLK.C.C.C', '.KKKLLLK..C..C', '....KLLK..C..C', '.....KLK.C..C.', '......KK....C.', '..............',
  ],
  health: [
    '..............', '..KKKK..KKKK..', '.KRRRRKKRRRRK.', 'KRWWRRRRRRRRDK', 'KRWPRRRRRRRRDK', 'KRPRRRRRRRRRDK', 'KRRRRRRRRRRRDK',
    '.KRRRRRRRRRDK.', '..KRRRRRRRDK..', '...KRRRRRDK...', '....KRRRDK....', '.....KRDK.....', '......KK......', '..............',
  ],
  solo: [
    '......KK......', '.....KYYK.....', '.....KYYK.....', '....KYWYYK....', 'KKKKKYWYYKKKKK', 'KYYYYWYYYYYYOK', '.KYYWYYYYYYOK.',
    '..KYYYYYYYOK..', '...KYYYYYOK...', '...KYYYYYOK...', '..KYYYYOYYOK..', '..KYYOKKOYOK..', '.KYOKK..KKOOK.', '.KKK......KKK.',
  ],
  revive: [
    '....KKKKKK....', '...KSLLLLSK...', '..KSLWLLLLSK..', '..KLSLSLSLSK..', '..KSLSLSLSLK..', '..KLSLSLSLSK..', '..KKKKKKKKKK..',
    '...KCCCCCCK...', '....KKKKKK....', '....KLSSK.....', '....KLSSK.....', '....KLSSK.....', '....KLSSK.....', '.....KKK......',
  ],
};

export function rewardIcon(kind: Reward['kind']) {
  return pixelCanvas(14, 14, pen => ICONS[kind].forEach((line, y) => [...line].forEach((key, x) => { if (COLORS[key]) pen(x, y, 1, 1, COLORS[key]); })));
}
