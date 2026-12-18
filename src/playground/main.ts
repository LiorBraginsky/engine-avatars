import { ACTIVITIES, MOODS, mountAvatar, ORBS, type Activity, type AvatarHandle, type Mood, type Orb, type Theme } from "../avatar";
import { el } from "./dom";
import { fakeVoice, type LevelSource, type Mic, openMic, smoothLevel } from "./level";
import "./style.css";

type View = "voice" | "all" | "orb" | "states" | "moods";

interface Settings {
  view: View;
  orb: Orb;
  state: Activity;
  mood: Mood;
  level: number;
  source: LevelSource;
  theme: Theme;
  reduced: boolean;
}

/** Rename to make everyone start from DEFAULTS again, e.g. when the focus of the work moves. */
const KEY = "engine-avatars:mosaic";
const DEFAULTS: Settings = {
  view: "voice", orb: "mosaic", state: "speaking", mood: "neutral", level: 0, source: "voice",
  theme: matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark",
  reduced: matchMedia("(prefers-reduced-motion: reduce)").matches,
};
const VIEWS = ["voice", "all", "orb", "states", "moods"] as const satisfies readonly View[];
/** The two sizes the orb is designed for. */
const LARGE = 140;
const SMALL = 76;
/** How strongly moods are shown. Engine may pass any strength from 0 to 1. */
const MOOD_STRENGTH = 0.8;
/** Bigger than it will ever ship, to judge the detail. */
const CLOSE_UP = 340;
const VOICE = 250;

/** Settings survive every hot reload, so an edit shows up in the state being looked at. */
const s: Settings = load();
let mic: Mic | undefined;
let tour: ReturnType<typeof setInterval> | undefined;

interface Placed {
  handle: AvatarHandle;
  /** Set by the overview it sits in; whatever is missing follows the controls. */
  fixed: { state?: Activity; mood?: Mood };
}
let placed: Placed[] = [];

function load(): Settings {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) ?? "{}") as Partial<Settings>;
    return { ...DEFAULTS, ...saved, source: saved.source === "manual" ? "manual" : "voice", view: VIEWS.find((v) => v === saved.view) ?? DEFAULTS.view };
  } catch {
    return { ...DEFAULTS };
  }
}

function orb(size: number, fixed?: { state?: Activity; mood?: Mood; orb?: Orb }): HTMLElement {
  const canvas = el("canvas", { class: "orb" });
  canvas.style.width = canvas.style.height = `${size}px`;
  const handle = mountAvatar(canvas, {
    orb: fixed?.orb ?? s.orb, initial: fixed?.state ?? s.state, theme: s.theme, reducedMotion: s.reduced,
    onStop: () => canvas.classList.add("lost"),
  });
  if (handle === null) return el("span", { class: "lost", text: "No WebGL" });
  handle.setMood(fixed?.mood ?? s.mood, MOOD_STRENGTH);
  placed.push({ handle, fixed: fixed ?? {} });
  return canvas;
}

// Views

const ABOUT: Record<Orb, string> = {
  swarm: "Dots at rest, waves for a voice, dashes for thought",
  weave: "A turning globe of crossing waves",
  mix: "Weave's lines on Swarm's heaving surface",
  mosaic: "Mix, with blots of dots and dashes",
};

/** The two voice states side by side: hearing draws the waves in, talking sends them out. */
function voiceView(): HTMLElement {
  return el("main", { class: "both" }, ...(["listening", "speaking"] as const).map((state) =>
    el("button", { title: `Open ${state}`, on: { click: () => set({ view: "orb", state }) } },
      orb(VOICE, { state }),
      el("div", { class: "pair" }, orb(LARGE, { state }), orb(SMALL, { state })),
      el("b", { text: state }))));
}

function allView(): HTMLElement {
  return el("main", { class: "both" }, ...ORBS.map((kind) =>
    el("button", { title: `Open ${kind}`, on: { click: () => set({ view: "orb", orb: kind }) } },
      el("div", { class: "pair" }, orb(LARGE, { orb: kind }), orb(SMALL, { orb: kind })),
      el("b", { text: kind }), el("span", { text: ABOUT[kind] }))));
}

