import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'

const PUBLIC_ROUTES = ['/', '/themes', '/themes/royal', '/themes/garden', '/themes/minimal', '/samples', '/pricing', '/contact', '/terms', '/privacy', '/refund-policy']

function seoFiles(siteUrl: string): Plugin {
  const origin = siteUrl.replace(/\/+$/, '')
  const robots = [
    'User-agent: *',
    'Allow: /',
    'Disallow: /admin',
    'Disallow: /account',
    'Disallow: /checkout',
    'Disallow: /i/',
    'Disallow: /invite/',
    '',
    `Sitemap: ${origin}/sitemap.xml`,
    '',
  ].join('\n')
  const sitemap = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...PUBLIC_ROUTES.map((path) => `  <url><loc>${origin}${path}</loc><changefreq>weekly</changefreq><priority>${path === '/' ? '1.0' : '0.7'}</priority></url>`),
    '</urlset>',
    '',
  ].join('\n')
  const files: Record<string, [string, string]> = {
    '/robots.txt': [robots, 'text/plain; charset=utf-8'],
    '/sitemap.xml': [sitemap, 'application/xml; charset=utf-8'],
  }
  return {
    name: 'wb-seo-files',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const file = req.url ? files[req.url] : undefined
        if (!file) return next()
        res.setHeader('Content-Type', file[1])
        res.end(file[0])
      })
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: robots })
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemap })
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  return {
    plugins: [react(), seoFiles(env.VITE_SITE_URL || 'http://127.0.0.1:5173')],
    server: {
      port: 5173,
      proxy: {
        '/api': {
          target: 'http://127.0.0.1:8000',
          changeOrigin: true,
        },
      },
    },
  }
})
