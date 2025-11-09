"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
var vite_1 = require("vite");
var vite_plugin_angular_1 = require("@analogjs/vite-plugin-angular");
/**
 * Vite configuration for an Angular application.
 * This configuration sets up the Angular plugin and a development server proxy.
 */
exports.default = (0, vite_1.defineConfig)({
    plugins: [(0, vite_plugin_angular_1.default)()],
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
