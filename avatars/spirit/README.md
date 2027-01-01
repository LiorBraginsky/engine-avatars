# Forest spirit

![Idle, listening, thinking, working, speaking, muted](../../docs/spirit-states.png)

A 3D character for a voice assistant, with the contract of the orb in Engine (`mountAvatar(canvas, opts)`,
checked against `apps/overlay/src/presence/avatar/types.ts` at `29377b3`). Plain TypeScript, `.js` imports, no
comments in the code, no dependency but `three` 0.187.0.

## Put it in Engine

1. Copy this folder to `apps/overlay/src/presence/spirit/`. `README.md` is not needed there, `CHARACTER-LICENSE.md` is.
   Add the lines below to `NOTICE`.
2. Where a presence is mounted, choose between the two: `mountAvatar` from `./avatar/index.js` or `./spirit/index.js`.
   Its type is assignable to Engine's `MountAvatar`.
3. Point the fallback pictures at `stills/`.

With these files in Engine's tree at that commit, its type check and lint passed, also with `render.ts` switched to
the spirit, and its page build included the model. It has not run inside the real app yet.

```ts
import { mountAvatar } from "./spirit/index.js";

const spirit = mountAvatar(canvas, { initial: "idle", reducedMotion, onFirstDraw: hideFallback, onStop: showFallback });
spirit?.setState("working");
spirit?.setPlace("right");
```

## Contract

| Call | What he does |
|---|---|
| `setState` | `idle`, `listening`, `thinking`, `working`, `speaking`. `attention` shows `idle`. May change at any moment |
| `setLevel` | Voice loudness 0..1. Moves him in `listening`. In `speaking` he talks by himself; if a level above 0 arrives, he follows it until it has been silent for 3 s |
| `setMood`, `setTheme` | Accepted, no effect: he has no moods yet and looks the same on light and dark |
| `setReducedMotion` | One still pose for each state, redrawn only when something changes |
| `pose`, `paint` | `at` is `Date.now()`, `values` is 62 finite numbers. `paint(from)` draws at once, and ignores a pose it does not know, such as the orb's. The state stays what the host has set |
| `wake`, `destroy` | As the orb. The same canvas may be mounted again |

`mountAvatar` returns `null` without WebGL. It returns before the model has loaded; what you call meanwhile is kept,
and `onFirstDraw` tells when he is there. `onStop` is called when the context is lost, when the model fails to load, or
when the canvas has been out of the document for two seconds. Options also take `gentle`, `place`, `muted` and `tuning`.

### Missing in Engine's interface

All of these are optional: without them he still works, but never flies, leans or covers his ears.

| Call | When to call it |
|---|---|
| `setPlace("free" \| "left" \| "right")` | At the **start** of the 420 ms glide. He turns and flies for that time, then leans on the edge with his face to the screen. Call `"free"` when he leaves. The window is still moved by Engine |
| `setMuted(on)` | The microphone is muted. He presses his palms to the sides of the hood, which gives way under them, and closes his eyes, in `idle` and `listening`. In the other states he needs his hands, so a muted sign of Engine's own is still useful |
| `setFigures(names \| null)` | Which figures he shapes while working, see below |
| `peek(on)` | At an edge, the pointer came near: he leans out |
| `setVelocity(x, y)` | The person drags the window: movement in units of 1.5 window widths per second, -1..1, then `(0, 0)` |
| `setGaze(x, y)` | Where to look, -1..1 from his face, right and down positive. Forgotten after 2.5 s |
| `play`, `nextFigure`, `tune` | One idle act, the next figure now, looks |

He listens to no mouse. To look at the pointer, the native side has to send its position on the screen, a few times a
second, relative to the centre of the window: `setGaze(dx / 400, dy / 400)`.

### Figures by kind of work

`star`, `crystal`, `flower`, `galaxy`, `knot`, `butterfly`, `cube`, `planet`, `helix`. Each lives 3.2 s. A possible
mapping, not yet agreed:

| Work | Figures |
|---|---|
| Web, search | `planet`, `galaxy` |
| Code, files | `cube`, `knot` |
| Writing, mail | `butterfly`, `flower` |
| Data, analysis | `crystal`, `helix` |
| Anything else | `null`, all of them |

`setFigures(["planet"])` repeats one figure. A new one is a name in `types.ts` and a function in `figures.ts`.

## Size on screen

