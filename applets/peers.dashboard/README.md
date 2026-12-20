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

## Current boundary

The full React Dashboard is not yet a Desktop applet bundle. The current Desktop applet host loads Lynx/Lynx Web artifacts, while the complete Dashboard uses React DOM, Ant Design, charts, routing, and Station session authentication. Until the host gains an approved Web SPA capability or the React surface is rewritten in ReactLynx, the full Dashboard remains Station-hosted.

The Go service snapshot is also not yet an independently buildable plugin module. It retains the original Station module package paths and is compiled by the Station Go module. The backend migration manifest records the route, table, port, and test inventory required for the later `stationadapter` extraction.

See [docs/README.md](docs/README.md) for the migration status and user-decision list.