function orbView(): HTMLElement {
  return el("main", { class: "orbs" },
    orb(CLOSE_UP),
    el("div", { class: "pair" },
      el("figure", {}, orb(LARGE), el("figcaption", { text: `${LARGE} px` })),
      el("figure", {}, orb(SMALL), el("figcaption", { text: `${SMALL} px` }))));
}

function statesView(): HTMLElement {
  return el("main", { class: "states" }, ...ACTIVITIES.map((state) =>
    el("button", { title: `Open ${state}`, on: { click: () => set({ view: "orb", state }) } },
      orb(LARGE, { state }), orb(SMALL, { state }), el("b", { text: state }))));
}

function moodsView(): HTMLElement {
  const grid = el("main", { class: "matrix" }, el("span"), ...MOODS.map((m) => el("b", { text: m })));
  for (const state of ACTIVITIES) {
    grid.append(el("b", { text: state }));
    for (const mood of MOODS) {
      grid.append(el("button", { title: `${state} + ${mood}`, on: { click: () => set({ view: "orb", state, mood }) } }, orb(SMALL, { state, mood })));
    }
  }
  return grid;
}

// Controls

function segmented<T extends string>(label: string, key: keyof Settings, values: readonly T[], keys?: (i: number) => string): HTMLElement {
  return el("div", { class: "seg", attrs: { role: "group", "aria-label": label } }, el("label", { text: label }),
    ...values.map((v, i) => el("button", {
      attrs: { "data-key": key, "data-value": v }, title: keys ? `Key ${keys(i)}` : "", text: v,
      on: { click: () => { stopTour(); set({ ...(key === "state" ? followState() : {}), [key]: v } as Partial<Settings>); } },
    })));
}

/** Some views show fixed states: choosing one there opens the orb itself. */
function followState(): Partial<Settings> {
  return s.view === "orb" || s.view === "all" ? {} : { view: "orb" };
}

function levelSlider(): HTMLElement {
  const input = el("input", { attrs: { type: "range", min: "0", max: "1", step: "0.01", "data-slider": "level", "aria-label": "Level" } });
  input.addEventListener("input", () => set({ level: input.valueAsNumber, source: "manual" }));
  return el("div", { class: "slider" }, el("label", { text: "Level" }), input);
}

function controls(): HTMLElement {
  const toggle = (id: string, text: string, click: () => void): HTMLElement =>
    el("button", { class: "toggle", attrs: { "data-toggle": id }, text, on: { click } });
  return el("footer", {},
    el("div", { class: "row" },
      segmented("View", "view", VIEWS),
      segmented("Orb", "orb", ORBS),
      el("div", { class: "spacer" }),
      toggle("tour", "Play a conversation", () => (tour ? stopTour() : startTour())),
      toggle("reduced", "Reduced motion", () => set({ reduced: !s.reduced })),
      toggle("theme", "Light", () => set({ theme: s.theme === "light" ? "dark" : "light" })),
    ),
    el("div", { class: "row" }, segmented("State", "state", ACTIVITIES, (i) => String(i + 1))),
    el("div", { class: "row" }, segmented("Mood", "mood", MOODS, (i) => `Shift ${i + 1}`)),
    el("div", { class: "row" },
      levelSlider(),
      toggle("voice", "Simulated voice", () => set({ source: s.source === "voice" ? "manual" : "voice" })),
      // The single-file page is viewed in a frame that cannot use the microphone.
      ...(import.meta.env.MODE === "artifact" ? [] : [toggle("mic", "Microphone", () => void toggleMic())]),
      el("span", { class: "note", attrs: { "aria-live": "polite" } }),
    ));
}

async function toggleMic(): Promise<void> {
  const note = document.querySelector(".note")!;
  if (s.source === "mic") return set({ source: "manual" });
  try {
    mic = await openMic();
    note.textContent = "";
    set({ source: "mic", state: "listening" });
  } catch {
    note.textContent = "The browser blocked the microphone. Allow it in the address bar and try again.";
  }
}

