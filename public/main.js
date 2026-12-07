import { html, render } from './vendor/preact.js';
import { isHost } from './ui.js';

const { App } = await import(isHost ? './host.js' : './player.js');
render(html`<${App} />`, document.getElementById('app'));
