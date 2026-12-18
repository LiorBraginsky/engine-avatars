/**
 * Swarm: thousands of pieces that change what they are. At rest they are dots; for a voice they
 * line up and join into waves; for thought they stretch into dashes combed by the current.
 *
 * It is one set of short round-ended strokes all along. Each has a slot on a latitude line, and
 * the forms are ways of leaving it: a dot shrinks and strays, a dash turns into the stream.
 */
import { type BufferGeometry, Camera, Mesh, Scene, type ShaderMaterial } from "three";
import { BODY, pieceMaterial, random, Strips } from "./body";
import { COMMON } from "./glsl";
import { auraMeshes, coverGeometry, coverMesh, type Kit, type Uniforms } from "./kit";

const CORE = /* glsl */ `
${COMMON}
varying vec2 vUv;
void main(){
  vec2 p = rot(uTilt)*(vUv - uOffset)/uStretch;
  float r = length(p)/uRadius;
  float big = mix(1.02, 0.80, uDetail);
  float body = 1.0 - smoothstep(big*mix(0.80, 0.25, uDetail), big, r);
  float core = exp(-r*r*mix(2.0, 5.5, uDetail)/(1.0 + 0.9*uLevel));
  vec3 col = mix(mix(uA, uB, 0.5 + 0.5*sin(uFlow*0.5 + p.y*2.5)), uC, core*mix(0.75, 0.35, uDetail));
  float a = body*mix(0.85, 0.16, uDetail)*(1.0 - uShape) + core*(mix(0.4, 0.06, uDetail) + mix(0.25, 0.14, uDetail)*uEnergy + 0.45*uLevel);
  gl_FragColor = emit(col*(1.0 + 0.4*core), a);
}`;

const VERT = /* glsl */ `
${BODY}
attribute vec4 seed;
attribute vec4 slot; // latitude (as y), longitude, its share of the line, gap to the next line
varying vec3 vCol;
varying float vAlpha, vAlong, vLength, vAcross, vHalf;

vec3 dir(float y, float a){ return vec3(cos(a)*sqrt(max(1.0 - y*y, 0.0)), y, sin(a)*sqrt(max(1.0 - y*y, 0.0))); }

vec3 turn(vec3 v){ if (uMosaic > 0.5) return globe(v); v.xz *= rot(uSpin); return v; }

Piece at(float t, vec3 kind){ // t: -0.5 .. 0.5 along the stroke
  float stray = 1.0 - kind.y;
  float y = clamp(slot.x + slot.w*(seed.x - 0.5)*stray, -0.995, 0.995);
  float a = slot.y + slot.z*(seed.z - 0.5)*stray;
  vec3 dot_ = dir(y, a);
  vec3 line = dir(y, a + t*slot.z);
  vec3 stream = vec3(sin(dot_.y*2.6 + uFlow*0.7), 1.1, cos(dot_.x*2.6 - uFlow*0.6));
  vec3 dash = normalize(dot_ + normalize(cross(dot_, stream))*t*(0.17 + 0.13*uSwirl));
  vec3 d = normalize(dot_*kind.x + line*kind.y + dash*kind.z);
  Nature nature = Nature(dot(kind, vec3(0.05, 0.15, 0.06)), stray, 0.13, 0.28, 1.0, 1.0, 1.0);
  if (uMosaic > 0.5) nature = globeNature();
  return place(d, seed, nature);
}

void main(){ // position: step 0..1 along, side -1 or 1
  // Pieces change one after another, not all at once.
  vec3 kind = pow(max(uForm, 1e-4), vec3(mix(1.0, 3.5, seed.w)));
  kind /= kind.x + kind.y + kind.z;
  float here_ = 1.0;
  if (uMosaic > 0.5) { // only inside the blots, growing from nothing at their edge
    float b = blot(dir(slot.x, slot.y));
    kind = b > 0.0 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 0.0, 1.0);
    here_ = smoothstep(0.35 + 0.3*seed.w, 0.65 + 0.35*seed.w, abs(b));
    if (here_ <= 0.0) { gl_Position = vec4(2.0, 2.0, 0.0, 1.0); return; }
  }

  Piece o = at(position.x - 0.5, kind);
  vec2 here = project(o.p);
  vec2 from = project(at(-0.5, kind).p), to = project(at(0.5, kind).p);
  vec2 way = to - from;
  float len = length(way);
  way = len > 0.05*uPx ? way/len : vec2(1.0, 0.0);

  float dotSize = uMote*(0.55 + 0.25*seed.z + 0.55*o.crest)*(1.0 + 0.6*o.voice);
  float lineSize = uMote*(0.20 + 0.42*o.crest + 0.25*o.voice)*(1.0 - 0.38*kind.z);
  float size = mix(lineSize, dotSize, kind.x)*(0.82 + 0.33*o.p.z);
  float half_ = max(size*here_, 1.1)*0.5;
  float reach = half_ + 0.75;
  // Round ends for dots and dashes; waves butt together into one unbroken line.
  float end = (position.x*2.0 - 1.0)*step(0.49, abs(position.x - 0.5))*mix(reach, 0.0, kind.y);

  vHalf = half_;
  vLength = len/uPx;
  vAlong = position.x*vLength + end;
  vAcross = position.y*reach;
  gl_Position = vec4(here + (way*end + vec2(-way.y, way.x)*vAcross)*uPx, 0.0, 1.0);
  vCol = o.col;
  float twinkle = 0.75 + 0.25*sin(seed.w*40.0 + uTime*(1.0 + 2.0*seed.z));
  vAlpha = o.alpha*mix(1.0, twinkle, kind.x)*here_;
}`;

