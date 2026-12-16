import { ACTIVITIES, MOODS, mountAvatar, VARIANTS, type Activity, type AvatarHandle, type Mood, type Theme, type Variant } from "../avatar";
import { el } from "./dom";
import { fakeVoice, type LevelSource, type Mic, openMic, smoothLevel } from "./level";
import "./style.css";

type View = "compare" | "focus" | "matrix";

interface Settings {
  view: View;
  variant: Variant;
  state: Activity;
  mood: Mood;
  intensity: number;
  level: number;
  source: LevelSource;
  theme: Theme;
  reduced: boolean;
}

const KEY = "engine-avatars";
const DEFAULTS: Settings = {
  view: "compare", variant: "glass", state: "idle", mood: "neutral", intensity: 0.8, level: 0, source: "manual",
  theme: matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark",
  reduced: matchMedia("(prefers-reduced-motion: reduce)").matches,
};
const ABOUT: Record<Variant, string> = {
  glass: "Ribbons of light inside polished glass",
  silk: "A soft, living, pearlescent form",
  swarm: "Motes that hold a shape together",
};

/** Settings survive every hot reload, so an edit shows up in the state being looked at. */
const s: Settings = load();
let mic: Mic | undefined;
let tour: ReturnType<typeof setInterval> | undefined;

interface Placed {
  handle: AvatarHandle;
  /** Fixed by the matrix; otherwise follows the controls. */
  fixed: boolean;
}
let placed: Placed[] = [];

function load(): Settings {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) ?? "{}") as Partial<Settings>;
    return { ...DEFAULTS, ...saved, source: saved.source === "voice" ? "voice" : "manual" };
  } catch {
    return { ...DEFAULTS };
  }
}

function orb(size: number, variant: Variant, fixed?: { state: Activity; mood: Mood }): HTMLElement {
  const canvas = el("canvas", { class: "orb" });
  canvas.style.width = canvas.style.height = size > 200 ? `min(${size}px, var(--hero))` : `${size}px`;
  const handle = mountAvatar(canvas, {
    variant, initial: fixed?.state ?? s.state, theme: s.theme, reducedMotion: s.reduced,
    onStop: () => canvas.classList.add("lost"),
  });
  if (handle === null) return el("span", { class: "lost", text: "No WebGL" });
  handle.setMood(fixed?.mood ?? s.mood, s.intensity);
  placed.push({ handle, fixed: fixed !== undefined });
  return canvas;
}

// Views

function compareView(): HTMLElement {
  return el("main", { class: "compare" }, ...VARIANTS.map((v, i) =>
    el("section", {},
      el("button", { class: "hero", title: `Open ${v}`, on: { click: () => set({ view: "focus", variant: v }) } }, orb(260, v)),
      el("h2", { text: `${i + 1}. ${v}` }),
      el("p", { text: ABOUT[v] }),
      el("div", { class: "sizes" }, ...[76, 32, 28, 22].map((px) => el("figure", {}, orb(px, v), el("figcaption", { text: String(px) })))),
    )));
}

function focusView(): HTMLElement {
  const v = s.variant;
  return el("main", { class: "focus" },
    el("div", { class: "hero" }, orb(320, v)),
    el("div", { class: "places" },
      el("figure", {}, el("div", { class: "palette" }, orb(22, v), el("span", { text: "Ask Engine anything…" }), el("kbd", { text: "⌥ Space" })), el("figcaption", { text: "Palette, 22 px" })),
      el("figure", {}, el("div", { class: "strip" }, orb(28, v), el("span", { class: "label" })), el("figcaption", { text: "Widget strip, 28 px" })),
      el("figure", {}, el("div", { class: "pill" }, orb(32, v), el("div", {}, el("b", { class: "label" }), el("span", { text: "Engine" }))), el("figcaption", { text: "Voice pill, 32 px" })),
      el("figure", {}, orb(76, v), el("figcaption", { text: "Onboarding, 76 px" })),
      el("figure", {}, orb(160, v), el("figcaption", { text: "Large, 160 px" })),
    ));
}

