/** A variant is a scene plus a hook that adapts it to a size. One kit serves every avatar of its kind. */
import { BufferAttribute, BufferGeometry, type Camera, CustomBlending, Mesh, OneFactor, OneMinusSrcAlphaFactor, type Scene, ShaderMaterial } from "three";
import { AURA_FRAG, QUAD_VERT } from "../glsl";

export type Uniforms = Record<string, { value: unknown }>;

export interface Kit {
  readonly scene: Scene;
  readonly camera: Camera;
  /** Body radius at icon sizes and at full detail, 1 = half the canvas. */
  readonly radius: readonly [small: number, large: number];
  /** Mesh outlines need more samples than multisampling gives them at small sizes. */
  readonly supersample?: boolean;
  /** Called before each draw. `detail` 0..1, `px` is the canvas size in device pixels. */
  prepare?(detail: number, px: number): void;
  dispose(): void;
}

/** Premultiplied "over", so the canvas composites correctly on any background. */
export const OVER = {
  transparent: true,
  blending: CustomBlending,
  blendSrc: OneFactor,
  blendDst: OneMinusSrcAlphaFactor,
  blendSrcAlpha: OneFactor,
  blendDstAlpha: OneMinusSrcAlphaFactor,
} as const;

/** One triangle that covers the canvas. */
export function coverGeometry(): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  return g;
}

export function coverMesh(geometry: BufferGeometry, fragmentShader: string, uniforms: Uniforms, order: number): Mesh {
  const mesh = new Mesh(geometry, new ShaderMaterial({
    vertexShader: QUAD_VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, ...OVER,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = order;
  return mesh;
}

/** The glow behind a body and the light passing in front of it. */
export function auraMeshes(geometry: BufferGeometry, uniforms: Uniforms): [back: Mesh, front: Mesh] {
  return [
    coverMesh(geometry, AURA_FRAG, { ...uniforms, uFront: { value: 0 } }, 0),
    coverMesh(geometry, AURA_FRAG, { ...uniforms, uFront: { value: 1 } }, 10),
  ];
}
