import { defineConfig, mergeConfig } from 'vite'
import base from './vite.config'

export default mergeConfig(base, defineConfig({ publicDir: false, build: { outDir: 'dist-guide', emptyOutDir: true, rolldownOptions: { input: ['guide.html'] } } }))
