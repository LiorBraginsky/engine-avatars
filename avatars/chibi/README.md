# Chibi

![Idle, listening, thinking, working, speaking, muted](../../docs/chibi-states.png)

A small cat-eared anime character for a voice assistant, with the contract of the orb in Engine
(`mountAvatar(canvas, opts)`). The body is cut from drawings and moved as soft layers, so it turns and breathes in 2.5D.
Plain TypeScript, `.js` imports, no comments in the code, no dependencies. It needs WebGL 2.

## Put it in Engine

1. Copy this folder to `apps/overlay/src/presence/chibi/`, with `model/`. `README.md` is not needed there,
   `CHARACTER-LICENSE.md` is. Add the lines below to `NOTICE`.
2. Where a presence is mounted, take `mountAvatar` from `./chibi/index.js`. Its type is assignable to Engine's
   `MountAvatar`.
3. Point the fallback pictures at `stills/`.

`model/chibi.webp` is found with `new URL("./model/chibi.webp", import.meta.url)`, and `model/chibi.json` is imported, so
the bundler must accept both, as Vite does. Nothing is fetched from elsewhere.

With these files in Engine's tree at `b42a95a`, its overlay type check and lint passed, also with `render.ts` switched to the
chibi, and its page build passed. It has not run inside the real app yet.

```ts
import { mountAvatar } from "./chibi/index.js";

const chibi = mountAvatar(canvas, { initial: "idle", reducedMotion, onFirstDraw: hideFallback, onStop: showFallback });
chibi?.setState("working");
chibi?.setPlace("right");
```

## What it does

| State | What you see |
|---|---|
| `idle` | Stands with the hands in the pockets, looks around, and after half a minute sits down for a nap of 18 s |
| `listening` | Leans in with a palm behind the ear, eyes wide, small nods |
| `thinking` | A finger at the chin, looks up, three dots near the ear |
| `working` | Hops, sits down with a laptop and types, finger by finger |
| `speaking` | Looks at you, the mouth moves, a raised finger marks the accents |
| muted | Turns away, covers the ears and shuts the eyes, and now and then peeks with one eye |

It hops only between standing and sitting. Standing poses flow into each other through drawings in between.

## Contract

| Call | What it does |
|---|---|
| `setState` | The five states. `attention` shows `idle`. May change at any moment |
| `setLevel` | Voice loudness 0..1. In `listening` the chibi leans in and its ear twitches with it. In `speaking` it talks by itself; if a level above 0 arrives, the mouth follows it until it has been silent for 3 s |
| `setMood`, `setTheme` | Accepted, no effect. The option `gentle` has none either |
| `setReducedMotion` | One still pose for each state, redrawn only when something changes |
| `pose`, `paint` | `at` is `Date.now()`, `values` is 134 finite numbers. `paint(from)` draws at once when the picture is loaded, and ignores a pose it does not know, such as the orb's. The state stays what the host has set |
| `wake`, `destroy` | As the orb. The same canvas may be mounted again |

`mountAvatar` returns `null` without a 2D context or WebGL 2. `onStop` is called when the canvas has been out of the document
for two seconds, when the picture does not load, and when the WebGL context is lost. Options also take `place`, `muted` and
`tuning`.

All chibis on a page share one WebGL context. When the last one stops, the context, its textures and the unpacked picture
are let go; nothing is kept. The next mount loads the picture again.

### Missing in Engine's interface

The names are those of the spirit and the mage, except `sleep`. All are optional: without them the chibi still works, but
never runs, hides or covers its ears.

| Call | When to call it |
|---|---|
| `setPlace("free" \| "left" \| "right")` | At the **start** of the 420 ms glide. It runs for that time, then leans out from behind the edge. Call `"free"` when it leaves. The window is still moved by Engine |
| `setMuted(on)` | The microphone is muted. Seen in `idle` and `listening`; in the other states the hands are busy, so a muted sign of Engine's own is still useful |
| `peek(on)` | At an edge, the pointer came near: it leans out further |
| `sleep("left" \| "right" \| null)` | In `idle`: sits down asleep with its back to that side, and stays so until `null`, another state or `setMuted`. The window must be wholly on the screen |
| `setVelocity(x, y)` | The person drags the window. Only `x` is used: movement in units of 1.5 window widths per second, -1..1, then `(0, 0)` |
| `setGaze(x, y)` | Where to look, -1..1 from the face, right and down positive. The eyes follow, the head only a little. Forgotten after 2.5 s |
| `play("doze")`, `tune({ size, speed })` | A nap now when it is already idle, size and speed |

At an edge the idle body is cut by the middle of the canvas, where the edge of the screen is. In the other states it stands
wholly on the visible half.

## Files and weight

| | |
|---|---|
| `mount.ts` | Frames, visibility, lifecycle |
| `motion.ts` | What it does on each step: states, naps, looks, typing, mute. No DOM |
| `moves.ts` | The ways between poses: glide, run, hop, sitting down, standing up |
| `puppet.ts` | What moves: the posture, springs, hands and sparks |
| `data.ts` | The poses, the ways between them and the points that line the drawings up |
| `shape.ts`, `body.ts` | How each layer bends, and the order of the layers |
| `stage.ts` | The shared WebGL canvas and the textures |
| `face.ts`, `fx.ts` | Eyes, brows, mouth and effects, drawn live |
| `model/` | The layers in one 2048 x 2272 picture, 1.0 MB, and their map, 69 KB |
| `stills/` | Fallback pictures, 448 px |

About 104 KB of source. The unpacked picture takes about 25 MB of graphics memory while a chibi is mounted. Resting, it is
drawn 30 times a second, otherwise up to 60. Hidden or out of view it draws nothing. There are 6 stills, not 10: point light
and dark at the same file. `attention` uses `idle`.

## Known limits

- It has not run inside the real Engine app, and not in `WKWebView`. Its load on a Mac is not measured.
- There are no drawings from the side, so it faces you while it runs to an edge.
- Its dark hair has little contrast on a dark background.

## License

The code (`*.ts`) is under Apache 2.0. The character is not: `model/`, `stills/` and its look are under
[CHARACTER-LICENSE.md](CHARACTER-LICENSE.md), all rights reserved by Lior Braginsky, allowed only as part of Engine. On
1 January 2027 Lior agreed to have the chibi in Engine's public repository on these terms. For Engine's `NOTICE`, under
`Characters`, with the folder it is copied to:

```
- Chibi: apps/overlay/src/presence/chibi/model/, apps/overlay/src/presence/chibi/stills/,
  and the look of the character.
  License: apps/overlay/src/presence/chibi/CHARACTER-LICENSE.md
  Made with AI tools: pictures with OpenAI GPT Image. Eyes, brows and mouth are drawn by code.
```

The heading and the sentence above it are in the README of the spirit.

## Where it comes from

| Part | Source and terms |
|---|---|
| Pictures | Generated with OpenAI GPT Image through OpenRouter. OpenAI Services Agreement, section 4.1: the output belongs to the customer. It may not be used to train competing models |
| Layers | Cut from those pictures, `assets/chibi`. `python3 pack.py` there rebuilds `model/`; `between.py` finds how one muted drawing moves into the next |
| Face, effects, motion | Written for this project |

Terms were read on 1 January 2027. This is not legal advice: how far copyright protects pictures made with AI differs
between countries.
