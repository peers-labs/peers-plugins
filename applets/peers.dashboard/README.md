# Peers Dashboard plugin

`peers.dashboard` is the first-party Dashboard plugin for Peers Touch. The ReactLynx applet under `frontend/` is the **only shipped Dashboard form**; the legacy React + Ant Design `web/` migration copy has been deleted because the authoritative Station `dashboard/web` embed flow no longer exists. The plugin also keeps a Station Dashboard Go service source snapshot:

| Surface | Path | Runtime | Status |
| --- | --- | --- | --- |
| Full privileged Lynx management console (15 routes) | `frontend/` | Lynx / Lynx Web | All 15 routes `data-wired`; covered by node tests and migration/runtime gates |
| Station Dashboard Go service snapshot | `service/station-bundled/dashboard/` | Station subserver | Source imported; the peers-touch/peers-social Station module remains the build authority |

## Package contents

- `plugin.json` — `peers.plugin/v1` identity consumed by the Desktop install kernel and conformance kit.
- `applet.manifest.json` — Lynx applet entry points, Host permissions, and the Station-resolved `plugin-gateway` service binding.
- `main.lynx.bundle` and `main.web.bundle` — promoted Lynx build artifacts referenced by the manifest integrity table (`main.web.bundle` is the Lynx Web bundle, not the deleted React SPA).
- `frontend/` — the ReactLynx Dashboard source, route catalog, and node:test suite.
- `service/` — Go Dashboard source snapshot and backend migration inventory.
- `scripts/verify-migration.mjs` — repeatable local verification entry point.
- `tests/` — package-level contract tests that do not require Station credentials.
- `contracts/` — current HTTP contract notes and migration boundaries.
- `docs/` — plugin migration and runtime decision index.

## Verification

From the peers-plugins repository root:

```sh
node applets/peers.dashboard/scripts/verify-migration.mjs
```

The default run is zero-dependency apart from the installed frontend toolchain: it checks identity, the backend inventory, integrity hashes, the 15 data-wired Lynx routes, the frontend `pnpm test` suite, and the package contract tests.

Optional source checks require a peers-touch/peers-android worktree (or the legacy peers-social worktree):

```sh
PEERS_TOUCH_ROOT=/path/to/peers-touch \
node applets/peers.dashboard/scripts/verify-migration.mjs \
  --with-source-go-test \
  --with-conformance \
  --with-install-journey \
  --with-source-parity \
  --with-live-gateway \
  --with-desktop-runtime
```

`--with-source-go-test` and `--with-source-parity` resolve `<PEERS_TOUCH_ROOT>/apps/station/app` (preferred); when `PEERS_TOUCH_ROOT` is unset they fall back to `PEERS_SOCIAL_ROOT` with the same `<root>/apps/station/app` layout. The conformance, install-journey, and desktop-runtime flags still target a peers-social worktree via `PEERS_SOCIAL_ROOT`.

`--with-live-gateway` targets a running Desktop dev gateway at
`http://127.0.0.1:3630` and mutates the selected dev Profile's plugin record;
it is intentionally explicit and should not be used as a default CI check.

The evidence classes are intentionally separate:

- The Lynx model/gateway tests and package contract tests run without external services.
- The 15-route catalog check asserts every Dashboard route is `data-wired` and none remains `shell`.
- `--with-source-go-test` runs the authoritative Station Go tests in the resolved source worktree.
- `--with-source-parity` compares the imported backend Go files with the authoritative Station Dashboard tree.
- `--with-conformance` runs the cross-repository plugin manifest conformance kit.
- `--with-install-journey` runs the real Desktop Rust install kernel against this working tree in an isolated install root.
- `--with-live-gateway` installs/enables/resolves the plugin in the running fedlab-a Desktop data root through `http://127.0.0.1:3630` and verifies materialised bundle integrity.
- `--with-desktop-runtime` mounts the Lynx bundle in a controlled Desktop Web runtime with a mock bridge. It does not prove authenticated Station data access.

## Cross-repository UI package references

The ReactLynx applet consumes the Lynx renderer packages `@peers-touch/ui-lynx`
and `@peers-touch/applet-sdk`, which are developed in the peers-touch monorepo
and are not published to npm yet. Recreate the source symlinks with:

```sh
pnpm --dir applets/peers.dashboard/frontend run link:peers
# or
PEERS_TOUCH_ROOT=/path/to/peers-touch node applets/peers.dashboard/scripts/link-peers-source.mjs
```

The linker symlinks `frontend/node_modules/@peers-touch/ui-lynx` and
`.../applet-sdk` into a local peers-touch checkout (auto-discovering a sibling
`peers-touch` or `peers-android` worktree). It only creates ignored
`node_modules` links; it never edits the committed manifest or lockfile. Run
`pnpm install` inside the peers-touch checkout first so the `ui-lynx` workspace
dependencies (`ui-tokens`, `ui-contracts`, `ui-semantics`) resolve. The
publisher uses its own pinned source-snapshot alias for release builds.

The old React-DOM `@peers-touch/ui` / `@peers-touch/ui-composite` linker
(`scripts/link-local-ui.mjs`) was removed together with the legacy `web/`
tree; the Lynx applet must not import the React DOM packages.

## Current boundary

The ReactLynx applet is the sole Dashboard form and all 15 catalog routes
(Overview, Actors, Sessions, Nodes, Sub-servers, Storage, OSS, Security,
System, Logs, Transport, Relay Attachments, Access Gates, AI, Federation) are
marked `data-wired` against Station-backed adapters. Deep interaction parity
and Host gateway/auth closure are still verified through the node suites and
the optional source/live gates rather than a second Web implementation.

The Go service snapshot is also not yet an independently buildable plugin module. It retains the original Station module package paths and is compiled by the Station Go module. The backend migration manifest records the route, table, port, and test inventory required for the later `stationadapter` extraction.

See [docs/README.md](docs/README.md) for the migration status and user-decision list.
