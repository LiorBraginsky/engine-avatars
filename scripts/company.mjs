/**
 * Renders the moving pictures of the main readme: `npm run company`. Needs ffmpeg and Google Chrome, or CHROME=path.
 *
 * The characters run on a clock that the script turns by hand, so every frame is even however slow the machine is.
 * `node scripts/company.mjs mage spirit` renders only those, `all` is the picture with everyone in it.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { createServer } from "vite";

const FPS = 20;
const FADE = 0.5; // seconds the end melts into the beginning, so a loop has no seam
const MODULES = {
  spirit: "/avatars/spirit/index.ts", chibi: "/avatars/chibi/index.ts", mage: "/avatars/mage/index.ts", orb: "/src/avatar/index.ts",
};
/** So that they look the same size side by side. */
const TUNING = { spirit: { size: 1.2 } };
const CAST = Object.keys(MODULES).filter((name) => existsSync(`.${MODULES[name]}`));
/** [seconds, label, what the host does] */
const TOGETHER = [[2, "idle"], [3.2, "listening"], [3.2, "thinking"], [7, "working"], [3.4, "speaking"], [0.8, "idle"]];
const ALONE = [
  [2, "idle"], [3, "listening"], [3, "thinking"], [9, "working"], [3, "speaking"],
  [3.6, "muted", { muted: true }], [1.2, "idle"], [2.4, "at the edge", { place: "right" }], [1.6, "at the edge", { place: "right", peek: true }], [1.2, "idle"],
];
const ORB = [[2, "idle"], [3, "listening"], [3, "thinking"], [7, "working"], [3, "speaking"], [2.6, "attention"], [0.8, "idle"]];
/** Glow turns blocky when only the changes between frames are stored, so all but the flat pixel art keep whole frames. */
const GLOW = ["libwebp", 62];
const PIXELS = ["libwebp_anim", 76];
const SCENES = {
  all: { cast: CAST, script: TOGETHER, cell: 320, room: 336, width: 320 * CAST.length, height: 400, codec: GLOW },
  ...Object.fromEntries(CAST.map((name) => [name, { cast: [name], script: ALONE, cell: 640, room: 480, width: 640, height: 480, codec: GLOW }])),
};
SCENES.mage.codec = PIXELS;
Object.assign(SCENES.orb, { script: ORB, cell: 520, room: 390, width: 520, height: 390 });

const asked = process.argv.slice(2);
const server = await createServer({ server: { port: 5198, strictPort: false }, logLevel: "error" });
await server.listen();
const where = process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" };
const browser = await chromium.launch({ ...where, args: ["--enable-unsafe-swiftshader"] });
const temp = mkdtempSync(join(tmpdir(), "company-"));
mkdirSync("docs/company", { recursive: true });

/** Until freeze() time is real, so that models can load. After it only turn() moves it. */
function handClock() {
  const real = { now: performance.now.bind(performance), date: Date.now, raf: requestAnimationFrame.bind(window), later: setTimeout.bind(window), never: clearTimeout.bind(window) };
  let now = null;
  let id = 1e6;
  const due = new Map();
  performance.now = () => now ?? real.now();
  Date.now = () => (now === null ? real.date() : Math.round(performance.timeOrigin + now));
  window.requestAnimationFrame = (f) => (now === null ? real.raf((t) => (now === null ? f(t) : due.set(++id, { at: 0, f }))) : (due.set(++id, { at: 0, f }), id));
  window.setTimeout = (f, ms = 0, ...rest) => {
    if (now === null) return real.later(() => (now === null ? f(...rest) : due.set(++id, { at: 0, f: () => f(...rest) })), ms);
    due.set(++id, { at: now + ms, f: () => f(...rest) });
    return id;
  };
  const drop = (key) => { if (!due.delete(key)) real.never(key); };
  window.clearTimeout = drop;
  window.cancelAnimationFrame = drop;
  window.freeze = () => { now = real.now(); };
  window.turn = (ms) => {
    now += ms;
    for (let round = 0; round < 2; round++) { // a timer that ends may ask for a frame
      for (const [key, job] of [...due]) if (job.at <= now && due.delete(key)) job.f(now);
    }
  };
  window.breathe = () => new Promise((done) => real.later(done, 0));
}

