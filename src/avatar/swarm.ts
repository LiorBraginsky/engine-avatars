/**
 * The swarm: many small pieces holding the shape of a sphere around a soft core.
 *
 * Every form shares one body (`place`): the currents, the voice waves, the spiral while thinking
 * and the ring while working. Forms differ only in what they draw there: dots, or strokes that
 * follow latitudes (waves), the current (dashes) or great circles (threads).
 */
import { BufferAttribute, BufferGeometry, Camera, DoubleSide, Mesh, type Object3D, Points, Scene, ShaderMaterial } from "three";
import { COMMON } from "./glsl";
import { auraMeshes, coverGeometry, coverMesh, type Kit, OVER, type Uniforms } from "./kit";
import type { Form } from "./types";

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
  float a = body*mix(0.85, 0.16, uDetail) + core*(mix(0.4, 0.06, uDetail) + mix(0.25, 0.14, uDetail)*uEnergy + 0.45*uLevel);
  gl_FragColor = emit(col*(1.0 + 0.4*core), a);
}`;

const BODY = /* glsl */ `
${COMMON}
uniform float uMote;

struct Piece { vec3 p; vec3 col; float alpha; float crest; float voice; };

// Where the piece resting at direction d is now. seed: four random numbers of its own,
// angle: its place on the ring it may join.
Piece place(vec3 d, vec4 seed, float angle){
  // Each latitude turns at its own pace: a vortex while thinking. Dots may wind up for ever;
  // strokes would be dragged into tight coils, so they lean into the turn and sway.
  d.xz *= rot(uSpin + TWIST);
  d = normalize(d + 0.13*vec3(noise(d*1.7 + uFlow*0.6), noise(d*1.7 + 9.0 - uFlow*0.5), noise(d*1.7 + 21.0)));

  // Currents run over the sphere as bright, raised ridges with dark water between them.
  float n = noise(d*1.6 + vec3(0.0, uFlow*0.5, 0.0));
  float drift = sin((d.y*1.3 + n*2.6)*3.4 + uFlow*1.1);
  float spiral = sin(atan(d.z, d.x + 1e-5)*2.0 + d.y*6.5 + n*1.5 - uFlow*2.2);
  float crest = smoothstep(mix(-0.35, 0.35, uFocus), 1.0, mix(drift, spiral, uSwirl*0.85));

  float v = wave(clamp(1.0 - abs(d.y), 0.0, 1.0));
  float inner = step(0.86, seed.x)*(1.0 - 0.85*uFocus)*LOOSE;
  float shell = mix(1.0, 0.5 + 0.45*seed.y, inner);
  float r = shell*(1.0 + surface(d*0.8)*0.9 + crest*RAISE*(0.4 + uEnergy) + v*(0.02 + 0.10*crest));
  vec3 p = d*r;

  // Working: every third piece peels off, one by one, and joins a ring around the body.
  float joins = step(seed.y, 0.34)*smoothstep(seed.w*0.6, seed.w*0.6 + 0.4, uOrbit);
  if (joins > 0.0) {
    float a = angle + uOrbitPhase;
    vec3 q = vec3(cos(a), 0.035*sin(seed.w*50.0 + uTime*1.5), sin(a))*(1.36 + 0.15*(seed.x - 0.5));
    q.yz *= rot(-0.34);
    q.xy *= rot(0.30);
    p = mix(p, q, joins);
    float lead = pow(0.5 + 0.5*cos(a - uOrbitPhase*2.0), 4.0); // a bright stretch runs ahead
    crest = mix(crest, 0.25 + 0.75*lead, joins);
  }
  p.xy = rot(-uTilt)*(p.xy*uStretch);

  Piece o;
  o.p = p;
  o.crest = crest;
  o.voice = v;
  o.col = mix(uA, uB, smoothstep(-0.25, 0.25, n + 0.2*d.x));
  o.col = mix(o.col, uC, pow(crest, 3.0)*0.75);
  o.col *= mix(0.9 + 0.8*crest + v, 0.80, uLight);
  float depth = p.z*0.5 + 0.5;
  o.alpha = mix(0.12, 1.0, smoothstep(0.1, 0.9, depth))*mix(0.28, 1.0, crest);
  o.alpha *= mix(smoothstep(0.62, 0.95, depth)*0.6, 1.0, uDetail); // no crumbs on an icon's outline
  return o;
}
float perspective(vec3 p){ return 1.0/(1.0 - p.z*0.22); }
vec2 project(vec3 p){ return p.xy*uRadius*perspective(p)*0.95 + uOffset; }
`;

const DOT_VERT = /* glsl */ `
#define LOOSE 1.0
#define RAISE 0.05
#define TWIST uTwist*(d.y*2.2 + seed.x*0.5)
${BODY}
attribute vec4 seed;
varying vec3 vCol;
varying float vAlpha;
void main(){
  Piece o = place(position, seed, seed.z*6.28318);
  gl_Position = vec4(project(o.p), 0.0, 1.0);
  float size = 0.55 + 0.25*seed.z + 0.55*o.crest;
  gl_PointSize = max(uMote*size*perspective(o.p)*(0.85 + 0.3*o.p.z)*(1.0 + 0.6*o.voice), 1.2);
  vCol = o.col;
  vAlpha = o.alpha*(0.75 + 0.25*sin(seed.w*40.0 + uTime*(1.0 + 2.0*seed.z)));
}`;

const DOT_FRAG = /* glsl */ `
${COMMON}
varying vec3 vCol;
varying float vAlpha;
void main(){
  float d = length(gl_PointCoord - 0.5)*2.0;
  float a = (1.0 - smoothstep(0.55, 1.0, d))*vAlpha;
  if (a < 0.01) discard;
  gl_FragColor = emit(vCol, a);
}`;

/** `rest(line, along, seed, d, angle)` says where a point of a stroke rests on the sphere. */
const STROKES: Readonly<Record<Exclude<Form, "dots">, { glsl: string; raise: number; loose: number; width: number; lines(px: number): number; segments: number }>> = {
  waves: {
    raise: 0.15, loose: 0, width: 1, segments: 144,
    lines: (px) => Math.round(Math.min(44, 13 + px * 0.075)),
    glsl: `
