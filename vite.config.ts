import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // Starší prohlížeče v televizích neumí nejnovější syntaxi.
  build: { target: 'es2019', cssTarget: 'chrome76' },
  // `npm run dev` + v druhém okně `npx wrangler dev`
  server: { proxy: { '/api': { target: 'http://localhost:8787', ws: true } } },
});
