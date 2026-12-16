/** Shader code shared by every variant: uniforms, noise, the body's surface and colour output. */
import { HISTORY } from "./motion";

export const COMMON = /* glsl */ `
precision highp float;
uniform float uTime, uSpin, uFlow, uTwist, uOrbitPhase;
uniform float uEnergy, uWobble, uFreq, uSharp, uSwirl, uOrbit, uDir, uFocus, uBright;
uniform float uLevel, uRing, uRingAmount;
uniform float uHistory[${HISTORY}];
uniform float uRadius;  // body radius, 1.0 = half the canvas
uniform float uPx;      // one device pixel in the same units
uniform float uDetail;  // 0 at icon sizes .. 1 from ~76 px
uniform float uLight;   // 0 dark theme .. 1 light theme
uniform float uTilt;
uniform vec2 uOffset, uStretch;
uniform vec3 uA, uB, uC;

mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

vec3 hash3(vec3 p){
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.xxy + p.yxx) * p.zyx) * 2.0 - 1.0;
}
// Gradient noise, about -0.7..0.7
float noise(vec3 p){
  vec3 i = floor(p), f = fract(p), u = f*f*f*(f*(f*6.0 - 15.0) + 10.0);
  #define G(o) dot(hash3(i + o), f - o)
  return mix(
    mix(mix(G(vec3(0,0,0)), G(vec3(1,0,0)), u.x), mix(G(vec3(0,1,0)), G(vec3(1,1,0)), u.x), u.y),
    mix(mix(G(vec3(0,0,1)), G(vec3(1,0,1)), u.x), mix(G(vec3(0,1,1)), G(vec3(1,1,1)), u.x), u.y), u.z);
}

// Loudness at a depth: 0 = now, 1 = a third of a second ago.
float heard(float age){
  float x = clamp(age, 0.0, 1.0) * ${(HISTORY - 1).toFixed(1)};
  int i = int(x);
  return mix(uHistory[i], uHistory[min(i + 1, ${HISTORY - 1})], fract(x));
}
// Voice waves by radius (0 centre, 1 edge): inwards while hearing, outwards while talking.
float wave(float r){ return mix(heard(1.0 - r), heard(r), uDir*0.5 + 0.5); }

// How far the surface sits from a perfect sphere in direction d, as a fraction of the radius.
float surface(vec3 d){
  float n = noise(d*uFreq + vec3(0.0, 0.0, uFlow*0.8)) + 0.35*noise(d*uFreq*2.2 - vec3(uFlow, 0.0, 0.0));
  float h = n * uWobble * 2.0 * (1.0 + 2.6*uLevel);
  if (uSharp > 0.003) {
#ifdef HORNS
    float s = max(noise(d*3.1 + vec3(uFlow*0.5, 0.0, uFlow*0.2)) - 0.05, 0.0);
    h += uSharp * (s*s*1.15 - 0.025);
#else
    float s = 1.0 - abs(noise(d*3.4 + vec3(uFlow*0.7, 0.0, uFlow*0.3)))*2.0;
    h += uSharp * (0.17 * pow(max(s, 0.0), 5.0) - 0.035);
#endif
  }
  return h;
}

// Linear light to premultiplied sRGB, with a soft shoulder so highlights never clip to flat.
vec3 tone(vec3 c){
  c *= uBright;
  float m = max(c.r, max(c.g, c.b));
  c *= m > 0.6 ? (0.6 + 0.4*(1.0 - exp(-(m - 0.6)/0.4)))/m : 1.0;
  return pow(max(c, 0.0), vec3(1.0/2.2));
}
vec4 emit(vec3 c, float a){ a = clamp(a, 0.0, 1.0); return vec4(tone(c)*a, a); }
`;

/** Canvas-space quad. vUv runs -1..1. */
export const QUAD_VERT = /* glsl */ `
varying vec2 vUv;
void main(){ vUv = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

/** Glow, attention ring and the orbiting light. Drawn twice: behind the body, then in front. */
export const AURA_FRAG = /* glsl */ `
${COMMON}
uniform float uFront;
varying vec2 vUv;

vec2 comet(vec2 p){ // x: in front of the body, y: behind it
  float orbit = min(uRadius*1.3, 0.9);
  float size = mix(0.11, 0.034, uDetail);
  vec2 g = vec2(0.0);
  for (int i = 0; i < 14; i++) {
    float k = float(i)/14.0;
    float a = uOrbitPhase*2.0 - k*1.15;
    vec3 q = vec3(cos(a), sin(a)*0.36, sin(a))*orbit;
    q.xy *= rot(0.42);
    vec2 d = (p - q.xy)/(size*(1.0 - 0.7*k));
    float v = exp(-dot(d, d))*(1.0 - k)*(1.0 - k);
    if (q.z < 0.0) g.x += v; else g.y += v;
  }
  return min(g, vec2(1.6));
}

void main(){
  vec2 p = vUv - uOffset;
  float d = length(p);
  float fade = 1.0 - smoothstep(0.72, 1.0, length(vUv));
  vec2 c = uOrbit > 0.01 ? comet(p)*uOrbit : vec2(0.0);
  vec3 spark = mix(mix(uC, vec3(1.0), 0.55), mix(uA, uB, 0.5), uLight);

  if (uFront > 0.5) {
    if (c.x < 0.004) discard;
    gl_FragColor = emit(spark*1.3, c.x);
    return;
  }
  float out_ = max(d - uRadius*0.96, 0.0)/max(1.0 - uRadius, 0.05);
  float w = mix(heard(1.0 - min(out_, 1.0)), heard(min(out_, 1.0)), step(0.0, uDir));
  float glow = exp(-out_*mix(3.6, 2.5, uLevel))*(0.12 + 0.42*uEnergy + 0.55*w);
  float turn = atan(p.y, p.x + 1e-5);
  vec3 col = mix(uA, uB, 0.5 + 0.5*sin(turn + uSpin + uFlow*0.4));
  float a = glow*mix(0.62, 0.5, uLight)*smoothstep(0.35, 1.0, d/uRadius);

  float at = uRadius + uRing*(1.0 - uRadius)*0.95;
  float rd = (d - at)/mix(0.07, 0.03, uDetail);
  float ring = exp(-rd*rd)*uRingAmount*pow(1.0 - uRing, 1.3);
  col = mix(col, mix(uC, uA, uLight*0.8), clamp(ring*1.4, 0.0, 1.0));
  a = (a + ring*0.85)*fade;

  a += c.y*(1.0 - a);
  col = mix(col, spark*1.3, clamp(c.y*1.5, 0.0, 1.0));
  gl_FragColor = emit(col, a);
}`;
