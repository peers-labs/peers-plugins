import { defineConfig } from '@lynx-js/rspeedy';
import { pluginReactLynx } from '@lynx-js/react-rsbuild-plugin';

// The publisher resolves @peers-touch/applet-sdk to the pinned Peers source
// snapshot via alias; a local workspace link is only needed for standalone dev.
//
// Two environments are required because modern Rspeedy defaults to the native
// `lynx` binary template (`main.lynx.bundle`, tasm 0.2.x), which the Desktop's
// pinned lynx-web runtime (@lynx-js/web-core 0.21.x) cannot decode directly.
// The `web` environment emits the SDRAWROF/FORWARDS card envelope
// (`main.web.bundle`) that lynx-web loads on Desktop/Web. Android/iOS keep the
// native `main.lynx.bundle`. applet.manifest.json points load.desktop/web at
// main.web.bundle and load.android/ios at main.lynx.bundle.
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