/** A short scripted exchange: shows the transitions the way Engine will trigger them. */
const SCRIPT: readonly (readonly [beats: number, state: Activity, mood: Mood, source: LevelSource])[] = [
  [3, "idle", "neutral", "manual"], [5, "listening", "neutral", "voice"], [3, "thinking", "curious", "manual"],
  [5, "working", "focused", "manual"], [6, "speaking", "joyful", "voice"], [3, "idle", "calm", "manual"],
  [4, "attention", "neutral", "manual"], [4, "speaking", "playful", "voice"], [3, "listening", "concerned", "voice"], [4, "speaking", "concerned", "voice"],
];
function startTour(): void {
  let step = 0;
  let left = 0;
  const tick = (): void => {
    if (left-- > 0) return;
    const [beats, state, mood, source] = SCRIPT[step++ % SCRIPT.length]!;
    left = beats - 1;
    set({ ...followState(), state, mood, source, level: 0 });
  };
  tick();
  tour = setInterval(tick, 1000);
  sync();
}
function stopTour(): void {
  clearInterval(tour);
  tour = undefined;
  sync();
}

// State

function set(next: Partial<Settings>): void {
  const before = { ...s };
  Object.assign(s, next);
  try {
    sessionStorage.setItem(KEY, JSON.stringify(s));
  } catch { /* storage may be blocked in an embedded page: settings just don't survive a reload */ }
  if (before.source === "mic" && s.source !== "mic") {
    mic?.stop();
    mic = undefined;
  }
  if (before.view !== s.view || (before.orb !== s.orb && s.view !== "all")) render();
  sync();
}

function sync(): void {
  document.documentElement.dataset["theme"] = s.theme;
  for (const b of document.querySelectorAll<HTMLElement>("[data-key]")) {
    b.setAttribute("aria-pressed", String(s[b.dataset["key"] as keyof Settings] === b.dataset["value"]));
  }
  const on: Record<string, boolean> = { tour: tour !== undefined, reduced: s.reduced, theme: s.theme === "light", voice: s.source === "voice", mic: s.source === "mic" };
  for (const b of document.querySelectorAll<HTMLElement>("[data-toggle]")) b.setAttribute("aria-pressed", String(on[b.dataset["toggle"]!]));
  for (const { handle, fixed } of placed) {
    handle.setState(fixed.state ?? s.state);
    handle.setMood(fixed.mood ?? s.mood, MOOD_STRENGTH);
    handle.setTheme(s.theme);
    handle.setReducedMotion(s.reduced);
  }
}

function render(): void {
  for (const p of placed) p.handle.destroy();
  placed = [];
  const view = { voice: voiceView, all: allView, orb: orbView, states: statesView, moods: moodsView }[s.view]();
  document.querySelector("main")!.replaceWith(view);
}

function runLevel(): void {
  let level = 0;
  let last = performance.now();
  const bar = document.querySelector<HTMLInputElement>("[data-slider=level]")!;
  const frame = (now: number): void => {
    const target = s.source === "mic" ? (mic?.read() ?? 0) : s.source === "voice" ? fakeVoice(now / 1000) : s.level;
    level = smoothLevel(level, target, now - last);
    if (level < 0.005) level = 0;
    last = now;
    bar.valueAsNumber = s.source === "manual" ? s.level : level;
    for (const { handle } of placed) handle.setLevel(level);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

addEventListener("keydown", (e) => {
  const i = /^Digit([1-8])$/.exec(e.code)?.[1];
  if (i === undefined || e.metaKey || e.ctrlKey || e.altKey) return;
  const state = ACTIVITIES[Number(i) - 1];
  stopTour();
  if (e.shiftKey) set({ mood: MOODS[Number(i) - 1]! });
  else if (state) set({ ...followState(), state });
});

document.body.append(el("main"), controls());
render();
sync();
runLevel();
