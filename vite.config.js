import { defineConfig } from 'vite';

export default defineConfig({
  // GitHub Pages project-site base. Local development still works at /.
  base: '/skirm/',
  build: {
    outDir: 'dist',
    emptyOutDir: true
  }
});