async function render(name) {
  const scene = SCENES[name];
  const page = await browser.newPage({ viewport: { width: scene.room * scene.cast.length, height: scene.room } });
  page.on("pageerror", (error) => console.error(name, error.message));
  await page.addInitScript(handClock);
  await page.route("**/stage.html", (route) => route.fulfill({ contentType: "text/html", body: "<!doctype html><body style='margin:0;display:flex'></body>" }));
  await page.goto(`${server.resolvedUrls.local[0]}stage.html`);
  await page.evaluate(async ({ scene, MODULES, TUNING }) => {
    const { fakeVoice, smoothLevel } = await import("/src/playground/level.ts");
    const cast = await Promise.all(scene.cast.map(async (who) => {
      const { mountAvatar } = await import(MODULES[who]);
      const canvas = document.createElement("canvas");
      canvas.style.cssText = `width:${scene.room}px;height:${scene.room}px;flex:none`;
      document.body.append(canvas);
      let handle;
      await new Promise((done, fail) => { handle = mountAvatar(canvas, { initial: "idle", theme: "dark", tuning: scene.cast.length > 1 ? TUNING[who] : undefined, onFirstDraw: done, onStop: () => fail(new Error(`${who} stopped`)) }); });
      return { who, canvas, handle };
    }));
    window.freeze();
    const sheet = Object.assign(document.createElement("canvas"), { width: scene.width, height: scene.height });
    const ctx = sheet.getContext("2d");
    const ease = (u) => (u < 0.5 ? 4 * u ** 3 : 1 - (2 - 2 * u) ** 3 / 2);
    let level = 0;
    let time = 0;
    let slide = 0;
    let goal = 0;
    let from = 0;
    let since = -9;
    const labelSize = Math.round(scene.cell / (scene.cast.length > 1 ? 17 : 26));
    window.act = (label, more = {}) => {
      const state = label === "muted" || label === "at the edge" ? "idle" : label;
      for (const { handle } of cast) {
        handle.setState(state);
        handle.setMuted?.(more.muted ?? false);
        handle.peek?.(more.peek ?? false);
      }
      const next = more.place === "right" ? 1 : 0;
      if (next === goal) return;
      for (const { handle } of cast) handle.setPlace?.(more.place ?? "free");
      from = slide;
      goal = next;
      since = time;
    };
    window.shoot = async (ms, label) => {
      time += ms / 1000;
      level = smoothLevel(level, label === "listening" || label === "speaking" ? fakeVoice(time) : 0, ms);
      for (const { who, handle } of cast) if (label === "listening" || who === "orb") handle.setLevel(level);
      window.turn(ms);
      await window.breathe();
      slide = from + (goal - from) * ease(Math.min(1, (time - since) / 0.42));
      const back = ctx.createLinearGradient(0, 0, 0, scene.height);
      back.addColorStop(0, "#343c4a");
      back.addColorStop(1, "#232934");
      ctx.fillStyle = back;
      ctx.fillRect(0, 0, scene.width, scene.height);
      cast.forEach(({ canvas }, i) => {
        const left = (i + 0.5) * scene.cell - scene.room / 2 + slide * (scene.width / 2);
        ctx.drawImage(canvas, Math.round(left), Math.round((scene.height - labelSize * 2 - scene.room) / 2), scene.room, scene.room);
      });
      ctx.font = `600 ${labelSize}px ui-monospace, "DejaVu Sans Mono", monospace`;
      ctx.textAlign = "center";
      ctx.fillStyle = "#c9d1dd";
      ctx.fillText(label, scene.width / 2, scene.height - labelSize * 1.3);
      return sheet.toDataURL("image/png").split(",")[1];
    };
  }, { scene, MODULES, TUNING });

  const dir = mkdtempSync(join(temp, "f-"));
  const file = (i) => join(dir, `${String(i).padStart(4, "0")}.png`);
  let i = 0;
  for (const [seconds, label, more] of scene.script) {
    await page.evaluate(([label, more]) => window.act(label, more), [label, more]);
    for (let left = Math.round(seconds * FPS); left > 0; left--) writeFileSync(file(i++), await page.evaluate(([ms, label]) => window.shoot(ms, label), [1000 / FPS, label]), "base64");
  }
  await page.close();
  const out = `docs/company/${name}.webp`;
  const length = i / FPS;
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", String(FPS), "-i", join(dir, "%04d.png"), "-filter_complex",
    `[0]split[a][b];[a]trim=start=${FADE},setpts=PTS-STARTPTS[a];[b]trim=end=${FADE},setpts=PTS-STARTPTS[b];[a][b]xfade=duration=${FADE}:offset=${length - 2 * FADE},format=yuva420p`,
    "-c:v", scene.codec[0], "-loop", "0", "-quality", String(scene.codec[1]), "-compression_level", "4", out]);
  console.log(out, `${length} s`, `${(statSync(out).size / 1e6).toFixed(1)} MB`);
  if (process.env.KEEP) console.log(dir);
}

for (const name of asked.length > 0 ? asked : Object.keys(SCENES)) await render(name);
await browser.close();
await server.close();
if (!process.env.KEEP) rmSync(temp, { recursive: true });
