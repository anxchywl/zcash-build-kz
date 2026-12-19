# Zatoll demo video

Package `ui-5-video` (Nurs). This file is the starting kit: style rules, the build path, a first voiceover draft, the visual plan and the final checklist. Add the shot list with real timings and the posted link below as you go.

Target: landscape 1920 x 1080, 30 fps, at most 3:00 including the end card, English voice. The judges watch it a week later and cannot ask anything, so the video has to carry the whole idea on its own.

Hard rules from the event and `SPEC.md`: every transaction on screen is real; fixture data never appears; no keys, seeds, `.env`, operator token, emails or phone numbers on screen; AI help is disclosed.

---

## 1. Style

One line: restraint is the style. Most frames hold one idea, one headline and one or two pieces of evidence.

### Palette
The app's own tokens from `.orchestra/DESIGN.md`, and nothing else on the overlays.

| Job | Value |
|---|---|
| dark ground for cards and the caption band | `#151514` |
| light ground, text on dark | `#fbfaf8`, `#ecebe8` |
| the one accent: the call and its timeline | `#8f5200` on light, `#f0b25a` on dark |
| served, confirmed | `#1f6b45`, `#7fc4a3` |
| hidden from the public, refused | `#a3271f`, `#f08a80` |
| frame around a recording | thin solid warm grey, 5 px, square corners (`#8A817B` on dark) |

- One ground per scene. Accents are points, never fills (at most about 10 percent of a frame).
- Each accent has one job and keeps it in every scene: amber is the call, green is served, red is hidden or refused.
- No gradients other than a soft vignette. No neon, glow, glass or duotone filters.

### Type
- Fraunces for the few headlines and the end card line, Inter for captions and labels (it matches the product), the product's monospace only for addresses, txids and code.
- Load fonts from local files in the video project, never from the web at render time. Heavy Inter headlines look machine made; use Fraunces for them.
- Headlines: sentence case, 2 to 6 words, end with a period. Sizes at 1080p: headline 96 px (72 for long lines), big number 200 to 260 px, label 44 px, source line 30 px, never smaller.
- Safe area: text clear of 96 px at the top, 120 px at the bottom, 120 px at each side.

### Frames
- The real app is the picture. Nothing is mocked up; only words, the pointer and a framed phone are added on top.
- A recording that shares the frame sits inside a thin framed rectangle; one recording alone may fill the frame.
- Default layout: text on the left third, the picture on the right two thirds. Comparisons use a split frame: two 960 px halves with a thin divider (beat 2: terminal left, dashboard right).
- Caption band: the picture at 1920 x 990, a 90 px band under it for the caption.
- The phone joins as a framed phone at the right while the desktop frame steps aside and shrinks.
- One recurring object carries the film: **the call timeline** `402 issued, seen 3.8 s, served 6.1 s`, a thin line with three marks. It draws itself in beat 2, returns under the phone in beat 3, links the explorer row to the same call in beat 4 and sits under the code in beat 6.
- Leave real empty space. Elements that each float alone in their own box look like a template.

### Motion
- Something meaningful changes every 2 to 4 seconds; hold on purpose after the key lines.
- Allowed: line draws, frames sliding about 60 px and settling, a slow push in on a recording, match cuts, hard cuts at the two or three most important lines.
- Easing smooth and slightly slow, no bounce, no overshoot.
- Captions appear as whole phrases, never word by word.
- Never: random zooms, shake, glitch, flashes, particles, light leaks, spinning, 3D flips, typewriter text, emoji pops, swooshes.
- Move the cursor slowly; never jerk it.

### Sound
The voice is the soundtrack. No stock whooshes, risers or music; silence is the transition. At most a faint room tone.

### Pacing
145 to 150 words a minute with deliberate silences; short lines, and let the app talk in the gaps. A viewer with sound off must get the idea in the first 3 seconds.

### What reads as AI made, remove on sight
Gradients, rounded cards with shadows around every element, generic icons, emoji, sparkles, centred text in every scene, uppercase sentences, labels like `Key takeaway` or `Explained`, one element per quadrant, more than two text typefaces, warning triangles.

---

## 2. Build path: Remotion in Claude Code

Recommended over Claude Design for this video: Claude Design exports footage blank unless every clip is baked into JPEG frames, and a demo made of recordings fights that the whole time. Remotion renders a real MP4 locally and keeps every word in one file, so retiming to the voice is a text edit. Check the Remotion licence for a team of three before you start.

Record the app in **real time**. Do not fake the page clock to get perfect frames: "seen after 4 s" is a real chain event, and a frozen clock would show a time that never happened. Cut dead seconds in the edit and say so with the recording time on screen.

