// Productos sin fondo para el carrusel de la portada: une la foto con su silueta y la guarda en AVIF y WebP.
// Uso: node scripts/recortes.mjs <carpeta con nombre-c.png y nombre-m.png>
import fs from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'

const from = process.argv[2]
if (!from) throw new Error('Falta la carpeta con las fotos')
fs.mkdirSync('public/recortes', { recursive: true })
const names = fs.readdirSync(from).filter((f) => f.endsWith('-c.png')).map((f) => f.slice(0, -6)), sizes = {}
for (const name of names) {
  const color = sharp(path.join(from, name + '-c.png')).removeAlpha(), { width: w } = await color.metadata()
  // Se recorta medio punto hacia adentro para que no quede un borde del color del fondo.
  const alpha = await sharp(path.join(from, name + '-m.png')).resize(w).blur(0.7).linear(2, -150).extractChannel(0).raw().toBuffer()
  const cut = await sharp(await color.raw().toBuffer(), { raw: { width: w, height: w, channels: 3 } }).joinChannel(alpha, { raw: { width: w, height: w, channels: 1 } }).png().toBuffer()
  const { data, info } = await sharp(cut).trim({ threshold: 1 }).png().toBuffer({ resolveWithObject: true })
  sizes[name] = [info.width, info.height]
  for (const [s, k] of name.startsWith('f-') ? [['', 1]] : [['', 1], ['-m', 0.6]]) {
    const im = sharp(data).resize(Math.round(info.width * k * (name.startsWith('f-') ? 0.7 : 1)))
    await Promise.all([im.clone().avif({ quality: 60, effort: 6 }).toFile(`public/recortes/${name}${s}.avif`), im.clone().webp({ quality: 80, effort: 5 }).toFile(`public/recortes/${name}${s}.webp`)])
  }
  // Los adornos de lejos van desenfocados desde la foto: hacerlo en el navegador frenaba el movimiento.
  if (name.startsWith('f-')) await sharp(data).extend({ top: 40, bottom: 40, left: 40, right: 40, background: { r: 0, g: 0, b: 0, alpha: 0 } }).toBuffer().then((b) => sharp(b).blur(11).resize(300).toBuffer()).then((b) => Promise.all([sharp(b).avif({ quality: 50 }).toFile(`public/recortes/${name}-lejos.avif`), sharp(b).webp({ quality: 70 }).toFile(`public/recortes/${name}-lejos.webp`)]))
}
console.log(JSON.stringify(sizes))
