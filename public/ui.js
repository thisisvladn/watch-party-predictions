import { html, useState, useEffect, useRef } from './vendor/preact.js';
export { html, useState, useEffect, useRef };
export { Fighter, ANIMALS, CORNERS, preloadFighters } from './fighters.js';

const path = location.pathname;
export const room = path.startsWith('/test') ? 'test' : 'live';
export const isHost = /host\/?$/.test(path);

export async function api(action, body, hostKey) {
  const res = await fetch(`/api/${room}/${action}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(hostKey && { 'x-host-key': hostKey }) },
    body: JSON.stringify(body || {}),
  });
  const out = await res.json();
  if (!out.ok) throw Object.assign(new Error(out.error), { said: true });
  return out;
}

// Keeps a live copy of the game, and reconnects after the phone sleeps or drops off wifi.
// Open pages reload themselves when a new version is published, at most once a minute.
const BUILD = document.querySelector('meta[name=build]')?.content;
const reloaded = () => {
  try { if (Date.now() - Number(sessionStorage.getItem('reloaded') || 0) < 60000) return true; sessionStorage.setItem('reloaded', Date.now()); } catch { return true; }
  return false;
};
const checkBuild = async () => {
  // Never interrupt someone typing.
  if (!BUILD || document.visibilityState !== 'visible' || document.activeElement?.matches('input, textarea')) return;
  try {
    const live = await (await fetch('/api/build', { cache: 'no-store' })).text();
    if (live && live !== BUILD && !reloaded()) location.reload();
  } catch {
    // Offline. Try again later.
  }
};
setInterval(checkBuild, 60000);
document.addEventListener('visibilitychange', checkBuild);

export function useGame(token, host) {
  const [view, setView] = useState(null);
  const questions = useRef([]);
  useEffect(() => {
    let ws, timer, check, done = false, tries = 0, heard = 0;
    const open = () => {
      clearTimeout(timer);
      if (done) return;
      ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/${room}/ws`);
      const mine = ws;
      mine.onopen = () => mine.send(JSON.stringify({ hi: 1, token, host }));
      mine.onmessage = (e) => {
        if (mine !== ws) return;
        const v = JSON.parse(e.data);
        heard = Date.now();
        tries = 0;
        if (v.locked) return setView(v);
        if (v.questions) questions.current = v.questions;
        v.questions = questions.current;
        v.skew = v.now - Date.now();
        if (v.questions.length) setView(v);
      };
      mine.onclose = () => { if (!done && mine === ws) timer = setTimeout(open, Math.min(6000, 400 * 2 ** tries++)); };
    };
    const wake = () => {
      if (document.visibilityState !== 'visible') return;
      if (ws.readyState > 1) return open();
      if (ws.readyState === 1) ws.send('{}');
      const asked = Date.now();
      clearTimeout(check);
      check = setTimeout(() => { if (heard < asked && !done) { const old = ws; open(); old.close(); } }, 2500);
    };
    open();
    document.addEventListener('visibilitychange', wake);
    addEventListener('online', wake);
    return () => { done = true; clearTimeout(timer); clearTimeout(check); ws.close(); document.removeEventListener('visibilitychange', wake); removeEventListener('online', wake); };
  }, [token, host]);
  return view;
}

export const store = {
  get(k) { try { return localStorage.getItem(`calledit:${room}:${k}`); } catch { return null; } },
  set(k, v) { try { v == null ? localStorage.removeItem(`calledit:${room}:${k}`) : localStorage.setItem(`calledit:${room}:${k}`, v); } catch { /* Private window */ } },
};

export const Wing = () => html`<svg class="wing" viewBox="0 0 390 184" preserveAspectRatio="xMaxYMin slice" aria-hidden="true">
  <polygon points="390,0 390,50 -10,-14 -10,-40" fill="#F0A04B" /><polygon points="390,26 390,50 -10,-14" fill="#C4662A" />
  <polygon points="390,56 390,100 44,20 22,-4" fill="#DC8438" /><polygon points="390,80 390,100 44,20" fill="#A34E1D" />
  <polygon points="390,106 390,144 98,62 78,38" fill="#C4662A" /><polygon points="390,128 390,144 98,62" fill="#7E3A16" />
  <polygon points="390,150 390,182 160,104 142,82" fill="#A34E1D" /><polygon points="390,172 390,182 160,104" fill="#2BD4F0" /></svg>`;

export const Pic = ({ o }) => o.img
  ? html`<span class="pic">${o.fit && html`<img class="blur" src=${o.img} alt="" />`}<img class=${o.fit ? 'whole' : ''} src=${o.img} alt="" /></span>`
  : html`<span class="pic blank"><b>${o.name}</b></span>`;

export const answerText = (q, a) => !a ? '' : a.w ? `“${a.w}”` : a.n != null ? String(a.n) : q.options.find((o) => o.id === a.o)?.name || '';
export const resultText = (q, r, players) => {
  if (!r) return '';
  if (r.canceled) return 'Canceled';
  if (q.type === 'number') return String(r.n);
  const own = r.writeins.map((id) => players.find((p) => p.id === id)?.answers?.[q.id]?.w).filter(Boolean);
  return [...r.correct.map((id) => q.options.find((o) => o.id === id)?.name), ...own].filter(Boolean).join(' and ');
};
export const s = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
