import { DurableObject } from 'cloudflare:workers';
import { QUESTIONS } from './questions.js';
import { scoreAll, recaps } from './logic.js';

const SHOW_START = Date.parse('2026-12-10T19:30:00-05:00');
const PHASES = ['voting', 'show', 'recap', 'podium'];
const BOT_NAMES = ['Glass Joe', 'Button Masher', 'Lag Switch', 'Patch Notes', 'Final Boss', 'Side Quest'];

const ANIMALS = ['fox', 'bear', 'frog', 'cat', 'owl', 'shark', 'raccoon', 'duck', 'capybara', 'panda', 'penguin', 'axolotl'];
const CORNERS = ['green', 'blue', 'red', 'pc'];
const any = (list) => list[Math.floor(Math.random() * list.length)];
const icon = (i) => ({ a: ANIMALS.includes(i?.a) ? i.a : any(ANIMALS), c: CORNERS.includes(i?.c) ? i.c : any(CORNERS) });

class Oops extends Error {}
const clean = (s, max) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
// No look-alike characters, so it can be read out loud. About a trillion combinations.
const newCode = () => [...crypto.getRandomValues(new Uint8Array(8))].map((n) => 'abcdefghjkmnpqrstuvwxyz23456789z'[n % 32]).join('');
const uid = () => crypto.randomUUID().replaceAll('-', '');

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const api = url.pathname.match(/^\/api\/(live|test)\/[a-z]+$/);
    // Open pages ask which version is live, and reload when it changes.
    if (url.pathname === '/api/build') return new Response(env.CF_VERSION?.id || '', { headers: { 'cache-control': 'no-store' } });
    if (api) return env.GAME.get(env.GAME.idFromName(api[1])).fetch(req);
    if (/^\/(test\/?)?(host\/?)?$/.test(url.pathname)) {
      const page = await env.ASSETS.fetch(new URL('/app', url));
      const html = (await page.text()).replaceAll('__ORIGIN__', url.origin).replaceAll('__BUILD__', env.CF_VERSION?.id || '');
      return new Response(html, {
        headers: { 'content-type': 'text/html;charset=utf-8', 'cache-control': 'no-cache', 'referrer-policy': 'no-referrer' },
      });
    }
    return env.ASSETS.fetch(req);
  },
};

