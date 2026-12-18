/**
 * Renders the GIFs and the screenshot for the readmes: `npm run previews`.
 *
 * Frames are stepped by hand, not recorded, so every run is even. Needs Google Chrome and ffmpeg.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { createServer } from "vite";

const FPS = 20; // GIF counts time in hundredths of a second, so 30 would be uneven
const FADE = 0.6; // seconds the end melts into the beginning, so a loop has no seam
const BACKGROUND = "#101116";
/** [seconds, activity, mood, talking] */
const CONVERSATION = [
  [1.2, "idle", "neutral", false], [2.2, "listening", "neutral", true], [1.8, "thinking", "curious", false],
  [3.8, "working", "focused", false], [2.4, "speaking", "joyful", true], [1.8, "attention", "neutral", false], [0.6, "idle", "neutral", false],
];
const STATES = [["idle", 4], ["listening", 3.6], ["thinking", 3.6], ["working", 7.6], ["speaking", 3.6], ["attention", 5.6]];

const server = await createServer({ server: { port: 5198, strictPort: true }, logLevel: "error" });
await server.listen();
const browser = await chromium.launch({ channel: "chrome", args: ["--enable-gpu", "--use-angle=metal"] });
const page = await browser.newPage();
await page.goto("http://localhost:5198/");
await page.evaluate(() => document.body.replaceChildren());

async function frames(script, size) {
  return page.evaluate(async ({ script, size, FPS, FADE, BACKGROUND }) => {
    const { Motion } = await import("/src/avatar/motion.ts");
    const { joinStage } = await import("/src/avatar/stage.ts");
    const { fakeVoice, smoothLevel } = await import("/src/playground/level.ts");
    const stage = joinStage(() => {});
    const canvas = () => Object.assign(document.createElement("canvas"), { width: size, height: size }).getContext("2d");
    const orb = canvas();
    const motion = new Motion(script[0][1], 0.3);
    for (let i = 0; i < 200; i++) motion.step(1 / 60); // settled, as if it had been there for a while
    const shots = [];
    let level = 0;
    let time = 0;
    const fade = Math.round(FADE * FPS);
    const total = script.reduce((sum, [s]) => sum + Math.round(s * FPS), 0);
    for (let i = 0; i < total + fade; i++) {
      let at = i;
      const now = script.find(([s]) => (at -= Math.round(s * FPS)) < 0) ?? script.at(-1);
      motion.setState(now[1]);
      motion.setMood(now[2], 0.8);
      for (let k = 0; k < 2; k++) {
        time += 0.5 / FPS;
        level = smoothLevel(level, now[3] ? fakeVoice(time) : 0, 500 / FPS);
        motion.setLevel(level);
        motion.step(0.5 / FPS);
      }
      stage.draw(orb, motion.frame, 0, size / 2);
      const shot = canvas();
      shot.fillStyle = BACKGROUND;
      shot.fillRect(0, 0, size, size);
      shot.drawImage(orb.canvas, 0, 0);
      shots.push(shot);
    }
    for (let i = 0; i < fade; i++) { // what follows the end lies over the beginning and fades away
      shots[i].globalAlpha = 1 - (i + 1) / (fade + 1);
      shots[i].drawImage(shots[total + i].canvas, 0, 0);
    }
    stage.release();
    return shots.slice(0, total).map((c) => c.canvas.toDataURL().split(",")[1]);
  }, { script, size, FPS, FADE, BACKGROUND });
}

const temp = mkdtempSync(join(tmpdir(), "previews-"));
/** Every frame gets its own palette: the states share no colours. */
async function gif(file, script, size, colors) {
  const dir = mkdtempSync(join(temp, "f-"));
  (await frames(script, size)).forEach((png, i) => writeFileSync(join(dir, `${String(i).padStart(4, "0")}.png`), png, "base64"));
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", String(FPS), "-i", join(dir, "%04d.png"), "-filter_complex",
    `split[a][b];[a]palettegen=max_colors=${colors}:stats_mode=single[p];[b][p]paletteuse=dither=none:new=1`, file]);
  console.log(file);
}

mkdirSync("avatars/orb/previews", { recursive: true });
mkdirSync("docs", { recursive: true });
for (const [state, seconds] of STATES) {
  await gif(`avatars/orb/previews/${state}.gif`, [[seconds, state, "neutral", state === "listening" || state === "speaking"]], 240, 64);
}
await gif("docs/conversation.gif", CONVERSATION, 280, 64);

// The screenshot: every state at the size it ships in.
const shot = await browser.newPage({ viewport: { width: 1180, height: 620 }, deviceScaleFactor: 2, colorScheme: "dark" });
await shot.goto("http://localhost:5198/");
await shot.locator('[data-value="states"]').click();
await shot.waitForTimeout(2500);
await shot.locator("main").screenshot({ path: "docs/states.png" });

await browser.close();
await server.close();
rmSync(temp, { recursive: true });
