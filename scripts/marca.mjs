// Logo e íconos de la marca inventada. Uso: node scripts/marca.mjs
import fs from 'node:fs'
import opentype from 'opentype.js'
import sharp from 'sharp'
const b = fs.readFileSync('node_modules/@fontsource/bricolage-grotesque/files/bricolage-grotesque-latin-700-normal.woff')
const font = opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)), out = 'public/marca/'
const word = (text, w, h, pad) => { const p = font.getPath(text, 0, 0, 200), k = p.getBoundingBox(), s = Math.min((w - pad * 2) / (k.x2 - k.x1), (h - pad * 2) / (k.y2 - k.y1)); return { d: p.toPathData(1), t: `translate(${w / 2 - ((k.x1 + k.x2) / 2) * s} ${h / 2 - ((k.y1 + k.y2) / 2) * s}) scale(${s})` } }
const logo = (c) => { const p = word('nidaria', 874, 200, 0); return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 874 200" role="img" aria-label="Nidaria"><path transform="${p.t}" d="${p.d}" fill="${c}"/></svg>` }
const icon = (bg, c, r = 0, pad = 250) => { const p = word('n', 1000, 1000, pad); return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000"><rect width="1000" height="1000" rx="${r}" fill="${bg}"/><path transform="${p.t}" d="${p.d}" fill="${c}"/></svg>` }
fs.writeFileSync(`${out}logo.svg`, logo('#f4b942')); fs.writeFileSync(`${out}logo-vino.svg`, logo('#0f5450')); fs.writeFileSync(`${out}favicon.svg`, icon('#0a2c2e', '#f4b942', 220))
const png = (svg, n, name) => sharp(Buffer.from(svg)).resize(n).png().toFile(`${out}${name}.png`)
await Promise.all([...[180, 192, 512].flatMap((s) => [png(icon('#0a2c2e', '#f4b942'), s, `icon-${s}`), png(icon('#f5faf8', '#0f5450'), s, `panel-${s}`)]), png(icon('#0a2c2e', '#f4b942', 0, 320), 512, 'icon-maskable-512'), png(icon('#f5faf8', '#0f5450', 0, 320), 512, 'panel-maskable-512')])
