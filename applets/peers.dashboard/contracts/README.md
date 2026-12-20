# Dashboard contracts

This plugin currently consumes two distinct HTTP surfaces.

## 1. Lynx management console gateway

The Lynx applet calls the Station-resolved `plugin-gateway` service declared in `../applet.manifest.json`:

Classic plugin-management surface:

- `GET /api/v1/extensibility/overview`
- `GET /api/v1/extensibility/plugins`
- `POST /api/v1/extensibility/plugins/install`
- `POST /api/v1/extensibility/plugins/uninstall`
- `POST /api/v1/extensibility/revocations`

ReactLynx Dashboard read surface (capability `admin.dashboard.read`):

- `GET /api/v1/extensibility/dashboard/overview/stats`
- `GET /api/v1/extensibility/dashboard/overview/recent-actors`
- `GET /api/v1/extensibility/dashboard/overview/recent-audit-logs`
- `GET /api/v1/extensibility/dashboard/actors`
- `GET /api/v1/extensibility/dashboard/nodes`

The Host bridge resolves the active Station, injects the delegated bearer, and enforces the manifest path allowlist. The applet never stores a Station token or makes a local trust decision. The five Dashboard routes are read-only; actor password/session actions and all other legacy Dashboard write operations are not exposed through this contract yet.

The classic management DTOs and request bodies are encoded in `../frontend/src/dashboard-gateway.ts`; the Dashboard read DTOs/projections are in `../frontend/src/full-dashboard/dashboard-gateway-backend.ts` and `../frontend/src/full-dashboard/dashboard-data.ts`, with Node tests beside each module.

## 2. Full React Dashboard API

The migrated React source still uses the legacy Dashboard API prefix served by the Station Dashboard subserver:

- Browser routes: hash routes under the Dashboard shell.
- HTTP API prefix: `/dashboard/api`.
- Authentication: Dashboard-specific session JWT stored by the Web client.
- Backend source: `../service/station-bundled/dashboard/`.
- Authoritative runtime source during migration: `peers-social/apps/station/app/subserver/dashboard`.

The complete route inventory is recorded in `../web/migration-manifest.json` and `../service/backend-migration-manifest.json`.

## Target official applet contract

The draft official applet architecture contract expects one applet-owned service with:

```text
public prefix: /v1
Station prefix: /applets/dashboard/v1
layers: domain, application, infrastructure, transport, stationadapter, standalone
```

The current implementation has not performed that breaking route/module migration. Changing the prefix or moving the Go module requires a Station compatibility strategy and is recorded as an architecture decision in `../docs/README.md`.
