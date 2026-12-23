import { defineConfig, mergeConfig } from 'vite'
import base from './vite.config'

export default mergeConfig(base, defineConfig({ publicDir: false, build: { outDir: 'dist-site', emptyOutDir: true, rolldownOptions: { input: ['index.html', 'guide.html'] } } }))
