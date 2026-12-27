import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type HtmlTagDescriptor, type Plugin } from 'vite'
import { chat } from './server/chat.ts'

/** El panel se instala como una app distinta de la tienda: nombre, ícono y página de inicio propios. */
const panel = (): Plugin => ({
  name: 'panel',
  transformIndexHtml: (html) => html
    .replace(/<title>.*<\/title>/, '<title>Panel · Nidaria</title>\n    <meta name="robots" content="noindex, nofollow" />')
    .replace(/\s*<meta (name="description"|name="twitter:|property="og:)[^>]*>/g, '')
    .replace('apple-mobile-web-app-title" content="Nidaria"', 'apple-mobile-web-app-title" content="Panel Nidaria"')
    .replace('/marca/icon-192.png', '/marca/panel-192.png').replace('/marca/icon-180.png', '/marca/panel-180.png').replace('/manifest.webmanifest', '/panel.webmanifest'),
  generateBundle() {
    const icon = (file: string, size: number, purpose = 'any') => ({ src: `/marca/${file}.png`, sizes: `${size}x${size}`, type: 'image/png', purpose })
    this.emitFile({ type: 'asset', fileName: 'panel.webmanifest', source: JSON.stringify({
      id: '/admin', name: 'Panel Nidaria', short_name: 'Panel Nidaria', description: 'Gestión de Nidaria, solo para el equipo.', lang: 'es-CO',
      start_url: '/admin', scope: '/', display: 'standalone', background_color: '#0a1a19', theme_color: '#0a1a19',
      icons: [icon('panel-192', 192), icon('panel-512', 512), icon('panel-maskable-512', 512, 'maskable')],
    }) })
    // Cabeceras para Cloudflare. En Hostinger las pone .htaccess.
    this.emitFile({ type: 'asset', fileName: '_headers', source: '/*\n  X-Robots-Tag: noindex, nofollow\n  X-Content-Type-Options: nosniff\n  X-Frame-Options: DENY\n  Referrer-Policy: strict-origin-when-cross-origin\n/assets/*\n  Cache-Control: public, max-age=31536000, immutable\n' })
  },
})

/**
 * Lo que se ve primero se pide primero: las letras, para que los títulos no cambien a la vista, y la foto de portada,
 * que sin esto esperaría a que cargue React. La foto solo se pide en el inicio.
 */
const early = (): Plugin => ({
  name: 'early',
  transformIndexHtml: { order: 'post', handler: (html, { bundle }) => {
    const fonts = Object.keys(bundle ?? {}).filter((f) => /(figtree|bricolage-grotesque)-latin-wght-normal.*\.woff2$/.test(f))
    const set = (name: string, widths: number[]) => widths.map((w) => `/escenas/${name}-${w}.avif ${w}w`).join(', ')
    const photo = `if(location.pathname==='/')for(const[m,s]of[['(max-width: 63.99rem)','${set('portada-cel', [600, 900, 1200])}'],['(min-width: 64rem)','${set('portada', [900, 1400, 2000])}']]){const l=document.createElement('link');l.rel='preload';l.as='image';l.type='image/avif';l.media=m;l.imageSrcset=s;l.imageSizes='100vw';l.fetchPriority='high';document.head.append(l)}`
    // Las redes sociales solo muestran la imagen si la dirección va completa. Vercel dice cuál es la del sitio.
    const host = process.env['VERCEL_PROJECT_PRODUCTION_URL']
    return {
      html: host ? html.replace('content="/marca/compartir.jpg"', `content="https://${host}/marca/compartir.jpg"`) : html,
      tags: [
        ...fonts.map((f): HtmlTagDescriptor => ({ tag: 'link', attrs: { rel: 'preload', as: 'font', type: 'font/woff2', href: `/${f}`, crossorigin: '' }, injectTo: 'head' })),
        { tag: 'script', children: photo, injectTo: 'head' },
      ],
    }
  } },
})

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), chat(), mode === 'panel' ? panel() : early()],
  build: {
    outDir: mode === 'panel' ? 'dist-panel' : 'dist',
    // React va aparte: casi nunca cambia, así que quien vuelve no lo baja otra vez en cada publicación.
    rolldownOptions: { output: { codeSplitting: { groups: [{ name: 'react', test: /node_modules[\\/](react|react-dom|react-router|scheduler)[\\/]/ }] } } },
  },
  // host: true permite abrir el prototipo desde el celular en la misma red wifi.
  server: { port: 5175, host: true },
  preview: { port: 4174, host: true },
}))
