# Engine Avatars

Living avatars for **Engine**, a voice assistant for macOS. The first one is an orb that shows what the
assistant is doing and how it feels, from a 22 px icon up. Built with Three.js and GLSL.

![Two orbs in six states](docs/states.png)

There are four orbs, designed for 76 and 140 px:

- **Swarm**: thousands of pieces that change what they are. Dots at rest, waves for a voice, dashes for thought.
- **Weave**: a turning globe wrapped in wavy lines that cross diagonally. Their depth and pitch follow the state
  and the voice.
- **Mix** (an experiment): Weave, but for a voice its lines ride the heaving surface of Swarm's waves.
- **Mosaic** (an experiment): Mix, with wandering blots where the lines give way to Swarm's dots and dashes.

In all of them, the form winds up while thinking. While working it keeps refolding: torus, cube, hourglass, diamond.
For attention it draws the light around it in.

## Run it

```bash
npm install
npm run dev     # http://localhost:5199
npm test
```

Keys `1`-`6` switch the state, `Shift` + `1`-`8` the mood.

## How it works

Two independent layers are blended, never multiplied into separate animations:

- **Activity** (`idle`, `listening`, `thinking`, `working`, `speaking`, `attention`) sets colour, rhythm and energy.
- **Mood** (`neutral`, `joyful`, `playful`, `calm`, `focused`, `concerned`, `curious`, `grumpy`) is a set of
  deltas on top, scaled by intensity.

Voice loudness is kept as a short history, so it travels through the body as waves: inwards while
listening, outwards while speaking.

| File | Role |
|---|---|
| `src/avatar/types.ts` | The public contract |
| `src/avatar/looks.ts` | Art direction as data: start here to change the character |
| `src/avatar/motion.ts` | Easing, springs and phases: one frame of numbers, no DOM |
| `src/avatar/glsl.ts` | Shared shader code: surface, voice waves, glow, orbiting light |
| `src/avatar/body.ts` | What the orbs share: currents, voice waves, spiral, working forms |
| `src/avatar/swarm.ts`, `src/avatar/weave.ts` | The orbs (Mix and Mosaic are options of Weave) |
| `src/avatar/stage.ts` | One WebGL context shared by every avatar on the page |
| `src/avatar/mount.ts` | Frame loop, visibility, lifecycle |
| `src/playground/` | The sandbox |

## Use it

```ts
import { mountAvatar } from "./avatar";

const avatar = mountAvatar(canvas, { initial: "idle", orb: "swarm", theme: "dark", onStop: showFallback });
avatar?.setState("speaking");
avatar?.setMood("joyful", 0.6);
avatar?.setLevel(0.4); // 0..1, every frame
```

It returns `null` without WebGL. It draws nothing while hidden, runs at about 30 fps when idle, and loads
nothing from the network.
