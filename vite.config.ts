import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

const src = (dir: string): string => fileURLToPath(new URL(`./src/${dir}`, import.meta.url))

export default defineConfig({
  resolve: {
    alias: {
      '@sim': src('sim'),
      '@render': src('render'),
      '@ui': src('ui'),
      '@audio': src('audio'),
      '@app': src('app'),
      '@guide': src('guide'),
    },
  },
  input: ['index.html', 'guide.html', 'proving.html'],
  build: { target: 'es2023', chunkSizeWarningLimit: 1200 },
  test: { include: ['tests/**/*.test.ts'], testTimeout: 60000, hookTimeout: 60000 },
})
