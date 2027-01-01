# Engine Avatars

Animated characters for **Engine**, a voice assistant for macOS. Each one shows what the assistant is doing right now:
waiting, listening, thinking, working or speaking. They are small, live on a transparent canvas, and are drawn by code
as you watch, not played from a video.

<p align="center"><img src="docs/company/all.webp" width="100%" alt="The whole company side by side, going through idle, listening, thinking, working and speaking together"></p>

| | How it is made | Needs | Moods | Hides at the edge |
|---|---|---|---|---|
| [Forest spirit](#forest-spirit) | 3D model with a skeleton | Three.js | | yes |
| [Chibi](#chibi) | 2D anime drawing in layers that bend with depth | nothing | | yes |
| [Pixel mage](#pixel-mage) | 2D pixel art, 12 drawings a second | nothing | | yes |
| [Mosaic orb](#mosaic-orb) | 3D surface of lines and dots, all in shaders | nothing, Three.js is inside | 8 | |

All of them answer to the same calls, so an app can swap one for another.

## Forest spirit

<img src="docs/company/spirit.webp" align="right" width="400" alt="The forest spirit in every state, with his ears covered, and behind the edge of the screen">

A quiet creature in a hood of leaves, with a light glowing deep in his chest. Fireflies and a butterfly or two keep him
company.

- **Listening**: turns to you and moves with your voice
- **Thinking**: looks aside while streams of light circle him
- **Working**: shapes figures of light between his hands: a star, a crystal, a flower, a galaxy and five more
- **Muted**: presses his palms to the hood and closes his eyes
- **At the edge**: flies there and leans out from behind it

[Code](avatars/spirit) and [how to use him](avatars/spirit/README.md)

<br clear="both">

## Chibi

<img src="docs/company/chibi.webp" align="right" width="400" alt="The chibi in every state, with covered ears, and behind the edge of the screen">

A small anime character with cat ears, a blue streak in the hair and a hoodie. It is a flat drawing cut into layers, and
they shift with depth, so the face changes its shape as the head turns.

- **Listening**: leans in with a hand behind the ear
- **Thinking**: a finger at the cheek, eyes up
- **Working**: hops, sits down in the air, catches a laptop and types, finger by finger
- **Muted**: turns away with both ears covered, and sometimes peeks with one eye
- **At the edge**: looks out from behind it, or dozes off with the back against it

[Code](avatars/chibi) and [how to use it](avatars/chibi/README.md)

<br clear="both">

## Pixel mage

<img src="docs/company/mage.webp" align="right" width="400" alt="The pixel mage in every state, with his ears covered, and behind the edge of the screen">

A young wizard with a hat too big for him. Every part of him moves by whole pixels, as in an old game.

- **Idle**: sits on a pile of books under his own stars, and nods off after a while
- **Listening**: a palm behind the ear, and waves of sound come to his staff
- **Thinking**: a book hangs in the air and turns its own pages
- **Working**: writes a spell, and the letters become a golden figure
- **Muted**: covers his ears, and the star on the staff goes out
- **At the edge**: dashes there and peeks out

[Code](avatars/mage) and [how to use him](avatars/mage/README.md)

<br clear="both">

## Mosaic orb

<img src="docs/company/orb.webp" align="right" width="400" alt="The orb in every state">

The first of the company: a globe wrapped in crossing lines, with blots of dots wandering over it.

- **Listening**: your voice travels inwards over the surface
- **Thinking**: the lines wind into a vortex
- **Working**: the whole body refolds into a torus, a cube, an hourglass and a diamond
- **Speaking**: tall waves, and the voice travels outwards
- **Moods**: eight of them lie on top of any state, from `joyful` to `grumpy`

[Code](avatars/orb) and [how to use it](avatars/orb/README.md)

<br clear="both">

## Put one in an app

Copy the folder of the character you want and mount it on a canvas:

```ts
import { mountAvatar } from "./avatars/mage/index.js"; // the orb: "./avatars/orb/mount-avatar.js"

const avatar = mountAvatar(canvas, { initial: "idle", onStop: showFallback });
avatar?.setState("speaking");
avatar?.setLevel(0.4); // voice loudness 0..1, every frame
```

`mountAvatar` returns `null` where the character cannot be drawn: keep a picture for that case. The characters also take
`setMuted(true)` and `setPlace("right")`, the orb takes `setMood("joyful", 0.6)`. The readme in each folder has the full
list, the size on screen and what is not tested yet.

## Load

Measured on an M1 Pro in a real `WKWebView` at 2x, in percent of one CPU core:

| | Web process | GPU process |
|---|---|---|
| Orb, 140 px, idle | 5.0 % | 4.8 % |
| Orb, 140 px, speaking | 5.8 % | 7.6 % |
| Mage, 224 px canvas, idle | 6.0 % | 2.6 % |
| Mage, 224 px canvas, speaking | 4.6 % | 3.3 % |

Nothing is drawn while the window is hidden. The forest spirit and the chibi have not been measured on a Mac yet.

## Work on them

```bash
npm install
npm run dev            # http://localhost:5199
npm test
npm run company        # redraws the moving pictures above (needs Google Chrome and ffmpeg)
npm run previews       # redraws the orb's GIFs and screenshot
npm run build:module   # rebuilds avatars/orb
```

| Page | What is on it |
|---|---|
| `/` | The orb: keys `1`-`6` switch the state and `Shift` + `1`-`8` the mood. A voice can be simulated, or taken from the microphone |
| `/spirit.html` | The forest spirit in every state and size |
| `/chibi.html` | The chibi in every state and size |
| `/mage.html` | The pixel mage in every state and size |

The characters are plain TypeScript in `avatars/`. The orb is built from `src/avatar`:

| File | Role |
|---|---|
| `src/avatar/looks.ts` | Art direction as data: **start here to change the character** |
| `src/avatar/types.ts` | The public contract |
| `src/avatar/motion.ts` | Easing, springs and phases: one frame of numbers, no DOM |
| `src/avatar/body.ts` | Where a piece of the surface is: currents, voice waves, vortex, working forms |
| `src/avatar/lines.ts`, `blots.ts` | What is drawn on it: the weave, and the dots and dashes |
| `src/avatar/orb.ts` | The scene, back to front |
| `src/avatar/stage.ts` | One WebGL context shared by every orb on the page |
| `src/avatar/mount.ts` | Frame loop, visibility, lifecycle |
| `src/playground/` | The sandbox |

State and mood are two layers that blend, so the 48 combinations come from 14 entries in `looks.ts`. Voice
loudness is kept as a short history, which is why it travels through the body as waves.

## License

| | License |
|---|---|
| Source code, and the orb | [Apache 2.0](LICENSE) |
| The forest spirit: model, texture, pictures and look | [Engine Character License](avatars/spirit/CHARACTER-LICENSE.md): all rights reserved, allowed only as part of Engine |
| The chibi: drawings, pictures and look | The same terms, [in its folder](avatars/chibi/CHARACTER-LICENSE.md) |
| The pixel mage: pixel art, pictures and look | The same terms, [in his folder](avatars/mage/CHARACTER-LICENSE.md) |

[NOTICE](NOTICE) names the exact files. A new character gets a copy of `CHARACTER-LICENSE.md` in its own folder, unchanged,
and an entry in `NOTICE`.
