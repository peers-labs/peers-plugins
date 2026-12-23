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

## Architecture

`peers.dashboard` is a thin, multi-host Lynx client over a thick Station data and control plane. The frontend is the only shipped Dashboard form; all authentication, authorization, signing, persistence, and cross-subsystem orchestration live in the Station Go process. The Station container runs the Station binary and PostgreSQL only — it does not host or embed the frontend bundle.

### Runtime topology

```text
Host layer (Desktop Tauri lynx-web · Web lynx-web · Android/iOS Lynx-native)
  loads main.web.bundle / main.lynx.bundle
  applet-sdk bridge "peers-touch.applet.bridge/1.0.0"
  - manifest capability + allowed-path allowlist
  - per-applet sandbox file root
  - session JWT -> short-lived, scope-bound D15 delegation token
        |  invoke / file.pick / network.uploadBinary
        v
Station process (single Go binary, same module)
  extensibility/gateway (D15): verify delegation, owner check, scope enforcement
    hertzadapter/dashboard_*.go  --interface ports--> dashboard/application
                                                         -> domain / infrastructure
  dashboard SubServer (DDD): handler / application / domain / infrastructure
  sibling SubServers: actor_identity, oss, ai, relay, federation, access gates
        |
        v
  PostgreSQL (pgvector) + local OSS/file storage
```

The distribution container (`tooling/distribution/docker-compose.yml` in peers-touch) starts only `pgvector/pgvector:pg16` and the `${PEERS_STATION_IMAGE}` Station image. The bundles are consumed by the host runtimes, not served by the container.

### Repository responsibilities

- **peers-touch (authoritative source and build authority)**
  - Go data plane: `apps/station/app/subserver/dashboard` (DDD layers), registered as the `dashboard` SubServer in `apps/station/app/main.go` and compiled into the Station image.
  - Gateway adapters: `apps/station/app/subserver/extensibility/gateway/hertzadapter/dashboard_*.go`, which expose `/api/v1/extensibility/dashboard/*` and call the same dashboard application services.
  - Shared UI low-level packages and SDK: `packages/ui/tokens`, `packages/ui/contracts`, `packages/ui/semantics`, `packages/ui/web` (`@peers-touch/ui`), `packages/ui/lynx` (`@peers-touch/ui-lynx`), and `packages/applet-sdk`.
- **peers-plugins (this repository, the applet package)**
  - The ReactLynx client under [`frontend/`](./frontend/) with the 15 routes and its node:test suite.
  - [`applet.manifest.json`](./applet.manifest.json) declares the four targets, bridge protocol, permissions, and `admin.dashboard.*` capabilities.
  - [`service/station-bundled/dashboard/`](./service/station-bundled/dashboard/) is a frozen source-ownership snapshot. It is not an independently buildable module and is not compiled by this repository; the peers-touch Station module remains the build authority.

### Request and trust flow

Every privileged call follows the same path. The UI calls an `@peers-touch/applet-sdk` capability; the host bridge validates the action against the manifest allowlist and the sandbox; for the `plugin-gateway` service the host exchanges the user session JWT for a short-TTL delegation token bound to the kernel installation and the requested scope; the Station gateway verifies that token, checks platform-owner membership (admin PTID seed plus the owner catalog file, re-read on change), and enforces the capability scope before reaching the dashboard application service. Signature verification and authorization always run in Station. The applet never receives a long-lived Station credential or a native file path.

Binary uploads use the host-mediated `network.uploadBinary` action, which reads the picked sandbox file as raw bytes and posts `multipart/form-data` to `/api/v1/extensibility/dashboard/oss/upload`, preserving images and other binary content without UTF-8 re-encoding.

### Coupling map

| Seam | Coupling | Boundary mechanism |
| --- | --- | --- |
| Design tokens | Low | Single source `@peers-touch/ui-tokens`; `@peers-touch/ui-lynx` depends on tokens/contracts/semantics via workspace links; the applet imports only `@peers-touch/ui-lynx/tokens` |
| Applet <-> host bridge | Low-medium | Versioned bridge protocol plus manifest permissions and allowed paths; host owns the trust boundary |
| Frontend <-> Station API | Medium | HTTP/JSON contract plus TypeScript types; path constants are mirrored in TypeScript and Go and checked by tests/parity gates |
| Gateway <-> dashboard core | Logical low / physical medium-high | Gateway fields are interface ports (`DashboardQuery`, `DashboardOSS`, ...) with injectable fakes; production adapters live in the same Go module and call application services in-process (no network hop) |
| peers-plugins <-> peers-touch source | Low in dev / high at release | `link-peers-source.mjs` symlinks source for development; release builds still rely on the frozen Go snapshot and a parity check until semver source consumption is wired |
| Container <-> frontend | Very low | The container runs only Station and PostgreSQL; no embedded UI assets |

### Known structural boundaries

- Two HTTP surfaces currently coexist: the applet uses the D15 gateway `/api/v1/extensibility/dashboard/*`, while the dashboard SubServer's own `/dashboard/api/*` data routes remain for provisioning/smoke tooling. Both share the same application services; converging on the gateway surface is the intended direction.
- The `service/station-bundled` Go snapshot can drift from the authoritative peers-touch tree; `scripts/verify-source-parity.mjs` quantifies this and the snapshot is realigned only after the backend change lands on the integration branch.
- The bridge contract and Desktop implementation are complete, but the Mobile applet capability bridge is not implemented yet, so the Android/iOS targets are declared in the manifest but not fully closed on device.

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
