// The offline copy of C.A.L.L. in one HTML file (owner, 5 Dec 2026: "a backup site that works if the Wi-Fi there does not work
// at all"). Builds with `vite build --mode offline` (see vite.config.ts), then puts the script, the stylesheet, the theme
// script and the icon inside index.html. Opens by double-click in Chrome, Edge, Safari or Firefox; routes live after '#'.
// Usage: node scripts/build-offline.mjs [output file]   (default: dist-offline/C.A.L.L. offline.html)
import { execSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const out = path.resolve(process.argv[2] ?? 'dist-offline/C.A.L.L. offline.html')
const dir = 'dist-offline'
execSync(`npx vite build --mode offline --outDir ${dir} --emptyOutDir`, { stdio: 'inherit' })

let html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8')
const read = (rel) => fs.readFileSync(path.join(dir, rel.replace(/^\.?\//, '')), 'utf8')
// a script body may not contain "</script" (it would end the tag early)
const safe = (js) => js.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--')

const js = [...html.matchAll(/<script type="module" crossorigin src="([^"]+)"><\/script>/g)]
if (js.length !== 1) throw new Error(`expected 1 module script, found ${js.length}`)
const css = [...html.matchAll(/<link rel="stylesheet" crossorigin href="([^"]+)">/g)]
if (css.length !== 1) throw new Error(`expected 1 stylesheet, found ${css.length}`)
const favicon = 'data:image/svg+xml;base64,' + fs.readFileSync(path.join(dir, 'favicon.svg')).toString('base64')

html = html
  .replace(js[0][0], () => '')
  .replace(css[0][0], () => `<style>${read(css[0][1])}</style>`)
  .replace(/<script src="\.?\/?theme-init\.js"><\/script>/, () => `<script>${safe(read('theme-init.js'))}</script>`)
  .replace(/<link rel="icon"[^>]*>/, `<link rel="icon" type="image/svg+xml" href="${favicon}">`)
  .replace(/<link rel="(apple-touch-icon|manifest)"[^>]*>\n?/g, '')
  // the app script goes last in <body>, after #root (a module script waits for the page anyway)
  .replace('</body>', () => `<script type="module">${safe(read(js[0][1]))}</script></body>`)

if (/\b(src|href)="\.?\/?assets\//.test(html)) throw new Error('a file in assets/ is still linked, not inlined')
fs.mkdirSync(path.dirname(out), { recursive: true })
fs.writeFileSync(out, html)
console.log(`offline copy: ${out} (${(fs.statSync(out).size / 1048576).toFixed(1)} MB)`)
