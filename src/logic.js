// Scoring, prizes and recaps. Pure functions: everything is worked out from
// the saved answers and results, so undoing a result corrects every score.
//
// player: { id, name, answers: { [qid]: {o} | {w} | {n} }, changes, first, last }
// question: { id, group, title, type: 'choice' | 'number', writeIn, options: [{id, name, img}] }
// result: { correct: [optionId], writeins: [playerId], n, canceled }

export function scoreQuestion(q, result, players) {
  const answered = players.filter((p) => p.answers[q.id]);
  if (!result || result.canceled) return { answered: answered.length, right: [], pts: 0 };
  let right;
  if (q.type === 'number') {
    const gap = (p) => Math.abs(p.answers[q.id].n - result.n);
    const best = Math.min(...answered.map(gap));
    right = answered.filter((p) => gap(p) === best);
    return { answered: answered.length, right: right.map((p) => p.id), pts: 2 };
  }
  right = answered.filter((p) => {
    const a = p.answers[q.id];
    return a.o ? result.correct.includes(a.o) : result.writeins.includes(p.id);
  });
  const pts = right.length === 1 && answered.length >= 3 ? 3 : right.length < answered.length / 2 ? 2 : 1;
  return { answered: answered.length, right: right.map((p) => p.id), pts };
}

export function scoreAll(questions, results, players) {
  const byQ = {};
  const total = Object.fromEntries(players.map((p) => [p.id, { pts: 0, right: 0 }]));
  for (const q of questions) {
    if (!results[q.id]) continue;
    const s = (byQ[q.id] = scoreQuestion(q, results[q.id], players));
    for (const id of s.right) {
      total[id].pts += s.pts;
      total[id].right += 1;
    }
  }
  // Shared places: 1, 1, 3.
  const order = [...players].sort(
    (a, b) => total[b.id].pts - total[a.id].pts || total[b.id].right - total[a.id].right || a.name.localeCompare(b.name),
  );
  order.forEach((p, i) => {
    const prev = order[i - 1];
    const t = total[p.id];
    const tied = prev && total[prev.id].pts === t.pts && total[prev.id].right === t.right;
    t.place = tied ? total[prev.id].place : i + 1;
  });
  return { byQ, total, order: order.map((p) => p.id) };
}

const pickName = (q, a) => (a.w ? a.w : q.options.find((o) => o.id === a.o)?.name);
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;

// How often two players gave the same answer, over the questions both answered.
function agreement(questions, a, b) {
  let same = 0;
  let of = 0;
  for (const q of questions) {
    const x = a.answers[q.id];
    const y = b.answers[q.id];
    if (!x || !y || q.type === 'number' || x.w || y.w) continue;
    of += 1;
    if (x.o === y.o) same += 1;
  }
  return { same, of };
}

// Each prize gives every player a value and the sentence that proves it.
// The highest value wins, and ties share the prize.
function prizeTable(questions, results, players, scores) {
  const choice = questions.filter((q) => q.type === 'choice');
  const awards = choice.filter((q) => q.group === 'award');
  const picks = (q) => players.filter((p) => p.answers[q.id]);
  const counted = (q) => results[q.id] && !results[q.id].canceled;
  const wrong = (q, p) => counted(q) && p.answers[q.id] && !scores.byQ[q.id].right.includes(p.id);

  const perGame = (p, keep) => {
    const n = {};
    for (const q of awards) {
      const a = p.answers[q.id];
      if (a && keep(q)) n[pickName(q, a)] = (n[pickName(q, a)] || 0) + 1;
    }
    return Object.entries(n).sort((x, y) => y[1] - x[1])[0] || ['', 0];
  };
  const crowd = (p) => {
    let n = 0;
    let of = 0;
    for (const q of choice) {
      const a = p.answers[q.id];
      const all = picks(q);
      if (!a?.o || all.length < 3) continue;
      const tally = {};
      for (const x of all) if (x.answers[q.id].o) tally[x.answers[q.id].o] = (tally[x.answers[q.id].o] || 0) + 1;
      const top = Math.max(...Object.values(tally));
      if (top < 2) continue;
      of += 1;
      if (tally[a.o] === top) n += 1;
    }
    return { n, of };
  };
  const alone = (p) =>
    choice.filter((q) => {
      const a = p.answers[q.id];
      const all = picks(q);
      return a?.o && all.length >= 3 && all.filter((x) => x.answers[q.id].o === a.o).length === 1;
    }).length;

  return [
    {
      name: 'Actual Psychic',
      min: 2,
      of: (p) => {
        const n = questions.filter((q) => scores.byQ[q.id]?.pts === 3 && scores.byQ[q.id].right[0] === p.id).length;
        return [n, `Got ${n} right that nobody else saw coming.`];
      },
    },
    {
      name: 'Confidently Incorrect',
      min: 2,
      of: (p) => {
        const [game, n] = perGame(p, (q) => wrong(q, p));
        return [n, `Backed ${game} for ${plural(n, 'award')} it lost.`];
      },
    },
    {
      name: 'Still Waiting for Gordon',
      min: 1,
      shared: true,
      of: (p) => {
        const q = choice.find((x) => /half-life 3/i.test(x.title));
        const yes = q && q.options.find((o) => /^yes$/i.test(o.name));
        const fooled = yes && p.answers[q.id]?.o === yes.id && wrong(q, p);
        return [fooled ? 1 : 0, 'Looked at the last two decades and still said yes to Half-Life 3.'];
      },
    },
    {
      name: 'Lone Wolf',
      min: 2,
      of: (p) => {
        const n = alone(p);
        return [n, `Made ${n} picks that nobody else made.`];
      },
    },
    {
      name: 'Hive Mind',
      min: 3,
      of: (p) => {
        const { n, of } = crowd(p);
        return [n, `Went with the most popular pick ${n} times out of ${of}.`];
      },
    },
    {
      name: 'Stan Account',
      min: 3,
      of: (p) => {
        const [game, n] = perGame(p, () => true);
        return [n, `Voted for ${game} in ${n} different awards.`];
      },
    },
    {
      name: 'Commitment Issues',
      min: 5,
      of: (p) => [p.changes || 0, `Changed an answer ${p.changes} times.`],
    },
    {
      name: 'Speedrun, Any%',
      min: -600,
      of: (p) => {
        const n = Object.keys(p.answers).length;
        if (!p.first || n < questions.length * 0.8) return [-Infinity, ''];
        const s = Math.max(1, Math.round((p.last - p.first) / 1000));
        return [-s, `Finished the ballot in ${s < 90 ? plural(s, 'second') : plural(Math.round(s / 60), 'minute')}.`];
      },
    },
    {
      name: 'Left on Read',
      min: 3,
      of: (p) => {
        const n = questions.filter((q) => !p.answers[q.id]).length;
        return [n, `Left ${n} questions hanging.`];
      },
    },
    {
      name: 'Esports Desk Analyst',
      min: 2,
      of: (p) => {
        const es = awards.filter((q) => /esports/i.test(q.title) && counted(q));
        const n = es.filter((q) => scores.byQ[q.id].right.includes(p.id)).length;
        return [n, `Called ${n} of ${es.length} esports awards.`];
      },
    },
    {
      name: 'One Punch Short',
      min: 1,
      of: (p) => {
        const t = scores.total[p.id];
        const third = players.map((x) => scores.total[x.id]).filter((x) => x.place <= 3).sort((a, b) => a.pts - b.pts)[0];
        const gap = third ? third.pts - t.pts : 0;
        return [t.place > 3 && gap <= 2 ? 10 - gap : 0, gap ? `Missed the podium by ${plural(gap, 'point')}.` : 'Missed the podium on a tiebreak.'];
      },
    },
  ];
}

