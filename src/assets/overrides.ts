/**
 * ASSET OVERRIDES - replace any procedural model with a real GLB/GLTF file.
 *
 *  1. Put the file in  public/models/  (for example public/models/fridge.glb).
 *  2. Add a line below, using the model id from registry.ts:
 *        fridge: { url: './models/fridge.glb' },
 *     Optional: scale, offset [x,y,z], rotY (radians), parts (names of nodes
 *     that should animate, e.g. { door: 'FridgeDoor' }).
 *  3. Models must face +Z, have their origin at the floor centre, and use
 *     metres. Only use files whose licence allows commercial use and
 *     publishing on GitHub; record them in LICENSES.md.
 *
 * Game logic never changes - only this list.
 */
export interface GltfOverride {
  url: string;
  scale?: number;
  offset?: [number, number, number];
  rotY?: number;
  parts?: Record<string, string>;
}

export const overrides: Record<string, GltfOverride> = {
  // Example:  toaster: { url: './models/toaster.glb', parts: { bread: 'Bread' } },
};