Keep the video project **outside this repo** (for example `~/zatoll-video/build/`), so renders and recordings never land in git.

```
build/
  package.json  remotion.config.ts  tsconfig.json
  public/capture/   recordings, mp4, 30 fps
  public/fonts/     local woff2 files
  src/index.ts  src/Root.tsx   composition Demo, 1920 x 1080, 30 fps
  src/theme.ts  every colour, size, margin and font; no hex values inside scenes
  src/copy.ts   every word on screen with its film second
  src/Demo.tsx  the beats as <Sequence>s
```

`remotion.config.ts`:

```ts
Config.setVideoImageFormat('jpeg');
Config.setJpegQuality(95);
Config.setOverwriteOutput(true);
Config.setEntryPoint('src/index.ts');
```

Captions live in `copy.ts` as `{ from: 0.55, to: 3.05, text: '...' }`, one per spoken line.

Kick-off prompt for a Claude Code session in the video folder:

```text
Build this video in Remotion. Read docs/video.md from the Zatoll repo (this kit), voiceover.txt, the visual plan in section 4 of the kit, .orchestra/DESIGN.md, and the recordings in public/capture/ first. Landscape 1920 x 1080, 30 fps, at most 180 s. The recordings are the picture and are never redrawn; play them with <OffthreadVideo muted>. The call timeline is the recurring object. Every word lives in src/copy.ts, every colour and size in src/theme.ts. Set up build/, implement every beat with labelled placeholders for missing clips, then render a still of each beat and a draft MP4 and show me the stills.
```

Code rules: colours and sizes only from `theme.ts`; motion only with `interpolate` and `spring` with `overshootClamping: true`, driven by `useCurrentFrame()`; no CSS animations and no `setTimeout`; a missing file renders a labelled placeholder; any temporary audio on its own `<Audio>` track.

Commands, from `build/`:

```bash
npx remotion studio
```

```bash
npx remotion still Demo out/check_0048.png --frame=1440
```

```bash
npx remotion render Demo out/test.mp4 --codec=h264 --crf=26 --scale=0.5 --image-format=jpeg --jpeg-quality=80
```

```bash
npx remotion render Demo out/zatoll_demo.mp4 --codec=h264 --crf=15 --image-format=jpeg --jpeg-quality=96
```

The still's frame number is seconds times 30. The first render is a fast half-size test, the second the final.

---

## 3. Words

### Rules for every spoken and on-screen word
- Talk to one person, "you". Open on something concrete. Mix short sentences with longer spoken ones.
- No em or en dashes, ellipses, symbols between words, scare quotes or exclamation marks. Headlines end with a period.
- Banned: unlock, seamless, game changer, revolutionary, cutting edge, robust, landscape, delve, leverage, empower, here's the thing, here's why, what you need to know, let's dive in, in a world where, it turns out, the answer?, imagine a world, in this video we'll, fascinating, incredible, journey, quietly, crucial, moreover, ultimately.
- No contrast habit: no "not X, but Y", "X, not Y", "It's not X. It's Y.", "no X, no Y, just Z". Say what the thing is, once.
- No talk about the video itself, no slogan closers, no three short sentences in a row, no triads of adjectives, no question answered by the next sentence.
- One name per thing: the agent, the server, the dashboard, the call, the receipt.
- Define every term once with an everyday picture: viewing key, mempool, shielded, testnet.
- Captions are not a transcript: one phrase per beat, lifted from the voice.
- Numbers: digits on screen (`0.001 TAZ`, `3.8 s`); words in the text a synthetic voice reads ("one thousandth of a TAZ"). Every number on screen matches a real run in `docs/evidence.md`. Bracketed numbers below are placeholders.
- Say the honest limit out loud, early enough that the film does not end on it.

### Seven checks before recording
1. Does the first sentence make a stranger stay for the second?
2. Is the claim stated before the halfway point?
3. Is the strongest objection said out loud?
4. Would a friend believe a person wrote this?
5. Any dash, ellipsis, banned phrase or symbol?
6. Is every number in `docs/evidence.md`?
7. Does the ending answer the opening, or turn the question on the viewer?

### voiceover.txt, first draft
About 415 words: about 2:50 at 145 to 150 words a minute with short silences. If the recording runs past 2:55, cut a sentence from beat 2 or 5; never speed up the voice.

**0:00 to 0:20, the problem.**
An AI agent can call almost any API, until the API wants money. It cannot fill in a sign-up form or hold a card. And on a public chain, anyone can read every purchase it makes. Zatoll lets it pay for each call in shielded Zcash.

