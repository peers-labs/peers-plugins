# Dashboard plugin migration notes

## Current source-of-truth split

The plugin repository ships the ReactLynx Dashboard applet under `frontend/` as the **only Dashboard form** (all 15 routes `data-wired`) plus a copied Station Dashboard Go backend snapshot under `service/station-bundled/dashboard/`. The legacy React + Ant Design `web/` migration copy and its `link:local-ui` linker were removed after the authoritative Station repository deleted its own `subserver/dashboard/web` tree and `embed.go`; the old embed/parity flow that copied plugin `web/dist` into Station no longer exists.

The Go split remains intentional: copying the source preserves inventory and build evidence without changing the released module boundary in the same change. The running product still builds the Go service from the peers-touch/peers-social Station module until the cross-repository module strategy is implemented.

## Verified slices

1. The ReactLynx Dashboard builds to both `main.lynx.bundle` and `main.web.bundle`; the frontend node suite covers models, gateway envelopes, projections, and all 15 data-wired routes, and the default `verify-migration.mjs` run enforces the 15/0 route-status count.
2. The former React Web migration copy built with Vite and passed its standalone Vitest suite at migration time; that tree has since been deleted as the applet-only migration lands, so the ReactLynx applet is the sole frontend and no `--with-web-build` / `--with-station-embed` verification remains.
3. The authoritative Station Go Dashboard and extensibility gateway packages pass their focused tests in the source worktree, including the five Dashboard read BFF routes.
4. The external plugin manifest passes 24 peers-plugins conformance checks, and the package integrity test recomputes bundle SHA-256 hashes.
5. The Desktop Rust install kernel can install the real `applets/peers.dashboard` working tree through the local source transport in an isolated root, skip local dependency trees, read the runtime manifests and bundles, and uninstall it; the live fedlab-a Desktop gateway also installs/enables/resolves the current revision with matching integrity.
6. The Lynx bundle mounts in the controlled Desktop runtime harness with a mock Host bridge. Real in-window navigation, Host registration, and BFF data rendering remain separate acceptance evidence and must not be inferred from these checks.

Evidence and command output are stored in the selected source worktree under `.local/reports/dashboard-pluginization-20261219/`.

## User decisions (2026-12-20)

1. **Dashboard runtime:** keep Dashboard APIs Station-hosted and rewrite the complete management surface in ReactLynx/Lynx UI so it can run as the official cross-platform applet. The legacy React Web tree was retained temporarily as migration reference and Station-hosted fallback; it has now been deleted, and the ReactLynx applet is the only shipped Dashboard form.
2. **Cross-repository UI dependencies:** the ReactLynx applet consumes `@peers-touch/ui-lynx` and `@peers-touch/applet-sdk` from the peers-touch monorepo via `frontend/scripts/link-peers-source.mjs` (`pnpm run link:peers`), which supports `PEERS_TOUCH_ROOT` and sibling `peers-touch`/`peers-android` worktrees. Semver publishing is deferred. The ReactLynx surface must not import the React DOM `@peers-touch/ui` packages that the deleted Web tree used.
3. **Backend extraction:** approved proceeding with the Station adapter/module strategy below; execution remains incremental and must preserve the active Station routes until parity evidence passes.

## Remaining implementation work

### ReactLynx Dashboard rewrite

The existing Desktop applet host supports Lynx/Lynx Web bundles. The full Dashboard was originally a React DOM + Ant Design SPA; the ReactLynx rewrite is organized around a framework-agnostic route catalog, typed data projections, and injected backend transport. All 15 catalog routes are now marked `data-wired`; remaining work is deep interaction and contract closure rather than new route scaffolding.

Required closure before claiming full product parity:

1. Deepen table/form/chart interactions and the actor detail/password reset/session revocation actions across the 15 data-wired routes; the route catalog records the Ant Design equivalents and Lynx components each surface needs.
2. Expand the ReactLynx-to-Station data/auth bridge. The read BFF routes and delegated `admin.dashboard.read` scope exist; the remaining read models and all write operations still need reviewed Station-owned BFF contracts.
3. Migrate remaining table/form/chart interactions using `@lynx-js/lynx-ui`, native Lynx elements, or an explicitly approved native custom element for chart-heavy pages; the installed Lynx UI package does not provide every Ant Design equivalent the old Web tree used.
4. Build both `main.lynx.bundle` and `main.web.bundle`, update integrity hashes via the root `emit-integrity.mjs`, install the new revision in fedlab-a, and verify the real in-window applet, Host registration, delegated-token requests, and rendered data after the gateway-enabled Station is available.

### Go module and Station adapter extraction

The copied Go service still imports the Station module and uses the Station subserver lifecycle. A canonical official applet service needs an independent module or a published module-consumption strategy, interface injection for sibling subserver ports, a `stationadapter`, and optionally a `standalone` entry point.

Possible sequencing:

1. Define the Dashboard service contract and versioned route compatibility.
2. Move domain/application/infrastructure/transport packages into the plugin module with narrow interfaces for Station-provided ports.
3. Add a `stationadapter` that the Station module consumes through a release or Go `replace` during development.
4. Switch Station mounting to the adapter.
5. Delete the old in-Station implementation only after route, session, audit, and regression evidence passes.

### Cross-repository Lynx UI dependencies

The ReactLynx applet needs `@peers-touch/ui-lynx` and `@peers-touch/applet-sdk` from the local peers-touch/peers-android checkout until versioned packages are published. `pnpm --dir applets/peers.dashboard/frontend run link:peers` recreates the ignored source symlinks; a portable published-plugin build still requires versioned UI packages or vendored components later.