const FRAG = /* glsl */ `
${COMMON}
varying vec3 vCol;
varying float vAlpha, vAlong, vLength, vAcross, vHalf;
void main(){
  float d = length(vec2(max(max(-vAlong, vAlong - vLength), 0.0), vAcross));
  float a = clamp(vHalf - d + 0.5, 0.0, 1.0)*vAlpha;
  if (a < 0.01) discard;
  gl_FragColor = emit(vCol, a);
}`;

/** Strokes laid head to tail along latitude lines, as dense at the poles as at the equator. */
function slots(count: number, lines: number): BufferGeometry {
  const strips = new Strips();
  const latitude = (line: number): number => (line - (lines - 1) / 2) * (3 / lines);
  let around = 0;
  for (let l = 0; l < lines; l++) around += Math.cos(latitude(l));
  let i = 0;
  for (let l = 0; l < lines; l++) {
    const phi = latitude(l);
    const n = Math.max(3, Math.round((count * Math.cos(phi)) / around));
    const share = (Math.PI * 2) / n;
    for (let k = 0; k < n; k++, i++) {
      const seed = [random(i, 0), random(i, 1), random(i, 2), random(i, 3)];
      const slot = [Math.sin(phi), k * share, share, (3 / lines) * Math.cos(phi)];
      strips.add(3, (step, side) => ({ position: [step, side, 0], seed, slot }));
    }
  }
  return strips.build();
}

/** The pieces alone. With `uMosaic` set they show up only inside Mosaic's blots. */
export function swarmPieces(uniforms: Uniforms): { mesh: Mesh; prepare(px: number): void; dispose(): void } {
  const uMote = { value: 1 };
  const sizes = new Map<number, BufferGeometry>();
  const material = pieceMaterial(VERT, FRAG, { ...uniforms, uMote });
  const mesh = new Mesh(undefined, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  return {
    mesh,
    prepare(px) {
      const count = Math.round(Math.min(5000, 160 + px * 8.5));
      let g = sizes.get(count);
      if (g === undefined) sizes.set(count, (g = slots(count, Math.round(Math.min(44, 13 + px * 0.075)))));
      mesh.geometry = g;
      uMote.value = Math.max(1.8, (px * 0.72) / Math.sqrt(count));
    },
    dispose() {
      for (const g of sizes.values()) g.dispose();
      material.dispose();
    },
  };
}

export function swarmKit(shared: Uniforms): Kit {
  const uniforms = { ...shared, uRelief: { value: 0 }, uMosaic: { value: 0 } };
  const scene = new Scene();
  const cover = coverGeometry();
  const pieces = swarmPieces(uniforms);
  const core = coverMesh(cover, CORE, uniforms, 5);
  const [back, front] = auraMeshes(cover, uniforms);
  scene.add(back, core, pieces.mesh, front);
  return {
    scene, camera: new Camera(), radius: [0.78, 0.64],
    prepare(_detail, px) {
      pieces.prepare(px);
    },
    dispose() {
      cover.dispose();
      pieces.dispose();
      for (const m of [back, core, front]) (m.material as ShaderMaterial).dispose();
    },
  };
}
