import test from 'node:test';
import assert from 'node:assert/strict';
import { scoreQuestion, scoreAll, recaps } from '../src/logic.js';

const q = { id: 'q', group: 'award', title: 'T', type: 'choice', options: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }, { id: 'c', name: 'C' }] };
const num = { id: 'n', group: 'bonus', title: 'N', type: 'number', options: [] };
const P = (...picks) => picks.map((o, i) => ({ id: 'p' + i, name: 'P' + i, answers: o ? { q: { o } } : {} }));
const win = (...correct) => ({ correct, writeins: [], canceled: false });
const pts = (players, r = win('a')) => scoreQuestion(q, r, players).pts;

test('1 point when at least half got it', () => {
  assert.equal(pts(P('a', 'a', 'b', 'b')), 1);
  assert.equal(pts(P('a', 'a', 'a')), 1);
});
test('2 points when fewer than half got it', () => assert.equal(pts(P('a', 'a', 'b', 'b', 'c')), 2));
test('3 points for the only correct answer, with three or more answering', () => {
  assert.equal(pts(P('a', 'b', 'b')), 3);
  assert.equal(pts(P('a', 'b')), 1);
  assert.equal(pts(P('a')), 1);
});
test('blank answers do not count as answering', () => assert.equal(pts(P('a', 'b', null, null)), 1));
test('a tie accepts both winners', () => assert.equal(scoreQuestion(q, win('a', 'b'), P('a', 'b', 'c')).right.length, 2));
test('a canceled question counts for nobody', () => assert.equal(scoreAll([q], { q: { ...win('a'), canceled: true } }, P('a', 'a')).total.p0.pts, 0));
test('the host decides which write-ins are right', () => {
  const ps = [{ id: 'x', name: 'X', answers: { q: { w: 'hat' } } }, { id: 'y', name: 'Y', answers: { q: { w: 'shoe' } } }];
  assert.deepEqual(scoreQuestion(q, { correct: [], writeins: ['x'] }, ps).right, ['x']);
});
test('the closest numbers get 2 points, including ties', () => {
  const ps = [3, 5, 9].map((n, i) => ({ id: 'p' + i, name: 'P' + i, answers: { n: { n } } }));
  const s = scoreQuestion(num, { n: 4, correct: [], writeins: [] }, ps);
  assert.deepEqual([s.right, s.pts], [['p0', 'p1'], 2]);
});
test('a number question nobody answered is fine', () => assert.deepEqual(scoreQuestion(num, { n: 4 }, P('a')).right, []));
test('tied players share a place', () => {
  const t = scoreAll([q], { q: win('a') }, P('a', 'a', 'b')).total;
  assert.deepEqual([t.p0.place, t.p1.place, t.p2.place], [1, 1, 3]);
});
test('everyone gets a prize, whatever the group size', () => {
  for (const ps of [P(null), P('a'), P('a', 'b'), P('a', 'a', 'a', 'a'), P('a', 'b', 'c', 'a', 'b', null)]) {
    for (const r of [{}, { q: win('a') }]) for (const x of recaps([q, num], r, ps)) assert.ok(x.prizes.length >= 1 && x.prizes.every((z) => z.why && !/undefined|NaN|Infinity/.test(z.why)));
  }
});
