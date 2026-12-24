import { defineConfig } from 'vite';
import path from 'node:path';

export default defineConfig({
  resolve: {
    alias: {
      'phaser-box2d/world': path.resolve(__dirname, 'node_modules/phaser-box2d/src/world_c.js'),
      'phaser-box2d': path.resolve(__dirname, 'node_modules/phaser-box2d/src/main.js'),
    },
  },
  server: {
    port: 5173,
    open: false,
  },
  build: {
    outDir: 'dist',
    sourcemap: true,
    chunkSizeWarningLimit: 1800,
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
