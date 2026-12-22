# Peers Dashboard plugin

`peers.dashboard` is the first-party Dashboard plugin for Peers Touch. It currently contains three related surfaces:

| Surface | Path | Runtime | Status |
| --- | --- | --- | --- |
| Lightweight privileged Lynx management console | `frontend/` | Lynx / Lynx Web | Built and covered by migration and runtime gates |
| Full React + Ant Design Dashboard source | `web/` | Station-hosted Web SPA | Migrated, production build passes, real Station login smoke passes |
| Station Dashboard Go service snapshot | `service/station-bundled/dashboard/` | Station subserver | Source imported; the peers-social Station module remains the build authority |

## Package contents

- `plugin.json` — `peers.plugin/v1` identity consumed by the Desktop install kernel and conformance kit.
- `applet.manifest.json` — Lynx applet entry points, Host permissions, and the Station-resolved `plugin-gateway` service binding.
- `main.lynx.bundle` and `main.web.bundle` — promoted Lynx build artifacts referenced by the manifest integrity table.
- `web/` — complete React Dashboard source, local migration manifest, and standalone Vite verification configuration.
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

Optional current-source checks require a peers-social worktree:

```sh
PEERS_SOCIAL_ROOT=/path/to/peers-social \
node applets/peers.dashboard/scripts/verify-migration.mjs \
  --with-web-build \
  --with-source-go-test \
  --with-conformance \
  --with-install-journey \
  --with-source-parity \
  --with-station-embed \
  --with-live-gateway \
  --with-desktop-runtime
```

`--with-live-gateway` targets a running Desktop dev gateway at
`http://127.0.0.1:3630` and mutates the selected dev Profile's plugin record;
it is intentionally explicit and should not be used as a default CI check.

The evidence classes are intentionally separate:

- The Lynx model/gateway tests and package contract tests run without external services.
- `--with-web-build` proves the migrated React source compiles and bundles.
- `--with-source-go-test` runs the authoritative Station Go tests in peers-social.
- `--with-source-parity` compares the 42 imported backend Go files with the authoritative peers-social Dashboard tree.
- `--with-station-embed` rebuilds the React artifact with `/dashboard/` base, materialises it into the Station embed directory, and force-runs the Dashboard Go package test.
- `--with-conformance` runs the cross-repository plugin manifest conformance kit.
- `--with-install-journey` runs the real Desktop Rust install kernel against this working tree in an isolated install root.
- `--with-live-gateway` installs/enables/resolves the plugin in the running fedlab-a Desktop data root through `http://127.0.0.1:3630` and verifies materialised bundle integrity.
- `--with-desktop-runtime` mounts the Lynx bundle in a controlled Desktop Web runtime with a mock bridge. It does not prove authenticated Station data access.

## Local UI package references

The migrated React Web surface temporarily consumes `@peers-touch/ui` and
`@peers-touch/ui-composite` from the sibling `peers-social` checkout. This is
the JavaScript equivalent of a Go `replace` directive: the committed
`web/package.json` uses relative `link:` specs, and
`pnpm --dir applets/peers.dashboard/web run link:local-ui` can recreate the
development symlinks after a clean install. Set `PEERS_SOCIAL_ROOT` when the
sibling worktree is not at `../../../peers-social`.

These local references are intended only until the UI packages are published
with stable semver versions. The legacy React Web surface consumes the React DOM
`@peers-touch/ui` packages; the ReactLynx applet instead consumes the Lynx
renderer `@peers-touch/ui-lynx` (which derives every token from the shared
`ui-tokens` / `ui-contracts` / `ui-semantics` packages in the peers-touch
monorepo) and must not import the React DOM packages.

### ReactLynx frontend (`frontend/`)

`frontend/package.json` declares `@peers-touch/ui-lynx` and
`@peers-touch/applet-sdk` at `0.1.0`, but those packages are not published to the
npm registry yet. After a clean install, recreate the source aliases with:

```sh
pnpm --dir applets/peers.dashboard/frontend run link:peers
# or
PEERS_TOUCH_ROOT=/path/to/peers-touch node applets/peers.dashboard/scripts/link-peers-source.mjs
```

The linker symlinks `frontend/node_modules/@peers-touch/ui-lynx` and
`.../applet-sdk` into a local peers-touch checkout. It auto-discovers a sibling
`peers-touch` or `peers-android` worktree and only creates ignored
`node_modules` links; it never edits the committed manifest or lockfile. Run
`pnpm install` inside the peers-touch checkout first so the `ui-lynx` workspace
dependencies (`ui-tokens`, `ui-contracts`, `ui-semantics`) resolve. The
publisher uses its own pinned source-snapshot alias for release builds.

## Current boundary

The user selected Station-hosted Dashboard APIs with a gradual ReactLynx/Lynx UI rewrite for the plugin surface. The legacy React + Ant Design source remains the complete Station-hosted Web admin surface and continues to build from this plugin repository using the local UI references above. The Lynx applet is being expanded page-by-page into the cross-platform Dashboard runtime; until that rewrite and its Host gateway/auth closure are complete, the Lynx bundle should not be described as feature-complete parity with all 15 Web pages.

The Go service snapshot is also not yet an independently buildable plugin module. It retains the original Station module package paths and is compiled by the Station Go module. The backend migration manifest records the route, table, port, and test inventory required for the later `stationadapter` extraction.

See [docs/README.md](docs/README.md) for the migration status and user-decision list.
