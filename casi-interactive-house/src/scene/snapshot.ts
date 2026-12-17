import type * as THREE from 'three';

interface Ctx {
  gl: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.Camera;
}
let ctx: Ctx | null = null;

export const snapshotBridge = {
  attach(c: Ctx | null) {
    ctx = c;
  },
  available: () => !!ctx,
  /** Renders one fresh frame and returns it as a canvas copy (so the buffer is never blank). */
  capture(): HTMLCanvasElement | null {
    if (!ctx) return null;
    const { gl, scene, camera } = ctx;
    gl.render(scene, camera);
    const src = gl.domElement;
    const out = document.createElement('canvas');
    out.width = src.width;
    out.height = src.height;
    const c = out.getContext('2d');
    if (!c) return null;
    c.drawImage(src, 0, 0);
    return out;
  },
};
