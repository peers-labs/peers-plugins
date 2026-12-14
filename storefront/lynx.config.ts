import { defineConfig } from '@lynx-js/rspeedy';
import { pluginReactLynx } from '@lynx-js/react-rsbuild-plugin';

// Build both environments: `lynx` -> native main.lynx.bundle (Android/iOS);
// `web` -> SDRAWROF card main.web.bundle for the Desktop-pinned lynx-web
// runtime (@lynx-js/web-core 0.21.x). See applet.manifest.json load entries.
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
