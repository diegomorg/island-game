# Architecture Details

## Selected Stack

| Layer | Technology | Purpose |
| --- | --- | --- |
| Language | TypeScript | Game logic, procedural generation, and engine integration. |
| Development and build | Vite | Development server and production builds. |
| 3D engine | Babylon.js | Scenes, cameras, meshes, materials, lighting, and game system integration. Use modular imports. |
| Initial rendering backend | WebGL 2 | Initial graphics backend, accessed through Babylon.js. |
| User interface | HTML and CSS | Menus, inventory, and player status indicators. |
| Local persistence (planned) | IndexedDB | Saves and player changes to island chunks; not implemented yet. |

These are initial implementation decisions, not results of a validated prototype. Revisit them when gameplay requirements or measured browser behavior provide a concrete reason, and record the reason here.

## Directives

Rules to follow when changing the project. Each one protects a property that is easy to lose and expensive to rebuild.

### Structure

1. One domain per folder under `src/objects/` (terrain, water, vegetation, rocks, sky). Put new object types in their domain folder.
2. `src/scene/createScene.ts` owns scene assembly: lights, camera, shadow setup, and the update loop. Object modules never reach into scene assembly.
3. Object modules expose a `create*` function that returns nothing or a per-frame update callback. The scene decides when updates run.
4. Helpers with no domain of their own live in `src/shared/`.
5. `src/main.ts` owns only engine lifecycle, canvas resize, startup errors, and hot-reload cleanup.

### Generation

6. Generate the environment at runtime from code. The player character is the exception: load the optimized, skinned GLB from `src/characters/castaway.glb`, with its vertex colors and Idle, Walk, Jump, and Land clips. Keep movement and collisions in the character controller; animations run in place.
7. Generation is deterministic: the same seed and salt must recreate the same result. Give every generated object an explicit stable salt; never derive identity from array order.
8. Reuse base geometry through instances. Vary scale, rotation, and tint instead of authoring new meshes.
9. Prefer material and vertex colors for the look. Procedural textures stay small, and any texture that repeats must tile seamlessly.

### Rendering

10. One directional sun plus a hemispheric fill, with a single shadow map.
11. Size the shadow frustum and depth range to cover the whole island. A shadow map that ends inside the world leaves visible seams on the ground.
12. Transparent surfaces use alpha blending without depth write and live in the water module, separated from opaque geometry to avoid sorting artifacts.
13. Distant detail fades out instead of aliasing: swell, ripples and highlights settle with distance from the camera.
14. The scene palette is shared: sky, sea, fog, and water reflections read from one source, so the environment reads as a single space.
15. The world is a bounded patch of water around a single island. The sea floor and the water sheet are radial grids that end in fog rather than on a visible edge, so the scene never shows a cut line or a far horizon.
16. The visible area follows the camera. Fog bounds are driven by the camera distance, and custom shaders must apply the scene fog themselves, because the engine only fogs standard materials.
17. The island shape is defined once in the terrain module and shared with the water shader. The CPU and the GLSL implementations of the shoreline distance must stay identical, or the water will clip in the wrong place.

### Performance

18. Instance before optimizing shaders; keep draw calls low.
19. Simulate only near the player. Never run per-frame work across the whole island.
20. Do not allocate inside the render loop.
21. Keep the production bundle lean. Report material size regressions in the change summary; routine builds do not require a documentation update.

### Interface and accessibility

22. UI is plain HTML and CSS layered over the canvas. No UI framework.
23. Respect `prefers-reduced-motion` by pausing environmental animation.
24. Keep the canvas focusable and keep focus indicators visible.

### Persistence

25. Saves live in IndexedDB.
26. Player changes to a chunk are stored separately from chunk geometry and reapplied when the chunk is reconstructed.
27. Verify persistence across chunk reloads and page reloads before shipping a feature that depends on it.

### Build

28. TypeScript runs in strict mode, and the production build runs type checking.
29. `pnpm run typecheck` and `pnpm run build` must pass before a change is considered done.
30. Import Babylon modules individually instead of the full package.

## Deferred Decisions

- Web Workers for generation calculations if measurements reveal main-thread stalls.
- A physics library if gameplay requires more than simple movement and collisions.
- External GLB/glTF models for objects beyond the player character.
- Backend and multiplayer, for which requirements have not yet been defined.

## Open Implementation Choices

- Chunk dimensions, loading distances, generation scheduling, and the save data format.
- When progress is saved and how a player starts a new game.
- Performance targets and reference device, defined in [Project Details](project.md).