**0:20 to 1:10, the agent pays.**
On the left is an agent in a terminal, on the right the dashboard of the service it calls. The agent asks for a summary. The server answers with 402, Payment Required, and says what to pay: one thousandth of a TAZ, to a fresh shielded address made for this call. The agent pays with a real testnet transaction. The server holds only a viewing key, and it sees the payment in the mempool, before any block. In this run that took [four] seconds. The row goes from requested to seen to served, and the summary prints. One payment buys one answer, and asking again for the same call returns the same answer at no extra cost.

**1:10 to 1:45, a person pays.**
A person can pay the same way. This is the try page on a phone. Paste the same text, and the page shows a QR code with the address and the price. Scan it with Zingo, a Zcash wallet, on testnet, and send. The status turns to seen, then the summary appears. Its receipt has a link you can share, because it leaves out the address, the memo and the transaction id.

**1:45 to 2:15, what the chain shows.**
Here is that payment as everyone else sees it. On a testnet explorer the transaction is there, with its fee and the time it was mined. The sender, the receiver and the amount are encrypted. On a public chain the same call would show which wallet paid which service, and how much. For an agent that buys data all day, that list is its plan of work.

**2:15 to 2:45, self-funding.**
Each call also costs money, because the summary comes from a model bought through Overpay. Everything so far ran on testnet, where TAZ has no value. So we made one real sale on mainnet: the same page, a real wallet, about three thousandths of a ZEC. After ten confirmations, topup sends exactly what that call earned to Overpay, and the credits arrive. Recorded at the time in the corner. The service paid for its own model with money a customer paid it.

**2:45 to 3:00, one line.**
To charge for a route, wrap its handler in one line. A request without payment gets the 402 and its price. A paid one gets the answer. Which of your routes would you charge for?

Before recording: "seen in the mempool" must be what the recorded run did. If the run fell back to one confirmation (about 50 s), say "after one block" and the real time. Beat 5 must not imply the model cost is paid from testnet earnings.

---

## 4. Visual plan

Record the browser at a 1280 x 720 viewport with device scale 1.5, or a screen region of exactly 1920 x 1080 at 2x; the terminal at 20 pt or larger so it reads in a 960 px half. Run a production build with `CHAIN_SOURCE=zecd` (`npm run build && npm start` in `web/`), so no dev badge appears. Open every page once before the take so nothing loads on camera. Ids: `B` recordings, `A` stills built in Remotion, `P` placeholders.

| Time | On screen | On-screen text | Asset | Capture |
|---|---|---|---|---|
| 0:00 to 0:20 | landing page full frame, slow push in; at 0:12 it shrinks right and a headline appears on the left third | `AI agents cannot sign up.` then `Every public payment is readable.` | B01 landing | screen recording 1920 x 1080, real time, light theme |
| 0:20 to 1:10 | split frame: terminal left running `npm run agent`, `/dashboard` right. The 402 body highlighted, the amount line in amber. The timeline draws under both halves as the row goes requested, seen, served. Hold 2 s on the summary | `402 Payment Required`, `0.001 TAZ`, timeline with real seconds, `testnet, recorded [date time]` | B02 terminal, B03 dashboard, one take | one full-screen recording with two windows, cropped in Remotion; real time, dead waits cut with a visible cut |
| 1:10 to 1:45 | framed phone right with `/try` at 375 px: paste, QR, seen, summary, receipt. A second framed phone left shows Zingo scanning and sending. The timeline returns under the phone | `Pay as a person.`, `seen [n] s`, `Receipt: no address, no memo, no txid` | B04 /try, B05 Zingo | B04 browser device mode 375 x 812 at scale 3, or the phone's screen recording; B05 the second phone's screen recording, testnet only |
| 1:45 to 2:15 | explorer page for the same txid, framed, slow push to the empty sender and amount; then a two-column table on the dark ground: visible vs hidden | `Fee and time, nothing else.`; rows `fee, block time` visible, `sender, receiver, amount, memo` hidden in red | B06 explorer, A01 table | B06 screen recording or 2x screenshot of the real page; A01 built from text, labelled as a summary of B06 |
| 2:15 to 2:45 | `/dashboard` earned, AI cost and margin (labelled testnet, nominal); terminal running `npm run topup` with the mainnet txid; the credited balance clip with its recording time | `Margin per call.`, mainnet txid in monospace, `recorded [date time]`, italic `Testnet TAZ has no value.` | B07 dashboard, B08 topup, B09 balance | screen recordings 1920 x 1080; B09 shows a clock or carries the real time from the file |
| 2:45 to 3:00 | the one line of code set large on the dark ground, then the x402 JSON body it returns, the timeline under both; end card 3 s with the project name, the repo and the disclosure | `export const POST = withPaywall(handler, { route: "summarize", priceZat: 100_000, schema: SummarizeRequestSchema, description: "One summary" })`; `Voice: AI generated. Built with AI help, see README.` | A02 code, A03 x402 body, A04 end card | copied from the real files, never retyped |

