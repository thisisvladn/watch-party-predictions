# Watch-party predictions

A phone-first prediction game for friends watching a live event together. Everyone calls the winners before the show, a live leaderboard updates as results come in, and the night ends with a personal recap and a podium.

This repo has two parts:
- **A build prompt**, below, that you can paste into Claude Code to build a game like this for your own event
- **A worked example:** *TGA Fight Night 2026*, built for The Game Awards 2026, where every player is a cartoon animal fighter in a robe

## What this builds

<p>
<img src="docs/0-fighters.jpg" width="49%" alt="Twelve cartoon animal fighters in robes">
</p>
<p>
<img src="docs/3-scorecard.jpg" width="32%" alt="Live scorecard and console war">
<img src="docs/4-prize.jpg" width="32%" alt="A joke prize card from a player's recap">
<img src="docs/6-podium.jpg" width="32%" alt="The champion revealed on the podium">
</p>

- **Voting:** players join from one private link with a name, a 4-digit PIN and a fighter, then tap through every question on their phone.
- **Hidden until showtime:** nobody sees anyone else's picks until the show starts, including the host.
- **Live scores:** the host marks each winner as it's announced, and every phone updates in seconds.
- **Finale:** a swipeable recap for each player, joke prizes based on real voting stats, and a top-3 podium.
- **Test mode:** a separate copy for rehearsing, with fake players and a reset button.
- **Free to run:** one Cloudflare Worker and Durable Object, with no accounts or app installs for players.

## Run the example

You need Node 20 or later and a free Cloudflare account.

```bash
npm install
cp .dev.vars.example .dev.vars   # then set two long random keys
npm run dev                      # http://localhost:8787
```

- **Players:** open `/#<invite code>`. The host page shows the code.
- **Host:** open `/host#<HOST_KEY>`. The test copy is at `/test` and `/test/host#<TEST_HOST_KEY>`.
- **Checks:** `npm test` checks scoring and prizes. `node tools/e2e.mjs` plays a full night against the running test copy.
- **Going live:** `npx wrangler login`, then `npx wrangler deploy --secrets-file <file with both keys>`.
- **Your own event:** edit `event.md`, then run `npm run questions`. To add nominee art, put images in `art/` with an `art/map.json` and rerun. Nominees without art get a clean name card. Nominee art isn't included because it belongs to its publishers.

`SPEC.md` describes exactly how the example behaves. For a link preview in chat apps, add a 1200×630 `public/preview.png`.

---

## The build prompt

Copy everything below into Claude Code, then fill in the bracketed parts.

