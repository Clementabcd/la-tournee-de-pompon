import { defineConfig } from 'vitest/config';
import { VitePWA } from 'vite-plugin-pwa';

// Vercel fournit l'adresse de production, utile pour l'image de partage qui doit être une URL absolue.
const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const siteUrl = host ? `https://${host}` : '.';

export default defineConfig({
  base: './',
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
  test: { environment: 'node', include: ['tests/**/*.test.ts'] },
  plugins: [
    { name: 'site-url', transformIndexHtml: (html) => html.replaceAll('%SITE_URL%', siteUrl) },
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png,woff2}'] },
      manifest: {
        name: 'La tournée de Pompon',
        short_name: 'Pompon',
        description: 'Un jeu de Noël en 3D sur des mini-planètes enneigées.',
        lang: 'fr',
        display: 'fullscreen',
        background_color: '#23457f',
        theme_color: '#23457f',
        start_url: './',
        scope: './',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
});
