import { VitePlugin } from '@electron-forge/plugin-vite';
import type { ForgeConfig } from '@electron-forge/shared-types';

const config: ForgeConfig = {
  packagerConfig: {
    asar: { unpack: '**/*.node' },
    extraResource: ['.tools/runtime/ffmpeg', 'assets/cutora.ico', 'scripts/reel-factory/worker.py', 'scripts/reel-factory/resolve_edit.py', 'scripts/reel-factory/resolve_story.lua',
      'src/renderer/assets/fonts/Vazir-Bold.woff2', 'src/renderer/assets/fonts/OFL.txt', 'scripts/reel-factory/tinyasr.mjs', 'scripts/reel-factory/motion01.json', 'scripts/reel-factory/motion3d.json'],
    name: 'Cutora',
    icon: 'assets/cutora.ico',
    executableName: 'Cutora',
    appBundleId: 'com.cutora.local',
    appCopyright: 'Cutora',
    overwrite: true,
    ignore: (file: string) => {
      if (!file) return false;
      if (file.startsWith('/.vite')) return false;
      if (file === '/node_modules') return false;
      if (file === '/node_modules/better-sqlite3/build') return true;
      if (file.startsWith('/node_modules/better-sqlite3/prebuilds/')) {
        return file !== '/node_modules/better-sqlite3/prebuilds/win32-x64.node';
      }
      if (file.startsWith('/node_modules/better-sqlite3')) return false;
      if (file.startsWith('/node_modules/node-addon-api')) return false;
      return true;
    },
  },
  rebuildConfig: {},
  makers: [
    {
      name: '@electron-forge/maker-squirrel',
      config: {
        name: 'Cutora',
        setupIcon: 'assets/cutora.ico',
        authors: 'Cutora',
        description: 'آرشیو محلی و امن رسانه',
      },
    },
  ],
  plugins: [
    new VitePlugin({
      concurrent: 2,
      build: [
        { entry: 'src/main.ts', config: 'vite.main.config.ts', target: 'main' },
        { entry: 'src/preload.ts', config: 'vite.preload.config.ts', target: 'preload' },
        { entry: 'src/worker/catalog-worker.ts', config: 'vite.worker.config.ts', target: 'main' },
      ],
      renderer: [{ name: 'main_window', config: 'vite.renderer.config.ts' }],
    }),
  ],
};

export default config;
