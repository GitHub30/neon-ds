import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import { createCampusMap } from './src/sim/campus';
import {
  renderHeaderHtml,
  renderModalRootHtml,
  renderSimulatorHtml
} from './src/ui/templates';

/**
 * Build-time SSG + compact CSS inlining + deterministic SW precache manifest plugin:
 * 1. Pre-renders the initial Japanese header, simulator stage, and modal shell into index.html
 *    so the first paint completes in pure HTML+CSS with CLS=0 and zero initial innerHTML churn.
 * 2. Inlines the small built stylesheet directly into <style> to eliminate render-blocking CSS requests.
 * 3. Injects the content-hashed CACHE_NAME and all emitted JS chunks into dist/sw.js for full offline PWA support.
 */
function ssgAndPwaBuildPlugin(): Plugin {
  let emittedJsAssets: string[] = [];
  let buildHash = 'v2';
  let outDir = 'dist';

  return {
    name: 'ssg-and-pwa-build',
    apply: 'build',
    enforce: 'post',
    configResolved(config) {
      outDir = config.build.outDir || 'dist';
    },
    generateBundle(_options, bundle) {
      const htmlAsset = bundle['index.html'];
      if (!htmlAsset || htmlAsset.type !== 'asset' || typeof htmlAsset.source !== 'string') return;

      emittedJsAssets = Object.keys(bundle)
        .filter((fileName) => fileName.endsWith('.js'))
        .map((fileName) => `./${fileName.replace(/^\.?\//, '')}`);

      let html = htmlAsset.source;

      // Strip HTML comments before inlining CSS/SSG so no comment stripping can touch inlined scripts or styles
      html = html.replace(/<!--[\s\S]*?-->/g, '');

      // 1. Pre-render initial shell into index.html (single source of truth from templates.ts)
      const campus = createCampusMap();
      const params = {
        lang: 'ja' as const,
        theme: 'light' as const,
        muted: false,
        isFullscreen: false,
        canInstallPwa: false,
        user: null,
        activeLesson: 'engine-start' as const,
        activeVehicle: 'prius' as const,
        campus,
        progress: { bestScores: {}, clearedLessons: [], discoveredLandmarks: [], lastVehicle: 'prius' as const }
      };

      const compactHtml = (s: string) => s.replace(/>\s+</g, '><').replace(/\s{2,}/g, ' ').trim();

      // Compact inter-tag whitespace across both <head> and <body> (preserving JSON-LD / inline script semantics)
      const bodyIdx = html.indexOf('<body>');
      if (bodyIdx !== -1) {
        const headPart = html
          .slice(0, bodyIdx)
          .replace(/(<script>)([\s\S]*?)(<\/script>)/g, (_m, open: string, js: string, close: string) =>
            `${open}${js.replace(/\s+/g, ' ').trim()}${close}`
          )
          .replace(/>\s+</g, '><')
          .replace(/\n\s+/g, ' ');
        const bodyPart = compactHtml(html.slice(bodyIdx));
        html = headPart + bodyPart;
      }

      // Always use replacer functions () => ... to avoid '$' replacement-pattern corruption
      html = html
        .replace('<div id="header-root"></div>', () => `<div id="header-root">${compactHtml(renderHeaderHtml(params))}</div>`)
        .replace('<div id="sim-root"></div>', () => `<div id="sim-root">${compactHtml(renderSimulatorHtml(params))}</div>`)
        .replace('<div id="modal-root"></div>', () => `<div id="modal-root">${compactHtml(renderModalRootHtml('ja'))}</div>`);

      // Minify JSON-LD block
      html = html.replace(
        /(<script type="application\/ld\+json">)([\s\S]*?)(<\/script>)/,
        (_m, open: string, body: string, close: string) => {
          try {
            return `${open}${JSON.stringify(JSON.parse(body))}${close}`;
          } catch {
            return `${open}${body}${close}`;
          }
        }
      );

      // 2. Inline built CSS bundle (using replacer callback to stay safe with '$' in CSS)
      for (const [fileName, asset] of Object.entries(bundle)) {
        if (fileName.endsWith('.css') && asset.type === 'asset' && typeof asset.source === 'string') {
          const escapedName = fileName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const linkRegex = new RegExp(`<link[^>]*href=["']\\.?/?${escapedName}["'][^>]*>`, 'i');
          if (linkRegex.test(html)) {
            const cssText = asset.source;
            html = html.replace(linkRegex, () => `<style>${cssText}</style>`);
            delete bundle[fileName];
          }
        }
      }

      htmlAsset.source = html;

      buildHash = createHash('sha256')
        .update(html)
        .update(emittedJsAssets.join(','))
        .digest('hex')
        .slice(0, 10);
    },
    closeBundle() {
      const swPath = resolve(process.cwd(), outDir, 'sw.js');
      if (!existsSync(swPath)) return;
      let sw = readFileSync(swPath, 'utf8');
      sw = sw.replace(
        /\/\*__CACHE_NAME__\*\/\s*'[^']*'/,
        () => `'neon-ds-${buildHash}'`
      );
      const extraLines = emittedJsAssets.map((p) => `,\n  ${JSON.stringify(p)}`).join('');
      sw = sw.replace(/\s*\/\*__PRECACHE_EXTRA__\*\//, () => extraLines);
      writeFileSync(swPath, sw, 'utf8');
    }
  };
}

export default defineConfig({
  base: './',
  plugins: [ssgAndPwaBuildPlugin()],
  build: {
    target: 'es2022',
    minify: 'esbuild',
    cssMinify: true,
    sourcemap: false,
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      output: {
        manualChunks: (id) => (id.includes('node_modules/three') ? 'three' : undefined)
      }
    }
  },
  server: {
    host: true,
    port: 5173
  },
  preview: {
    host: true,
    port: 4173
  }
});
