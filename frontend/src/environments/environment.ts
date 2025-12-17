/**
 * This file contains environment-specific configuration settings for the development environment.
 * It is used during the build process to replace the default environment settings.
 */
export const environment = {
  production: false,
  apiBaseUrl: '/api',
  oemApiBaseUrl: '/oem-api',

  // Google OAuth client ID for development. Replace with the real client ID when deploying.
  // If you prefer, move sensitive values to a safer secret store before production.
  googleClientId: '32027765341-gu86gq26j83r6bdb3emvvkll2ffnc8pe.apps.googleusercontent.com'
} as const;