In a square canvas his height is 62.5 % of the side: 140 px in 224, 76 in 122. He is narrower than the orb, so he looks
smaller. `tuning: { size: 1.2 }` makes him 168 px in the same 224 and the body still fits in every state and in flight;
single sparks may meet the border. The middle of the body is the middle of the canvas, so a window centred on the edge
shows half of him. Resolution is capped at 2x, as the orb's.

## Looks

Defaults are in `looks.ts`, and `tune({...})` changes them live: eye, glow and body colour, `magic` (the streams of light and dust around him), `fireflies` (1 is three of them) and `butterflies` (1 is two, which come and go), each 0 to 2 with 0 turning it off, `heartHeight` (the light in his chest, 0 belly to 1 neck), translucency, head and eye
size, cape softness, speed, size and colours of the figures.

## Files and weight

| | |
|---|---|
| `mount.ts`, `stage.ts` | Frames, visibility, lifecycle, and the one WebGL context all spirits on a page share |
| `motion.ts`, `acts.ts` | State, flight, edge and voice become a pose. Acts give goals, springs carry the body there |
| `body.ts`, `springs.ts`, `glsl.ts` | Skeleton, cloth that trails, shaders |
| `ears.ts` | Muted: palms follow the head and rest on the hood |
| `air.ts`, `airglsl.ts` | Streams, dust, fireflies and butterflies around him |
| `light.ts`, `figures.ts` | The light in his chest and the figures |
| `data.ts`, `model/` | The model: mesh 1.70 MB, texture 0.28 MB |
| `stills/` | Fallback pictures, 448 px, with the room of the canvas around him |

About 2.1 MB in all. The mesh has 60 thousand triangles and 31 bones, in a plain binary file, so it needs no Draco, Meshopt, KTX2 or
WebAssembly. Both files are fetched from the app itself (`connect-src 'self'`). The built check page ran under
a copy of Engine's policy without a violation.

There are 6 stills, not 10: he looks the same in both themes, so point light and dark at the same file. `attention`
uses `idle`.

## Known limits

- **Load on a Mac is not measured.** He was only run in Chromium with software rendering. Calm moments draw 30 frames
  a second, everything else 60, hidden or out of view none.
- Not seen in WKWebView yet.
- `pose()` does not carry the cape and the sparks: they start from rest in the second window.
- On a light background the hem is faint and a soft shadow shows around the figure. It is deliberate: light has no
  contrast on a pale cape.
- The model is one piece. Colours and proportions are easy to change, a new garment means a new model.

## License

The code (`*.ts`) is under Apache 2.0. The character is not: `model/`, `stills/` and his look are under
[CHARACTER-LICENSE.md](CHARACTER-LICENSE.md), all rights reserved by Lior Braginsky, allowed only as part of Engine. For
Engine's `NOTICE`, with the folder he is copied to:

```
Characters
----------
The characters are NOT under the Apache License. They belong to Lior Braginsky and may be used only
as part of Engine (see CHARACTER-LICENSE.md in the folder of each character).

- Forest spirit: apps/overlay/src/presence/spirit/model/, apps/overlay/src/presence/spirit/stills/,
  and the look of the character.
  License: apps/overlay/src/presence/spirit/CHARACTER-LICENSE.md
  Made with AI tools: pictures with OpenAI GPT Image, the 3D model with Tripo.
```

Engine's `NOTICE` and readme say today that the product is under Apache 2.0. They need "except the characters, see
below" there. If the stills move to another folder, name that folder too.

## Where he comes from

| Part | Source and terms |
|---|---|
| Picture | Generated with OpenAI GPT Image through OpenRouter. OpenAI's Services Agreement (4.1): the customer owns the output. OpenRouter's terms (6.1) leave this to the model's terms |
| 3D model | Generated from it with the Tripo API, model `v3.5-20261108`. Tripo's API terms of 30.12.2026 (5.1): the customer owns the output and may use, modify, distribute and license it commercially |
| What both ask | Do not use the output to develop competing AI models. Tripo also: do not present it as made by a human, so `NOTICE` says it was made with AI |
| Skeleton, motion, shaders, figures | Written for this project |
| `three` | MIT, `THREE-LICENSE.txt`. Engine has it already |

The original model and the scripts that prepare it are in `assets/spirit` and `scripts/bake-spirit.py`, then `scripts/paint-spirit.py` paints the left of the hood, `scripts/clean-spirit.py` cleans the edge of the face and `scripts/light-spirit.py` counts the petals between the light in his chest and every point.

Terms were read on 1 January 2027. This is not legal advice: how far copyright protects pictures and models made with AI
differs between countries.
