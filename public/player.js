import { html, useState, useEffect, useRef, api, useGame, store, room, Wing, Pic, Fighter, ANIMALS, CORNERS, preloadFighters, answerText, resultText, s } from './ui.js';

export function App() {
  const [token, setToken] = useState(store.get('token'));
  const view = useGame(token);
  const enter = (t) => { store.set('token', t); setToken(t); };
  return html`${room === 'test' && html`<div class="testbar">Test game</div>`}
    ${!view ? html`<main class="center"><p>Getting the ring ready…</p></main>`
      : !view.me ? html`<${Join} onJoin=${enter} />`
      : html`<${Game} view=${view} token=${token} />`}`;
}

function FighterPicker({ icon, onPick }) {
  useEffect(preloadFighters, []);
  return html`<fieldset class="fighters"><legend>Pick your fighter</legend>
      ${ANIMALS.map((a) => html`<button type="button" aria-pressed=${icon.a === a} aria-label=${a} onClick=${() => onPick({ ...icon, a })}><${Fighter} icon=${{ a, c: icon.c }} size="100%" /></button>`)}
    </fieldset>
    <fieldset class="corners"><legend>Pick a color</legend>
      ${Object.entries(CORNERS).map(([c, x]) => html`<button type="button" aria-pressed=${icon.c === c} style=${{ background: x.bg, borderColor: icon.c === c ? x.trim : 'transparent' }} onClick=${() => onPick({ ...icon, c })}>${x.name}</button>`)}
    </fieldset>`;
}