Every row with a txid shows a real one from `docs/evidence.md`. If a fixture label is visible in a take, the take is wrong. Timeline numbers are the ones the recording shows.

---

## 5. Voice, captions and export

### Voice
- **Synthetic:** Google AI Studio, Generate speech, Gemini Flash TTS, voice Enzo, style line `Calm, curious documentary narrator talking to one viewer. Unhurried, warm, intimate, with clear pauses between sentences. Not dramatic, not salesy.` One part per beat, numbers written in words, the same voice and style line for every part. Save as `voice_parts/part1.wav` and on.
- **Human:** one beat per take in a quiet room.
- Either way the README and the end card say who or what made the voice.

Join and level the parts (1.2 s of silence between parts, 48 kHz mono, -16 LUFS):

```bash
ffmpeg -f lavfi -t 1.2 -i anullsrc=r=48000:cl=mono -y voice_parts/gap.wav
```

```bash
for f in voice_parts/part*.wav; do echo "file '$PWD/$f'"; echo "file '$PWD/voice_parts/gap.wav'"; done > voice_parts/list.txt
```

```bash
ffmpeg -f concat -safe 0 -i voice_parts/list.txt -af "silenceremove=start_periods=1:start_threshold=-50dB,loudnorm=I=-16:TP=-1.5:LRA=11" -ar 48000 -ac 1 -y build/public/voice_raw.wav
```

Find each line's start and end from the silences, then put those seconds into `copy.ts` as caption times:

```bash
ffmpeg -i build/public/voice_raw.wav -af silencedetect=n=-42dB:d=0.25 -f null - 2>&1 | grep -oE "silence_(start|end): [0-9.]+"
```

### Captions
Burned in, because judges may watch muted. English, Inter 42 to 44 px in the band under the picture, one line at a time, up exactly while its line is spoken, never over the panel in use. Also export an `.srt` from `copy.ts`.

### Recordings and export
- macOS `.mov` recordings are often not seekable. Convert each once to constant 30 fps mp4 and rename it by id:

```bash
ffmpeg -i "input.mov" -vf fps=30 -c:v libx264 -crf 16 -pix_fmt yuv420p -movflags +faststart B02_agent.mp4
```

- Final render: H.264, CRF 15 to 16, 30 fps, 1920 x 1080, voice at -16 LUFS.

---

## 6. Pitfalls already met
- Remotion copies `public/` into a temp bundle on every render, and crashed renders leave it behind; a day of stills once filled 35 GB. Keep `public/` small and clear old `remotion-*` folders from the system temp directory.
- `OffthreadVideo` started at a half frame flips and stutters: start offsets in whole frames, `Math.round(seconds * 30)`.
- Pages caught mid-load ruin a take: open each page once before recording.
- A dev server's corner badge is not part of the app: record a production build.
- Our rate limiter refuses repeated agent runs: reset it (restart the server) between takes, never film a 429 by accident.
- Never show a feature the app does not have, and never press a button whose effect breaks the take.
- Speech timing tools miss words or glue a first word onto a pause: fix those times by hand from the silences.
- Never ask the narrator to speak faster; cut sentences instead.

---

## 7. Final cut checklist
- [ ] Length under 3:00 including the end card (`ffprobe -show_entries format=duration out/zatoll_demo.mp4`).
- [ ] The idea is clear in the first 3 seconds with sound off.
- [ ] Every txid on screen is real, readable for at least 2 s, and listed with its explorer link in `docs/evidence.md`.
- [ ] The testnet agent payment, the Zingo payment and the mainnet top-up each appear with their real txid.
- [ ] The voice says testnet earnings have no value; the credited balance clip carries its recording time.
- [ ] No fixture data anywhere: no fixture label, no synthetic rows.
- [ ] Nothing secret on screen: no `.env`, viewing key, seed, spending key, operator token, API key, email, phone number, notification banner, bookmark bar or terminal history. Scrub every frame of the terminal takes.
- [ ] The dashboard address bar shows no token in a query string.
- [ ] Captions legible on a phone held sideways: Inter 42 px or larger, inside the safe area.
- [ ] Every on-screen number matches the recording it sits on (seen and served seconds, price, margin).
- [ ] No dashes, ellipses, exclamation marks or banned words in captions or voice; the seven checks pass.
- [ ] Only DESIGN.md colours; no gradients, glow, emoji or icon circles in the overlays.
- [ ] AI help disclosed on the end card and in the README.
- [ ] Watched full screen, at phone size muted, and with the voice.

