import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pluginQRCode } from '@lynx-js/qrcode-rsbuild-plugin';
import { pluginReactLynx } from '@lynx-js/react-rsbuild-plugin';
import { defineConfig } from '@rsbuild/core';
import { pluginTypeCheck } from '@rsbuild/plugin-type-check';
import { pluginEntryPageConfig } from './plugins/pluginEntryPageConfig.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const packageDir = path.resolve(__dirname, '../package');

const getLocalIP = () => {
  const interfaces = os.networkInterfaces();
  for (const interfaceName in interfaces) {
    for (const iface of interfaces[interfaceName] ?? []) {
      if (iface.family === 'IPv4' && !iface.internal) {
        return iface.address;
      }
    }
  }
  return '127.0.0.1';
};

const isDev = process.env.NODE_ENV !== 'production';

export default defineConfig({
  environments: {
    web: {
      source: {
        define: {
          fetch: 'globalThis.fetch',
        },
      },
      output: {
        assetPrefix: '/',
      },
    },
    lynx: {
      source: {
        // The streaming example needs the local SSE server, so it's only in the Lynx dev build
        entry: isDev ? { streaming: './src/streaming/index.tsx' } : {},
      },
    },
  },
  source: {
    entry: {
      main: './src/index.tsx',
    },
    define: {
      console: 'globalThis.console',
      fetch: 'lynx.fetch',
      __SSE_SERVER_URL__: JSON.stringify(
        `http://${getLocalIP()}:${Number(process.env.SSE_PORT) || 3100}`,
      ),
    },
    include: [{ and: [packageDir, { not: /[\\/]node_modules[\\/]/ }] }],
  },
  output: {
    assetPrefix: process.env.ASSET_PREFIX ?? `http://${getLocalIP()}:<port>/`,
  },
  server: {
    // If another project uses 3000, run on another port, e.g. PORT=3010 yarn dev:example
    port: Number(process.env.PORT) || 3000,
  },

  tools: {
    rspack(config) {
      config.resolve.alias = {
        ...config.resolve.alias,
        'lynx-console': path.resolve(__dirname, '../package/src/index.tsx'),
      };

      return config;
    },
  },

  plugins: [
    pluginQRCode({
      schema(url) {
        return {
          LynxExplorer: `${url}?fullscreen=true`,
          LynxConsoleDemo: `https://lynx-console.pages.dev/main.lynx.bundle?fullscreen=true`,
        };
      },
    }),
    pluginReactLynx({}),
    // Every fetch on a page with this setting goes through the native streaming path.
    // Keep it on the streaming entry only so other pages aren't affected
    pluginEntryPageConfig({
      streaming: { enableFetchAPIStandardStreaming: true },
    }),
    pluginTypeCheck(),
  ],
});
