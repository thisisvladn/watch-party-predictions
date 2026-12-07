import { html, useState, useEffect, api, useGame, room, Fighter, resultText, answerText, s } from './ui.js';

const key = decodeURIComponent(location.hash.slice(1));

export function App() {
  const view = useGame(null, key);
  const [tab, setTab] = useState('winners');
  const [error, setError] = useState('');
  const act = async (action, body) => {
    setError('');
    try { await api(action, body, key); return true; } catch (e) { setError(e.said ? e.message : "Couldn't connect. Try again."); return false; }
  };
  if (!view) return html`<main class="center"><p>Opening the host page…</p></main>`;
  if (!view.pins) return html`<main class="center"><h1>Host link needed</h1><p>Open the full private link, including the part after the #.</p></main>`;
  const tabs = { winners: 'Winners', run: 'Run the show', questions: 'Questions', players: 'Players' };
  const View = { winners: Winners, run: Run, questions: Questions, players: Players }[tab];
  return html`${room === 'test' && html`<div class="testbar">Test game</div>`}
    <main class="list host"><h1>${tabs[tab]}</h1>${error && html`<p class="error" role="alert">${error}</p>`}<${View} view=${view} act=${act} /></main>
    <nav class="tabs four">${Object.entries(tabs).map(([k, t]) => html`<button aria-current=${tab === k} onClick=${() => { setTab(k); setError(''); scrollTo(0, 0); }}>${t}</button>`)}</nav>`;
}

// Anything hard to take back needs a second tap.
function Sure({ children, onYes, cls = '' }) {
  const [ask, setAsk] = useState(false);
  useEffect(() => { if (!ask) return; const t = setTimeout(() => setAsk(false), 4000); return () => clearTimeout(t); }, [ask]);
  return html`<button class=${ask ? 'danger' : cls} onClick=${() => { if (ask) { setAsk(false); onYes(); } else setAsk(true); }}>${ask ? 'Tap again to confirm' : children}</button>`;
}

const STEPS = [
  ['voting', 'Voting', 'Players vote. Picks stay secret.'],
  ['show', 'The show', 'Picks and scores are visible. You mark winners.'],
  ['recap', 'Recaps', 'Everyone swipes through their own night.'],
  ['podium', 'Podium', 'Third, second, then the champion.'],
];