---

## Shot list and timings

This is the version to record. Where it differs from sections 1 to 7, this list wins; the changes are listed under "What changed from the kit". `SPEC.md`, Demo script, sets the beats.

- Recording: Sunday Dec 20, 18:00, after the freeze, on the frozen commit. `CHAIN_SOURCE=zecd` and `OVERPAY_SOURCE=live` only. Fixture data never appears.
- Words in square brackets are slots. Fill them from the take that is in the cut, never before it.
- App timestamps are whole seconds, so every time on screen reads like `seen 4 s`, with no tenths.
- A take is real time. A cut inside a wait is a visible cut, and the elapsed seconds on screen stay the real ones.
- Say "shielded notes" for what the wallets hold. Do not say Zatoll is the first 402 payment on Zcash.

### Beat 1, the problem (0:00 to 0:20)

**S1, 0:00 to 0:10**
- Screen: landing page `/` full frame, light theme, "Live, testnet" in the header. Slow push in. Text: `AI agents cannot sign up.`
- Voice: "An AI agent can call almost any API, until the API wants money. It cannot fill in a sign-up form or hold a card."
- Prepares: Nurs, clip B01, 25 s of the landing with the pointer out of frame.
- Fallback: a 2x still of the same live page. Nothing here depends on the chain.

**S2, 0:10 to 0:20**
- Screen: the landing shrinks to the right two thirds. Text on the left: `Every public payment is readable.`
- Voice: "And on a public chain, anyone can read every purchase it makes. Zatoll lets it pay for each call in shielded Zcash."
- Prepares: Nurs, same clip as S1.
- Fallback: same as S1.

### Beat 2, the agent pays (0:20 to 1:10)

One continuous take, terminal left and `/dashboard` right, "Live, testnet" in frame. Command, from `web/`: `npm run agent -- --text "$(cat demo/input.txt)"`.

**S3, 0:20 to 0:28**
- Screen: both windows at rest, then the command runs and prints the spendable note count. Text: `testnet, recorded [date time]`, kept until 1:10.
- Voice: "On the left is an agent in a terminal, on the right the dashboard of the service it calls."
- Prepares: Nurs, clips B02 and B03. Askar, the agent wallet with 12 spendable notes.
- Fallback: the backup take (checklist, part 1).

**S4, 0:28 to 0:42**
- Screen: the `challenge:` line with the price and the address; the dashboard row shows Requested. The price line is marked in amber. Text: `402 Payment Required`, `0.001 TAZ`.
- Voice: "The agent asks for a summary. The server answers with 402, Payment Required, and says what to pay: one thousandth of a TAZ, to a fresh shielded address made for this call."
- Prepares: same take.
- Fallback: the backup take. If the Requested row lasts less than one dashboard refresh (3 s), hold the frame where the terminal shows the challenge and do not claim the row was seen.

**S5, 0:42 to 0:56**
- Screen: `paid: txid ...` in the terminal, readable for at least 2 s; the row turns to Seen; the timeline draws under both halves with the dashboard's seconds.
- Voice: "The agent pays with a real testnet transaction. The server holds only a viewing key, and it sees the payment in the mempool, before any block. In this run that took [N] seconds."
- Voice if the team chose the 1-confirmation fallback at Sunday 12:00: "The agent pays with a real testnet transaction. The server holds only a viewing key, and it sees the payment once it is in a block. In this run that was block [N]."
- Prepares: same take. Nurs fills `[N]` from the terminal line `seen after N s`, which counts from the payment. The dashboard counts from the 402, so its number is larger; keep both as they are.
- Fallback: the backup take, with its own number and its own date.

**S6, 0:56 to 1:10**
- Screen: the `output:` line with the summary, held 2 s; the row turns to Served.
- Voice: "The row goes from requested to seen to served, and the summary prints. One payment buys one answer, and asking again for the same call returns the same answer at no extra cost."
- Prepares: same take. Max, Overpay credit and the live key on the recording machine.
- Fallback: if Overpay answers 502, the call stays paid, but this take is over. Use the backup take.

### Beat 3, a person pays (1:10 to 1:45)

