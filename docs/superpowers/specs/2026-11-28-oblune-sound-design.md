# Oblune v2 — sound design

Date: 2026-11-28 · Site: `Oblune/v2` · Approach chosen: **C** (drawing sounds + a quiet tonal thread)

## Intent

Sound made for this site and nowhere else. Not generic, not noisy: every sound must mean something. The site is a drawing that builds itself, so the sound is **the sound of that drawing being made**, plus one quiet musical thread that marks when something is finished.

Rule that decides every case: **a sound plays only when something visible causes it. When nothing moves, the site is silent.**

## Goals

- Every sound has a visible cause on screen and follows it: starts when it starts, stops when it stops, gets faster/louder when the motion does.
- Sound tells you what kind of mark is being made: light pencil for construction lines, ink pen for final lines (the site's "line before mass" rule, heard).
- The season toggle sounds different, not just looks different: winter and summer play in different keys and registers.
- The tonal thread tells a small story: the 8 project tiles each get a note; "Yours next" (tile 08) is left unresolved, and it resolves when the visitor sends the contact form.

## Non-goals

- No background music track, no ambient drone, no room tone.
- No sound on hover, on typing, or on every scroll tick.
- No voiceover.

## Anti-goals (fails even if it works)

- Whooshes on scroll, UI "blip" on every interaction, a real construction site's noise.
- Anything that plays while nothing is moving.
- A sound loud enough that someone reaches for the volume.
- Dropping frames: the site holds 120 fps today and must keep it.

## Constraints

- Browsers need a click/tap/key before any sound. Wheel scrolling doesn't count.
- Budget: ElevenLabs only (no Higgsfield). The connector can't read the credit balance, so every generation is priced first (`estimate_only`).
- Weight: the whole kit should be under ~400 KB.
- Respect `prefers-reduced-motion` (sound defaults off) and a hidden tab (fade out).
- Per the user's standing rule: show one small piece and get a yes before rolling out site-wide. Back up `v2/` before touching it.

## Approaches considered

- **A. Drawing sounds only.** Literal and safe, but there's no sense of progress or of finishing anything.
- **B. Score from the geometry only.** Musical, but a fixed track can't follow scroll, and notes with no visible cause read as decoration.
- **C. A + a tonal thread (picked by the user).** Drawing sounds carry the moment-to-moment. The thread speaks only at milestones.

How it gets made (my call): drawing sounds = short clips generated with ElevenLabs sound effects, then played by Web Audio and driven live by what's on screen. Tonal thread = synthesised in code, because it has to change key with the season and react to scroll, which a fixed ElevenLabs music file can't do.

## Design

### 1. The sound switch

- A new field in the fixed title block: `SOUND` with a tiny drawn line that draws the real output level live (flat when silent, so it's honest).
- During the intro, the drafting app's tool bar gets a `Sound` tool. Clicking it starts audio wherever the intro is: the pen picks up mid-stroke.
- No "enter with sound?" gate. It would make the intro longer, and that intro was already cut for being too long.
- Choice saved in `localStorage`. Returning visitors with sound on: the engine resumes on their first click, tap or key.
- Default: off. Reduced motion: off.

### 2. Drawing sounds (ElevenLabs kit)

Everything should sound like a **drawing and a scale model on a desk**: close, small, dry. Not a building site. That is what keeps it from being noisy.

| # | Clip | Type | Plays when | Driven by |
|---|------|------|-----------|-----------|
| 1 | Pencil on drafting film | loop | construction lines draw (intro guides, pegs/strings, grid, Loomis/guide lines, form sketch edges) | line-draw speed → gain + playback rate; pans with the pen's x |
| 2 | Technical ink pen on paper | loop | final ink strokes (mark, crescent, traced headlines, stamp rings) | same as 1 |
| 3 | Pen tap | one-shot | intro taps A/B, numbered dots appearing | — |
| 4 | Steel rule set down | one-shot | dimension lines appear, season parallel-rule sweep starts | — |
| 5 | Ruler slide across paper | one-shot, ~0.8 s | season toggle (the 24° parallel-rule sweep) | — |
| 6 | Compass pivot swing | loop, short | credentials stamp arcs being drawn | arc progress |
| 7 | Rubber stamp press | one-shot | each credential stamp presses; contact form sent | — |
| 8 | Sheet slide | one-shot | intro dive into the hero; match lines (once per section boundary, only when scrolling down) | — |
| 9 | Model-scale winch / cable | loop | crane lifting parts in the build | lift speed; stops when the hook stops |
| 10 | Small part set down (wood/card on card) | one-shot | prefab part lands (logo, nav CTA, hero image, hero CTA, AI bar) | — |
| 11 | Gantry rolling on a rail | loop | the gantry sweep laying rows | sweep speed |
| 12 | Relay click | one-shot | each of the 8 project tiles lighting up | — |

Scrolling backwards plays the same loops (lines un-draw), but one-shots fire only going forward, so scrubbing back and forth doesn't stutter.

Contact drawing board: each grid-snapped line the cursor drafts plays a short pencil stroke (clip 1, gated) plus a soft snap tick at the grid point.

Work section: no hover sounds. Opening a project (click, prev/next) plays that project's tonal note (below) and a soft clip 3.

### 3. Tonal thread (code)

- One soft, felt-piano-like voice (FM or additive synthesis, short decay), with a quiet echo. No chords stacking up, no sustained pad.
- Speaks only at milestones:
  - Intro: the mark finishes inking → root note; the dive → fifth.
  - Build: the end of each of the 4 acts → one note, climbing.
  - Tile lighting: 8 notes, one per project tile. Tile 08 "Yours next" lands on an **unresolved** note.
  - Work: opening a project → that project's note (the same note its tile got).
  - Credentials: a low note under each stamp press.
  - Contact form sent → **resolves to the root**. That closes the thread opened by tile 08.
- Season: winter = higher register, cooler pure tone, a mode with a raised 4th (open and cold). Summer = an octave lower, warmer tone (slight 2nd harmonic), plain major pentatonic. Flipping the season mid-visit retunes the next note. It doesn't jump the note that's already playing.

### 4. Mix

- Master very quiet. Drawing loops sit just above audibility, and the tonal notes sit slightly above the loops.
- Stereo follows the pen or the active element's screen x (gentle, ±0.4).
- At most ~3 sounds at once, with a limiter on the master.
- The engine sets audio params from the existing ScrollTrigger/GSAP updates (`setTargetAtTime`), with no extra rAF loop of its own.

### 5. Rollout

1. Back up `v2/`.
2. **Sample first:** generate clips 1, 2, 3, 8. Build the engine, the switch and the intro sounds, with the intro's two tonal notes. The user listens and says yes or no.
3. On a yes: the build section (9–12 + act notes + tile notes), then credentials, work, season, contact board + form. One section at a time.

## Sample result (2026-11-28)

Intro sample built as a throwaway copy (scratchpad `spike/v2`, port 5289; ElevenLabs flow "Oblune — sound kit (intro sample)", `eleven_text_to_sound_v3`, 4 takes each, ~128 credits). The user listened and picked: **pencil A, ink pen B, pen tap D, sheet slide B, winter key**. Processing that worked: loops loudness-normalised to −22 LUFS, mono 32 kHz WAV (no codec gap at the seam); one-shots trimmed and peak-normalised to −3 dBFS.

## Shipped in v2 (2026-11-28)

The user then said to stop offering takes and finish it; the remaining sounds (compass, stamp, ruler slide, rule set down) were generated one take each. Kit: `v2/sound/*.mp3`, 12 files, 268 KB (loops are mono 80 kbps mp3, played with loopStart/loopEnd 30 ms in from each end to skip codec padding).

- `v2/sound.js`: the engine. Loops are driven by requests (`drive`, `follow`, `pen`); a 32 ms pump applies the loudest request and fades any loop nobody asked for, so nothing can stick on.
- Calls I made: the sound switch lives in the nav beside Winter/Summer (not the title block, which is hidden in parts of the page), with a line drawing the real output. Notes are ~45% quieter than first built, with no dive note and no per-act notes. The giant build words are silent (the build already has its own sounds). The work section has no hover sound; a click or prev/next taps and plays that project's note. Match lines rule in pencil and turn the sheet with the slide. The founder desk and studio section draw in pencil; traced headlines draw in ink.
- Verified headless: every section is silent when scrolling stops; no console errors.
- Backup of v2 before sound: session scratchpad `v2-backup-pre-sound/`.

## Left to the builder

- Exact ElevenLabs prompts, durations and which takes to keep (pick by listening for dryness and no room noise, then trim, loop-crossfade and normalise with ffmpeg; the user hears takes in the sample).
- File format (one format that plays everywhere, e.g. AAC `.m4a` or mp3) and the decode/preload strategy (load the kit after first paint, only once sound is switched on).
- The exact notes of the two modes and the echo time.
- Where in `intro.js` / `main.js` each hook attaches (the existing progress ranges in `buildStage().set(p)`, `scrubIn` callbacks, `makeTrace` setters, stamp scrub, season click, board pointer handlers, `setupBrief` submit).
- iOS silent-switch behaviour of Web Audio. Accept or work around it.
