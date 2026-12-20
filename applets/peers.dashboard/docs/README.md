# Dashboard plugin migration notes

## Current source-of-truth split

The plugin repository now owns a complete migration copy of the Dashboard frontend and backend source. The running product still builds the Go service and Station-hosted React Dashboard from the peers-social worktree until the cross-repository module strategy is implemented.

This split is intentional: copying the source preserves inventory and build evidence without deleting the active Station route or changing the released module boundary in the same change.

## Verified slices

1. The Lynx management console builds to both `main.lynx.bundle` and `main.web.bundle`, and its model/gateway Node tests pass.
2. The complete React Web source builds with Vite in this repository and has logged into a real Station using the existing Dashboard authentication API during the migration evidence run.
3. The authoritative Station Go Dashboard package passes its tests in peers-social.
4. The external plugin manifest passes the peers-plugins conformance checks.
5. The Desktop Rust install kernel can install the real `applets/peers.dashboard` working tree through the local source transport in an isolated root, skip local dependency trees, read the runtime manifests and bundles, and uninstall it.
6. The Lynx bundle mounts in the controlled Desktop runtime harness with a mock Host bridge.

Evidence and command output are stored in the selected peers-social worktree under `.local/reports/dashboard-pluginization-20261219/`.

## User decisions (2026-12-20)

1. **Dashboard runtime:** keep Dashboard APIs Station-hosted and rewrite the complete management surface in ReactLynx/Lynx UI so it can run as the official cross-platform applet. The legacy React Web tree remains as migration reference and Station-hosted fallback until page parity and Host auth/data closure are complete.
2. **Cross-repository UI dependencies:** use local sibling references first, equivalent to a Go `replace` directive. `web/package.json` declares relative `link:` specs for `@peers-touch/ui` and `@peers-touch/ui-composite`; `pnpm --dir applets/peers.dashboard/web run link:local-ui` recreates development symlinks. Semver publishing is deferred. The ReactLynx surface must not import these React DOM packages.
3. **Backend extraction:** approved proceeding with the Station adapter/module strategy below; execution remains incremental and must preserve the active Station routes until parity evidence passes.

## Remaining implementation work

### ReactLynx Dashboard rewrite

The existing Desktop applet host supports Lynx/Lynx Web bundles. The full React Dashboard depends on React DOM, Ant Design, charts, hash routing, and Dashboard session behavior, so the rewrite is being performed page-by-page around a framework-agnostic route catalog, typed data projections, and injected backend transport.

Required closure before claiming parity:

1. Finish all 15 route surfaces: overview, actors, sessions, nodes, subservers, storage, OSS, security, system, logs, transport, relay attachments, access gates, AI, and federation.
2. Define the ReactLynx-to-Station data/auth bridge. The current Host network bridge attaches the active Station session token to non-gateway services; the legacy Dashboard API uses its own JWT, so the adapter must either add a reviewed Host auth-header capability or expose Dashboard use cases through a Station-owned applet BFF/gateway.
3. Migrate table/form/chart interactions using `@lynx-js/lynx-ui`, native Lynx elements, or an explicitly approved native/embedded-WebView extension for chart-heavy pages.
4. Build both `main.lynx.bundle` and `main.web.bundle`, update integrity hashes, install the new revision in fedlab-a, and verify the real in-window applet after user login.

### Go module and Station adapter extraction

The copied Go service still imports the Station module and uses the Station subserver lifecycle. A canonical official applet service needs an independent module or a published module-consumption strategy, interface injection for sibling subserver ports, a `stationadapter`, and optionally a `standalone` entry point.

Possible sequencing:

1. Define the Dashboard service contract and versioned route compatibility.
2. Move domain/application/infrastructure/transport packages into the plugin module with narrow interfaces for Station-provided ports.
3. Add a `stationadapter` that the Station module consumes through a release or Go `replace` during development.
4. Switch Station mounting to the adapter.
5. Delete the old in-Station implementation only after route, session, audit, and regression evidence passes.

### Cross-repository Web UI dependencies

The React migration currently needs `@peers-touch/ui` and `@peers-touch/ui-composite` from the sibling peers-social checkout. The committed local `link:` specs and `link:local-ui` script are the interim replacement strategy; a portable published-plugin build still requires versioned UI packages or vendored components later.
