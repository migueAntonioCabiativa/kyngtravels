// @ts-check
import { defineConfig } from 'astro/config';

import react from '@astrojs/react';

// https://astro.build/config
export default defineConfig({
  integrations: [react()],
  // En `npm run dev` las llamadas a /api van a la API desplegada en esta máquina.
  vite: { server: { proxy: { '/api': { target: 'http://local.kyngtravels.com', changeOrigin: true } } } }
});