**S7, 1:10 to 1:24**
- Screen: framed `/try` at 375 px on the right, "Live, testnet" visible. Clear the example, paste the text of `web/demo/input.txt`, press "Get a summary"; the QR and the price appear. Text: `Pay as a person.`
- Voice: "A person can pay the same way. This is the try page at phone size. Paste the same text, and the page shows a QR code with the address and the price."
- Prepares: Nurs, clip B04, browser device mode 375 x 812 at scale 3.
- Fallback: the backup take.

**S8, 1:24 to 1:35**
- Screen: second framed phone on the left, Zingo on testnet scans the QR and sends. On the right the status turns to Seen and the timeline shows `seen [N] s`.
- Voice: "Scan it with Zingo, a Zcash wallet, on testnet, and send. The status turns to seen, then the summary appears."
- Prepares: Nurs, clip B05, the phone's own screen recording, started at the same moment as B04. Zingo holds confirmed shielded TAZ.
- Fallback: if Zingo does not scan, copy the payment link into Zingo and say "Open the link in Zingo" in place of "Scan it with Zingo". If no human wallet can pay on the day, use the backup take of this beat; never pay from the agent wallet and call it a person.

**S9, 1:35 to 1:45**
- Screen: the summary, then the receipt page: "Paid and served", amount, timeline. Text: `A receipt you can share.`
- Voice: "Its receipt has a link you can share, because it leaves out the address, the memo and the transaction id."
- Prepares: Nurs, end of clip B04.
- Fallback: open the receipt of the backup take's call.

### Beat 4, what the chain shows (1:45 to 2:15)

**S10, 1:45 to 1:59**
- Screen: testnet explorer page of the txid from S5, framed, slow push to the fee and the missing sender and amount. Text: `Fee, actions and time. Nothing about who or how much.`
- Voice: "Here is the agent's payment as everyone else sees it. A testnet explorer shows the fee, the number of actions and the time. The sender, the receiver and the amount are encrypted."
- Prepares: Nurs, clip B06, taken once the transaction is mined. The agent's payment is used because its txid was readable in S5; `/try` shows no txid.
- Fallback: explorer down: a second testnet explorer, else a 2x screenshot of the real page taken earlier, with its date on screen.

**S11, 1:59 to 2:02**
- Screen: `docs/audit-decrypt.txt` full frame, the row with the same txid marked in amber: txid, callId, amount, memo match. Text: `Our own payments only.`
- Voice: "Our viewing key finds its call."
- Prepares: Askar, the file from `npm run audit:payments -- --decrypt`, run again after the takes so it lists this txid. Nurs, clip B10.
- Fallback: if the take's txid is not in the file, show a row that is and say "Our viewing key finds each call." No file: cut S11 and give its 3 s to S12.

**S12, 2:02 to 2:15**
- Screen: the receipt's table "What Zcash hides and what still leaks", slow scroll through the seven rows. Text: `What still leaks.`
- Voice: "The receipt also says what still leaks. The server sees the agent's IP address and timing, and the model provider reads the text."
- Prepares: Nurs, clip B11, the receipt of the S5 call at desktop width.
- Fallback: a 2x still of the same page.

### Beat 5, the one real sale (2:15 to 2:45)

A clip recorded by Askar by Sunday 15:00, not live at 18:00. Text through the whole beat: `mainnet, recorded [date time]`.

**S13, 2:15 to 2:29**
- Screen: `/try` with "Live, mainnet" in the header, the QR, the status turning to Seen, the summary. Text: `One real sale.`
- Voice: "All of that was testnet money, which is not real. So we made one real sale, on mainnet. A teammate paid for one call from their own wallet, [about three thousandths of a ZEC]."
- Prepares: Askar, clip B12 and the gateway in mainnet mode. Max, the payment from their own shielded wallet.
- Fallback: none by simulation. No sale by 15:00: cut S13 to S15, see "If the sale did not happen".

**S14, 2:29 to 2:38**
- Screen: terminal, `npm run topup -- --from-calls [callId]` (the plan), then the same line with `--send` and the printed mainnet txid, readable for at least 2 s. A visible cut and the clock show the wait for 10 confirmations. Text: the txid in monospace.
- Voice: "After ten confirmations, topup sent what that call earned, minus the network fee, to Overpay, which sells us the model."
- Prepares: Askar, clip B08.
- Fallback: if the clip is unreadable, the mainnet explorer page of the top-up txid, dated.

**S15, 2:38 to 2:45**
- Screen: the Overpay balance before and after, with the time of each. Text: `credited [date time]`.
- Voice: "The credits arrived. One paid call paid for its own AI."
- Prepares: Askar, clip B09, cropped so no account name, email or key is visible.
- Fallback: the Overpay balance on our own `/dashboard` with its time. If the credits did not arrive, show the sent top-up only and replace the line with "The transfer is on chain."

