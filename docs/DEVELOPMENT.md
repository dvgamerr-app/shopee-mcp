# Development

## Scripts

| Command             | Description                                                                           |
| ------------------- | ------------------------------------------------------------------------------------- |
| `bun install`       | Install dependencies (the Apostate browser downloads on first launch)                 |
| `bun run login`     | One-time: open a browser window and log into Shopee                                   |
| `bun run dev`       | Watch mode: `bun --watch src/index.ts`                                                |
| `bun run start`     | Run the server: `bun src/index.ts`                                                    |
| `bun run build`     | Compile a standalone executable into `dist/` (`bun run build all` for every platform) |
| `bun run lint`      | ESLint over the repo                                                                  |
| `bun run format`    | Prettier write; `bun run format:check` to verify                                      |
| `bun run typecheck` | `tsc --noEmit`, strict, with unused-symbol checks                                     |
| `bun run test:unit` | Offline unit tests — no login, no display, safe in CI                                 |
| `bun run test`      | **Live smoke test** — needs a login and a display                                     |

## Project layout

```
src/
  cli.ts            # executable entry: `shopee-mcp` serves, `shopee-mcp login` signs in
  index.ts          # MCP server entry; registers tools
  login.ts          # one-time interactive login (bun run login)
  api/
    client.ts       # navigates the real page and intercepts the app's response
    types.ts        # shared types
  browser/
    session.ts      # Apostate persistent-profile session
  tools/
    search.ts       # search_products
    product.ts      # get_product_detail
    status.ts       # check_login_status
  utils/
    cache.ts        # in-memory TTL cache
    errors.ts       # error wrapper / friendly messages
scripts/
  build.ts          # bun build --compile into dist/ (bun run build)
test/
  unit.ts           # offline unit tests (bun run test:unit)
  smoke.ts          # the `bun run test` health check (live)
```

## Why a browser is required

Shopee does **not** expose an open API or server-rendered product HTML. Its `/api/v4/*` endpoints are guarded by an anti-fraud gate that requires per-request signature headers minted by Shopee's own obfuscated SDK. Plain `fetch`, headless Chromium, and hand-rolled in-page fetches are all rejected.

So this server drives **[Apostate](https://github.com/heretic-tech/apostate)** (a fingerprint-patched Chromium) against a persistent profile you log into once, **navigates to the real Shopee page, and intercepts the response** its own app fetches — so the request carries valid signatures. The browser runs **headed** (Shopee detects headless); on a server use `xvfb`.

## Build output

There is **no build step** for development or the npm package: Bun runs the TypeScript in `src/` directly, and the npm package ships `src/` with `#!/usr/bin/env bun` entry points. `bun run typecheck` (`tsc --noEmit`) is the only compiler pass. `bun run build` ([scripts/build.ts](../scripts/build.ts)) is only for the standalone executables: it bundles `src/cli.ts` with `bun build --compile`, embeds Apostate's `assets/` and rewrites the two places where Apostate expects to live in `node_modules`. Bun also loads `.env` from the working directory on its own, so there is no `dotenv`.

## Tech stack

- TypeScript, **strict** (with `noUnusedLocals` / `noUnusedParameters`)
- Zod for MCP tool input validation
- `@modelcontextprotocol/sdk` (stdio), Apostate + Patchright
