import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import type { Plugin } from 'vite';
import { defineConfig, loadEnv } from 'vite';

/**
 * Resilient dev middleware matching the native iOS LocalAssetServer proxy routes:
 * - /api/awc/*        -> https://aviationweather.gov/api/data/*
 * - /api/rainviewer/* -> https://api.rainviewer.com/*
 * - /api/proxy?target=... -> arbitrary readsb/dump1090/ADSB.lol JSON endpoint
 */
function resilientAviationProxyPlugin(): Plugin {
  return {
    name: 'flighty-aviation-proxy',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = req.url || '';
        let targetUrl: string | null = null;

        if (url.startsWith('/api/adsblol/')) {
          targetUrl = `https://api.adsb.lol/${url.slice('/api/adsblol/'.length)}`;
        } else if (url.startsWith('/api/airplaneslive/')) {
          targetUrl = `https://api.airplanes.live/${url.slice('/api/airplaneslive/'.length)}`;
        } else if (url.startsWith('/api/adsbfi/')) {
          targetUrl = `https://opendata.adsb.fi/${url.slice('/api/adsbfi/'.length)}`;
        } else if (url.startsWith('/api/routes/')) {
          targetUrl = `https://vrs-standing-data.adsb.lol/routes/${url.slice('/api/routes/'.length)}`;
        } else if (url.startsWith('/api/awc/')) {
          targetUrl = `https://aviationweather.gov/api/data/${url.slice('/api/awc/'.length)}`;
        } else if (url.startsWith('/api/rainviewer/')) {
          targetUrl = `https://api.rainviewer.com/${url.slice('/api/rainviewer/'.length)}`;
        } else if (url.startsWith('/api/proxy?')) {
          try {
            const parsed = new URL(url, 'http://127.0.0.1');
            const candidate = parsed.searchParams.get('target');
            if (candidate && /^https?:\/\//i.test(candidate)) {
              targetUrl = candidate;
            }
          } catch {
            // Ignore malformed query
          }
        }

        if (!targetUrl) {
          next();
          return;
        }

        try {
          const upstream = await fetch(targetUrl, {
            headers: {
              'User-Agent': 'Flighty/1.0 (iOS Aviation Telemetry)',
              Accept: 'application/json',
            },
            signal: AbortSignal.timeout(6000),
          });

          if (!upstream.ok) {
            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ fallback: true, upstreamStatus: upstream.status }));
            return;
          }

          const body = await upstream.text();
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/json');
          res.end(body);
        } catch {
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ fallback: true }));
        }
      });
    },
  };
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const readsbTarget = env.LOCAL_READSB_URL || env.VITE_LOCAL_READSB_URL;

  const proxy: Record<string, object> = {
    '/api/opensky': {
      target: 'https://opensky-network.org',
      changeOrigin: true,
      rewrite: (path: string) => path.replace(/^\/api\/opensky/, '/api'),
    },
  };

  if (readsbTarget) {
    try {
      const parsed = new URL(readsbTarget);
      proxy['/api/readsb'] = {
        target: parsed.origin,
        changeOrigin: true,
        rewrite: () => `${parsed.pathname}${parsed.search}`,
      };
    } catch {
      // Handled gracefully at runtime in readsbProvider
    }
  }

  return {
    plugins: [react(), tailwindcss(), resilientAviationProxyPlugin()],
    envPrefix: ['VITE_', 'FR24_', 'OPENSKY_', 'AIRFRAMES_', 'LOCAL_'],
    server: {
      port: 5173,
      host: true,
      proxy,
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('maplibre-gl')) return 'maplibre';
            if (id.includes('recharts') || id.includes('d3-')) return 'charts';
            if (id.includes('lucide-react')) return 'icons';
            if (id.includes('world-atlas') || id.includes('topojson')) return 'atlas';
            return undefined;
          },
        },
      },
    },
  };
});