function Join({ onJoin }) {
  const [name, setName] = useState('');
  const [pin, setPin] = useState('');
  const linkCode = decodeURIComponent(location.hash.slice(1));
  const [code, setCode] = useState(linkCode);
  const [icon, setIcon] = useState(() => ({ a: ANIMALS[Math.floor(Math.random() * ANIMALS.length)], c: Object.keys(CORNERS)[Math.floor(Math.random() * 4)] }));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const go = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try { onJoin((await api('join', { name, pin, icon, code })).token); } catch (x) { setError(x.said ? x.message : "Couldn't connect. Check your signal and try again."); }
    setBusy(false);
  };
  return html`<main class="join"><${Wing} />
    <header><h1>TGA Fight<br />Night 2026</h1><p>Guess the winners of The Game Awards before December 10th at 4:30pm PST</p></header>
    <form onSubmit=${go}>
      <div class="save"><h2>SAVE PROGRESS</h2><p>Name and PIN let you save and return to your form. Ask the host if you forget yours</p></div>
      <div class="pair">
        <label>Name<input value=${name} onInput=${(e) => setName(e.target.value)} maxlength="16" autocomplete="nickname" required /></label>
        <label>4-digit PIN<input value=${pin} onInput=${(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))} inputmode="numeric" autocomplete="off" required /></label>
      </div>
      ${!linkCode && html`<label>Invite code<input value=${code} onInput=${(e) => setCode(e.target.value)} autocomplete="off" autocapitalize="none" required /></label><p class="hint">It's the last part of the link the host shared.</p>`}
      <${FighterPicker} icon=${icon} onPick=${setIcon} />
      ${error && html`<p class="error" role="alert">${error}</p>`}
      <button class="main" disabled=${busy}>${busy ? 'Entering…' : 'Enter the ring'}</button>
      <p class="hint">A private game made by fans. Not affiliated with The Game Awards.</p>
    </form></main>`;
}

function Game({ view, token }) {
  const [tab, setTab] = useState('vote');
  const [mine, setMine] = useState({});
  const [note, setNote] = useState('');
  const queue = useRef(Promise.resolve());
  const me = view.me;
  const answers = { ...me.answers, ...mine };

  // Votes show instantly, then save in order. A dropped connection keeps trying.
  const vote = (qid, a) => {
    setMine((m) => ({ ...m, [qid]: a }));
    queue.current = queue.current.then(async () => {
      for (let i = 0; i < 30; i++) {
        try {
          await api('answer', { token, qid, a });
          setNote('');
          break;
        } catch (e) {
          if (e.said) { setNote(e.message); break; }
          setNote("You're offline. Your vote will save when you're back.");
          await new Promise((r) => setTimeout(r, 2000));
        }
      }
      me.answers[qid] = a;
      setMine((m) => { if (m[qid] !== a) return m; const n = { ...m }; setTimeout(() => setMine((x) => { if (x[qid] !== a) return x; const y = { ...x }; delete y[qid]; return y; }), 800); return n; });
    });
  };

  if (view.phase === 'podium') return html`<${Podium} view=${view} />`;
  if (view.phase === 'recap') return html`<${Recap} view=${view} r=${view.recaps.find((r) => r.id === me.id)} end=${html`<p class="wait">The podium starts when the host rings the bell.</p>`} />`;
  return html`<${Toast} view=${view} />
    ${note && html`<p class="note" role="status">${note}</p>`}
    ${tab === 'vote' ? html`<${Vote} view=${view} answers=${answers} vote=${vote} />` : html`<${Scores} view=${view} token=${token} />`}
    <nav class="tabs"><button aria-current=${tab === 'vote'} onClick=${() => setTab('vote')}>Vote</button>
      <button aria-current=${tab === 'scores'} onClick=${() => setTab('scores')}>${view.phase === 'voting' ? "Who's in" : 'Scores'}</button></nav>`;
}

function Toast({ view }) {
  const [shown, setShown] = useState(null);
  const l = view.latest;
  useEffect(() => {
    if (!l || Date.now() + view.skew - l.at > 12000) return;
    setShown(l);
    const t = setTimeout(() => setShown(null), 7000);
    return () => clearTimeout(t);
  }, [l?.at]);
  const q = shown && view.questions.find((x) => x.id === shown.q);
  const r = shown && view.results[shown.q];
  if (!q || !r) return null;
  const score = view.scores.byQ[q.id];
  const won = score.right.includes(view.me.id);
  return html`<button class=${'toast' + (won ? ' won' : '')} onClick=${() => setShown(null)} role="status">
    <span>${q.title}</span><b>${resultText(q, r, view.players)}</b>
    <span>${r.canceled ? 'Nobody scores on this one.' : won ? `You called it. +${score.pts}` : view.me.answers[q.id] ? 'You missed this one.' : "You didn't vote on this one."}</span></button>`;
}

function Vote({ view, answers, vote }) {
  const qs = view.questions;
  const open = (q) => !view.results[q.id];
  const [i, setI] = useState(() => { const n = qs.findIndex((q) => open(q) && !answers[q.id]); return n < 0 ? -1 : n; });
  useEffect(() => { scrollTo(0, 0); for (const o of qs[i + 1]?.options || []) if (o.img) new Image().src = o.img; }, [i]);
  const done = qs.filter((q) => answers[q.id]).length;

  if (i < 0 || !qs[i]) {
    const left = qs.filter((q) => open(q) && !answers[q.id]).length;
    return html`<main class="list"><h1>${left ? 'Your card' : 'Card complete'}</h1>
      <p>${left ? `${s(left, 'round')} still to call.` : 'Every round is called. You can change a pick until its winner is announced.'}</p>
      <ul>${qs.map((q, n) => { const o = q.options.find((x) => x.id === answers[q.id]?.o);
        return html`<li><button onClick=${() => setI(n)} class=${answers[q.id] ? '' : 'todo'}>${o?.img ? html`<${Pic} o=${o} />` : html`<span class="num">${n + 1}</span>`}
          <span><b>${q.title}</b>${answerText(q, answers[q.id]) || (open(q) ? 'Not called yet' : 'Missed it')}</span></button></li>`; })}</ul></main>`;
  }

  const q = qs[i];
  const r = view.results[q.id];
  const a = answers[q.id];
  // A tap saves the answer. Players move on with Next round, so they can always see what they picked.
  const pick = (ans) => vote(q.id, ans);
  const art = q.options.some((o) => o.img);
  return html`<main class="vote"><${Wing} />
    <header><div class="row"><span class="round">Round ${i + 1} of ${qs.length}</span><button class="link" onClick=${() => setI(-1)}>${done} called</button></div>
      <h1 class=${q.title.length > 60 ? 'long' : q.title.length > 24 ? 'mid' : ''}>${q.title}</h1></header>
    ${r && html`<p class="closed">${r.canceled ? 'This one was canceled.' : html`Winner: <b>${resultText(q, r, view.players)}</b>`}</p>`}
    ${q.type === 'number' ? html`<${NumberPick} key=${q.id} q=${q} a=${a} off=${r} onPick=${pick} />`
      : html`<div class=${art ? 'grid' : 'stack'} key=${q.id}>
        ${q.options.map((o) => html`<button class="opt" key=${o.id} disabled=${r} aria-pressed=${a?.o === o.id} data-won=${r?.correct.includes(o.id)} onClick=${() => pick({ o: o.id })}>
          ${art && html`<${Pic} o=${o} />`}${art && a?.o === o.id && html`<span class="tag">My pick</span>`}<span class="name">${o.name}</span></button>`)}
        ${q.writeIn && html`<${WriteIn} a=${a} off=${r} onPick=${pick} />`}</div>`}
    <footer><button onClick=${() => setI(Math.max(0, i - 1))} disabled=${i === 0}>Back</button><button class="main" onClick=${() => setI(i + 1 < qs.length ? i + 1 : -1)}>${a || r ? 'Next round' : 'Skip for now'}</button></footer>
  </main>`;
}

function NumberPick({ q, a, off, onPick }) {
  const [n, setN] = useState(a?.n ?? '');
  const max = q.max ?? 9999;
  if (q.max && q.max <= 12) return html`<div class="numbers">${Array.from({ length: q.max + 1 }, (_, k) => html`<button disabled=${off} aria-pressed=${a?.n === k} onClick=${() => onPick({ n: k })}>${k}</button>`)}</div>`;
  return html`<form class="write" onSubmit=${(e) => { e.preventDefault(); if (n !== '') onPick({ n: Number(n) }); }}>
    <label>Your guess<input type="number" inputmode="decimal" step="any" min="0" max=${max} value=${n} disabled=${off} onInput=${(e) => setN(e.target.value)} /></label><button class="main" disabled=${off || n === ''}>Lock in my guess</button></form>`;
}

function WriteIn({ a, off, onPick }) {
  const [w, setW] = useState(a?.w || '');
  return html`<form class="write" onSubmit=${(e) => { e.preventDefault(); if (w.trim()) onPick({ w: w.trim() }); }}>
    <label>Or write your own<input value=${w} maxlength="60" disabled=${off} onInput=${(e) => setW(e.target.value)} /></label>
    <button class=${a?.w && a.w === w.trim() ? '' : 'main'} disabled=${off || !w.trim()}>${a?.w && a.w === w.trim() ? 'My pick' : 'Use this'}</button></form>`;
}

function Board({ view, onTap }) {
  const t = view.scores.total;
  return html`<ol class="board">${view.scores.order.map((id) => { const p = view.players.find((x) => x.id === id); const up = view.was ? view.was[id] - t[id].place : 0;
    const row = html`<span class="place">${t[id].place}</span><${Fighter} icon=${p.icon} size=${44} /><span class="who"><b>${p.name}</b>${up > 0 ? html`<i class="up">up ${up}</i>` : up < 0 ? html`<i>down ${-up}</i>` : ''}</span><span class="pts">${t[id].pts}</span>`;
    return html`<li key=${id} class=${id === view.me?.id ? 'me' : ''}>${onTap ? html`<button onClick=${() => onTap(id)}>${row}</button>` : html`<div>${row}</div>`}</li>`; })}</ol>`;
}

function ConsoleWar({ view }) {
  const rows = Object.entries(CORNERS).map(([c, x]) => { const ps = view.players.filter((p) => p.icon?.c === c); return { ...x, c, n: ps.length, avg: ps.length ? ps.reduce((a, p) => a + view.scores.total[p.id].pts, 0) / ps.length : 0 }; }).filter((x) => x.n).sort((a, b) => b.avg - a.avg);
  if (rows.length < 2) return null;
  return html`<section class="war"><h2>Console war</h2><p>Average points per fighter on each team</p>
    ${rows.map((x) => html`<div class="bar"><span>${x.name}</span><span class="track"><i style=${{ width: `${rows[0].avg ? Math.max(3, (x.avg / rows[0].avg) * 100) : 3}%`, background: x.robe }}></i></span><b>${x.avg.toFixed(1)}</b></div>`)}</section>`;
}

function Rounds({ view }) {
  const qs = view.questions.filter((q) => view.results[q.id]).concat(view.questions.filter((q) => !view.results[q.id]));
  return html`<section class="rounds"><h2>Who picked what</h2>${qs.map((q) => {
    const r = view.results[q.id];
    const groups = {};
    for (const p of view.players) { const a = p.answers?.[q.id]; if (a) (groups[answerText(q, a)] ||= []).push(p); }
    const right = new Set(view.scores.byQ[q.id]?.right);
    const list = Object.entries(groups).sort((a, b) => b[1].length - a[1].length);
    return html`<details key=${q.id}><summary><span><b>${q.title}</b>${r ? resultText(q, r, view.players) : 'Not announced yet'}</span></summary>
      ${list.length ? list.map(([name, ps]) => html`<div class=${'split' + (ps.some((p) => right.has(p.id)) ? ' won' : '')}><span>${name}</span><span class="faces">${ps.map((p) => html`<span><${Fighter} icon=${p.icon} size=${32} />${p.name}</span>`)}</span></div>`) : html`<p>Nobody voted on this one.</p>`}</details>`; })}</section>`;
}

function Scores({ view, token }) {
  const [edit, setEdit] = useState(false);
  const me = view.players.find((p) => p.id === view.me.id);
  const look = html`<section><button onClick=${() => setEdit(!edit)}>${edit ? 'Done' : 'Change my fighter'}</button>${edit && html`<div class="picker"><${FighterPicker} icon=${me.icon} onPick=${(icon) => api('icon', { token, icon }).catch(() => {})} /></div>`}</section>`;
  if (view.phase === 'voting') return html`<main class="list"><h1>Who's in</h1><p>Picks stay secret until the show starts.</p>
    <ol class="board">${view.players.map((p) => html`<li key=${p.id} class=${p.id === me.id ? 'me' : ''}><div><${Fighter} icon=${p.icon} size=${44} /><span class="who"><b>${p.name}</b></span><span class="prog">${p.n} of ${view.questions.length}</span></div></li>`)}</ol>${look}</main>`;
  return html`<main class="list"><h1>Scorecard</h1><p>${s(Object.keys(view.results).length, 'round')} decided out of ${view.questions.length}.</p>
    <${Board} view=${view} /><${ConsoleWar} view=${view} /><${Rounds} view=${view} />${look}</main>`;
}

// ---- The finale ----

// Sized so the longest word always fits on one line.
const Big = ({ children }) => {
  const text = [children].flat().join('');
  return html`<h1 style=${{ fontSize: `min(50px, ${Math.floor(122 / Math.max(...text.split(/[\s-]+/).map((w) => w.length)))}vw)` }}>${text}</h1>`;
};

function Recap({ view, r, end }) {
  const [i, setI] = useState(0);
  const x0 = useRef(null);
  const p = view.players.find((x) => x.id === r.id);
  const q = (c) => view.questions.find((x) => x.id === c.q);
  const opt = (c) => q(c).options.find((o) => o.id === c.pick.o);
  const art = (c) => opt(c)?.img && html`<${Pic} o=${opt(c)} />`;
  const cards = [
    { k: 'dark', b: html`<${Fighter} icon=${p.icon} size=${190} /><${Big}>${r.name}<//><p>${r.answered} rounds called. Let's go to the replay.</p>` },
    { k: 'bronze', b: html`<p>You landed</p><h1 class="huge">${r.right}</h1><p>${r.right === 1 ? 'correct call' : 'correct calls'}, worth ${s(r.pts, 'point')}.</p>` },
    r.best && { k: 'dark', b: html`${art(r.best)}<p>Your best punch</p><${Big}>${answerText(q(r.best), r.best.pick)}<//><p>${q(r.best).title}. ${r.best.right === 1 ? (r.best.of > 1 ? `The only one of ${r.best.of} to call it.` : 'Nobody else even tried.') : `${r.best.right} of ${r.best.of} called it.`}</p>` },
    r.miss && { k: 'rust', b: html`${art(r.miss)}<p>The one you walked into</p><${Big}>${answerText(q(r.miss), r.miss.pick)}<//><p>${q(r.miss).title} went to ${resultText(q(r.miss), view.results[r.miss.q], view.players)}. ${r.miss.right} of ${r.miss.of} saw it coming.</p>` },
    r.twin && { k: 'cyan', b: html`<${Fighter} icon=${view.players.find((x) => x.name === r.twin.name)?.icon} size=${150} /><p>Same brain, different robe</p><${Big}>${r.twin.name}<//><p>You matched on ${r.twin.same} of ${r.twin.of} rounds.</p>` },
    ...r.prizes.map((z) => ({ k: 'bronze', b: html`<p>You've been awarded</p><${Big}>${z.name}<//><p>${z.why}</p>` })),
    { k: 'dark', b: html`<div class="summary"><${Fighter} icon=${p.icon} size=${110} /><${Big}>${r.name}<//><p class="slab">${s(r.pts, 'point')}</p><p>${s(r.right, 'correct call')}</p><ul>${r.prizes.map((z) => html`<li>${z.name}</li>`)}</ul><small>TGA Fight Night 2026</small></div>${end}` },
  ].filter(Boolean);
  const go = (n) => setI(Math.min(cards.length - 1, Math.max(0, n)));
  return html`<main class=${'recap ' + cards[i].k} onTouchStart=${(e) => { x0.current = e.touches[0].clientX; }} onTouchEnd=${(e) => { const d = e.changedTouches[0].clientX - x0.current; if (Math.abs(d) > 45) go(i + (d < 0 ? 1 : -1)); }}>
    <div class="ticks" aria-hidden="true">${cards.map((_, k) => html`<i class=${k <= i ? 'on' : ''}></i>`)}</div>
    <div class="card" key=${i}>${cards[i].b}</div>
    <footer><button onClick=${() => go(i - 1)} disabled=${i === 0}>Back</button>${i < cards.length - 1 && html`<button class="main" onClick=${() => go(i + 1)}>Next</button>`}</footer></main>`;
}

