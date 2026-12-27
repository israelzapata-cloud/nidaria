// Prepara las fotos de la tienda: AVIF en varios tamaños y WebP de respaldo.
// Uso: node scripts/fotos.mjs <carpeta con los PNG>. Productos: 100.png, 100-b.png… Escenas: portada.png, portada-cel.png, regalo.png
import fs from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'

const from = process.argv[2], only = new Set(process.argv.slice(3))
if (!from) throw new Error('Falta la carpeta con las fotos')
fs.mkdirSync('public/productos', { recursive: true }); fs.mkdirSync('public/escenas', { recursive: true })
const avif = { quality: 54, effort: 6 }, webp = { quality: 78, effort: 5 }
const save = async (file) => {
  const name = path.basename(file, '.png'), src = await sharp(path.join(from, file)).removeAlpha().toBuffer(), at = (w) => sharp(src).resize({ width: w, withoutEnlargement: true })
  if (/^\d{3}(-b)?$/.test(name)) {
    const out = `public/productos/${name}`
    return Promise.all([...[360, 600, 900].map((w) => at(w).avif(avif).toFile(`${out}-${w}.avif`)), at(460).webp(webp).toFile(`${out}-s.webp`), at(900).webp(webp).toFile(`${out}.webp`)])
  }
  const out = `public/escenas/${name}`, phone = name.endsWith('-cel')
  return Promise.all([...(phone ? [600, 900, 1200] : [900, 1400, 2000]).map((w) => at(w).avif(avif).toFile(`${out}-${w}.avif`)), at(phone ? 900 : 1600).webp(webp).toFile(`${out}.webp`)])
}
const files = fs.readdirSync(from).filter((f) => /^(\d{3}(-b)?|portada|portada-cel|regalo)\.png$/.test(f) && (!only.size || only.has(path.basename(f, '.png'))))
for (let i = 0; i < files.length; i += 4) await Promise.all(files.slice(i, i + 4).map(save))
console.log(files.length, 'fotos listas')
