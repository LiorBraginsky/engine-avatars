# Pixel mage

![Idle, listening, thinking, working, speaking, muted](../../docs/mage-states.png)

A 2D pixel-art character for a voice assistant, with the contract of the orb in Engine (`mountAvatar(canvas, opts)`,
checked against `apps/overlay/src/presence/avatar/types.ts` at `52d2c16`). Plain TypeScript, `.js` imports, no comments
in the code, no dependencies, no WebGL, nothing to fetch.

## Put it in Engine

1. Copy this folder to `apps/overlay/src/presence/mage/`. `README.md` is not needed there, `CHARACTER-LICENSE.md` is.
   Add the lines below to `NOTICE`.
2. Where a presence is mounted, take `mountAvatar` from `./mage/index.js`. Its type is assignable to Engine's
   `MountAvatar`.
3. Point the fallback pictures at `stills/`.

With these files in Engine's tree at that commit, its overlay type check and lint passed, also with `render.ts` switched
to the mage, and its page build passed. He has not run inside the real app yet.

```ts
import { mountAvatar } from "./mage/index.js";

const mage = mountAvatar(canvas, { initial: "idle", reducedMotion, onFirstDraw: hideFallback, onStop: showFallback });
mage?.setState("working");
mage?.setPlace("right");
```

## What he does

| State | What you see |
|---|---|
| `idle` | Sits on a pile of books under his own stars, and nods off after a while |
| `listening` | Teal waves come to him. A palm behind the ear, then the head goes up and the hand to the chin |
| `thinking` | A book hangs in the air and turns its pages, teal signs rise from it |
| `working` | Writes in the book, and the letters become a golden figure |
| `speaking` | Both eyes on you, the mouth moves, golden rings leave the staff |
| muted | Palms on the ears, eyes shut, the star has gone out |

## Contract

| Call | What he does |
|---|---|
| `setState` | The five states. `attention` shows `idle`. May change at any moment. Out of `working` it takes 0.6 s, because he closes the book first |
| `setLevel` | Voice loudness 0..1. In `listening` it decides how many waves come. In `speaking` he talks by himself; if a level above 0 arrives, his mouth follows it until it has been silent for 3 s |
| `setMood`, `setTheme` | Accepted, no effect. The option `gentle` has none either |
| `setReducedMotion` | One still pose for each state, redrawn only when something changes |
| `pose`, `paint` | `at` is `Date.now()`, `values` is 22 finite numbers. `paint(from)` draws at once, and ignores a pose it does not know, such as the orb's or the spirit's. The state stays what the host has set |
| `wake`, `destroy` | As the orb. The same canvas may be mounted again. When the last mage stops, the unpacked drawings are let go; they are unpacked again at the next mount |

`mountAvatar` returns `null` without a 2D context. `onStop` is called when the canvas has been out of the document for two
seconds. Options also take `place`, `muted` and `tuning`.

### Missing in Engine's interface

The names are the spirit's, and all are optional: without them he still works, but never dashes, hides or covers his ears.

| Call | When to call it |
|---|---|
| `setPlace("free" \| "left" \| "right")` | At the **start** of the 420 ms glide. He dashes for that time, then looks out from behind the edge. Call `"free"` when he leaves. The window is still moved by Engine |
| `setMuted(on)` | The microphone is muted. Seen in `idle` and `listening`; in the other states he needs his hands, so a muted sign of Engine's own is still useful |
| `setFigures(names \| null)` | Which figures he conjures while working: `moon`, `potion`, `crystal`, `key`, `ghost`, `planet`. One takes 8 s. The names differ from the spirit's |
| `peek(on)` | At an edge, the pointer came near: he steps halfway out |
| `setVelocity(x, y)` | The person drags the window: movement in units of 1.5 window widths per second, -1..1, then `(0, 0)` |
| `setGaze(x, y)` | Where to look, -1..1 from his face, right and down positive. He has two looks, aside and at you, in `idle` and at an edge. Forgotten after 2.5 s |
| `play("stars" \| "doze")`, `nextFigure`, `tune({ size, speed })` | One idle act when he is already idle, the next figure now, size and speed |

