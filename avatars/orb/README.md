# Orb

| idle | listening | thinking |
|---|---|---|
| ![idle](previews/idle.gif) | ![listening](previews/listening.gif) | ![thinking](previews/thinking.gif) |
| **working** | **speaking** | **attention** |
| ![working](previews/working.gif) | ![speaking](previews/speaking.gif) | ![attention](previews/attention.gif) |

## States and moods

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

![Every state at 140 and 76 pixels](../../docs/states.png)

## Files

| File | |
|---|---|
| `mount-avatar.js` | The orb with Three.js inside, an ES module: 556 KB, 141 KB gzipped |
| `mount-avatar.d.ts`, `types.d.ts` | Its types |
| `THREE-LICENSE.txt` | Three.js is MIT: ship this notice with the app |
| `previews/` | For people only, the app does not need them |

`mount-avatar.js` and `types.d.ts` are built by `npm run build:module`. Do not edit them by hand.

## Use

```ts
import { mountAvatar } from "./mount-avatar.js";

const orb = mountAvatar(canvas, {
  initial: "idle",
  theme: "dark",
  reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
  onFirstDraw: hideFallback,
  onStop: showFallback,
});
```

`mountAvatar` returns `null` when WebGL is unavailable: keep your fallback then.

| Call | Meaning |
|---|---|
| `setState(state)` | `idle`, `listening`, `thinking`, `working`, `speaking`, `attention` |
| `setLevel(level)` | Voice loudness 0..1, already smoothed. The microphone while listening, the assistant's voice while speaking. It keeps the last value, so send 0 when the voice ends |
| `setMood(mood, intensity)` | `neutral`, `joyful`, `playful`, `calm`, `focused`, `concerned`, `curious`, `grumpy`, with intensity 0..1 |
| `setTheme(theme)` | `light` or `dark` |
| `setReducedMotion(on)` | A quiet version of every state |
| `wake()` | The window is shown again: draw now |
| `destroy()` | Frees everything. The last orb on the page also frees the WebGL context |

## Good to know

- **Size** comes from CSS: give the canvas a width and height. Made for 76 and 140 px, sharp up to 320, and
  simplified below 76 so that colour and outline still read at 22.
- **Background** is transparent. The glow needs a little room, so the body fills about two thirds of the canvas.
- **Several orbs** share one WebGL context.
- **Hidden means idle for real**: nothing is drawn while the window is hidden or the canvas is out of view.
- **Giving up**: `onStop` is called when the WebGL context is lost, or when the canvas has been out of the
  document for about two seconds. Mount again to bring it back.
- **Security**: no network, no `eval`, no `innerHTML`. Runs under `default-src 'none'; script-src 'self'`.
- **`grumpy`** is a joke, never aimed at the person. Whether it may appear is the host app's decision.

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
