/** Silk: a real mesh, soft and pearlescent, whose folds slide over a body that breathes and deforms. */
import { Camera, Mesh, Scene, ShaderMaterial, SphereGeometry } from "three";
import { COMMON } from "../glsl";
import { auraMeshes, coverGeometry, type Kit, OVER, type Uniforms } from "./kit";

const VERT = /* glsl */ `
#define HORNS // ridges would tear a mesh into ruffles
${COMMON}
varying vec3 vDir, vNormal2;
vec3 at(vec3 d){ return d*(1.0 + surface(d*0.78)*1.3 + 0.028*uSwirl*sin(d.y*5.0 + atan(d.z, d.x + 1e-5)*2.0 + uFlow*2.0)*(1.0 - d.y*d.y)); }
void main(){
  vec3 d = normalize(position);
  vec3 t = normalize(cross(d, abs(d.y) < 0.95 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0)));
  vec3 b = cross(d, t);
  vec3 p = at(d);
  const float e = 0.035;
  vec3 n = normalize(cross(at(normalize(d + b*e)) - p, at(normalize(d + t*e)) - p));
  vNormal2 = dot(n, d) < 0.0 ? -n : n;
  vDir = d;
  p.xy = (rot(-uTilt)*(p.xy*uStretch));
  gl_Position = vec4(p.xy*uRadius + uOffset, -p.z*0.4, 1.0);
}`;

const FRAG = /* glsl */ `
${COMMON}
varying vec3 vDir, vNormal2;
// Height of the folds; its slope bends the light, its value picks the colour.
float folds(vec3 p){
  p.xz *= rot(uSpin + uSwirl*1.6*p.y);
  vec3 q = p*1.15;
  q += 0.62*sin(q.yzx*1.6 + uFlow*vec3(0.9, 0.7, 1.1));
  q += 0.30*sin(q.zxy*2.7 - uFlow*vec3(0.6, 1.0, 0.8));
  return sin(q.x*2.1 + q.y*1.5 + q.z*1.1);
}
void main(){
  vec3 d = normalize(vDir);
  vec3 n = normalize(vNormal2);
  const float e = 0.02;
  float h = folds(d);
  vec3 g = vec3(folds(d + vec3(e,0,0)) - h, folds(d + vec3(0,e,0)) - h, folds(d + vec3(0,0,e)) - h)/e;
  g -= d*dot(g, d);
  n = normalize(n - g*mix(0.10, 0.17, uDetail)*mix(1.0, 0.55, uFocus));
  float nz = clamp(n.z, 0.0, 1.0);

  float m = h*0.5 + 0.5;
  vec3 base = mix(uA, uB, smoothstep(0.1, 0.85, m));
  base = mix(base, uC, smoothstep(0.86, 1.0, m)*0.55);

  float r = sqrt(max(1.0 - d.z*d.z, 0.0));
  float v = wave(r);
  vec3 L = normalize(vec3(-0.45, 0.75, 0.62));
  float key = pow(dot(n, L)*0.5 + 0.5, 2.3);
  float fill = pow(dot(n, normalize(vec3(0.8, -0.5, 0.25)))*0.5 + 0.5, 3.0);
  vec3 col = base*(mix(0.07, 0.36, uLight) + 1.12*key) + uB*fill*0.30;
  col += uC*(0.10 + 0.25*uEnergy + 1.3*v)*smoothstep(0.35, 1.0, m)*nz;

  // Satin: a broad highlight and a light fuzz towards the edge.
  vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
  float nh = max(dot(n, H), 0.0);
  col += mix(uC, vec3(1.0), 0.6)*(pow(nh, 14.0)*0.26 + pow(nh, 90.0)*0.38);
  float f = pow(1.0 - nz, 2.6);
  col += mix(uC, vec3(1.0), 0.25)*f*mix(0.42, 0.2, uLight);
  gl_FragColor = emit(col, 1.0);
}`;

export function silkKit(uniforms: Uniforms): Kit {
  const scene = new Scene();
  const cover = coverGeometry();
  const fine = new SphereGeometry(1, 128, 96);
  const coarse = new SphereGeometry(1, 48, 32);
  const body = new Mesh(fine, new ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG, uniforms, ...OVER, depthTest: true, depthWrite: true,
  }));
  body.frustumCulled = false;
  body.renderOrder = 5;
  const [back, front] = auraMeshes(cover, uniforms);
  scene.add(back, body, front);
  return {
    scene, camera: new Camera(), radius: [0.78, 0.6], supersample: true,
    prepare(_detail, px) { body.geometry = px < 130 ? coarse : fine; },
    dispose() {
      for (const g of [cover, fine, coarse]) g.dispose();
      for (const m of [back, body, front]) (m.material as ShaderMaterial).dispose();
    },
  };
}