void rest(float line, float along, vec4 seed, out vec3 d, out float angle){
  angle = along*6.28318;
  float y = sin((line - 0.5)*3.0);
  d = vec3(cos(angle)*sqrt(1.0 - y*y), y, sin(angle)*sqrt(1.0 - y*y));
}`,
  },
  dashes: {
    raise: 0.06, loose: 1, width: 1.15, segments: 3,
    lines: (px) => Math.round(Math.min(2600, 120 + px * 5)),
    glsl: `
void rest(float line, float along, vec4 seed, out vec3 d, out float angle){
  float y = 1.0 - 2.0*line, a = seed.z*6.28318;
  d = vec3(cos(a)*sqrt(1.0 - y*y), y, sin(a)*sqrt(1.0 - y*y));
  vec3 stream = vec3(sin(d.y*2.6 + uFlow*0.7), 1.1, cos(d.x*2.6 - uFlow*0.6));
  d = normalize(d + normalize(cross(d, stream))*(along - 0.5)*mix(0.24, 0.17, smoothstep(150.0, 300.0, 2.0/uPx))*(1.0 + 0.8*uSwirl));
  angle = a + (along - 0.5)*0.16;
}`,
  },
  threads: {
    raise: 0.09, loose: 0, width: 0.9, segments: 112,
    lines: (px) => Math.round(Math.min(64, 18 + px * 0.12)),
    glsl: `