### Beat 6, one line (2:45 to 2:59)

**S16, 2:45 to 2:50**
- Screen: the code, large, on the dark ground, copied from the frozen route file: `export const POST = withPaywall(handler, { route: "summarize", priceZat: 100_000, schema: SummarizeRequestSchema, description: "One summary" })`
- Voice: "To charge for a route, wrap its handler in this line."
- Prepares: Nurs, still A02. Max confirms it matches the frozen `web/src/app/api/summarize/route.ts`.
- Fallback: none needed, it is a still.

**S17, 2:50 to 2:56**
- Screen: the real 402 body from `POST /api/summarize` on testnet: `x402Version`, `scheme`, `maxAmountRequired`, `payTo`.
- Voice: "Unpaid requests get the 402 and a price. Paid ones get the answer."
- Prepares: Nurs, still A03, saved from a live response during the session.
- Fallback: the body saved during the backup take.

**S18, 2:56 to 2:59**
- Screen: end card: `Zatoll`, the repository address, `Built with AI help, see README.` and, if the voice is synthetic, `Voice: AI generated.`
- Voice: "Which route would you charge for?"
- Prepares: Nurs, still A04. Max confirms the repository is public.
- Fallback: none needed, it is a still.

### Timing check

| Beat | Range | Shots, seconds | Sum |
|---|---|---|---|
| 1 | 0:00 to 0:20 | 10 + 10 | 20 |
| 2 | 0:20 to 1:10 | 8 + 14 + 14 + 14 | 50 |
| 3 | 1:10 to 1:45 | 14 + 11 + 10 | 35 |
| 4 | 1:45 to 2:15 | 14 + 3 + 13 | 30 |
| 5 | 2:15 to 2:45 | 14 + 9 + 7 | 30 |
| 6 | 2:45 to 2:59 | 5 + 6 + 3 | 14 |
| Total | | | 179 s, 2:59 |

The end card is inside the total. One second stays free because an export can round up.

Voice length at 147 words a minute, counted from the lines above (391 words):

| Beat | Words | Spoken | Slot |
|---|---|---|---|
| 1 | 46 | 19 s | 20 s |
| 2 | 117 | 48 s | 50 s |
| 3 | 72 | 29 s | 35 s |
| 4 | 61 | 25 s | 30 s |
| 5 | 65 | 27 s | 30 s |
| 6 | 30 | 12 s | 14 s |

The rest of each slot is for pauses and the 1.2 s gap between parts. If a spoken part runs over its slot, cut a sentence; never speed up the voice.

### If the sale did not happen
Beat 5 becomes 2:15 to 2:28, `/dashboard` on testnet with earnings, AI cost and "Margin (testnet, nominal)", voice: "All of that was testnet money, which is not real. The model behind each summary is paid for separately, through Overpay." The film ends at 2:42. Nothing says or shows a mainnet payment, and `SPEC.md` and the README must say the same.

