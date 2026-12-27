import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { chat } from './server/chat.ts'

/** El panel se instala como una app distinta de la tienda: nombre, ícono y página de inicio propios. */
const panel = (): Plugin => ({
  name: 'panel',
  transformIndexHtml: (html) => html
    .replace(/<title>.*<\/title>/, '<title>Panel · Nidaria</title>\n    <meta name="robots" content="noindex, nofollow" />')
    .replace(/\s*<meta (name="description"|property="og:)[^>]*>/g, '')
    .replace('apple-mobile-web-app-title" content="Nidaria"', 'apple-mobile-web-app-title" content="Panel Nidaria"')
    .replace('/marca/icon-192.png', '/marca/panel-192.png').replace('/marca/icon-180.png', '/marca/panel-180.png').replace('/manifest.webmanifest', '/panel.webmanifest'),
  generateBundle() {
    const icon = (file: string, size: number, purpose = 'any') => ({ src: `/marca/${file}.png`, sizes: `${size}x${size}`, type: 'image/png', purpose })
    this.emitFile({ type: 'asset', fileName: 'panel.webmanifest', source: JSON.stringify({
      id: '/admin', name: 'Panel Nidaria', short_name: 'Panel Nidaria', description: 'Gestión de Nidaria, solo para el equipo.', lang: 'es-CO',
      start_url: '/admin', scope: '/', display: 'standalone', background_color: '#eaf2ef', theme_color: '#0a2c2e',
      icons: [icon('panel-192', 192), icon('panel-512', 512), icon('panel-maskable-512', 512, 'maskable')],
    }) })
    // Cabeceras para Cloudflare. En Hostinger las pone .htaccess.
    this.emitFile({ type: 'asset', fileName: '_headers', source: '/*\n  X-Robots-Tag: noindex, nofollow\n  X-Content-Type-Options: nosniff\n  X-Frame-Options: DENY\n  Referrer-Policy: strict-origin-when-cross-origin\n/assets/*\n  Cache-Control: public, max-age=31536000, immutable\n' })
  },
})

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), chat(), mode === 'panel' && panel()],
  build: { outDir: mode === 'panel' ? 'dist-panel' : 'dist' },
  // host: true permite abrir el prototipo desde el celular en la misma red wifi.
  server: { port: 5175, host: true },
  preview: { port: 4174, host: true },
}))
