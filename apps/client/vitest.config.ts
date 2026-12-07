import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import * as path from 'path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@docmost/editor-ext': path.resolve(
        __dirname,
        '../../packages/editor-ext/src/index.ts',
      ),
      '@docmost/mindmap-plugin': path.resolve(
        __dirname,
        '../../packages/mindmap-plugin/src/index.ts',
      ),
      '@': path.resolve(__dirname, './src'),
    },
  },
  test: {
    environment: 'jsdom',
    // node 25+'s own localStorage hides jsdom's
    execArgv:
      Number(process.versions.node.split('.')[0]) >= 25
        ? ['--no-webstorage']
        : [],
    globals: true,
    setupFiles: [],
  },
});
