# Project Details

## Concept

A lightweight 3D survival game that runs in the browser. A castaway wakes up on an island beach after a storm and must gather resources, find food and water, and explore to survive.

## Goals

- Create a stylized low-poly world with simple geometry and lightweight textures where needed.
- Keep rendering and simulation costs low to support smooth browser gameplay.
- Generate the environment procedurally at runtime and load nearby chunks as the player explores.
- Preserve player changes when chunks are unloaded and reconstructed.

## Technical Decisions

See [Architecture Details](architecture.md) for the agreed stack, the directives that govern changes, and deferred choices.

## First Playable Version

The first playable scope has not been agreed yet. Before implementation, choose a small end-to-end gameplay loop and define observable acceptance criteria. The concept and goals above describe the project direction; they are not a requirement to implement every system in the first iteration.

## Current Prototype

The project is in visual design exploration. The prototype presents a stylized low-poly island diorama with an orbit camera. Individual elements and their appearance are provisional; the code reflects the current experiment rather than an agreed visual specification.

An animated GLB castaway supports keyboard walking relative to the camera and jumping, with idle, walking, jumping, and landing clips. The prototype keeps the character on land and uses basic obstacle bounds for rocks and trunks. This is a movement and visual prototype, with no survival loop, inventory, streamed world generation, or persistence yet. Consolidate visual requirements once the design stabilizes; routine aesthetic adjustments do not need to be recorded here.

## Open Product Decisions

- Target devices, supported browsers, and input methods.
- Camera perspective and player controls.
- The minimum survival loop: which resources, needs, and interactions belong in the first playable version.
- Initial island size and exploration boundaries.
- Save behavior, including when progress is saved and how a player starts a new game.
- Measurable targets for frame rate, initial download size, and loading time on an agreed reference device.