> Build a phone-first web game for my friends to play during **[EVENT, DATE, START TIME AND TIME ZONE]**. Everyone predicts the results before the show, scores update live as results are announced, and the night ends with a Spotify Wrapped-style recap for each player and a Jackbox-style winner reveal. It's a fun watch party, not a serious competition. When fun and strictness conflict, fun wins.
>
> **Ask me questions first** until the rules, the look and the privacy needs are clear. Then show me a few art directions to choose from before building the full app.
>
> ### Who's playing
> Friends in a **[Discord / group chat]** call, each on their own phone. I post one link. Nobody installs anything or creates an account. I'm the host, and I play too. Many people will open the link in the chat app's built-in browser, so test there, and make sure the link shows a good preview card.
>
> ### The night
> 1. **Voting:** a player enters a name and a 4-digit PIN, then picks a cartoon avatar and a team. The name and PIN restore their picks on any device. I can see PINs if someone forgets theirs. Show one question at a time, using pictures wherever possible: game box art, photos, logos. A tap saves and highlights the pick, and the player taps **Next** to move on. Don't move on automatically, because it hides write-in boxes and confuses people. Players can go back, skip or jump to any question.
> 2. **The show:** starts automatically at the event's start time, or earlier if I start it. Then everyone sees all picks, how the group split and a live leaderboard. There's no overall voting lock, because someone will be late. A question closes only when I mark its result.
> 3. **The finale:** each player swipes through their own recap: score, best call, worst miss, the friend who voted most like them, and joke prizes. Then I start a shared podium that reveals third, second and first place with suspense.
>
> ### Questions
> **[Paste the categories and nominees.]** I also need bonus questions I can add, edit, reorder and remove from my phone. They come in three types: multiple choice, multiple choice with a write-in that I judge, and a number where the closest guess wins. Put short rules in the question itself, for example "(On stage or in a taped bit. If several do, the first one counts.)", so nobody argues mid-show.
>
> ### Scoring
> Keep the numbers small:
> - 1 point for a correct pick
> - 2 points if fewer than half of those who answered got it right
> - 3 points for the only correct pick, if at least three people answered
>
> The closest guess on a number question gets 2 points. Ties on the leaderboard are broken by the number of correct picks, and players still tied share the place. Work out every score from the saved answers and results, so undoing a mistake corrects everything.
>
> ### Joke prizes
> These are based on real voting stats, such as "Lone Wolf" for the most picks nobody else made and "Confidently Incorrect" for backing the same loser most often. Every player gets at least one, with the stat that earned it. Tease people's picks, never the people. Only give a prize when its stat is true, and think through small groups and ties.
>
> ### Host page
> A private link that works on a phone. From it I can:
> - Start the show, finale and podium
> - Mark results, accept a tie, judge write-ins, undo, or cancel a question
> - Edit bonus questions and fix names
> - See PINs and remove players
> - Copy or replace the invite link, and block new players
>
> ### Privacy
> - Friends only, with no logins. The player link carries a random invite code after the `#`, so it's never sent to servers or logs.
> - Without the code, the page reveals nothing: no names, picks or questions.
> - The host key also travels after the `#` and is checked on the server.
> - Before the show, the server never sends one player's picks to anyone, including the host.
> - Ask search engines not to index the page. Show names and write-ins as plain text.
> - Don't use public link shorteners, because they'd store the private codes. Shorten the app's own address instead.
>
> ### Test mode
> Make a separate copy of the game with its own links, so a reset can never touch real votes. It needs reset, jump to any phase, add fake players with random picks, and mark random winners. Show a visible "Test" label. Write a script that plays a full night against it, and run it after every change.
>
> ### Tech
> Use one Cloudflare Worker serving static files plus one SQLite-backed Durable Object per game, live and test, on the free plan. Push live updates over a hibernating WebSocket that reconnects on its own. Use plain JS with no build step. Pages must reload themselves when a new version is published: expose the version at a small endpoint and check it every minute and when the page comes back on screen, but never while someone is typing. Durable Objects don't see version metadata, so read it in the front Worker. When you need my Cloudflare login, ask with the narrowest permissions: `account:read user:read workers:write workers_scripts:write`.
>
> ### Look and feel
> Give it its own name and look that fits the event, without copying official logos or Spotify's or Jackbox's branding. It should be readable one-handed while watching TV, with sound off by default. Avatars should be original, generated art that stays sharp from a tiny leaderboard icon to a full-screen podium.
>
> ### Before you call it done
> Play the whole night on the test copy at phone size with at least six fake players: voting, the show, marking and undoing results, a latecomer, then the recaps and podium. Confirm that picks stay private before the show, even when inspecting the page. Then have me play-test on two real phones. Finally, give me the player link, the private host link, a short message for the chat, and steps for the night. The live game should start with no test players.

## Lessons from the worked example

- **Play-test on real phones early.** It caught problems no script did, like automatic moving between questions hiding the write-in box.
- **Single-page apps keep old code** until they're fully reloaded, so a fix can seem not to work. Build the auto-reload in from the start.
- **Preact sets `width` as a DOM property,** so `<img width="100%">` becomes 0. Size images with `style`.
- **Test scripts shouldn't hard-code question counts,** because the host edits the questions.
- **Check fetched nominee art by eye.** Searches return the wrong things, such as a gunpowder mill for an esports player.
- **To rename a Worker without losing data,** deploy once with a `transferred_classes` migration.

## License

MIT, for the code and the original fighter art. Event names, nominee names and any art you add belong to their owners.
