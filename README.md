# Engine Avatars

Living avatars for **Engine**, a voice assistant for macOS. The first one is an orb that shows what the
assistant is doing and how it feels, from a 22 px icon to a 320 px hero. Built with Three.js and GLSL.

![Three directions in six states](docs/states.png)

Three directions are being explored: **glass** (ribbons of light inside polished glass), **silk** (a soft,
deforming, pearlescent mesh) and **swarm** (motes that hold a shape together).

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
| `src/avatar/variants/` | One file per direction |
| `src/avatar/stage.ts` | One WebGL context shared by every avatar on the page |
| `src/avatar/mount.ts` | Frame loop, visibility, lifecycle |
| `src/playground/` | The sandbox |

## Use it

```ts
import { mountAvatar } from "./avatar";

const avatar = mountAvatar(canvas, { initial: "idle", variant: "glass", theme: "dark", onStop: showFallback });
avatar?.setState("speaking");
avatar?.setMood("joyful", 0.6);
avatar?.setLevel(0.4); // 0..1, every frame
```

It returns `null` without WebGL. It draws nothing while hidden, runs at about 30 fps when idle, and loads
nothing from the network.
