/** What both orbs share: where a piece of the surface is right now, and geometry helpers. */
import { BufferAttribute, BufferGeometry, DoubleSide, type IUniform, ShaderMaterial } from "three";
import { COMMON } from "./glsl";
import { OVER } from "./kit";

/**
 * GLSL `place()`: currents, voice waves, the spiral while thinking and the ring while working.
 * Tuned per piece, because pieces can change character in mid-flight.
 */
export const BODY = /* glsl */ `
${COMMON}
uniform float uMote;

struct Piece { vec3 p; vec3 col; float alpha; float crest; float voice; };
struct Nature {
  float raise;  // how high the currents lift it
  float loose;  // 1: may float inside the body
  float drift;  // how far the currents carry it along the surface
  float quiet;  // how visible it stays between the currents
  float twist;  // how far the thinking vortex winds it
};

// d: where it rests on the unit sphere. seed: four random numbers. angle: its place on the ring.
Piece place(vec3 d, vec4 seed, float angle, Nature nature){
  d.xz *= rot(uSwirl*nature.twist*d.y*(1.5 + 0.5*sin(uTwist*1.6)));
  d = normalize(d + nature.drift*vec3(noise(d*1.7 + uFlow*0.6), noise(d*1.7 + 9.0 - uFlow*0.5), noise(d*1.7 + 21.0)));

  // Currents run over the sphere as bright, raised ridges with dark water between them.
  float n = noise(d*1.6 + vec3(0.0, uFlow*0.5, 0.0));
  float current = sin((d.y*1.3 + n*2.6)*3.4 + uFlow*1.1);
  float spiral = sin(atan(d.z, d.x + 1e-5)*2.0 + d.y*6.5 + n*1.5 - uFlow*2.2);
  float crest = smoothstep(mix(-0.35, 0.35, uFocus), 1.0, mix(current, spiral, uSwirl*0.85));

  float v = wave(clamp(1.0 - abs(d.y), 0.0, 1.0));
  float inner = step(0.86, seed.x)*(1.0 - 0.85*uFocus)*nature.loose;
  float shell = mix(1.0, 0.5 + 0.45*seed.y, inner);
  float r = shell*(1.0 + surface(d*0.8)*0.9 + crest*nature.raise*(0.4 + uEnergy) + v*(0.02 + 0.10*crest));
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
  // Attention: the face that looks at you sinks into a funnel that turns and swallows the surface.
  float sink = 0.0;
  if (uPull > 0.01 && p.z > 0.0) {
    float away = length(p.xy);
    sink = uPull*exp(-away*away*4.5)*smoothstep(0.0, 0.5, p.z);
    p.xy *= rot(-sink*1.7)*(1.0 - 0.62*sink);
    p.z -= sink*0.75;
  }
  p.xy = rot(-uTilt)*(p.xy*uStretch);

  Piece o;
  o.p = p;
  o.crest = crest;
  o.voice = v;
  o.col = mix(uA, uB, smoothstep(-0.25, 0.25, n + 0.2*d.x));
  o.col = mix(o.col, uC, pow(crest, 3.0)*0.75);
  o.col *= mix(0.9 + 0.8*crest + v, 0.80, uLight);
  o.col = mix(o.col, uC, sink*0.5);
  float depth = p.z*0.5 + 0.5;
  o.alpha = mix(0.12, 1.0, smoothstep(0.1, 0.9, depth))*mix(nature.quiet, 1.0, crest);
  o.alpha *= mix(smoothstep(0.62, 0.95, depth)*0.6, 1.0, uDetail); // no crumbs on an icon's outline
  return o;
}
vec2 project(vec3 p){ return p.xy*uRadius/(1.0 - p.z*0.22)*0.95 + uOffset; }
`;

/** Repeatable noise in 0..1, so an orb looks the same on every load. */
export function random(i: number, k: number): number {
  const x = Math.sin(i * 12.9898 + k * 78.233 + 1) * 43758.5453;
  return x - Math.floor(x);
}

/** Collects flat strips of quads: WebGL lines cannot be wider than a pixel. */
export class Strips {
  private readonly data = new Map<string, { size: number; values: number[] }>();
  private readonly index: number[] = [];
  private count = 0;

  /** One strip of `segments` quads; `at` gives the attributes for each step and side (-1 or 1). */
  add(segments: number, at: (step: number, side: number) => Record<string, readonly number[]>): void {
    for (let i = 0; i <= segments; i++) {
      for (const side of [-1, 1]) {
        for (const [name, values] of Object.entries(at(i / segments, side))) {
          let slot = this.data.get(name);
          if (slot === undefined) this.data.set(name, (slot = { size: values.length, values: [] }));
          slot.values.push(...values);
        }
        this.count++;
      }
      const v = this.count;
      if (i < segments) this.index.push(v - 2, v - 1, v, v, v - 1, v + 1);
    }
  }

  build(): BufferGeometry {
    const g = new BufferGeometry();
    for (const [name, { size, values }] of this.data) g.setAttribute(name, new BufferAttribute(new Float32Array(values), size));
    g.setIndex(this.index);
    return g;
  }
}

export function pieceMaterial(vertexShader: string, fragmentShader: string, uniforms: Record<string, IUniform>): ShaderMaterial {
  return new ShaderMaterial({
    vertexShader, fragmentShader, uniforms, depthTest: false, depthWrite: false, side: DoubleSide, forceSinglePass: true, ...OVER,
  });
}
