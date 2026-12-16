/** Glass: a polished sphere with ribbons of light drifting inside, seen through its refraction. */
import { Camera, type Mesh, Scene } from "three";
import { COMMON } from "../glsl";
import { auraMeshes, coverGeometry, coverMesh, type Kit, type Uniforms } from "./kit";

const FRAG = /* glsl */ `
${COMMON}
varying vec2 vUv;
const int LAYERS = 5;

// A ribbon of light: one crisp edge, then a long soft tail. x: tail, y: edge.
vec2 ribbon(vec3 p, float layer, out float hue){
  float r = length(p);
  p.xz *= rot(uSpin + uSwirl*2.2*(1.0 - r) + layer*0.9);
  p.xy *= rot(uFlow*0.12 + layer*1.7);
  vec3 q = p*1.1;
  q += 0.46*sin(q.yzx*1.7 + uFlow*vec3(1.0, 0.8, 1.2) + layer*2.1);
  q += 0.20*sin(q.zxy*2.9 - uFlow*vec3(0.7, 1.1, 0.9) + layer)*mix(1.0, 0.25, uFocus);
  float s = q.y + 0.22*sin(q.x*1.9 + layer);
  hue = 0.5 + 0.5*sin(q.x*1.6 + q.z*1.2 + layer*1.3 + uFlow*0.3);
  // Along its length a ribbon brightens, softens and disappears, like an aurora.
  float along = 0.5 + 0.5*sin(q.x*1.5 - q.z*1.1 + layer*2.6 + uFlow*0.45);
  along = along*along*(3.0 - 2.0*along);
  float sharp = mix(9.0, mix(9.0, 30.0, along), uDetail);
  float tail = exp(-max(s, 0.0)*mix(2.6, 5.5, uFocus))*smoothstep(-2.6/sharp, 1.2/sharp, s)*(0.25 + 0.75*along);
  float edge = exp(-s*s*sharp*sharp*0.3)*along*along;
  return vec2(tail, edge)*smoothstep(1.02, 0.72, r);
}

void main(){
  vec2 p = rot(uTilt)*(vUv - uOffset)/uStretch;
  float d = length(p);
  float edge = uRadius*(1.0 + surface(vec3(p/max(d, 1e-4), 0.0)*0.8)*0.55);
  float r = d/edge;
  float soft = 1.5*uPx/uRadius;
  float alpha = 1.0 - smoothstep(1.0 - soft, 1.0, r);
  if (alpha <= 0.0) discard;

  vec3 n = vec3(p/edge, 0.0);
  n.z = sqrt(max(1.0 - dot(n.xy, n.xy), 0.0));
  vec3 rd = refract(vec3(0.0, 0.0, -1.0), n, 1.0/1.28);
  float len = -2.0*dot(n, rd);

  // Tinted depth behind the light: near-black glass on dark, milky on light.
  vec3 deep = mix(mix(uA, uB, 0.4 + 0.4*n.y)*(0.07 + 0.06*uEnergy), mix(vec3(0.90), mix(uA, uB, 0.5 - 0.4*n.y), 0.45 - 0.25*n.y), uLight);
  vec3 col = deep;
  for (int i = 0; i < LAYERS; i++) { // back to front: each layer is smooth, so there is no banding
    float k = 1.0 - (float(i) + 0.5)/float(LAYERS);
    vec3 q = n + rd*len*k;
    float hue;
    vec2 rib = ribbon(q, float(i), hue);
    float v = wave(min(length(q), 1.0));
    float power = 0.50 + 0.50*uEnergy + 1.5*v;
    vec3 c = mix(uA, uB, smoothstep(0.2, 0.8, hue));
    vec3 hot = mix(uC, vec3(1.0), 0.15);
    float a = clamp(rib.x*0.75*power, 0.0, 1.0);
    vec3 glow = col + c*rib.x*0.80*power + hot*rib.y*0.50*power;      // light adds up on dark
    vec3 ink = mix(mix(col, c, a), hot, clamp(rib.y*0.6*power, 0.0, 1.0)); // and layers on light
    col = mix(glow, ink, 0.12 + 0.88*uLight);
  }

  // The heart: what still reads when everything else is two pixels wide.
  float heart = exp(-d*d/(edge*edge)*mix(2.6, 7.0, uDetail));
  col += mix(uA, uC, 0.45)*heart*(mix(0.34, 0.06, uDetail) + 0.12*uEnergy + 0.8*uLevel)*(1.0 - 0.6*uLight);

  // Surface: a thin coloured rim, a crescent of sky along the shoulder, its bounce below.
  float f = pow(1.0 - n.z, 2.6);
  float turn = atan(n.y, n.x + 1e-5);
  vec3 rim = mix(uB, uC, 0.5 + 0.5*sin(turn - 0.9 + 0.4*sin(uFlow*0.3)));
  col = mix(col, rim*mix(1.05, 0.9, uLight), f*mix(0.75, 0.55, uLight));
  vec2 nd = n.xy/max(r, 1e-4);
  float up = dot(nd, normalize(vec2(-0.55, 0.84)));
  float band = smoothstep(0.66, 0.84, r)*(1.0 - smoothstep(0.86, 0.95, r));
  float key = band*smoothstep(0.55, 1.0, up);
  float sheen = smoothstep(-0.1, 1.0, dot(n, normalize(vec3(-0.5, 0.8, 0.25))))*smoothstep(1.0, 0.5, r);
  float low = smoothstep(0.6, 1.0, dot(nd, normalize(vec2(0.5, -0.87))))*smoothstep(0.78, 0.98, r);
  col += vec3(1.0)*(key*mix(0.28, 0.62, uDetail) + sheen*0.055);
  col += mix(uC, vec3(1.0), 0.35)*low*0.55;
  gl_FragColor = emit(col, alpha);
}`;

export function glassKit(uniforms: Uniforms): Kit {
  const scene = new Scene();
  const geometry = coverGeometry();
  const [back, front] = auraMeshes(geometry, uniforms);
  const meshes: Mesh[] = [back, coverMesh(geometry, FRAG, uniforms, 5), front];
  scene.add(...meshes);
  return {
    scene, camera: new Camera(), radius: [0.8, 0.63],
    dispose() {
      geometry.dispose();
      for (const m of meshes) (m.material as { dispose(): void }).dispose();
    },
  };
}