function Run({ view, act }) {
  const now = STEPS.findIndex(([k]) => k === view.phase);
  const left = view.questions.filter((q) => !view.results[q.id]).length;
  return html`<p>${view.startAt ? `The show starts by itself at ${new Date(view.startAt).toLocaleString([], { weekday: 'long', hour: 'numeric', minute: '2-digit' })}, your time.` : `Now: ${STEPS[now][1]}.`}</p>
    ${view.phase === 'show' && left > 0 && html`<p>${s(left, 'question')} not decided yet. Anything still open when you start the recaps won't count.</p>`}
    <div class="steps">${STEPS.map(([k, t, d], i) => html`<div class=${i === now ? 'on' : ''}><span><b>${t}</b>${d}</span>${i === now ? (k === 'podium' ? html`<${Sure} onYes=${() => act('phase', { to: k })}>Replay<//>` : html`<em>Now</em>`) : html`<${Sure} cls=${i === now + 1 ? 'main' : ''} onYes=${() => act('phase', { to: k })}>${i < now ? 'Go back' : 'Start'}<//>`}</div>`)}</div>
    ${room === 'test' && html`<section><h2>Test tools</h2><div class="tools">
      <button onClick=${() => act('bots')}>Add a fake player</button>
      <button onClick=${() => act('random')}>Mark random winners</button>
      <${Sure} onYes=${() => act('reset')}>Reset the test game<//></div><p>Reset clears every test player, answer and result. The real game isn't touched.</p></section>`}`;
}

function Winners({ view, act }) {
  const [open, setOpen] = useState(null);
  if (view.phase === 'voting') return html`<p>Start the show first, from “Run the show”. Then you can mark winners here as they're announced.</p>`;
  const todo = view.questions.filter((q) => !view.results[q.id]);
  const done = view.questions.filter((q) => view.results[q.id]);
  const row = (q) => html`<li key=${q.id}><button class="qrow" aria-expanded=${open === q.id} onClick=${() => setOpen(open === q.id ? null : q.id)}><b>${q.title}</b>${view.results[q.id] ? resultText(q, view.results[q.id], view.players) : ''}</button>
    ${open === q.id && html`<${Mark} q=${q} view=${view} act=${act} done=${() => setOpen(null)} />`}</li>`;
  return html`<p>Tap an award, then its winner. Every phone updates right away.</p><ul class="qlist">${todo.map(row)}</ul>${done.length > 0 && html`<h2>Decided</h2><ul class="qlist">${done.map(row)}</ul>`}`;
}

function Mark({ q, view, act, done }) {
  const r = view.results[q.id];
  const [c, setC] = useState(r?.correct || []);
  const [w, setW] = useState(r?.writeins || []);
  const [n, setN] = useState(r?.n ?? '');
  const flip = (list, set, id) => set(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  const own = view.players.filter((p) => p.answers?.[q.id]?.w);
  const go = async (a, b) => { if (await act(a, { qid: q.id, ...b })) done(); };
  const many = c.length + w.length;
  return html`<div class="mark">
    ${q.type === 'number' ? html`<label>The real number<input type="number" inputmode="decimal" step="any" value=${n} onInput=${(e) => setN(e.target.value)} /></label>`
      : html`${q.options.map((o) => html`<button aria-pressed=${c.includes(o.id)} onClick=${() => flip(c, setC, o.id)}>${o.name}</button>`)}
        ${own.length > 0 && html`<p>Written answers. Tap any that count as correct.</p>${own.map((p) => html`<button aria-pressed=${w.includes(p.id)} onClick=${() => flip(w, setW, p.id)}>${answerText(q, p.answers[q.id])}, from ${p.name}</button>`)}`}`}
    <button class="main" disabled=${q.type === 'number' ? n === '' : !many} onClick=${() => go('result', { correct: c, writeins: w, n })}>${r ? 'Save the change' : many > 1 ? `Announce ${many} winners` : 'Announce the winner'}</button>
    <div class="pair">${r && html`<button onClick=${() => go('undo')}>Undo</button>`}<${Sure} onYes=${() => go('result', { canceled: true })}>Cancel this question<//></div></div>`;
}

function Questions({ view, act }) {
  const [edit, setEdit] = useState(null);
  const list = (g) => view.questions.filter((q) => q.group === g);
  const votes = (q) => (view.phase === 'voting' ? view.players.some((p) => p.n) : view.players.some((p) => p.answers?.[q.id]));
  const row = (q) => edit === q.id ? html`<li key=${q.id}><${Edit} q=${q} risky=${votes(q)} act=${act} done=${() => setEdit(null)} /></li>` : html`<li key=${q.id}><button class="qrow" onClick=${() => setEdit(q.id)}><b>${q.title}</b>${q.type === 'number' ? 'Number' : s(q.options.length, 'option') + (q.writeIn ? ', plus write your own' : '')}</button></li>`;
  return html`<h2>Bonus questions</h2><ul class="qlist">${list('bonus').map(row)}</ul>
    ${edit === 'new' ? html`<${Edit} q=${{ title: '', type: 'choice', group: 'bonus', options: [{ name: 'Yes' }, { name: 'No' }] }} act=${act} done=${() => setEdit(null)} />` : html`<button class="main" onClick=${() => setEdit('new')}>Add a question</button>`}
    <h2>Awards</h2><p>Tap an award to fix a name.</p><ul class="qlist">${list('award').map(row)}</ul>`;
}

function Edit({ q, risky, act, done }) {
  const [d, setD] = useState({ ...q, max: q.max ?? '', options: q.options.map((o) => ({ ...o })) });
  const bonus = q.group === 'bonus';
  const set = (x) => setD({ ...d, ...x });
  const go = async (a, b) => { if (await act(a, b)) done(); };
  return html`<div class="mark"><label>Question<input value=${d.title} maxlength="160" onInput=${(e) => set({ title: e.target.value })} /></label>
    ${bonus && html`<div class="pair"><button aria-pressed=${d.type === 'choice'} onClick=${() => set({ type: 'choice' })}>Multiple choice</button><button aria-pressed=${d.type === 'number'} onClick=${() => set({ type: 'number' })}>Number</button></div>`}
    ${d.type === 'choice' ? html`${d.options.map((o, i) => html`<label>Option ${i + 1}<input value=${o.name} maxlength="80" onInput=${(e) => { const options = [...d.options]; options[i] = { ...o, name: e.target.value }; set({ options }); }} /></label>`)}
      ${bonus && html`<button onClick=${() => set({ options: [...d.options, { name: '' }] })}>Add an option</button><button aria-pressed=${Boolean(d.writeIn)} onClick=${() => set({ writeIn: !d.writeIn })}>Let players write their own</button>`}`
      : html`<label>Highest possible number (optional)<input type="number" value=${d.max} onInput=${(e) => set({ max: e.target.value })} /></label>`}
    ${risky && bonus && html`<p>People have already voted. Removing an option or changing the type deletes the votes it affects.</p>`}
    <button class="main" onClick=${() => go('question', { question: d })}>Save</button>
    <div class="pair"><button onClick=${done}>Close</button>${bonus && q.id && html`<button onClick=${() => act('move', { qid: q.id, by: -1 })}>Move up</button><button onClick=${() => act('move', { qid: q.id, by: 1 })}>Move down</button><${Sure} onYes=${() => go('remove', { qid: q.id })}>Delete<//>`}</div></div>`;
}

function Invite({ view, act }) {
  const [said, setSaid] = useState('');
  const link = `${location.origin}${room === 'test' ? '/test' : '/'}#${view.invite}`;
  const copy = async () => { try { await navigator.clipboard.writeText(link); setSaid('Copied'); } catch { setSaid('Press and hold the link to copy it'); } };
  return html`<section><h2>Invite link</h2><p>Only people with this link can join. Share it just with your group.</p>
    <input readonly aria-label="Invite link" value=${link} onFocus=${(e) => e.target.select()} /><button class="main" onClick=${copy}>${said || 'Copy the link'}</button>
    <div class="pair"><${Sure} onYes=${() => act('invite')}>Make a new link<//><button aria-pressed=${view.closed} onClick=${() => act('door', { closed: !view.closed })}>${view.closed ? 'New players blocked' : 'Block new players'}</button></div>
    <p>A new link stops the old one from working. Either way, people who already joined stay in.</p></section>`;
}

function Players({ view, act }) {
  return html`<${Invite} view=${view} act=${act} /><h2>Players</h2><p>${s(view.players.length, 'player')} in. Give someone their PIN if they forget it.</p><ol class="board">${view.players.map((p) => html`<li key=${p.id}><div><${Fighter} icon=${p.icon} size=${44} /><span class="who"><b>${p.name}</b>PIN ${view.pins[p.id]}, ${p.n} of ${view.questions.length} called</span><${Sure} onYes=${() => act('kick', { id: p.id })}>Remove<//></div></li>`)}</ol>`;
}
