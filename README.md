# Engine Avatars

An animated orb: the face of **Engine**, a voice assistant for macOS. It shows what the assistant is doing,
how it feels, and how loud the voice is. Drawn live with Three.js and custom shaders.

<p align="center"><img src="docs/conversation.gif" width="280" alt="The orb going through a conversation: idle, listening, thinking, working, speaking, attention"></p>

![Every state at 140 and 76 pixels](docs/states.png)

| State | What you see |
|---|---|
| `idle` | A calm globe wrapped in crossing lines |
| `listening` | The surface heaves softly, and your voice travels **inwards** |
| `thinking` | The lines wind into a vortex |
| `working` | The whole body refolds: torus, cube, hourglass, diamond |
| `speaking` | Tall waves, and the voice travels **outwards** |
| `attention` | Light streams in and the face sinks into a funnel |

In every state but `idle`, blots of dots wander over the globe, and everywhere but `idle` and `working` dashes join them.
Eight moods lie on top of any state: `neutral`, `joyful`, `playful`, `calm`, `focused`, `concerned`, `curious`, `grumpy`.

## The forest spirit

A second character with the same contract: a 3D body on a skeleton that hides behind the edge of the screen,
shapes figures of light while it works, and covers its ears when muted.

![Idle, listening, thinking, working, speaking, muted](docs/spirit-states.png)

Copy [`avatars/spirit`](avatars/spirit) and read its [README](avatars/spirit/README.md). `npm run dev`, then
http://localhost:5199/spirit.html, shows every state.

## The pixel mage

A third character with the same contract: a 2D wizard on a grid of whole pixels, 12 drawings a second, no WebGL and no
dependencies. He writes spells in a book while he works and dashes to the edge of the screen.

![Idle, listening, thinking, working, speaking, muted](docs/mage-states.png)

Copy [`avatars/mage`](avatars/mage) and read its [README](avatars/mage/README.md). Every state is at
http://localhost:5199/mage.html.

## Put the orb in an app

Copy the folder [`avatars/orb`](avatars/orb). It is one JavaScript file with its types, and needs nothing else.

```ts
import { mountAvatar } from "./avatars/orb/mount-avatar.js";

const orb = mountAvatar(canvas, { initial: "idle", theme: "dark", onStop: showFallback });
orb?.setState("speaking");
orb?.setMood("joyful", 0.6);
orb?.setLevel(0.4); // voice loudness 0..1, every frame
```

The full contract is in [`avatars/orb/README.md`](avatars/orb/README.md).

## Performance

Measured on an M1 Pro in a real `WKWebView` at 2x, the engine a Tauri app uses on macOS:

| | Frame rate | Web process | GPU process |
|---|---|---|---|
| 22 px, idle | 20 fps | 3.8 % | 3.2 % |
| 140 px, idle | 30 fps | 5.0 % | 4.8 % |
| 140 px, speaking | 60 fps | 5.8 % | 7.6 % |
| 320 px, speaking | 60 fps | 6.6 % | 8.8 % |
| 140 + 76 + 32 px, all speaking | 60 fps | 6.2 % | 18.0 % |
| Window hidden | 0 fps | | |

Percentages are of one CPU core. No frame came late in any speaking run. One frame takes about 0.5 ms at
140 px and under 1 ms at 320 px. The first orb on a page takes about 0.2 s to appear, while its shaders compile.

## Work on it

```bash
npm install
npm run dev            # the playground, http://localhost:5199
npm test
npm run build:module   # rebuilds avatars/orb
npm run previews       # redraws the GIFs and the screenshot (needs Google Chrome and ffmpeg)
```

In the playground, keys `1`-`6` switch the state and `Shift` + `1`-`8` the mood. A voice can be simulated, or
taken from the microphone.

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
| The pixel mage: pixel art, pictures and look | The same terms, [in his folder](avatars/mage/CHARACTER-LICENSE.md) |

[NOTICE](NOTICE) names the exact files. A new character gets a copy of `CHARACTER-LICENSE.md` in its own folder, unchanged,
and an entry in `NOTICE`.