void rest(float line, float along, vec4 seed, out vec3 d, out float angle){
  angle = along*6.28318;
  float y = 1.0 - 2.0*line, a = seed.z*6.28318;
  vec3 axis = vec3(cos(a)*sqrt(1.0 - y*y), y, sin(a)*sqrt(1.0 - y*y));
  vec3 t = normalize(cross(axis, abs(axis.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0)));
  d = t*cos(angle) + cross(axis, t)*sin(angle);
}`,
  },
};

const strokeVert = (form: Exclude<Form, "dots">): string => /* glsl */ `
#define LOOSE ${STROKES[form].loose.toFixed(1)}
#define RAISE ${STROKES[form].raise.toFixed(3)}
#define TWIST uSwirl*d.y*(1.5 + 0.5*sin(uTwist*1.6))
${BODY}
${STROKES[form].glsl}
attribute vec4 seed;
varying vec3 vCol;
varying float vAlpha, vSide, vHalf;
Piece at(float along){
  vec3 d; float angle;
  rest(position.x, along, seed, d, angle);
  return place(d, seed, angle);
}
void main(){ // position: line 0..1, along 0..1, side -1 or 1
  Piece o = at(position.y);
  vec2 here = project(o.p);
  vec2 way = project(at(position.y + 0.012).p) - here;
  vec2 normal = vec2(-way.y, way.x)/max(length(way), 1e-5);
  float w = uMote*(0.35 + 0.75*o.crest + 0.5*o.voice)*(0.8 + 0.35*o.p.z);
  vHalf = max(w, 0.9)*0.5 + 0.75; // three quarters of a pixel on each side for a soft edge
  vSide = position.z;
  gl_Position = vec4(here + normal*position.z*vHalf*uPx, 0.0, 1.0);
  vCol = o.col;
  vAlpha = o.alpha*min(1.0, w + 0.25);
}`;

const STROKE_FRAG = /* glsl */ `
${COMMON}
varying vec3 vCol;
varying float vAlpha, vSide, vHalf;
void main(){
  float a = clamp((1.0 - abs(vSide))*vHalf/1.5, 0.0, 1.0)*vAlpha;
  if (a < 0.01) discard;
  gl_FragColor = emit(vCol, a);
}`;

const MAX_DOTS = 14000;
const PLASTIC = 1.32471795724;

/** Repeatable noise in 0..1, so the swarm looks the same on every load. */
function random(i: number, k: number): number {
  const x = Math.sin(i * 12.9898 + k * 78.233 + 1) * 43758.5453;
  return x - Math.floor(x);
}

/** Evenly spread points in shuffled order, so any prefix still covers the sphere. */
function dotGeometry(): BufferGeometry {
  const pos = new Float32Array(MAX_DOTS * 3);
  const seed = new Float32Array(MAX_DOTS * 4);
  for (let i = 0; i < MAX_DOTS; i++) {
    const a = ((0.5 + i / (PLASTIC * PLASTIC)) % 1) * Math.PI * 2;
    const y = ((0.5 + i / PLASTIC) % 1) * 2 - 1;
    const r = Math.sqrt(1 - y * y);
    pos.set([Math.cos(a) * r, y, Math.sin(a) * r], i * 3);
    for (let k = 0; k < 4; k++) seed[i * 4 + k] = random(i, k);
  }
  return geometry(pos, seed);
}

/** Flat ribbons, shaped in the vertex shader: WebGL lines cannot be wider than a pixel. */
function strokeGeometry(lines: number, segments: number): BufferGeometry {
  const points = segments + 1;
  const pos = new Float32Array(lines * points * 2 * 3);
  const seed = new Float32Array(lines * points * 2 * 4);
  const index = new Uint32Array(lines * segments * 6);
  let v = 0;
  let n = 0;
  for (let line = 0; line < lines; line++) {
    // z spreads the strokes around by the golden angle; y picks every third one evenly for the ring
    const s = [random(line, 0), (line * 0.7548777 + 0.4) % 1, (line * 0.61803399) % 1, random(line, 3)];
    for (let i = 0; i < points; i++) {
      for (const side of [-1, 1]) {
        pos.set([(line + 0.5) / lines, i / segments, side], v * 3);
        seed.set(s, v * 4);
        v++;
      }
      if (i < segments) {
        index.set([v - 2, v - 1, v, v, v - 1, v + 1], n);
        n += 6;
      }
    }
  }
  const g = geometry(pos, seed);
  g.setIndex(new BufferAttribute(index, 1));
  return g;
}

function geometry(pos: Float32Array, seed: Float32Array): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(pos, 3));
  g.setAttribute("seed", new BufferAttribute(seed, 4));
  return g;
}

export function swarmKit(form: Form, uniforms: Uniforms): Kit {
  const scene = new Scene();
  const cover = coverGeometry();
  const uMote = { value: 1 };
  const sizes = new Map<number, BufferGeometry>();
  const material = new ShaderMaterial({
    vertexShader: form === "dots" ? DOT_VERT : strokeVert(form),
    fragmentShader: form === "dots" ? DOT_FRAG : STROKE_FRAG,
    uniforms: { ...uniforms, uMote }, depthTest: false, depthWrite: false, side: DoubleSide, forceSinglePass: true, ...OVER,
  });

  let pieces: Object3D;
  let prepare: (detail: number, px: number) => void;
  if (form === "dots") {
    const dots = dotGeometry();
    sizes.set(0, dots);
    pieces = new Points(dots, material);
    prepare = (_detail, px) => {
      const count = Math.round(Math.min(MAX_DOTS, 40 + px * px * 0.034 + px * 6));
      dots.setDrawRange(0, count);
      uMote.value = Math.max(1.6, (px * 0.7) / Math.sqrt(count));
    };
  } else {
    const { lines, segments, width } = STROKES[form];
    const mesh = new Mesh(new BufferGeometry(), material);
    pieces = mesh;
    prepare = (_detail, px) => {
      const count = lines(px);
      let g = sizes.get(count);
      if (g === undefined) sizes.set(count, (g = strokeGeometry(count, segments)));
      mesh.geometry = g;
      uMote.value = width * Math.max(1, 0.9 + px * 0.0055);
    };
  }
  pieces.frustumCulled = false;
  pieces.renderOrder = 6;
  const core = coverMesh(cover, CORE, uniforms, 5);
  const [back, front] = auraMeshes(cover, uniforms);
  scene.add(back, core, pieces, front);
  return {
    scene, camera: new Camera(), radius: [0.78, 0.64], prepare,
    dispose() {
      cover.dispose();
      for (const g of sizes.values()) g.dispose();
      for (const m of [back, core, front]) (m.material as ShaderMaterial).dispose();
      material.dispose();
    },
  };
}
