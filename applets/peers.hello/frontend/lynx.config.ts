import { defineConfig } from '@lynx-js/rspeedy';
import { pluginReactLynx } from '@lynx-js/react-rsbuild-plugin';

// The publisher resolves @peers-touch/applet-sdk to the pinned Peers source
// snapshot via alias; a local workspace link is only needed for standalone dev.
//
// Build both environments: `lynx` emits the native binary main.lynx.bundle
// (Android/iOS); `web` emits the SDRAWROF card main.web.bundle that the
// Desktop-pinned lynx-web runtime (@lynx-js/web-core 0.21.x) decodes.
export default defineConfig({
  plugins: [pluginReactLynx()],
  source: { entry: './src/index.tsx' },
  environments: {
    lynx: {},
    web: {},
  },
  output: {
    distPath: { root: './dist' },
    filenameHash: false,
  },
});
