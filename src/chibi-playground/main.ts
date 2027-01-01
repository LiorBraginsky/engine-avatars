/** Everything a host app has to try before it embeds the chibi, on one page. */
import {
  type Activity, type ChibiHandle, type ChibiOptions, IDLE_ACTS, mountAvatar, type Place, PLACES, type Theme,
} from "../../avatars/chibi/index.js";
import { el } from "../playground/dom";
import { fakeVoice, smoothLevel } from "../playground/level";
import "../spirit-playground/style.css";

const STATES: readonly Activity[] = ["idle", "listening", "thinking", "working", "speaking"];
/** How Engine moves its window to an edge. */
const GLIDE_MS = 420;
/** The canvas is this much larger than the body, as in Engine. */
const ROOM = 1.6;

const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const everyone: ChibiHandle[] = [];

function chibi(size: number, options: ChibiOptions = {}): { box: HTMLElement; handle: ChibiHandle | null } {
  const canvas = el("canvas");
  const box = el("div", {}, canvas);
  box.style.width = box.style.height = `${Math.round(size * ROOM)}px`;
  const handle = mountAvatar(canvas, { reducedMotion: reduce.matches, ...options, onStop: () => box.append("Stopped here.") });
  if (handle === null) box.append("Canvas is unavailable.");
  else everyone.push(handle);
  return { box, handle };
}

/** Buttons of which one is pressed. */
function choice<T extends string>(names: readonly T[], first: T | null, pick: (name: T) => void): HTMLElement {
  const buttons = names.map((name) =>
    el("button", {
      text: name, attrs: { "aria-pressed": String(name === first) },
      on: {
        click() {
          for (const b of buttons) b.setAttribute("aria-pressed", String(b.textContent === name));
          pick(name);
        },
      },
    }));
  return el("div", { class: "row" }, ...buttons);
}

function toggle(text: string, on: boolean, flip: (on: boolean) => void): HTMLElement {
  const button = el("button", {
    text, attrs: { "aria-pressed": String(on) },
    on: {
      click() {
        on = !on;
        button.setAttribute("aria-pressed", String(on));
        flip(on);
      },
    },
  });
  return button;
}

// One chibi in a window that the page moves, as Engine does.
const desk = el("div", { class: "desk dark" });
const main = chibi(140);
main.box.className = "window";
desk.append(main.box);
let voice = true;
let state: Activity = "idle";

function windowLeft(place: Spot): number {
  const width = main.box.offsetWidth, half = width / 2;
  if (place === "lie left") return width * LYING - half;
  if (place === "lie right") return desk.clientWidth - width * LYING - half;
  return (place === "left" ? 0 : place === "right" ? desk.clientWidth : desk.clientWidth / 2) - half;
}
/** Asleep, the whole body stays on the screen: the middle of the window is this part of it away from the edge. */
const LYING = 0.28;
type Spot = Place | "lie left" | "lie right";
let at: Spot = "free";
const put = (): void => { main.box.style.transform = `translateX(${windowLeft(at)}px)`; };
function glide(to: Place): void {
  main.handle?.setPlace(to);
  move(to);
}
function lie(side: "left" | "right" | null): void {
  if (side === null) main.handle?.setPlace("free");
  main.handle?.sleep(side);
  move(side === null ? "free" : `lie ${side}`);
}
function move(to: Spot): void {
  const from = windowLeft(at);
  at = to;
  main.box.animate(
    [{ transform: `translateX(${from}px)` }, { transform: `translateX(${windowLeft(to)}px)` }],
    { duration: reduce.matches ? 0 : GLIDE_MS, easing: "cubic-bezier(.3,0,.2,1)" },
  );
  put();
}
let level = 0;
let before = performance.now();
function talk(now: number): void {
  const heard = voice && state === "listening";
  level = smoothLevel(level, heard ? fakeVoice(now / 1000) : 0, now - before);
  before = now;
  main.handle?.setLevel(level);
  requestAnimationFrame(talk);
}
requestAnimationFrame(talk);
addEventListener("resize", put);

const one = el("section", {},
  el("h1", { text: "Chibi" }),
  el("p", { text: "The window is 224 px and the body about 140 px, as in Engine. The page moves the window in 420 ms and calls setPlace at the start." }),
  choice(STATES, state, (name) => {
    state = name;
    main.handle?.setState(name);
  }),
  choice(PLACES, "free", glide),
  el("div", { class: "row" },
    toggle("muted", false, (on) => main.handle?.setMuted(on)),
    toggle("peek", false, (on) => main.handle?.peek(on)),
    toggle("voice while listening", voice, (on) => { voice = on; }),
    toggle("reduced motion, everywhere", reduce.matches, (on) => { for (const h of everyone) h.setReducedMotion(on); }),
    toggle("light", false, (on) => { desk.className = `desk ${on ? "light" : "dark"}`; }),
  ),
  desk,
);
const extras = el("section", {},
  el("h2", { text: "Idle acts, and sleep with the back to an edge" }),
  choice(IDLE_ACTS, null, (name) => main.handle?.play(name)),
  choice(["sleep left", "sleep right", "wake up"], null, (name) => lie(name === "wake up" ? null : name === "sleep left" ? "left" : "right")),
);

/** Every state at the sizes it ships in. Nobody calls setLevel here: speaking has to move by itself. */
function sheet(theme: Theme): HTMLElement {
  const row = el("div", { class: `sheet ${theme}` });
  for (const initial of STATES) for (const size of [140, 76]) row.append(el("figure", {}, chibi(size, { initial, theme }).box, el("figcaption", { text: `${initial}, ${size}` })));
  for (const size of [140, 76]) row.append(el("figure", {}, chibi(size, { muted: true, theme }).box, el("figcaption", { text: `muted, ${size}` })));
  return row;
}

// Two windows that pass the chibi on: the second one continues the movement of the first.
const pair = [chibi(140, { initial: "working" }), chibi(140, { initial: "working" })] as const;
let shown = 0;
pair[1].box.style.visibility = "hidden";
const handOver = el("button", {
  text: "Hand over",
  on: {
    click() {
      const pose = pair[shown]!.handle?.pose();
      pair[shown]!.box.style.visibility = "hidden";
      shown = 1 - shown;
      pair[shown]!.handle?.paint(pose);
      pair[shown]!.box.style.visibility = "";
    },
  },
});

document.body.append(el("main", {},
  one, extras,
  el("section", {}, el("h2", { text: "Every state, with no voice level" }), sheet("dark"), sheet("light")),
  el("section", {}, el("h2", { text: "From one window to another" }), el("p", { text: "pose() of one canvas goes to paint() of the other." }), el("div", { class: "row" }, handOver), el("div", { class: "sheet dark" }, pair[0].box, pair[1].box)),
));
put();
