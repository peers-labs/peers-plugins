import { defineConfig } from '@lynx-js/rspeedy';
import { pluginReactLynx } from '@lynx-js/react-rsbuild-plugin';

// The publisher resolves @peers-touch/applet-sdk to the pinned Peers source
// snapshot via alias; a local workspace link is only needed for standalone dev.
export default defineConfig({
  plugins: [pluginReactLynx()],
  source: { entry: './src/index.tsx' },
  output: {
    distPath: { root: './dist' },
    filename: 'main.lynx.bundle',
    filenameHash: false,
  },
});
