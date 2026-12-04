# Island Game

A lightweight, browser-based 3D island survival game developed with AI agents.

Play as a castaway who wakes up on a beach after a storm. Explore the island and gather resources, food, and water to survive in a stylized low-poly world.

## Technology

TypeScript, Vite, and Babylon.js with WebGL 2 rendering. The environment will be generated procedurally and loaded in chunks near the player, with local saves stored in IndexedDB.

## Documentation

- [Project overview and goals](docs/project.md)
- [Architecture, stack, and change directives](docs/architecture.md)

## Status

The visual prototype shows a single large island in a bounded patch of water: an organic coastline, palms and rocks scattered across the sand, low hills inland, and water that fades into haze under a gradient sky. An animated GLB castaway can walk around the island; survival gameplay and streamed world generation are not implemented yet.

## Development

Use Node.js 22.12+ (or a newer supported LTS release) and pnpm 12.8.1.

```sh
pnpm install --frozen-lockfile
pnpm run dev
```

Open the local URL printed by Vite. The camera starts near the castaway. Use WASD or the arrow keys with the scene focused to walk and Space to jump; **Ver personagem** focuses the character again. Drag with the right mouse button to orbit around the character, scroll or pinch to zoom, and use **Restaurar câmera** to return to the initial view. The prototype requires WebGL 2.

```sh
pnpm run typecheck  # Check TypeScript
pnpm run build      # Type-check and build into dist/
pnpm run preview    # Serve the production build locally
```