function matrixView(): HTMLElement {
  const grid = el("main", { class: "matrix" }, el("span"), ...MOODS.map((m) => el("b", { text: m })));
  for (const state of ACTIVITIES) {
    grid.append(el("b", { text: state }));
    for (const mood of MOODS) {
      grid.append(el("button", { title: `${state} + ${mood}`, on: { click: () => set({ view: "focus", state, mood }) } }, orb(92, s.variant, { state, mood })));
    }
  }
  return grid;
}

// Controls

function segmented<T extends string>(label: string, key: keyof Settings, values: readonly T[], keys?: (i: number) => string): HTMLElement {
  return el("div", { class: "seg", attrs: { role: "group", "aria-label": label } }, el("label", { text: label }),
    ...values.map((v, i) => el("button", {
      attrs: { "data-key": key, "data-value": v }, title: keys ? `Key ${keys(i)}` : "", text: v,
      on: { click: () => { stopTour(); set({ [key]: v } as Partial<Settings>); } },
    })));
}

function slider(label: string, key: "intensity" | "level"): HTMLElement {
  const input = el("input", { attrs: { type: "range", min: "0", max: "1", step: "0.01", "data-slider": key, "aria-label": label } });
  input.addEventListener("input", () => set(key === "level" ? { level: input.valueAsNumber, source: "manual" } : { intensity: input.valueAsNumber }));
  return el("div", { class: "slider" }, el("label", { text: label }), input);
}

function controls(): HTMLElement {
  const toggle = (id: string, text: string, click: () => void): HTMLElement =>
    el("button", { class: "toggle", attrs: { "data-toggle": id }, text, on: { click } });
  return el("footer", {},
    el("div", { class: "row" },
      segmented("View", "view", ["compare", "focus", "matrix"] satisfies View[]),
      segmented("Orb", "variant", VARIANTS),
      el("div", { class: "spacer" }),
      toggle("tour", "Play a conversation", () => (tour ? stopTour() : startTour())),
      toggle("reduced", "Reduced motion", () => set({ reduced: !s.reduced })),
      toggle("theme", "Light", () => set({ theme: s.theme === "light" ? "dark" : "light" })),
    ),
    el("div", { class: "row" }, segmented("State", "state", ACTIVITIES, (i) => String(i + 1))),
    el("div", { class: "row" }, segmented("Mood", "mood", MOODS, (i) => `Shift ${i + 1}`), slider("Intensity", "intensity")),
    el("div", { class: "row" },
      slider("Level", "level"),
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
    set({ state, mood, source, level: 0 });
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
  if (before.view !== s.view || (before.variant !== s.variant && s.view !== "compare")) render();
  sync();
}

function sync(): void {
  document.documentElement.dataset["theme"] = s.theme;
  for (const b of document.querySelectorAll<HTMLElement>("[data-key]")) {
    b.setAttribute("aria-pressed", String(s[b.dataset["key"] as keyof Settings] === b.dataset["value"]));
  }
  const on: Record<string, boolean> = { tour: tour !== undefined, reduced: s.reduced, theme: s.theme === "light", voice: s.source === "voice", mic: s.source === "mic" };
  for (const b of document.querySelectorAll<HTMLElement>("[data-toggle]")) b.setAttribute("aria-pressed", String(on[b.dataset["toggle"]!]));
  document.querySelector<HTMLInputElement>("[data-slider=intensity]")!.valueAsNumber = s.intensity;
  for (const n of document.querySelectorAll(".label")) n.textContent = s.state;
  for (const { handle, fixed } of placed) {
    if (!fixed) {
      handle.setState(s.state);
      handle.setMood(s.mood, s.intensity);
    }
    handle.setTheme(s.theme);
    handle.setReducedMotion(s.reduced);
  }
}

function render(): void {
  for (const p of placed) p.handle.destroy();
  placed = [];
  const view = { compare: compareView, focus: focusView, matrix: matrixView }[s.view]();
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
  else if (state) set({ state });
});

document.body.append(el("main"), controls());
render();
sync();
runLevel();
