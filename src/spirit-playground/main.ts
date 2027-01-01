/** Everything a host app has to try before it embeds the spirit, on one page. */
import {
  type Activity, FIGURE_NAMES, type FigureName, IDLE_ACTS, mountAvatar, type Place, PLACES, type SpiritHandle, type SpiritOptions, type Theme,
} from "../../avatars/spirit/index.js";
import { el } from "../playground/dom";
import { fakeVoice, smoothLevel } from "../playground/level";
import "./style.css";

const STATES: readonly Activity[] = ["idle", "listening", "thinking", "working", "speaking"];
/** How Engine moves its window to an edge. */
const GLIDE_MS = 420;
/** The canvas is this much larger than the body, as in Engine. */
const ROOM = 1.6;

const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const everyone: SpiritHandle[] = [];

function spirit(size: number, options: SpiritOptions = {}): { box: HTMLElement; handle: SpiritHandle | null } {
  const canvas = el("canvas");
  const box = el("div", {}, canvas);
  box.style.width = box.style.height = `${Math.round(size * ROOM)}px`;
  const handle = mountAvatar(canvas, { reducedMotion: reduce.matches, ...options, onStop: () => box.append("He could not start here.") });
  if (handle === null) box.append("WebGL is unavailable.");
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

// One spirit in a window that the page moves, as Engine does.
const desk = el("div", { class: "desk dark" });
const main = spirit(140);
main.box.className = "window";
desk.append(main.box);
let voice = true;
let state: Activity = "idle";

function windowLeft(place: Place): number {
  const half = main.box.offsetWidth / 2;
  return (place === "left" ? 0 : place === "right" ? desk.clientWidth : desk.clientWidth / 2) - half;
}
let at: Place = "free";
const put = (): void => { main.box.style.transform = `translateX(${windowLeft(at)}px)`; };
function glide(to: Place): void {
  const from = windowLeft(at);
  at = to;
  main.handle?.setPlace(to);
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

const figures = ["all", ...FIGURE_NAMES] as const;
const one = el("section", {},
  el("h1", { text: "Forest spirit" }),
  el("p", { text: "The window is 224 px and the body about 140 px, as in Engine. The page moves the window in 420 ms and calls setPlace at the start." }),
  choice(STATES, state, (name) => {
    state = name;
    main.handle?.setState(name);
  }),
  choice(PLACES, at, glide),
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
  el("h2", { text: "Figures while working, and idle acts" }),
  choice(figures, "all", (name) => main.handle?.setFigures(name === "all" ? null : [name as FigureName])),
  choice(IDLE_ACTS, null, (name) => main.handle?.play(name)),
);

/** Every state at the sizes it ships in. Nobody calls setLevel here: speaking has to move by itself. */
function sheet(theme: Theme): HTMLElement {
  const row = el("div", { class: `sheet ${theme}` });
  for (const initial of STATES) for (const size of [140, 76]) row.append(el("figure", {}, spirit(size, { initial, theme }).box, el("figcaption", { text: `${initial}, ${size}` })));
  for (const size of [140, 76]) row.append(el("figure", {}, spirit(size, { muted: true, theme }).box, el("figcaption", { text: `muted, ${size}` })));
  return row;
}

// Two windows that pass him on: the second one continues the movement of the first.
const pair = [spirit(140, { initial: "working" }), spirit(140, { initial: "working" })] as const;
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
