#!/usr/bin/env node
// Moji Next: genera los PNG del icono y del logotipo a partir de los SVG en build/next/.
// Uso: npm run icons   (corre este archivo dentro del Electron del proyecto, sin ventana visible)
const { readFileSync, writeFileSync, mkdirSync, rmSync } = require('node:fs')
const { join, dirname } = require('node:path')

const root = join(__dirname, '..')
const source = (name) => readFileSync(join(root, 'build/next', name), 'utf8')

const ICON_SIZES = [16, 24, 32, 48, 64, 128, 256, 512, 1024]
// Por debajo de 48 px se usa la variante simplificada (marco más grueso, sin margen del azulejo).
// El umbral es 24 y no 32: marca dónde el glifo completo deja de leerse, y con el doble chevron 32 px ya se lee.
const SMALL_ICON_MAX = 24
const LOGO_WIDTH = 676

/** Altura proporcional al viewBox del SVG, para que el logotipo nunca quede deformado. */
function heightFor(svg, width) {
  const [, , w, h] = svg.match(/viewBox="([^"]+)"/)[1].split(/\s+/).map(Number)
  return Math.round((width * h) / w)
}

function outputs() {
  const icon = source('icon.svg')
  const small = source('icon-small.svg')
  const logo = source('logo-mark.svg')
  const logoOnLight = source('logo-mark-on-light.svg')
  return [
    { file: 'build/next/icon.png', svg: icon, width: 1024, height: 1024 },
    ...ICON_SIZES.map((size) => ({
      file: `build/next/icons/${size}x${size}.png`,
      svg: size <= SMALL_ICON_MAX ? small : icon,
      width: size,
      height: size
    })),
    // Logotipo del Welcome y del Sobre: tema oscuro y tema claro.
    { file: 'src/assets/brand/logo-mark.png', svg: logo, width: LOGO_WIDTH, height: heightFor(logo, LOGO_WIDTH) },
    {
      file: 'src/assets/brand/logo-mark-on-light.png',
      svg: logoOnLight,
      width: LOGO_WIDTH,
      height: heightFor(logoOnLight, LOGO_WIDTH)
    }
  ]
}

async function rasterize(webContents, { svg, width, height }) {
  const dataUrl = await webContents.executeJavaScript(`(async () => {
    const img = new Image()
    img.src = ${JSON.stringify('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg))}
    await img.decode()
    const canvas = document.createElement('canvas')
    canvas.width = ${width}
    canvas.height = ${height}
    canvas.getContext('2d').drawImage(img, 0, 0, ${width}, ${height})
    return canvas.toDataURL('image/png')
  })()`)
  return Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64')
}

async function main() {
  const { app, BrowserWindow } = require('electron')
  await app.whenReady()
  const window = new BrowserWindow({ show: false, webPreferences: { offscreen: true } })
  await window.loadURL('data:text/html,<html><body></body></html>')
  for (const output of outputs()) {
    const path = join(root, output.file)
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, await rasterize(window.webContents, output))
    console.log(`${output.file} (${output.width}x${output.height})`)
  }
  // Instalador (DMG y setup de Windows) y desinstalador: icono de la app con un sello.
  const installer = source('installer.svg')
  const uninstaller = source('uninstaller.svg')
  await writeIco(window.webContents, installer, 'build/next/installer.ico')
  await writeIco(window.webContents, uninstaller, 'build/next/uninstaller.ico')
  await writeIcns(window.webContents, installer, 'build/next/installer.icns')
  app.quit()
}

const ICO_SIZES = [16, 24, 32, 48, 64, 128, 256]

/** .ico con una imagen PNG por tamaño (formato aceptado desde Windows Vista). */
async function writeIco(webContents, svg, file) {
  const images = []
  for (const size of ICO_SIZES) images.push({ size, png: await rasterize(webContents, { svg, width: size, height: size }) })
  const header = Buffer.alloc(6)
  header.writeUInt16LE(0, 0)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(images.length, 4)
  const entries = []
  let offset = 6 + 16 * images.length
  for (const { size, png } of images) {
    const entry = Buffer.alloc(16)
    entry.writeUInt8(size >= 256 ? 0 : size, 0)
    entry.writeUInt8(size >= 256 ? 0 : size, 1)
    entry.writeUInt16LE(1, 4)
    entry.writeUInt16LE(32, 6)
    entry.writeUInt32LE(png.length, 8)
    entry.writeUInt32LE(offset, 12)
    offset += png.length
    entries.push(entry)
  }
  writeFileSync(join(root, file), Buffer.concat([header, ...entries, ...images.map((image) => image.png)]))
  console.log(`${file} (${ICO_SIZES.join(', ')})`)
}

/** .icns del volumen del DMG, mediante el iconutil de macOS; en otros sistemas queda el archivo del repositorio. */
async function writeIcns(webContents, svg, file) {
  if (process.platform !== 'darwin') {
    console.log(`${file}: iconutil solo existe en macOS, mantenido el archivo actual`)
    return
  }
  const { execFileSync } = require('node:child_process')
  const iconset = join(root, 'build/next/installer.iconset')
  rmSync(iconset, { recursive: true, force: true })
  mkdirSync(iconset, { recursive: true })
  for (const base of [16, 32, 128, 256, 512]) {
    for (const scale of [1, 2]) {
      const size = base * scale
      const name = scale === 1 ? `icon_${base}x${base}.png` : `icon_${base}x${base}@2x.png`
      writeFileSync(join(iconset, name), await rasterize(webContents, { svg, width: size, height: size }))
    }
  }
  execFileSync('iconutil', ['-c', 'icns', iconset, '-o', join(root, file)])
  rmSync(iconset, { recursive: true, force: true })
  console.log(`${file} (16-1024)`)
}

if (process.versions.electron) {
  main().catch((error) => {
    console.error(error)
    process.exit(1)
  })
} else {
  // Llamado con node: relanzar dentro del Electron del proyecto.
  const { spawnSync } = require('node:child_process')
  const env = { ...process.env }
  delete env.ELECTRON_RUN_AS_NODE
  const result = spawnSync(require('electron'), [__filename], { stdio: 'inherit', env })
  process.exit(result.status ?? 1)
}
