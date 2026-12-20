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

## Remaining architecture decisions

### React Dashboard runtime

The existing Desktop applet host supports Lynx/Lynx Web bundles. The full React Dashboard depends on React DOM, Ant Design, charts, hash routing, and Dashboard session behavior. Options:

1. Keep the full Dashboard Station-hosted and use the Lynx plugin for privileged quick management.
2. Add a constrained `web-spa` applet runtime and extend the Desktop host, CSP, bridge, navigation, and asset lifecycle.
3. Rewrite the complete Dashboard in ReactLynx/Lynx UI.

The migration currently preserves option 1 while keeping option 2 or 3 available after a host contract decision.

### Go module and Station adapter extraction

The copied Go service still imports the Station module and uses the Station subserver lifecycle. A canonical official applet service needs an independent module or a published module-consumption strategy, interface injection for sibling subserver ports, a `stationadapter`, and optionally a `standalone` entry point.

Possible sequencing:

1. Define the Dashboard service contract and versioned route compatibility.
2. Move domain/application/infrastructure/transport packages into the plugin module with narrow interfaces for Station-provided ports.
3. Add a `stationadapter` that the Station module consumes through a release or Go `replace` during development.
4. Switch Station mounting to the adapter.
5. Delete the old in-Station implementation only after route, session, audit, and regression evidence passes.

### Cross-repository Web UI dependencies

The React migration currently needs `@peers-touch/ui` and `@peers-touch/ui-composite` from peers-social. The verification workspace uses local links and a local icon resolution workaround. A portable plugin build requires publishing versioned UI packages, vendoring the required components, or defining another explicit package-consumption contract.
