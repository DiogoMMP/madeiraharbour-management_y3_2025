import { defineConfig } from 'vite';
import angular from '@analogjs/vite-plugin-angular';

/**
 * Vite configuration for an Angular application.
 * This configuration sets up the Angular plugin and a development server proxy.
 */
export default defineConfig({
  plugins: [angular()],
  server: {
    proxy: {
      '/api': {
        target: 'https://localhost:7166',
        secure: true, // require valid certificate; Node is set to trust the dev PEM when using start:trusted
        changeOrigin: true
      }
    }
  }
});
