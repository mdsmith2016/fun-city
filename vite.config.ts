import { defineConfig, type Connect, type Plugin } from 'vite';
import { VARIANT_DIRS } from './src/variants/paths.ts';

/** Rewrite a request that starts with a variant folder (any case); `rest` is what follows the folder. */
function rewriteVariantUrl(to: (dir: string, rest: string) => string): Connect.NextHandleFunction {
  return (req, _res, next) => {
    const r = req as { url?: string; method?: string };
    if (r.method && r.method !== 'GET' && r.method !== 'HEAD') return next();
    const [, first, rest] = r.url?.split('?')[0].match(/^\/([^/]+)(.*)$/) ?? [];
    const dir = Object.values(VARIANT_DIRS).find((d) => d.toLowerCase() === first?.toLowerCase());
    if (dir) r.url = to(dir, rest);
    next();
  };
}

const isEntry = (rest: string): boolean => rest === '' || rest === '/';

/** Dev/preview: same SPA at `/<dir>` and `/<dir>/`, so variant detection matches GitHub Pages. */
function variantPaths(): Plugin {
  return {
    name: 'variant-paths',
    configureServer(server) {
      // After Vite's own middleware so /@vite and /src still resolve normally.
      return () => {
        server.middlewares.use(rewriteVariantUrl((dir, rest) => (isEntry(rest) ? '/index.html' : `/${dir}${rest}`)));
      };
    },
    configurePreviewServer(server) {
      // Before static serving, which is case-sensitive about the folder in relative asset URLs.
      server.middlewares.use(rewriteVariantUrl((dir, rest) => `/${dir}${isEntry(rest) ? '/index.html' : rest}`));
    },
  };
}

export default defineConfig(({ command }) => ({
  // Dev: absolute `/src` imports from any path; production: relative assets for GitHub Pages subpaths.
  base: command === 'build' ? './' : '/',
  plugins: [variantPaths()],
  build: {
    chunkSizeWarningLimit: 800,
  },
}));
