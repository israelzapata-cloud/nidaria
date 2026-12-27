// Logo, íconos e imagen para compartir de la marca inventada. Uso: node scripts/marca.mjs
import fs from 'node:fs'
import opentype from 'opentype.js'
import sharp from 'sharp'
const b = fs.readFileSync('node_modules/@fontsource/bricolage-grotesque/files/bricolage-grotesque-latin-700-normal.woff')
const font = opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)), out = 'public/marca/'
const word = (text, w, h, pad) => { const p = font.getPath(text, 0, 0, 200), k = p.getBoundingBox(), s = Math.min((w - pad * 2) / (k.x2 - k.x1), (h - pad * 2) / (k.y2 - k.y1)); return { d: p.toPathData(1), t: `translate(${w / 2 - ((k.x1 + k.x2) / 2) * s} ${h / 2 - ((k.y1 + k.y2) / 2) * s}) scale(${s})` } }
const logo = (c) => { const p = word('nidaria', 874, 200, 0); return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 874 200" role="img" aria-label="Nidaria"><path transform="${p.t}" d="${p.d}" fill="${c}"/></svg>` }
const icon = (bg, c, r = 0, pad = 250) => { const p = word('n', 1000, 1000, pad); return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000"><rect width="1000" height="1000" rx="${r}" fill="${bg}"/><path transform="${p.t}" d="${p.d}" fill="${c}"/></svg>` }
fs.writeFileSync(`${out}logo.svg`, logo('#f4b942')); fs.writeFileSync(`${out}logo-vino.svg`, logo('#0f5450')); fs.writeFileSync(`${out}favicon.svg`, icon('#0a1a19', '#f4b942', 220))
const png = (svg, n, name) => sharp(Buffer.from(svg)).resize(n).png().toFile(`${out}${name}.png`)
await Promise.all([...[180, 192, 512].flatMap((s) => [png(icon('#0a1a19', '#f4b942'), s, `icon-${s}`), png(icon('#f4b942', '#0a1a19'), s, `panel-${s}`)]), png(icon('#0a1a19', '#f4b942', 0, 320), 512, 'icon-maskable-512'), png(icon('#f4b942', '#0a1a19', 0, 320), 512, 'panel-maskable-512')])

// Imagen que aparece al pegar el enlace en WhatsApp o LinkedIn: la foto de portada con el logo y el título.
const line = (text, size, x, y, c) => `<path d="${font.getPath(text, x, y, size, { letterSpacing: -0.02 }).toPathData(1)}" fill="${c}"/>`
const brand = word('nidaria', 874, 200, 0)
const text = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><defs><linearGradient id="v"><stop offset=".1" stop-color="#0a1a19"/><stop offset=".36" stop-color="#0a1a19" stop-opacity=".62"/><stop offset=".6" stop-color="#0a1a19" stop-opacity="0"/></linearGradient></defs><rect width="1200" height="630" fill="url(#v)"/><g transform="translate(64 62) scale(.26)"><path transform="${brand.t}" d="${brand.d}" fill="#f4b942"/></g>${line('Regalos y', 70, 61, 330, '#f8f3e8')}${line('cosas lindas', 70, 61, 405, '#f8f3e8')}${line('para la casa', 70, 61, 480, '#f8f3e8')}</svg>`
const photo = await sharp('public/escenas/portada.webp').resize(1083, 630).toBuffer()
await sharp({ create: { width: 1200, height: 630, channels: 3, background: '#0a1a19' } }).composite([{ input: photo, left: 117, top: 0 }, { input: Buffer.from(text) }]).jpeg({ quality: 84, mozjpeg: true }).toFile(`${out}compartir.jpg`)
