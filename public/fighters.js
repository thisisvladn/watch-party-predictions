// The player icons: twelve animals, all in robes, in four team colors.
// The pictures are drawn by tools/make-fighters.mjs.
import { html } from './vendor/preact.js';

export const ANIMALS = ['fox', 'bear', 'frog', 'cat', 'owl', 'shark', 'raccoon', 'duck', 'capybara', 'panda', 'penguin', 'axolotl'];
export const CORNERS = {
  green: { name: 'Team Xbox', robe: '#2FA84F', trim: '#D5F7DC', bg: '#0F4A25' },
  blue: { name: 'Team PlayStation', robe: '#2F6BE0', trim: '#DCE8FF', bg: '#112E6B' },
  red: { name: 'Team Nintendo', robe: '#DE3B3B', trim: '#FFE0DC', bg: '#651616' },
  pc: { name: 'Team PC', robe: '#8D959E', trim: '#F0F3F5', bg: '#3B4148' },
};

const src = (a, c) => `/fighters/${a}-${c}.svg`;

// Loads every team color ahead of time, so switching teams in the picker doesn't flash.
export const preloadFighters = () => ANIMALS.forEach((a) => Object.keys(CORNERS).forEach((c) => { new Image().src = src(a, c); }));

export function Fighter({ icon, size = 40, label = '' }) {
  const a = ANIMALS.includes(icon?.a) ? icon.a : 'fox';
  const c = CORNERS[icon?.c] ? icon.c : 'green';
  return html`<img class="fighter" src=${src(a, c)} style=${{ width: size }} alt=${label} draggable=${false} />`;
}
