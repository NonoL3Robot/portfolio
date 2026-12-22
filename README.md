# portfolio

Portfolio / CV en ligne : front React (Vite) et API Elysia, reliés par Eden, dans un monorepo Bun.

```
apps/api   # Elysia API (exports its `App` type for Eden)
apps/web   # React front (Vite), talks to the API through Eden
packages/  # shared code, if needed
```

## Commandes

```bash
bun install          # install all workspace dependencies
bun run dev          # front on http://localhost:5173, API on http://localhost:3000
bun run test           # run tests of every app (not `bun test`: each app has its own bunfig.toml)
bun run test:coverage  # same, fails if a file is under 90 % coverage
bun run typecheck      # type-check every app
bun run build        # production build
```
