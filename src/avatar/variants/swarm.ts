/** Swarm: thousands of motes holding the shape of a sphere, around a soft core. */
import { BufferAttribute, BufferGeometry, Camera, Points, Scene, ShaderMaterial } from "three";
import { COMMON } from "../glsl";
import { auraMeshes, coverGeometry, coverMesh, type Kit, OVER, type Uniforms } from "./kit";

const CORE = /* glsl */ `
${COMMON}
varying vec2 vUv;
void main(){
  vec2 p = rot(uTilt)*(vUv - uOffset)/uStretch;
  float r = length(p)/uRadius;
  float big = mix(1.02, 0.80, uDetail);
  float body = 1.0 - smoothstep(big*mix(0.80, 0.25, uDetail), big, r);
  float core = exp(-r*r*mix(2.0, 5.5, uDetail)/(1.0 + 0.9*uLevel));
  vec3 col = mix(mix(uA, uB, 0.5 + 0.5*sin(uFlow*0.5 + p.y*2.5)), uC, core*0.75);
  float a = body*mix(0.85, 0.16, uDetail) + core*(mix(0.4, 0.10, uDetail) + 0.22*uEnergy + 0.6*uLevel);
  gl_FragColor = emit(col*(1.0 + 0.4*core), a);
}`;

const VERT = /* glsl */ `
${COMMON}
attribute vec4 seed;
uniform float uMote;
varying vec3 vCol;
varying float vAlpha;
void main(){
  vec3 d = position;
  // Each latitude turns at its own pace: a vortex that winds up while thinking.
  d.xz *= rot(uSpin + uTwist*(d.y*2.2 + seed.x*0.5));
  d = normalize(d + 0.13*vec3(noise(d*1.7 + uFlow*0.6), noise(d*1.7 + 9.0 - uFlow*0.5), noise(d*1.7 + 21.0)));
  // Currents run over the sphere as bright, raised ridges with dark water between them.
  float n1 = noise(d*1.6 + vec3(0.0, uFlow*0.5, 0.0));
  float band = sin((d.y*1.3 + n1*2.6)*3.4 + uFlow*1.1);
  float crest = smoothstep(mix(-0.35, 0.35, uFocus), 1.0, band);
  float v = wave(clamp(1.0 - abs(d.y), 0.0, 1.0));
  float inner = step(0.86, seed.x)*(1.0 - 0.85*uFocus);
  float shell = mix(1.0, 0.5 + 0.45*seed.y, inner);
  float r = shell*(1.0 + surface(d*0.8)*0.9 + crest*0.05*(0.4 + uEnergy) + v*(0.02 + 0.10*crest));
  vec3 p = d*r;
  p.xy = rot(-uTilt)*(p.xy*uStretch);
  float persp = 1.0/(1.0 - p.z*0.22);
  gl_Position = vec4(p.xy*uRadius*persp*0.95 + uOffset, 0.0, 1.0);
  float depth = p.z*0.5 + 0.5;
  float twinkle = 0.75 + 0.25*sin(seed.w*40.0 + uTime*(1.0 + 2.0*seed.z));
  float lit = mix(0.28, 1.0, crest);
  gl_PointSize = max(uMote*(0.55 + 0.25*seed.z + 0.55*crest)*persp*(0.55 + 0.6*depth)*(1.0 + 0.6*v), 1.2);
  vCol = mix(uA, uB, smoothstep(-0.25, 0.25, n1 + 0.2*d.x));
  vCol = mix(vCol, uC, pow(crest, 3.0)*0.75);
  vCol *= mix(0.9 + 0.8*crest + v, 0.80, uLight);
  vAlpha = mix(0.12, 1.0, smoothstep(0.1, 0.9, depth))*twinkle*lit;
  vAlpha *= mix(smoothstep(0.62, 0.95, depth)*0.6, 1.0, uDetail); // no crumbs on an icon's outline
}`;

const FRAG = /* glsl */ `
${COMMON}
varying vec3 vCol;
varying float vAlpha;
void main(){
  float d = length(gl_PointCoord - 0.5)*2.0;
  float a = (1.0 - smoothstep(0.55, 1.0, d))*vAlpha;
  if (a < 0.01) discard;
  gl_FragColor = emit(vCol, a);
}`;

const MAX = 14000;

/** Evenly spread points in shuffled order, so any prefix still covers the sphere. */
function motes(): BufferGeometry {
  const pos = new Float32Array(MAX * 3);
  const seed = new Float32Array(MAX * 4);
  const plastic = 1.32471795724;
  for (let i = 0; i < MAX; i++) {
    const u = (0.5 + i / plastic) % 1;
    const a = ((0.5 + i / (plastic * plastic)) % 1) * Math.PI * 2;
    const y = u * 2 - 1;
    const r = Math.sqrt(1 - y * y);
    pos.set([Math.cos(a) * r, y, Math.sin(a) * r], i * 3);
    for (let k = 0; k < 4; k++) seed[i * 4 + k] = (Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1 * 0.5 + 0.5;
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(pos, 3));
  g.setAttribute("seed", new BufferAttribute(seed, 4));
  return g;
}

export function swarmKit(uniforms: Uniforms): Kit {
  const scene = new Scene();
  const cover = coverGeometry();
  const cloud = motes();
  const uMote = { value: 1 };
  const points = new Points(cloud, new ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG, uniforms: { ...uniforms, uMote }, depthTest: false, depthWrite: false, ...OVER,
  }));
  points.frustumCulled = false;
  points.renderOrder = 6;
  const core = coverMesh(cover, CORE, uniforms, 5);
  const [back, front] = auraMeshes(cover, uniforms);
  scene.add(back, core, points, front);
  return {
    scene, camera: new Camera(), radius: [0.78, 0.64],
    prepare(_detail, px) {
      const count = Math.round(Math.min(MAX, 40 + px * px * 0.034 + px * 6));
      cloud.setDrawRange(0, count);
      uMote.value = Math.max(1.6, (px * 0.70) / Math.sqrt(count));
    },
    dispose() {
      cover.dispose();
      cloud.dispose();
      for (const m of [back, core, points, front]) (m.material as ShaderMaterial).dispose();
    },
  };
}
