import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png', 'robots.txt'],
      manifest: {
        id: '/',
        name: 'CampusBazaar — Karachi Student Marketplace & Peer Tutoring',
        short_name: 'CampusBazaar',
        description:
          'Buy, sell and rent textbooks, calculators and lab kits, book verified peer tutors, and share 100% free study notes across NED, KU, SSUET, FAST, IBA and Bahria University.',
        theme_color: '#185e43',
        background_color: '#f8f7f2',
        display: 'standalone',
        orientation: 'portrait-primary',
        scope: '/',
        start_url: '/',
        lang: 'en',
        dir: 'ltr',
        categories: ['shopping', 'education', 'social'],
        icons: [
          {
            src: '/pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/maskable-icon-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
        shortcuts: [
          {
            name: 'Marketplace',
            short_name: 'Marketplace',
            url: '/',
            icons: [{ src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' }],
          },
          {
            name: 'Study Vault — free notes',
            short_name: 'Vault',
            url: '/vault',
            icons: [{ src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' }],
          },
          {
            name: 'Find a tutor',
            short_name: 'Tutors',
            url: '/tutors',
            icons: [{ src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' }],
          },
          {
            name: 'Post something',
            short_name: 'Post',
            url: '/create',
            icons: [{ src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' }],
          },
        ],
      },
      workbox: {
        // Icons, favicon and robots.txt come from includeAssets above; the
        // manifest is injected by the plugin, so only bundle output is globbed here.
        globPatterns: ['**/*.{js,css,html,woff2,woff}'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//],
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
        runtimeCaching: [
          {
            // Public listing photos from Supabase Storage. Auth/ID-card URLs are
            // never matched here, so private data is never stored in the cache.
            urlPattern: /\/storage\/v1\/object\/public\/listing-images\//,
            handler: 'CacheFirst',
            options: {
              cacheName: 'campusbazaar-listing-images',
              expiration: {
                maxEntries: 200,
                maxAgeSeconds: 60 * 60 * 24 * 30,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
        ],
      },
      devOptions: {
        enabled: false,
      },
    }),
  ],
  server: {
    port: 5173,
    strictPort: false,
  },
  preview: {
    port: 4173,
  },
  build: {
    target: 'es2022',
    sourcemap: false,
    rolldownOptions: {
      output: {
        // Keep rarely-changing vendor code in its own long-cached chunks so
        // app updates don't re-download React or Supabase.
        advancedChunks: {
          groups: [
            {
              name: 'supabase',
              test: /node_modules[\\/]@supabase[\\/]/,
            },
            {
              name: 'react-vendor',
              test: /node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/,
            },
          ],
        },
      },
    },
  },
});
