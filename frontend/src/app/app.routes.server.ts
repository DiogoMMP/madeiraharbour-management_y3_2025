import { RenderMode, ServerRoute } from '@angular/ssr';

/**
 * Server-side routes configuration.
 * This configuration defines the rendering mode for all routes.
 */
export const serverRoutes: ServerRoute[] = [
  {
    path: '**',
    renderMode: RenderMode.Prerender
  }
];
