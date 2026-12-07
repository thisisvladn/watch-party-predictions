# TGA Fight Night 2026: spec

Last updated December 4, 2026. This is the spec for the worked example in this repo. Players need the invite link from the host page.

## What it is

A phone-first web game for friends in a Discord call during The Game Awards 2026, on Thursday, December 10. Players predict the winners, scores update as the host marks each result, and the night ends with personal recaps and a top-3 podium. It's a party game, so when fun and strictness conflict, fun wins.

## The night

| Phase | Starts when | What players can do |
|---|---|---|
| Voting | The link is posted | Vote and change answers. See who has joined and how far along they are, but not their answers. |
| Show | 7:30 PM ET on December 10, or when the host starts it | See everyone's answers, the group split and the live leaderboard. Keep voting on anything not yet announced. |
| Recap | The host starts the finale | Swipe through their own recap at their own pace. |
| Podium | The host starts it | Watch third, second and first place revealed, then browse everyone's recaps. |

A question closes when the host marks its winner. There is no overall voting lock.

## Players

- A player joins with a name and a 4-digit PIN, with no account. The same name and PIN restore their answers on any device.
- The host can see all PINs, and the join screen tells players to ask the host if they forget theirs.
- The host plays too, using the normal player link.
- Each player picks a fighter (one of twelve cartoon animals) and a team color: Team Xbox (green), Team PlayStation (blue), Team Nintendo (red) or Team PC (grey). Every fighter wears a robe in their team's color and has a signature accessory, such as the raccoon's gold chain or the shark's rubber duck. Players can change theirs any time before the finale.
- Teams compete in a "console war", ranked by average points per player so a big team has no advantage. It doesn't affect the real scores.

## Look

Fight Night with the mood of The Game Awards 2026: faceted bronze wing shapes over dark teal, cyan edges and heavy white type. The official logo, statue and console logos aren't used. Awards are "rounds", and the champion wins "by knockout".

## Voting screen

- Show one award at a time, with nominees in a grid of whole covers and their names. Pictures that aren't cover-shaped sit uncropped on a blurred copy of themselves. One tap saves the answer and highlights it. Players move on with Next round, so they always see what they picked.
- Players can go back, skip, or jump to any award. A progress count shows what's left.
- Every nominee gets a picture where one can be found: game art, a photo of the person, or a team logo. If there isn't one, show a designed card with the name, so no option looks broken.
- Nominee names always appear as text. The picture is never the only way to tell options apart.
- Images are stored with the app, sized for phones, and loaded one award ahead so voting feels instant.

## Questions

There are 30 awards and 10 starting bonus questions, all listed in `event.md`. The host can add, edit, reorder and remove bonus questions. They come in three types:
- **Multiple choice**
- **Multiple choice with a write-in:** the host decides which written answers count as correct.
- **Number:** the closest answer wins.

## Scoring

| Result | Points |
|---|---|
| Correct | 1 |
| Correct, and fewer than half of those who answered got it right | 2 |
| The only correct answer, with at least three people answering | 3 |
| Closest on a number question, including ties | 2 |
| Wrong or blank | 0 |

- Ties are broken by the number of correct answers. Players who are still tied share the place.
- If the host accepts two winners, both answers count as correct.
- A canceled question counts for nobody.
- Scores are always worked out from the saved answers and results, so undoing a result corrects everything.

## Zany prizes

These are joke awards based on how people voted. Every player gets at least one, with the real stat behind it. They tease people's picks, never the people. A prize is only given when its stat is true.

## Test mode

Test mode is a separate copy of the game with its own player link and host link, for trying everything with one other person. It can't change the real game's players, answers or results.

The test host page has everything the real one has, plus:
- **Reset:** clears all test players, answers and results, returns to the voting phase, and copies in the latest questions from the real game.
- **Jump to a phase:** go straight to voting, the show, the recap or the podium.
- **Add fake players:** fills in up to six players with random answers, so two people can still see the full podium and the 2 and 3 point scores.
- **Mark random winners:** fills in the remaining results, to reach the finale quickly.

Every test screen has a visible "Test" label. The real game has no reset button.

## Host page

It opens from a private link and works on a phone. The host can:
- Start the show, the finale and the podium
- Mark a winner, accept a tie, undo a result or cancel a question
- Edit bonus questions and fix nominee names
- See PINs and remove duplicate players

## Privacy and safety

- Joining needs the private invite link, which ends in a random code. Without it, the page shows only the join form: no names, picks or questions. A player's name and PIN don't work without the code either.
- The host can copy the link, replace it if it leaks, block new players, and remove anyone. People who already joined stay in when the link changes.
- Search engines are asked not to list the page.
- The server never sends one player's answers to another before the show starts.
- The host page doesn't show answers before then either.
- Host actions require the private link's secret key, which is checked on the server. Use a long random key.
- After 5 wrong PINs for a name, that name is locked for 15 minutes.
- Names and write-in answers are always shown as plain text.

## Tech

- One Cloudflare Worker serves the page and images. A SQLite-backed Durable Object holds each game, one for the real game and one for the test copy.
- Phones get live updates over a WebSocket and reconnect on their own. Open pages reload themselves when a new version is published. They also refresh when the player comes back to the page.
- It runs on a free Cloudflare account. Publishing an update keeps everyone's answers.

## Not included

- A Discord bot, or running inside Discord
- Automatic results: the host marks every winner
- Real prizes
- Accounts, email or password recovery

## Decisions

| Date | Decision | Why |
|---|---|---|
| Dec 4 | Web page instead of a Claude artifact | Friends would need to be signed in to Claude to save answers. |
| Dec 4 | No overall voting lock | Someone will be late, and that's fine. |
| Dec 4 | Small scores, with more for rarer correct answers | Easy to follow, and it rewards bold picks. |
| Dec 4 | Wrapped-style recap, then a shared podium | Players get their own moment without spoiling the winner. |
| Dec 4 | Test mode is a separate copy | Resetting a test can never erase real votes. |
| Dec 4 | Fight Night style with a Game Awards mood, and the Video Store grid for voting | The grid shows whole covers. The strips in the first Fight Night design cropped them. |
| Dec 4 | Fighter icons in robes | Faces are quicker to read than names, and boxers wear robes to the ring. |
| Dec 4 | Invite code in the link instead of a Cloudflare login wall | It keeps strangers out, and friends don't have to enter an email or wait for a code. |

## Running it

From the repo folder:
- `npm run dev` runs it on this computer.
- `npm test` checks the scoring. With the game running, `node tools/e2e.mjs` plays a full test night. It resets the test game.
- `node tools/make-fighters.mjs` redraws the fighter icons after you edit that file.
- `npm run deploy` puts it online. It needs a Cloudflare login and two secret keys, `HOST_KEY` and `TEST_HOST_KEY`, uploaded with `npx wrangler deploy --secrets-file <file>`.