export class Game extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.fails = new Map();
    ctx.blockConcurrencyWhile(async () => {
      this.meta = await ctx.storage.get('meta');
      this.players = [...(await ctx.storage.list({ prefix: 'p:' })).values()];
      // Makes sure the show still starts by itself if the game was moved.
      if (this.meta?.startAt && (await ctx.storage.getAlarm()) == null) await ctx.storage.setAlarm(this.meta.startAt);
    });
  }

  // The room name isn't known until the first request, so setup happens there.
  async ready(room) {
    if (this.meta?.invite) return;
    this.meta = this.fresh(room, QUESTIONS);
    await this.saveMeta();
    if (this.meta.startAt) await this.ctx.storage.setAlarm(this.meta.startAt);
  }

  fresh(room, questions) {
    return {
      room,
      phase: 'voting',
      startAt: room === 'live' && Date.now() < SHOW_START ? SHOW_START : null,
      podiumAt: null,
      questions,
      invite: this.meta?.invite || newCode(),
      closed: false,
      qver: (this.meta?.qver || 0) + 1,
      results: {},
      latest: null,
    };
  }

  saveMeta() {
    return this.ctx.storage.put('meta', this.meta);
  }

  savePlayer(p) {
    return this.ctx.storage.put('p:' + p.id, p);
  }

  async alarm() {
    if (this.meta?.phase === 'voting' && this.meta.startAt) {
      this.meta.phase = 'show';
      this.meta.startAt = null;
      await this.saveMeta();
      this.push();
    }
  }

  // Called by the test game when it resets.
  async liveQuestions() {
    await this.ready('live');
    return this.meta.questions;
  }

  isHost(key) {
    const want = this.meta.room === 'live' ? this.env.HOST_KEY : this.env.TEST_HOST_KEY;
    if (!want || typeof key !== 'string') return false;
    const a = new TextEncoder().encode(key), b = new TextEncoder().encode(want);
    // Constant-time, so response timing reveals nothing about the key.
    return a.length === b.length && crypto.subtle.timingSafeEqual(a, b);
  }

  playerBy(token) {
    return token ? this.players.find((p) => p.token === token) : undefined;
  }

  async fetch(req) {
    const [, , room, action] = new URL(req.url).pathname.split('/');
    await this.ready(room);

    if (action === 'ws') {
      if (req.headers.get('upgrade') !== 'websocket') return new Response('Expected a WebSocket', { status: 426 });
      const [client, server] = Object.values(new WebSocketPair());
      this.ctx.acceptWebSocket(server);
      server.serializeAttachment({});
      return new Response(null, { status: 101, webSocket: client });
    }

    if (req.method !== 'POST') return new Response('Not found', { status: 404 });
    try {
      const body = await req.json().catch(() => ({}));
      const out = await this.act(action, body, req);
      this.push();
      return Response.json({ ok: true, ...out });
    } catch (e) {
      if (e instanceof Oops) return Response.json({ ok: false, error: e.message }, { status: 400 });
      console.error(e);
      return Response.json({ ok: false, error: 'Something went wrong. Try again.' }, { status: 500 });
    }
  }

  async act(action, b, req) {
    if (action === 'join') return this.join(b);
    if (action === 'answer') return this.answer(b);
    if (action === 'icon') {
      const p = this.playerBy(b.token);
      if (!p) throw new Oops('Join the game first.');
      p.icon = icon(b.icon);
      await this.savePlayer(p);
      return {};
    }

    if (!this.isHost(req.headers.get('x-host-key'))) throw new Oops('This needs the host link.');
    const m = this.meta;
    const q = m.questions.find((x) => x.id === b.qid);

    switch (action) {
      case 'phase': {
        if (!PHASES.includes(b.to)) throw new Oops('Unknown step.');
        m.phase = b.to;
        m.startAt = null;
        await this.ctx.storage.deleteAlarm();
        m.podiumAt = b.to === 'podium' ? Date.now() : null;
        break;
      }
      case 'result': {
        if (!q) throw new Oops('That question is gone.');
        if (m.phase === 'voting') throw new Oops('Start the show before marking winners.');
        const r = { correct: [], writeins: [], n: null, canceled: Boolean(b.canceled) };
        if (!r.canceled) {
          if (q.type === 'number') {
            r.n = Number(b.n);
            if (b.n === '' || b.n == null || !Number.isFinite(r.n)) throw new Oops('Enter a number.');
          } else {
            r.correct = (b.correct || []).filter((o) => q.options.some((x) => x.id === o));
            r.writeins = (b.writeins || []).filter((id) => this.players.some((p) => p.id === id));
            if (!r.correct.length && !r.writeins.length) throw new Oops('Pick a winner first.');
          }
        }
        m.results[q.id] = r;
        m.latest = { q: q.id, at: Date.now() };
        break;
      }
      case 'undo':
        delete m.results[b.qid];
        if (m.latest?.q === b.qid) m.latest = null;
        break;
      case 'question':
        await this.editQuestion(b.question || {});
        break;
      case 'remove': {
        if (!q || q.group !== 'bonus') throw new Oops('Only bonus questions can be removed.');
        m.questions = m.questions.filter((x) => x !== q);
        delete m.results[q.id];
        await this.dropAnswers(q.id, () => true);
        m.qver += 1;
        break;
      }
      case 'move': {
        const i = m.questions.indexOf(q);
        const j = i + (b.by < 0 ? -1 : 1);
        if (!q || !m.questions[j] || m.questions[j].group !== q.group) break;
        [m.questions[i], m.questions[j]] = [m.questions[j], m.questions[i]];
        m.qver += 1;
        break;
      }
      case 'invite':
        m.invite = newCode();
        break;
      case 'door':
        m.closed = Boolean(b.closed);
        break;
      case 'kick': {
        this.players = this.players.filter((p) => p.id !== b.id);
        await this.ctx.storage.delete('p:' + b.id);
        break;
      }
      case 'reset':
      case 'bots':
      case 'random':
        if (m.room !== 'test') throw new Oops('Only the test game can do that.');
        await this.testTool(action);
        break;
      default:
        throw new Oops('Unknown action.');
    }
    await this.saveMeta();
    return {};
  }

  async join(b) {
    if (clean(b.code, 40).toLowerCase() !== this.meta.invite) throw new Oops("That invite isn't valid. Ask the host for the current link.");
    const name = clean(b.name, 16);
    const pin = String(b.pin ?? '');
    if (!name) throw new Oops('Enter your name.');
    if (!/^\d{4}$/.test(pin)) throw new Oops('Your PIN needs to be 4 digits.');
    const key = name.toLowerCase();
    const f = this.fails.get(key);
    if (f && f.n >= 5 && Date.now() - f.at < 900000) throw new Oops('Too many tries. Wait 15 minutes, or ask the host for your PIN.');
    let p = this.players.find((x) => x.name.toLowerCase() === key);
    if (p) {
      if (p.pin !== pin) {
        this.fails.set(key, { n: (f && Date.now() - f.at < 900000 ? f.n : 0) + 1, at: Date.now() });
        throw new Oops(`${p.name} already joined with a different PIN. If that's you, ask the host for your PIN.`);
      }
      this.fails.delete(key);
    } else {
      if (this.meta.closed) throw new Oops('The host has closed this game to new players.');
      if (this.players.length >= 60) throw new Oops('This game is full.');
      p = { id: uid().slice(0, 10), token: uid(), name, pin, icon: icon(b.icon), answers: {}, changes: 0, first: null, last: null };
      this.players.push(p);
      await this.savePlayer(p);
    }
    return { token: p.token };
  }

  async answer(b) {
    const p = this.playerBy(b.token);
    if (!p) throw new Oops('Join the game first.');
    const m = this.meta;
    const q = m.questions.find((x) => x.id === b.qid);
    if (!q) throw new Oops('That question is gone.');
    if (m.results[q.id] || PHASES.indexOf(m.phase) > 1) throw new Oops('This one is already decided.');
    const a = b.a || {};
    let next;
    if (q.type === 'number') {
      const n = Number(a.n);
      if (a.n === '' || a.n == null || !Number.isFinite(n) || n < 0 || n > (q.max ?? 9999)) throw new Oops('Enter a number that fits the question.');
      next = { n };
    } else if (a.o) {
      if (!q.options.some((o) => o.id === a.o)) throw new Oops('That option is gone.');
      next = { o: a.o };
    } else {
      const w = clean(a.w, 60);
      if (!q.writeIn || !w) throw new Oops('Write an answer first.');
      next = { w };
    }
    const old = p.answers[q.id];
    if (old && JSON.stringify(old) !== JSON.stringify(next)) p.changes += 1;
    p.answers[q.id] = next;
    p.first ??= Date.now();
    if (!old) p.last = Date.now();
    await this.savePlayer(p);
    return {};
  }

  async dropAnswers(qid, when) {
    for (const p of this.players) {
      if (p.answers[qid] && when(p.answers[qid])) {
        delete p.answers[qid];
        await this.savePlayer(p);
      }
    }
  }

  async editQuestion(d) {
    const m = this.meta;
    const title = clean(d.title, 160);
    if (!title) throw new Oops('The question needs a title.');
    const old = m.questions.find((x) => x.id === d.id);
    if (old?.group === 'award') {
      // Awards keep their shape. Only names can be corrected.
      old.title = title;
      for (const o of old.options) o.name = clean(d.options?.find((x) => x.id === o.id)?.name, 80) || o.name;
      m.qver += 1;
      return;
    }
    const type = d.type === 'number' ? 'number' : 'choice';
    const options = type === 'number' ? [] : (d.options || [])
      .map((o) => ({ ...(old?.options.find((x) => x.id === o.id) || { id: uid().slice(0, 6) }), name: clean(o.name, 80) }))
      .filter((o) => o.name)
      .slice(0, 10);
    if (type === 'choice' && options.length < 2) throw new Oops('Add at least two options.');
    const q = { id: old?.id || uid().slice(0, 8), group: 'bonus', title, type, writeIn: type === 'choice' && Boolean(d.writeIn), options };
    if (type === 'number' && d.max !== '' && d.max != null && Number.isFinite(Number(d.max))) q.max = Number(d.max);
    if (old) {
      m.questions[m.questions.indexOf(old)] = q;
      if (old.type !== q.type) delete m.results[q.id];
      await this.dropAnswers(q.id, (a) =>
        type === 'number' ? a.n == null || a.n > (q.max ?? 9999) : a.o ? !options.some((o) => o.id === a.o) : !(a.w && q.writeIn));
    } else {
      m.questions.push(q);
    }
    m.qver += 1;
  }

  async testTool(action) {
    const m = this.meta;
    if (action === 'reset') {
      await this.ctx.storage.delete(this.players.map((p) => 'p:' + p.id).slice(0, 128));
      this.players = [];
      const live = this.env.GAME.get(this.env.GAME.idFromName('live'));
      this.meta = this.fresh('test', await live.liveQuestions());
      return;
    }
    const rand = (n) => Math.floor(Math.random() * n);
    if (action === 'bots') {
      const name = BOT_NAMES.find((n) => !this.players.some((p) => p.name === n));
      if (!name) throw new Oops('All six fake players are already in.');
      const p = { id: uid().slice(0, 10), token: uid(), name, pin: '0000', icon: icon(), answers: {}, changes: rand(9), first: Date.now() - 60000 - rand(400000), last: Date.now() };
      for (const q of m.questions) {
        if (m.results[q.id] || Math.random() < 0.06) continue;
        // Lean toward the first few options, so some picks are popular and some are rare.
        p.answers[q.id] = q.type === 'number' ? { n: rand((q.max ?? 10) + 1) } : { o: q.options[Math.floor(Math.random() ** 1.6 * q.options.length)].id };
      }
      this.players.push(p);
      await this.savePlayer(p);
      return;
    }
    if (m.phase === 'voting') m.phase = 'show';
    for (const q of m.questions) {
      if (m.results[q.id]) continue;
      m.results[q.id] = { correct: q.type === 'number' ? [] : [q.options[rand(q.options.length)].id], writeins: [], n: q.type === 'number' ? rand((q.max ?? 10) + 1) : null, canceled: false };
    }
  }

  // ---- Live updates ----

  webSocketMessage(ws, text) {
    let msg;
    try {
      msg = JSON.parse(text);
    } catch {
      return;
    }
    if (msg.hi) ws.serializeAttachment({ hi: true, token: String(msg.token || ''), host: this.isHost(msg.host), qver: 0 });
    this.send(ws, this.shared());
  }

  webSocketClose(ws) {
    try {
      ws.close();
    } catch {
      // Already closed.
    }
  }

  push() {
    if (this.timer) return;
    this.timer = setTimeout(() => {
      this.timer = null;
      const shared = this.shared();
      for (const ws of this.ctx.getWebSockets()) this.send(ws, shared);
    }, 150);
  }

  // The part of the view that is the same for everyone.
  shared() {
    const m = this.meta;
    const open = m.phase !== 'voting';
    const v = {
      room: m.room,
      phase: m.phase,
      startAt: m.startAt,
      podiumAt: m.podiumAt,
      qver: m.qver,
      results: open ? m.results : {},
      latest: open ? m.latest : null,
      // Other people's answers only leave the server once the show has started.
      players: this.players.map((p) => ({ id: p.id, name: p.name, icon: p.icon, n: Object.keys(p.answers).length, ...(open && { answers: p.answers }) })),
    };
    if (open) {
      v.scores = scoreAll(m.questions, m.results, this.players);
      if (m.latest) {
        const before = { ...m.results };
        delete before[m.latest.q];
        const prev = scoreAll(m.questions, before, this.players).total;
        v.was = Object.fromEntries(this.players.map((p) => [p.id, prev[p.id].place]));
      }
    }
    if (m.phase === 'recap' || m.phase === 'podium') v.recaps = recaps(m.questions, m.results, this.players);
    return v;
  }

  send(ws, shared) {
    const at = ws.deserializeAttachment() || {};
    if (!at.hi) return;
    const me = this.playerBy(at.token);
    if (!me && !at.host) {
      // Strangers learn nothing: no names, no picks, no questions.
      try {
        ws.send(JSON.stringify({ locked: true, now: Date.now() }));
      } catch {
        // Already gone.
      }
      return;
    }
    const view = { ...shared, now: Date.now(), me: me ? { id: me.id, name: me.name, answers: me.answers } : null };
    if (at.host) Object.assign(view, { invite: this.meta.invite, closed: this.meta.closed });
    if (at.host) view.pins = Object.fromEntries(this.players.map((p) => [p.id, p.pin]));
    if (at.qver !== shared.qver) view.questions = this.meta.questions;
    try {
      ws.send(JSON.stringify(view));
      if (at.qver !== shared.qver) ws.serializeAttachment({ ...at, qver: shared.qver });
    } catch {
      // The phone went away. It will reconnect.
    }
  }
}
