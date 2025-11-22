"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
var vite_1 = require("vite");
var vite_plugin_angular_1 = require("@analogjs/vite-plugin-angular");
/**
 * Vite configuration for an Angular application.
 * This configuration sets up the Angular plugin and a development server proxy.
 *
 * You can override the API proxy target by setting the environment variable
 * VITE_API_TARGET (for example: https://10.9.10.51:7166). If the backend
 * uses a self-signed certificate, set VITE_API_SECURE=false to disable cert
 * verification for the proxy.
 */
var apiTarget = process.env.VITE_API_TARGET || 'https://localhost:7166';
var apiSecure = process.env.VITE_API_SECURE !== 'false';
exports.default = (0, vite_1.defineConfig)({
    plugins: [(0, vite_plugin_angular_1.default)()],
    server: {
        proxy: {
            '/api': {
                target: apiTarget,
                secure: apiSecure, // set to false when using self-signed certs on the VM
                changeOrigin: true
            }
        }
    }
});
