/**
 * Weave: a turning globe wrapped in wavy lines that run diagonally both ways and cross.
 *
 * The lines lie on the surface and ripple along it. How deep and how tight they ripple is the
 * orb's voice: long lazy swells at rest, fast deep ones when it speaks, a fine tremor at work.
 */
import { type BufferGeometry, Camera, Mesh, Scene, type ShaderMaterial } from "three";
import { BODY, pieceMaterial, random, Strips } from "./body";
import { COMMON } from "./glsl";
import { auraMeshes, coverGeometry, coverMesh, type Kit, type Uniforms } from "./kit";

/** A dark glass ball under the lines, so they read as lying on something solid. */
const BALL = /* glsl */ `
${COMMON}
varying vec2 vUv;
void main(){
  vec2 p = rot(uTilt)*(vUv - uOffset)/uStretch/uRadius/0.95;
  float r = length(p)/(1.0 + surface(vec3(normalize(p + 1e-5), 0.0)*0.8)*0.9);
  float edge = 1.0 - smoothstep(1.0 - 2.5*uPx/uRadius, 1.0, r);
  if (edge <= 0.0) discard;
  float z = sqrt(max(1.0 - r*r, 0.0));
  float lit = 0.5 + 0.5*dot(vec3(p, z), normalize(vec3(-0.45, 0.75, 0.5)));
  float v = wave(min(r, 1.0));
  vec3 col = mix(uA, uB, 0.5 - 0.5*p.y)*(0.25 + 0.75*lit);
  float rim = pow(1.0 - z, 3.0);
  float core = exp(-r*r*4.0);
  float a = mix(0.80, mix(0.16, 0.22, uLight), uDetail) + 0.20*lit*lit + rim*0.45 + core*(0.10*uEnergy + 0.40*uLevel) + 0.25*v;
  col = mix(col, uC, clamp(rim*0.5 + core*(0.25 + 0.4*uLevel), 0.0, 1.0));
  gl_FragColor = emit(col*(1.0 + 0.5*v), a*edge);
}`;

const VERT = /* glsl */ `
${BODY}
uniform float uWave, uWaveFreq;
attribute vec4 seed;
varying vec3 vCol;
varying float vAlpha, vSide, vHalf;

Piece at(float t){ // position: longitude where the line crosses the equator, way it leans, side
  float lat = (t - 0.5)*2.9;
  float lean = position.y;
  float ease = cos(lat);
  float v = wave(clamp(abs(lat)/1.45, 0.0, 1.0));
  float x = lat*uWaveFreq + lean*uFlow*2.4 + position.x*2.0; // neighbours ripple together, like cloth
  float ripple = mix(sin(x), asin(sin(x)*0.995)*0.9, uSharp); // grumpy waves have corners
  float lon = position.x + lean*lat*1.05 + ripple*uWave*(1.0 + 1.5*v);
  // The ripple pushes along the surface in both directions, so it stays a wave at any slope.
  lat -= lean*ripple*uWave*0.8*ease*(1.0 + 1.5*v);
  vec3 d = vec3(cos(lon)*cos(lat), sin(lat), sin(lon)*cos(lat));
  d.xz *= rot(uSpin*2.0);
  d.yz *= rot(0.38);
  d.xy *= rot(-0.20);
  Piece o = place(d, seed, t*6.28318, Nature(0.015, 0.0, 0.03, 0.5, 0.3));
  // Lines crowd together at the poles: let them fade there.
  o.alpha *= mix(smoothstep(0.02, 0.42, ease), 1.0, uOrbit*step(seed.y, 0.34));
  o.voice = v;
  return o;
}
attribute float along;
void main(){
  Piece o = at(along);
  vec2 here = project(o.p);
  vec2 way = project(at(along + 0.006).p) - here;
  vec2 normal = vec2(-way.y, way.x)/max(length(way), 1e-5);
  float w = uMote*(0.60 + 0.55*o.crest + 0.7*o.voice)*(0.75 + 0.45*o.p.z);
  vHalf = max(w, 0.9)*0.5 + 0.75; // three quarters of a pixel on each side for a soft edge
  vSide = position.z;
  gl_Position = vec4(here + normal*position.z*vHalf*uPx, 0.0, 1.0);
  vCol = o.col;
  vAlpha = o.alpha*min(1.0, w + 0.25);
}`;

const FRAG = /* glsl */ `
${COMMON}
varying vec3 vCol;
varying float vAlpha, vSide, vHalf;
void main(){
  float a = clamp((1.0 - abs(vSide))*vHalf/1.5, 0.0, 1.0)*vAlpha;
  if (a < 0.01) discard;
  gl_FragColor = emit(vCol, a);
}`;

function lines(each: number): BufferGeometry {
  const strips = new Strips();
  let i = 0;
  for (const lean of [-1, 1]) {
    for (let k = 0; k < each; k++, i++) {
      // The second number picks every third line for the working ring, evenly from both families.
      const seed = [random(i, 0), (i * 0.7548777 + 0.4) % 1, random(i, 2), random(i, 3)];
      strips.add(120, (step, side) => ({ position: [(k / each) * Math.PI * 2, lean, side], along: [step], seed }));
    }
  }
  return strips.build();
}

export function weaveKit(uniforms: Uniforms): Kit {
  const scene = new Scene();
  const cover = coverGeometry();
  const uMote = { value: 1 };
  const sizes = new Map<number, BufferGeometry>();
  const pieces = new Mesh(cover, pieceMaterial(VERT, FRAG, { ...uniforms, uMote }));
  pieces.frustumCulled = false;
  pieces.renderOrder = 6;
  const ball = coverMesh(cover, BALL, uniforms, 5);
  const [back, front] = auraMeshes(cover, uniforms);
  scene.add(back, ball, pieces, front);
  return {
    scene, camera: new Camera(), radius: [0.78, 0.64],
    prepare(_detail, px) {
      const each = Math.round(Math.min(36, 12 + px * 0.052));
      let g = sizes.get(each);
      if (g === undefined) sizes.set(each, (g = lines(each)));
      pieces.geometry = g;
      uMote.value = Math.max(1.15, 0.85 + px * 0.0036);
    },
    dispose() {
      cover.dispose();
      for (const g of sizes.values()) g.dispose();
      for (const m of [back, ball, pieces, front]) (m.material as ShaderMaterial).dispose();
    },
  };
}