### What changed from the kit
- Times are whole seconds (the kit's `3.8 s` examples are tenths).
- Voice for beats 5 and 6 is shorter. The draft has 82 and 35 words, too long at 145 to 150 words a minute once pauses and the 3 s end card are counted.
- Beat 5 shows the sale on `/try` first. The kit's visual plan starts with the testnet dashboard and never shows the sale.
- "Money a customer paid" became "a teammate paid", because Max is on the team.
- "Exactly what that call earned" became "minus the network fee", as the top-up works.
- Beat 4 text adds the number of actions, which is public too, uses the real receipt table in place of still A01, and adds the audit file.
- Beat 3 says "at phone size", because B04 is a browser in device mode.

### Changes since Dec 20 night (read before recording)
- **Where to record testnet clips:** the live site `https://z402.anxchywl.dev`, testnet, live chain. It no longer drops a 503 after each block.
- **The 402 body says TAZ on testnet** (`Payment required: 0.001 TAZ ...`). Re-record any 402 shot taken before this.
- **Beat 4 is stronger now.** `npm run audit:payments` shows with no key that each payment is fully shielded: `fully shielded: 0 transparent inputs, 0 transparent outputs, 2 shielded actions`. Use that line in S10 next to the explorer page (Text: `Fully shielded. Checked with no key.`). S11 uses the new `docs/audit-decrypt.txt` (5 calls).
- **MCP, optional 8 to 10 s.** `npm run mcp` lets an agent that speaks MCP, such as Claude, pay for a call by itself (testnet). If it fits, put it at the end of beat 2 (Text: `Claude pays by itself.`) and take the seconds from beat 3. Three of the six calls in `docs/evidence.json` were paid this way by a test client, not by a model: say "an agent", not "Claude", unless the shot shows Claude.
- **The sale (beat 5):** price `0.003 ZEC` (`PRICE_ZAT=300000`, so the top-up clears Overpay's 1 USD minimum); it runs in a separate container, opened from Max's laptop at `http://localhost:3031/try` through an SSH tunnel; the header says "Live, mainnet". The wallet pays from one shielded pool, else the audit says "NOT fully shielded". Steps: `.orchestra/status/core-sale.md` on branch `status/core`.
- **Name:** Zatoll everywhere on screen and in the voice. The memo prefix `z402:` and the URL stay; do not explain them in the video.

---

## Pre-recording checklist

### 1. Sunday 12:00 to 15:00, while things work
- [ ] Nurs and Askar: record a backup take of beats 2 and 3 on testnet as soon as the first full paid call works, in live mode, with the clock in frame. Save the 402 body and an explorer screenshot too. Every fallback above is this take.
- [ ] Team: decide 0-conf or the 1-confirmation fallback. Pick the matching S5 voice line.
- [ ] Nurs: pay one `/try` call from Zingo on testnet (spike S2 is still open). If the QR fails, use the S8 fallback.
- [ ] Askar: check that Overpay's 100 cent minimum fits inside the mainnet price minus the fee at the day's rate, before Max pays.
- [ ] Askar and Max: the mainnet sale. Clips B12, B08 and B09 recorded with the time on screen, both txids noted.
- [ ] Askar: hand the three clips to Nurs by 15:00. Nurs plays each one to the end and scrubs it for secrets.

### 2. By 17:30
- [ ] Askar: refill the agent wallet and run `npm run agent -- --split 12` at 17:30, 30 minutes before the take. The new notes need 3 or 4 confirmations.
- [ ] Nurs: Zingo on the phone holds confirmed shielded TAZ for three payments.
- [ ] Max: Overpay has credit for ten summaries and the daily limit on the key leaves room.
- [ ] Max: `web/demo/input.txt` and the README disclosure are on `main`.

### 3. At 18:00, on the frozen commit
- [ ] `npm run build && npm start` in `web/`; no dev badge. `ZCASH_NETWORK=test`, `CHAIN_SOURCE=zecd`, `OVERPAY_SOURCE=live`.
- [ ] `GET /api/health` says `"source":"zecd"` and the header reads "Live, testnet" on `/`, `/try`, `/dashboard` and the receipt.
- [ ] The text "Fixture data, no payment was made" is on no page. If it is, stop: that take cannot be used.
- [ ] Testnet earnings on `/dashboard` do not include the mainnet sale.
- [ ] `npm run agent`, `npm run topup` and the audit take the flags written in this list; `core-4` and `core-6` were not merged when it was written.
- [ ] Every page opened once. Operator sign-in done before recording; the token is never typed on camera.
- [ ] The agent prints at least 3 spendable notes. Keep 3 for retakes.
- [ ] Count requests: the server refuses more than 10 unpaid calls a minute from one address. Wait a minute between takes.

### 4. Privacy, before every take
- [ ] Separate browser profile: no bookmarks bar, extensions, saved accounts or address suggestions.
- [ ] Do Not Disturb on the Mac and the phone. No email, phone number, carrier name or contact visible.
- [ ] New terminal window, short prompt without user name or path, history cleared from view, 20 pt or larger.
- [ ] No `.env`, key, seed, viewing key, operator token or Overpay account page anywhere on screen. No wallet backup screen in Zingo.

### 5. After the takes, before the cut
- [ ] Askar: once the new payments are mined, run `npm run evidence -- --calls` with the earlier demo callIds plus the ones used in the cut, ours only, then `npm run audit:payments` and the `--decrypt` run. Nurs records S10 to S12 after that.
- [ ] Moderator: agree to commit the updated `docs/evidence.json`, `docs/evidence.md` and `docs/audit-decrypt.txt` after the 18:00 freeze, data only. Otherwise the film shows txids the repo does not list.
- [ ] Nurs: fill every slot from the chosen take and search `copy.ts` and the voice text for `[N]`, `[date time]` and `[callId]`; none may be left.
- [ ] Nurs: read each number in the voice against the frame it sits on.
- [ ] Nurs: `ffprobe` reports 180 s or less. Then section 7, item by item.
- [ ] Nurs: post before Sunday 22:00 and put the link below.

---

## Posted video
(Link to the post in the event channel.)
