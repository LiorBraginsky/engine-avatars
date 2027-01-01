/** Renders the fallback pictures and the readme picture of the chibi: `npm run stills:chibi`. Needs Google Chrome, or CHROME=path. */
import { writeFileSync } from "node:fs";
import { chromium } from "playwright-core";
import { createServer } from "vite";

const STATES = ["idle", "listening", "thinking", "working", "speaking", "muted"];
const server = await createServer({ server: { port: 5198, strictPort: true }, logLevel: "error" });
await server.listen();
const where = process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" };
const browser = await chromium.launch({ ...where, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width: 1344, height: 260 }, deviceScaleFactor: 2 });
await page.goto("http://localhost:5198/chibi.html");
const stills = await page.evaluate(async (states) => {
  const { mountAvatar } = await import("/avatars/chibi/index.ts");
  document.body.replaceChildren();
  document.body.style.cssText = "margin:0;display:flex;background:#20272e;color:#e9ecea;text-align:center";
  const out = {};
  for (const state of states) {
    const canvas = document.createElement("canvas");
    canvas.style.cssText = "width:224px;height:224px";
    const box = document.createElement("div");
    box.append(canvas, state);
    document.body.append(box);
    const muted = state === "muted";
    await new Promise((done, fail) => mountAvatar(canvas, { initial: muted ? "idle" : state, muted, reducedMotion: true, onFirstDraw: done, onStop: fail }));
    out[state] = canvas.toDataURL("image/webp", 1).split(",")[1];
  }
  return out;
}, STATES);
for (const [state, data] of Object.entries(stills)) writeFileSync(`avatars/chibi/stills/${state}.webp`, data, "base64");
await page.screenshot({ path: "docs/chibi-states.png" });
await browser.close();
await server.close();
