# Plugin Tester

Official Peers Touch capability harness for exercising the applet bridge.

- Desktop / Web runtime: Lynx web-core bundle (`main.web.bundle`).
- Capability groups covered in the current batch: application context, system info, KV storage, clipboard, calendar query/create, Toast and modal feedback.
- This is an on-demand testing/acceptance tool; it is not installed by default.

The package is published as a prebuilt bundle. Rebuild from the source applet in the `peers-touch` monorepo (`packages/applets/plugin-tester`):

```sh
pnpm --filter @peers-touch/applet-plugin-tester run build:lynx
cp dist-lynx/main.lynx.bundle <tap>/applets/plugin-tester/main.web.bundle
```

Then run `node emit-integrity.mjs` from the tap root to refresh the `integrity.files` digest.