const MAX_PRIZES = 3;

export function givePrizes(questions, results, players, scores) {
  const won = Object.fromEntries(players.map((p) => [p.id, []]));
  for (const prize of prizeTable(questions, results, players, scores)) {
    const vals = players.map((p) => ({ p, v: prize.of(p) }));
    const best = Math.max(...vals.map((x) => x.v[0]));
    if (!(best >= prize.min)) continue;
    const top = vals.filter((x) => x.v[0] === best);
    // A "most" prize means nothing if over half the room ties for it.
    if (!prize.shared && players.length > 1 && top.length > players.length / 2) continue;
    for (const { p, v } of top) if (won[p.id].length < MAX_PRIZES) won[p.id].push({ name: prize.name, why: v[1] });
  }
  // Everyone leaves with something, and it's always true.
  for (const p of players) {
    if (won[p.id].length) continue;
    const t = scores.total[p.id];
    const n = Object.keys(p.answers).length;
    won[p.id].push(
      t.right > 0
        ? { name: 'Solid Contender', why: `Landed ${plural(t.right, 'clean hit')} and kept a straight face.` }
        : n > 0
          ? { name: 'Perfectly Wrong', why: `Answered ${plural(n, 'question')} without a single correct one.` }
          : { name: 'Ringside Seat', why: 'Came for the fight and threw no punches.' },
    );
  }
  return won;
}

export function recaps(questions, results, players) {
  const scores = scoreAll(questions, results, players);
  const prizes = givePrizes(questions, results, players, scores);
  return players.map((p) => {
    const t = scores.total[p.id];
    const mine = questions.filter((q) => p.answers[q.id] && results[q.id] && !results[q.id].canceled && q.type === 'choice');
    const hit = mine
      .filter((q) => scores.byQ[q.id].right.includes(p.id))
      .sort((a, b) => scores.byQ[b.id].pts - scores.byQ[a.id].pts || scores.byQ[a.id].right.length - scores.byQ[b.id].right.length)[0];
    const miss = mine
      .filter((q) => !scores.byQ[q.id].right.includes(p.id) && scores.byQ[q.id].right.length)
      .sort((a, b) => scores.byQ[b.id].right.length - scores.byQ[a.id].right.length)[0];
    const twin = players
      .filter((x) => x.id !== p.id)
      .map((x) => ({ name: x.name, ...agreement(questions, p, x) }))
      .filter((x) => x.same > 0)
      .sort((a, b) => b.same - a.same)[0];
    const card = (q) => q && { q: q.id, pick: p.answers[q.id], right: scores.byQ[q.id].right.length, of: scores.byQ[q.id].answered, pts: scores.byQ[q.id].pts };
    return {
      id: p.id,
      name: p.name,
      place: t.place,
      pts: t.pts,
      right: t.right,
      answered: Object.keys(p.answers).length,
      best: card(hit) || null,
      miss: card(miss) || null,
      twin: twin || null,
      prizes: prizes[p.id],
    };
  });
}