const TITLES = { 1: 'Winner by knockout', 2: 'Second place', 3: 'Third place' };

function Podium({ view }) {
  const [, tick] = useState(0);
  const [after, setAfter] = useState(false);
  const [who, setWho] = useState(null);
  const groups = [3, 2, 1].map((n) => ({ n, ps: view.recaps.filter((r) => r.place === n) })).filter((g) => g.ps.length);
  // Everyone's phone runs the same clock from the moment the host starts it.
  const steps = [{ at: 0, intro: true }];
  let at = 4;
  for (const g of groups) { if (g.n === 1) { steps.push({ at, drum: true }); at += 4; } steps.push({ at, g }); at += 6; }
  const now = (Date.now() + view.skew - view.podiumAt) / 1000;
  const step = steps.filter((x) => x.at <= now).pop() || steps[0];
  useEffect(() => { const t = setInterval(() => tick((x) => x + 1), 250); return () => clearInterval(t); }, []);

  if (who) return html`<${Recap} view=${view} r=${view.recaps.find((r) => r.id === who)} end=${html`<button class="main" onClick=${() => setWho(null)}>Back to the scores</button>`} />`;
  if (after) return html`<main class="list final"><h1>Final card</h1><p>Tap anyone to see their recap.</p><${Board} view=${{ ...view, was: null }} onTap=${setWho} /><${ConsoleWar} view=${view} /><${Rounds} view=${view} /><button onClick=${() => setAfter(false)}>Back to the champion</button></main>`;
  if (step.intro) return html`<main class="podium"><div class="card" key="i"><p>The judges have the scorecards.</p><h1>Three names. One belt.</h1></div></main>`;
  if (step.drum) return html`<main class="podium"><div class="card" key="d"><p>And your champion is…</p><h1 class="dots">. . .</h1></div></main>`;
  const { n, ps } = step.g;
  const words = ps.flatMap((r) => r.name.split(' '));
  const size = Math.max(...words.map((w) => w.length));
  return html`<main class=${'podium p' + n}><${Wing} />${n === 1 && html`<div class="confetti" aria-hidden="true">${Array.from({ length: 26 }, (_, k) => html`<i style=${{ left: `${(k * 37) % 100}%`, animationDelay: `${(k % 9) * 0.28}s`, background: ['#F0A04B', '#2BD4F0', '#fff', '#C4662A'][k % 4] }}></i>`)}</div>`}
    <div class="card" key=${n}><div class="faces big">${ps.map((r) => html`<${Fighter} icon=${view.players.find((p) => p.id === r.id).icon} size=${ps.length > 2 ? 90 : ps.length > 1 ? 140 : 190} />`)}</div>
      <p>${TITLES[n]}</p>${ps.map((r) => html`<h1 style=${{ fontSize: `min(${ps.length > 1 ? 56 : words.length > 1 ? 76 : 116}px, ${Math.floor(128 / Math.max(size, 3))}vw)` }}>${r.name}</h1>`)}
      <p class="slab">${s(ps[0].pts, 'point')}</p><p class="why">${ps[0].prizes[0].name}: ${ps[0].prizes[0].why}</p></div>
    ${n === 1 && html`<footer><button class="main" onClick=${() => setAfter(true)}>See everyone's scores</button></footer>`}</main>`;
}