At an edge his idle body ends exactly at the middle of the canvas, where the edge of the screen is. In the other states he
steps out far enough to show his face and what he does.

## Size on screen

One pixel of the drawing is always a whole number of screen pixels, or the grid would break. So his size moves in steps,
and the nearest step to 62.5 % of the canvas is taken. His body is 108 drawn pixels high:

| Canvas | At 2x | At 1x |
|---|---|---|
| 224 px, for a body of 140 | 162 px | 108 px |
| 122 px, for a body of 76 | 54 px | 108 px, and the staff and the book are cut by the canvas |

`tuning: { size: 0.8 }` makes him 108 px in the 224 px canvas at 2x. Keep the canvas on whole screen pixels and do not scale
it with CSS.

## Files and weight

| | |
|---|---|
| `mount.ts` | Frames, visibility, lifecycle, scaling |
| `motion.ts` | What he does on each tick: states, edge, dash, looks. No DOM |
| `poses.ts`, `work.ts`, `figures.ts` | The drawings of each state |
| `pixels.ts` | The pixel buffer, and parts that move and bend by whole pixels |
| `art.ts` | The cut parts of the character, packed: 73 KB |
| `stills/` | Fallback pictures, 448 px |

About 125 KB of source in all. He moves 12 times a second, 19 in a dash or a drag, and a tick that changes nothing is not drawn. Hidden or out of view he
draws nothing.
There are 6 stills, not 10: point light and dark at the same file. `attention` uses `idle`.

## Load

Measured on an M1 Pro, macOS 26.6.2, in a transparent `WKWebView` window at 2x. Percent of one CPU core, mean of two
runs of 15 s on battery; differences under 1 % mean nothing:

| | Draws a second | Web process | GPU process | Host window | Together |
|---|---|---|---|---|---|
| 224 px, `idle` | 9.6 | 6.0 | 2.6 | 2.7 | 11.3 |
| 224 px, `working` | 12.1 | 5.8 | 3.1 | 2.8 | 11.7 |
| 224 px, `speaking` | 12.0 | 4.6 | 3.3 | 2.9 | 10.8 |
| 122 px, `idle` | 9.6 | 6.0 | 2.6 | 2.8 | 11.4 |
| Window hidden (earlier version) | 0 | under 0.1 | under 0.1 | under 0.1 | under 0.1 |

The orb's table leaves the host window out. What WindowServer spends on him was not measurable. The pixels were sharp and
the background transparent in every state.

## Known limits

- He has not run inside the real Engine app yet. WKWebView was checked in a test window only.
- His dark outline disappears on a dark background. The figure stays readable.

## License

The code (`*.ts` except `art.ts`) is under Apache 2.0. The character is not: `art.ts`, `stills/` and his look are under
[CHARACTER-LICENSE.md](CHARACTER-LICENSE.md), all rights reserved by Lior Braginsky, allowed only as part of Engine. On
1 January 2027 Lior agreed to have the mage in Engine's public repository on these terms. For Engine's `NOTICE`, under
`Characters`, with the folder he is copied to:

```
- Pixel mage: apps/overlay/src/presence/mage/art.ts, apps/overlay/src/presence/mage/stills/,
  and the look of the character.
  License: apps/overlay/src/presence/mage/CHARACTER-LICENSE.md
  Made with AI tools: pictures with Google Nano Banana 3. Parts of him are drawn by code.
```

The heading and the sentence above it are in the README of the spirit.

## Where he comes from

| Part | Source and terms |
|---|---|
| Pictures | Generated with Google Nano Banana 3 through OpenRouter. Gemini API Additional Terms, effective 23 March 2026: Google will not claim ownership of generated content, and may generate the same or similar content for others. They forbid using the service to develop competing models |
| Parts | Cut from those pictures on their own pixel grid, `assets/mage`. `python3 parts2.py` there rebuilds `art.ts` |
| Boots, eyelids, sleeve, books, quill, staff, figures, effects, motion | Written for this project |

Terms were read on 1 January 2027, from a stored copy of the page. This is not legal advice: how far copyright protects
pictures made with AI differs between countries.
