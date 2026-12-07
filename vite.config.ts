import { defineConfig, type Plugin } from 'vite';

/** SPA entry rewrites so dev/preview match GitHub Pages subpaths. */
const VARIANT_SPA: { entry: RegExp; previewIndex: string }[] = [
  { entry: /^\/(CLT|clt)\/?$/, previewIndex: '/CLT/index.html' },
  { entry: /^\/cousins\/?$/, previewIndex: '/cousins/index.html' },
];

function variantSpaPaths(): Plugin {
  return {
    name: 'variant-spa-paths',
    configureServer(server) {
      return () => {
        server.middlewares.use((req, _res, next) => {
          const r = req as { url?: string; method?: string };
          if (r.method && r.method !== 'GET' && r.method !== 'HEAD') return next();
          const url = r.url?.split('?')[0] ?? '';
          if (VARIANT_SPA.some(({ entry }) => entry.test(url))) r.url = '/index.html';
          next();
        });
      };
    },
    configurePreviewServer(server) {
      return () => {
        server.middlewares.use((req, _res, next) => {
          const r = req as { url?: string; method?: string };
          if (r.method && r.method !== 'GET' && r.method !== 'HEAD') return next();
          const url = r.url?.split('?')[0] ?? '';
          for (const { entry, previewIndex } of VARIANT_SPA) {
            if (entry.test(url)) {
              r.url = previewIndex;
              break;
            }
          }
          next();
        });
      };
    },
  };
}

export default defineConfig(({ command }) => ({
  // Dev: absolute `/src` imports from any path; production: relative assets for GitHub Pages subpaths.
  base: command === 'build' ? './' : '/',
  plugins: [variantSpaPaths()],
  build: {
    chunkSizeWarningLimit: 800,
  },
}));