# AGENTS.md

Worker Runner is an npm-workspaces monorepo publishing libraries that expose class instances running in Web Workers, SharedWorkers, or iframes as promise/RxJS proxies.

## Layout

- `packages/core` — protocol/transport layer: connections, connection strategies, resolver base classes, plugins, errors, `TransferRunnerData`. No concrete resolvers.
- `packages/promise` — Promise-based `RunnerResolverClient/Host/Local`; the main public API described in the root README.
- `packages/rx` — RxJS variants; wraps core with `RxWorkerRunnerPlugin`.
- `test/` — real-browser tests. `test/integration/` is the public-API integration suite; `test/support/` holds the resolver matrix/cases, custom matchers and setup; `test/fixtures/` holds the runners/stubs shared with hosts (`runner-list.ts`); `test/hosts/` are the worker/iframe/shared-worker entry points.

## Architecture

- Handshake: client `PING` → host `PONG` → client `CONNECT` with its strategy types. Both sides need a shared strategy, and the client's order wins. A strategy is always a client/host pair.
- Calls are `IAction` objects on a `ConnectionChannel`; intercept plugins run in registration order, and `ActionController` matches responses by action id.
- `resolve()` builds a runner instance on the host and returns a `RunnerController` whose methods come from the runner class prototype **at resolve time**: use prototype methods (not arrow fields) and keep the method surface identical on both sides.
- Arguments/results go through the transfer/error plugin chain; `TransferRunnerData` carries transferables, and resolved runners become proxies automatically.
- `RunnerResolverLocal` wires a client and host in one realm through `LocalPortalConnectionChannel` (same protocol, no structured clone). Call `run()` before `resolve()`; `wrapRunner()` is the local analogue of `resolve()`.
- `RunnerController` supplies `disconnect()`, `destroy()`, `markForTransfer()`; these names shadow runner methods. The host calls an optional `destroy()` on the runner at teardown.

## Extending

- Public API is exactly `packages/*/index.ts`. The promise barrel exports only resolvers; rx adds Rx errors/types; connection classes, plugins and transfer types come from `@worker-runner/core`. Use `export { type X }` for types.
- Dependency direction: `core` ← `promise`, `core` ← `rx`; `core` stays protocol-only.
- Transport: add `connections/<name>/*.connection-{client,host}.ts` (plus a channel if needed), export from core, then update `test/support/types/runner-resolver-name.ts`, `test/support/resolver-list.ts`, and `test/hosts/`. Client and host must agree on strategies and `DirectionInterceptPlugin` identifiers (`test/fixtures/connection-identifier.ts`).
- Strategy: client/host pair under `connection-strategies/<name>/`, add it to `ConnectionStrategyEnum`, the `test/support/resolver-list.ts` factories, and the host scripts. `RunnerResolverLocal` takes `connectionStrategy` (host class, singular); connected resolvers take `connectionStrategies` (client classes, array).
- Plugin: implement `IInterceptPlugin`, `ITransferPlugin`, `IErrorSerializationPlugin`, or `IPluginsPack`. Resolver-level `plugins` cover the full chain and are unshifted ahead of connection-level (intercept-only) plugins; both sides need their own config. Rx resolvers append `RxWorkerRunnerPlugin` automatically.
- Default tokens are `<ClassName>Token` from `constructor.name`: pass explicit `{ token, runner }` for minified or separately built client/host. Test runners go in `test/fixtures/runner-list.ts`.
- Packages ship `dist/{esm,cjs,umd}` plus bundled declarations at `dist/index.d.ts` (import) and `dist/index.d.cts` (require). Both declaration bundles have identical content: the `.cts` extension tells TypeScript that the `require` entry is CommonJS (under `"type": "module"` a plain `.d.ts` is ESM). Keep `types` before `default` inside each `exports` condition and keep `npm run pack:check` green.

## Commands

```sh
npm ci
npx playwright install        # required once; tests are real-browser Vitest
npm run lint
npm run typecheck
npm test                      # chromium + firefox
npm run test:chrome           # one browser; test:firefox is equivalent
npm start                     # browser watch mode, chromium
npm run build                 # packages/*/dist: esm, cjs, umd + bundled index.d.ts/index.d.cts
npm run pack:check            # publint + attw for every packed workspace (after build)
```

Single spec:

```sh
npx vitest run test/integration/execute.spec.ts --browser=chromium
```

Workspaces build with their own `build.js`: `tools/build-package.js` holds the shared pipeline (clean `dist`, copy shared files, rollup JS with the external/UMD-global list, `tsc` declarations, bundle declarations); `@worker-runner/*` stays external. The JS and declarations passes resolve other workspaces through their published declaration entry, so the build order is `core` → `promise` → `rx` (the root `npm run build` enforces it). Declarations come from `tsconfig.build.json` (`dist/types`) and are bundled into `dist/index.d.ts` + `dist/index.d.cts`; the `dist/types` tree is the source for the declaration maps. Vitest 5 needs Node 22.12+ (or 24/26).

## Testing notes

- Tests run through `@vitest/browser-playwright`; there is no Node/jsdom path. Missing-browser errors mean `npx playwright install` has not been run.
- Tests run against the package sources: `vitest.config.js` aliases `@worker-runner/*` to `packages/*/index.ts`, so no build is needed and `npm start` picks up source changes live. Type-aware lint resolves the same barrels through the root `tsconfig.json` paths; only `npm run build` / `npm run pack:check` validate the published `dist` entry points.
- Prefer integration tests over unit tests whenever possible; use unit tests only for behavior that cannot be covered through the public API.
- Cover cross-transport/package behavior through `test/support/resolver-list.ts` using `describe.for` with `getResolverCases(...parts)` / `getApartResolverCases()`.
- Matrix suites reuse one resolver via `aroundAll` (`run()` before, `destroy()` in `finally`); apart cases create/destroy their manager per test.
- Use the global `toBeErrorContaining(errorConstructor, sample?)` matcher (`test/support/setup.ts`) for errors.
- Hosts are separate Vite-served entry points (`test/hosts/worker-host.ts`, `shared-worker-host.ts`, `iframe-host.html` → `iframe-host.ts`) and are never imported by specs; one instance per spec file.
- Host scripts and the matrix must stay in sync (transports, strategies, `DirectionInterceptPlugin` identifiers); otherwise strategy negotiation fails.
- Matrix names are `Package#Transport#Strategy` (and `Package#Apart` for apart cases), and factory records use `satisfies`, so new names require updating `test/support/types/runner-resolver-name.ts`.
- Runner stubs run in both the test page and host realm: keep them realm-agnostic with prototype methods.

## Code constraints

- Import packages only through `@worker-runner/<name>` barrels; ESLint forbids deep imports, deep imports into `test/`, and a package importing its own `index.ts`.
- Target is ES2015 and lint enforces IE11-safe constructs (`Symbol` is banned).
- Runner generics work with `type` aliases/classes, not `interface`; use `type` for runner argument shapes.
- `importHelpers` makes `tslib` a runtime dependency of every package.
- Lint bans `rxjs/Rx` and enforces import grouping (`eslint.config.js`).
- The root `README.md` is copied into `packages/promise|rx/README.md` by their `build.js` (generated, gitignored); `packages/core/README.md` is hand-written. Keep the README and the JSDoc examples in the core resolver classes in sync when changing the API.

## Release

- Version bumps are automated via PR labels (`version:patch|minor|major`); do not bump manually.
- `master` is protected; npm publication runs when a GitHub release is published.
