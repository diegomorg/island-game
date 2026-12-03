# Agent Working Guidelines

## Sources of Truth

- [README.md](README.md): project introduction, documentation links, and setup/run commands once available.
- [docs/project.md](docs/project.md): product goals, playable scope, acceptance criteria, and open product decisions.
- [docs/architecture.md](docs/architecture.md): technical decisions, their rationale, constraints, and deferred choices.

Read the relevant documents before changing the project. Keep product and stack details in their owning document; link to them rather than copying them into this file. Keep the README concise.

## Lightweight Development Cycle

1. Define a small observable outcome and how to verify it. Separate agreed requirements from assumptions and unresolved decisions.
2. For work spanning several steps, keep a short checklist in the chat. Create a persistent plan only when the work needs to span sessions or the user requests one.
3. Implement the smallest coherent change. Avoid speculative systems, dependencies, or abstractions for deferred features.
4. Run checks appropriate to the change. For gameplay or rendering changes, verify behavior in the browser when available. Report what was checked and any remaining validation gaps; never imply an unperformed check passed.
5. Review the result against the requested outcome. Update documentation only when a lasting product decision, setup command, scope, or architectural constraint changes.

## Documentation During Visual Design

The project is currently exploring the design of its visual elements. Keep documentation concise and focused on durable decisions, development commands, and constraints that help future work. Routine visual iterations do not require documentation updates.

Do not maintain an inventory or change log of scene elements, experiments, or removed approaches. Keep seeds, salts, coordinates, dimensions, counts, mesh details, and other tuning values in code. Report routine visual changes and their verification briefly in chat. Consolidate visual requirements when the design is settled or the user explicitly requests it.

Do not require EGM phase commands or approval between routine steps already authorized by the user. Use a formal EGM workflow only when explicitly requested. Ask when an unresolved decision materially changes product scope or architecture; otherwise make reasonable, reversible implementation choices and report consequential assumptions.
