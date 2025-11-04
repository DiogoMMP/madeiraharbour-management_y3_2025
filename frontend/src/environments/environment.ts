export const environment = {
  production: false,
  // The frontend dev server runs on 5173 (Vite/ng dev), but the ASP.NET Core API in this repo
  // is configured (see src/WebApi/Api/Properties/launchSettings.json) to run on HTTP port 5137
  // (and HTTPS 7166) in Development. Point the frontend at the API port, not the frontend port.
  apiBaseUrl: 'http://localhost:5137/api'
} as const;
