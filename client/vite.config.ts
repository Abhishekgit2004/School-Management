import { fileURLToPath, URL } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        strategies: 'injectManifest',
        srcDir: 'src',
        filename: 'sw.ts',
        registerType: 'autoUpdate',
        includeAssets: ['school-icon.svg'],
        manifest: {
          name: env.VITE_APP_NAME || 'School Management ERP',
          short_name: 'School ERP',
          description: 'Secure multi-school management platform',
          theme_color: '#0f172a',
          background_color: '#f8fafc',
          display: 'standalone',
          start_url: '/',
          icons: [{ src: '/school-icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any maskable' }],
        },
        injectManifest: { globPatterns: ['**/*.{js,css,html,svg,png,ico}'] },
      }),
    ],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    server: {
      port: 5173,
      strictPort: true,
    },
    preview: {
      port: 4173,
      strictPort: true,
    },
    build: {
      sourcemap: true,
      target: 'es2022',
    },
  };
});
