#!/usr/bin/env node
// Pulls a page's design system out of the browser: fonts, type scale, colors,
// spacing, radii, buttons and the order of its sections, plus screenshots.
//
//   node extract-style.mjs <url-or-file> [--out dir] [--width 1440]
//   node extract-style.mjs <url> --section 2 --out hero              one section only (numbers from a full run)
//   node extract-style.mjs <url> --select 'header' --out nav           one element only
//   node extract-style.mjs --image capture.jpg [--out dir]      palette from a screenshot
//   node extract-style.mjs --compare ref/style.json build/style.json
//
// Needs Playwright (npm i playwright, or a global install).

import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import http from 'node:http'
import net, { isIP } from 'node:net'
import { lookup } from 'node:dns/promises'
import { withoutPageText } from './page-text.mjs'

const args = process.argv.slice(2)
const flag = (name, def) => {
  const i = args.indexOf(name)
  return i >= 0 ? args[i + 1] : def
}

if (args.includes('--compare')) {
  const i = args.indexOf('--compare')
  compare(JSON.parse(readFileSync(args[i + 1], 'utf8')), JSON.parse(readFileSync(args[i + 2], 'utf8')))
  process.exit(0)
}

let chromium
try {
  ;({ chromium } = await import('playwright'))
} catch {
  console.error('Playwright is not installed. Run `npm i playwright` (and `npx playwright install chromium`), or use your browser tool with the snippets in references/recreating-a-design.md.')
  process.exit(1)
}

const out = resolve(flag('--out', 'style'))
mkdirSync(out, { recursive: true })
const width = Number(flag('--width', 1440))
if (args.includes('--image')) {
  const browser = await chromium.launch()
  const file = resolve(flag('--image'))
  const page = await browser.newPage()
  const data = 'data:image/' + (file.endsWith('png') ? 'png' : 'jpeg') + ';base64,' + readFileSync(file).toString('base64')
  const palette = await page.evaluate(imagePalette, data)
  await browser.close()
  writeFileSync(join(out, 'palette.json'), JSON.stringify(palette, null, 2))
  console.log('Colors in the image, by share of area:')
  for (const c of palette) console.log(`  ${c.hex}  ${c.share}%`)
  process.exit(0)
}

const target = args.find((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--')))
if (!target) {
  console.error('Give a URL or an HTML file.')
  process.exit(1)
}
const url = /^https?:|^file:/.test(target) ? target : pathToFileURL(resolve(target)).href
const remote = /^https?:/i.test(url)
const egress = remote ? await startPublicEgressProxy() : null
const browser = await chromium.launch(egress ? { proxy: { server: egress.server } } : {})
const closeBrowser = async () => {
  await browser.close().catch(() => {})
  if (egress) await egress.close()
}

const page = await browser.newPage({ viewport: { width, height: 900 } })
await page.goto(url, { waitUntil: 'networkidle', timeout: 60000 }).catch(() => page.waitForTimeout(3000))
await page.waitForTimeout(1500)
// Scroll through so lazy images load and scroll reveals run.
const height = await page.evaluate(() => document.documentElement.scrollHeight)
for (let y = 0; y < height; y += 500) {
  await page.evaluate((y) => window.scrollTo(0, y), y)
  await page.waitForTimeout(150)
}
await page.evaluate(() => window.scrollTo(0, 0))
await page.waitForTimeout(1200)

const sectionCount = await page.evaluate(markSections)
// --section N (from a full run's section table) or --select <css> scopes everything to one part.
const scope = flag('--select') || (flag('--section') ? `[data-xs-section="${flag('--section')}"]` : null)
if (scope && !(await page.$(scope))) {
  console.error(`Nothing matches ${scope}. The page has ${sectionCount} sections; run without --section to see them.`)
  await closeBrowser()
  process.exit(1)
}
const measured = await page.evaluate(readStyle, scope)
const style = remote ? withoutPageText(measured) : measured
if (scope) {
  style.scope = scope
  style.sections = style.sections.filter((x) => x.index === Number(flag('--section')) || !flag('--section'))
}
const box = scope ? await page.$eval(scope, (el) => { const r = el.getBoundingClientRect(); return { top: r.top + scrollY, bottom: r.bottom + scrollY } }) : null

// Backgrounds as seen: sample a grid of points one screen at a time and take the
// top painted background at each, so wrappers hidden behind content don't count.
const seen = {}
for (let y = box ? box.top : 0; y < (box ? box.bottom : height); y += 900) {
  await page.evaluate((y) => window.scrollTo(0, y), y)
  await page.waitForTimeout(120)
  const part = await page.evaluate(sampleBackgrounds, box)
  for (const [k, v] of Object.entries(part)) seen[k] = (seen[k] || 0) + v
}
const all = Object.values(seen).reduce((a, b) => a + b, 0) || 1
style.colors.backgrounds = Object.entries(seen).sort((a, b) => b[1] - a[1]).slice(0, 8)
  .map(([hex, n]) => ({ hex, share: Math.round((1000 * n) / all) / 10 }))
await page.evaluate(() => window.scrollTo(0, 0))
style.source = url
style.viewport = width

// Is each font family on Google Fonts? Then it can be used freely.
const systemFonts = /^(-apple-system|system-ui|BlinkMacSystemFont|ui-sans-serif|ui-serif|ui-monospace|sans-serif|serif|monospace|Arial|Helvetica|Helvetica Neue|Georgia|Times|Times New Roman|Impact|Verdana|Tahoma|Courier|Courier New|Segoe UI|Roboto)$/i
for (const f of style.fonts) {
  // Build tools rename fonts ("__Inter_d65c78", "Geist Variable-0cf583"); recover the real name.
  f.name = f.family.replace(/^__/, '').replace(/[-_][0-9a-f]{6,}$/i, '').replace(/_/g, ' ')
    .replace(/\s*(Variable|VF|Fallback)$/i, '').replace(/([a-z])([A-Z])/g, '$1 $2').trim()
  if (systemFonts.test(f.name)) { f.googleFonts = 'system'; continue }
  try {
    const r = await fetch('https://fonts.googleapis.com/css2?family=' + encodeURIComponent(f.name))
    f.googleFonts = r.ok
  } catch {
    f.googleFonts = null
  }
}

await page.screenshot({ path: join(out, 'full.png'), fullPage: true })
if (scope) await page.locator(scope).first().screenshot({ path: join(out, 'part.png') }).catch(() => {})
const total = await page.evaluate(() => document.documentElement.scrollHeight)
let n = 0
for (let y = 0; y < total && n < 12; y += 900, n++) {
  await page.evaluate((y) => window.scrollTo(0, y), y)
  await page.waitForTimeout(250)
  await page.screenshot({ path: join(out, `screen-${String(n + 1).padStart(2, '0')}.png`) })
}
await page.setViewportSize({ width: 390, height: 844 })
await page.evaluate(() => window.scrollTo(0, 0))
await page.waitForTimeout(800)
await page.screenshot({ path: join(out, 'phone.png') })
await closeBrowser()

const report = terminalText(summary(style))
writeFileSync(join(out, 'style.json'), JSON.stringify(style, null, 2))
writeFileSync(join(out, 'style.md'), report)
console.log(report)
console.log(`\nWrote ${out}/style.json, style.md,${scope ? ' part.png (the scoped part),' : ''} full.png, screen-01..${String(n).padStart(2, '0')}.png and phone.png`)

// ---------------------------------------------------------------- in the page

function markSections() {
  const W = innerWidth
  const pageH = document.documentElement.scrollHeight
  const visible = (el, cs) => cs.display !== 'none' && cs.visibility !== 'hidden' && el.getBoundingClientRect().height > 0
  // Sections: full-width blocks stacked down the page. Open up any block that
  // holds most of the page (a wrapper or <main>) until the page splits apart.
  const skip = ['SCRIPT', 'STYLE', 'NOSCRIPT', 'LINK', 'TEMPLATE']
  const kids = (el) => [...el.children].filter((c) => !skip.includes(c.tagName) && visible(c, getComputedStyle(c)) && full(c))
  const full = (el) => { const r = el.getBoundingClientRect(); return r.width >= W * 0.85 && r.height > 40 }
  let level = kids(document.body)
  for (let pass = 0; pass < 12; pass++) {
    const i = level.findIndex((el) => el.getBoundingClientRect().height > pageH * 0.45 && kids(el).length >= 1)
    if (i < 0) break
    level = [...level.slice(0, i), ...kids(level[i]), ...level.slice(i + 1)]
  }
  level.forEach((el, i) => el.setAttribute('data-xs-section', String(i + 1)))
  return level.length
}


function readStyle(scope) {
  // Any CSS color (rgb, oklch, lab, color()) to hex, by painting it on a canvas.
  const cx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
  const memo = new Map()
  const hex = (c) => {
    if (!c || c === 'transparent') return null
    if (memo.has(c)) return memo.get(c)
    cx.clearRect(0, 0, 1, 1)
    cx.fillStyle = '#000'
    cx.fillStyle = c
    cx.fillRect(0, 0, 1, 1)
    const [r, g, b, a] = cx.getImageData(0, 0, 1, 1).data
    const out = a < 26 ? null : '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('') + (a < 250 ? ` @${Math.round((a / 255) * 100)}%` : '')
    memo.set(c, out)
    return out
  }
  const visible = (el, cs) => {
    if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) return false
    const r = el.getBoundingClientRect()
    return r.width > 0 && r.height > 0
  }
  const add = (map, key, n, extra) => {
    const v = map.get(key) || { n: 0, ...extra }
    v.n += n
    map.set(key, v)
  }
  const top = (map, k) => [...map.entries()].sort((a, b) => b[1].n - a[1].n).slice(0, k)
  const W = innerWidth
  // Text that a site repeats for animation or screen readers reads once.
  const once = (t) => { const h = t.slice(0, t.length / 2); return t.length % 2 === 0 && h + h === t ? h : t }
  const pageH = document.documentElement.scrollHeight

  const text = new Map()
  const families = new Map()
  const textColors = new Map()
  const bgs = new Map()
  const borders = new Map()
  const radii = new Map()
  const shadows = new Map()
  const buttons = new Map()

  const root = scope ? document.querySelector(scope) : document.body
  for (const el of root.querySelectorAll('*')) {
    const cs = getComputedStyle(el)
    if (!visible(el, cs)) continue
    const r = el.getBoundingClientRect()
    const area = Math.min(r.width, W) * r.height

    const own = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join(' ')
    if (own.length > 1) {
      const fam = cs.fontFamily.split(',')[0].replace(/["']/g, '').trim()
      const size = parseFloat(cs.fontSize)
      const lh = cs.lineHeight === 'normal' ? 'normal' : (parseFloat(cs.lineHeight) / size).toFixed(2)
      const ls = cs.letterSpacing === 'normal' ? '0' : (parseFloat(cs.letterSpacing) / size).toFixed(3) + 'em'
      const key = `${fam}|${Math.round(size)}|${cs.fontWeight}|${lh}|${ls}|${cs.textTransform}|${cs.fontStyle}`
      add(text, key, own.length, { sample: own.slice(0, 60), tag: el.tagName.toLowerCase(), color: hex(cs.color) })
      add(families, fam + '|' + cs.fontWeight + '|' + cs.fontStyle, own.length, { stack: cs.fontFamily })
      const tc = hex(cs.color)
      if (tc) add(textColors, tc, own.length)
    }
    const bg = hex(cs.backgroundColor)
    if (bg) add(bgs, bg, area)
    if (parseFloat(cs.borderTopWidth) > 0 || parseFloat(cs.borderBottomWidth) > 0) {
      const b = hex(cs.borderTopColor) || hex(cs.borderBottomColor)
      if (b) add(borders, `${cs.borderTopWidth} ${b}`, r.width)
    }
    if (cs.borderRadius !== '0px' && r.width > 20) add(radii, cs.borderRadius, 1)
    if (cs.boxShadow !== 'none') add(shadows, cs.boxShadow, 1)
    const clickable = el.matches('button, [role=button], a[class*=btn], a[class*=button], a[class*=Button], input[type=submit]')
    if (clickable && (bg || parseFloat(cs.borderTopWidth) > 0) && r.width < 400) {
      const key = [bg || 'none', hex(cs.color), cs.borderRadius, `${cs.paddingTop} ${cs.paddingRight}`, `${cs.borderTopWidth} ${hex(cs.borderTopColor) || ''}`, `${Math.round(parseFloat(cs.fontSize))}px/${cs.fontWeight}`, Math.round(r.height) + 'px tall'].join(' | ')
      const t = (el.textContent || '').trim().replace(/\s+/g, ' '); add(buttons, key, 1, { label: once(t).slice(0, 30) })
    }
  }

  // Fonts as loaded, with where each file came from.
  const faces = new Map()
  for (const sheet of document.styleSheets) {
    let rules
    try { rules = sheet.cssRules } catch { continue }
    for (const rule of rules) {
      if (rule.constructor.name === 'CSSFontFaceRule') {
        const fam = rule.style.getPropertyValue('font-family').replace(/["']/g, '').trim()
        const src = (rule.style.getPropertyValue('src').match(/url\(["']?([^"')]+)/) || [])[1]
        if (!faces.has(fam)) faces.set(fam, new Set())
        if (src) faces.get(fam).add(new URL(src, sheet.href || location.href).href)
      }
    }
  }
  const byFamily = new Map()
  for (const [k, v] of families) {
    const [fam, weight, st] = k.split('|')
    const f = byFamily.get(fam) || { family: fam, chars: 0, weights: new Set(), italic: false, stack: v.stack }
    f.chars += v.n
    f.weights.add(weight)
    if (st === 'italic') f.italic = true
    byFamily.set(fam, f)
  }
  const fonts = [...byFamily.values()].sort((a, b) => b.chars - a.chars).map((f) => ({
    family: f.family, chars: f.chars, weights: [...f.weights].sort(), italic: f.italic, stack: f.stack,
    files: [...(faces.get(f.family) || [])].slice(0, 4),
  }))

  // CSS custom properties that look like tokens.
  const tokens = {}
  for (const sheet of document.styleSheets) {
    let rules
    try { rules = sheet.cssRules } catch { continue }
    for (const rule of rules) {
      if (rule.selectorText && /^(:root|html|body)\b/.test(rule.selectorText)) {
        for (const p of rule.style) if (p.startsWith('--') && !/osano|cookie|consent|onetrust|intercom|hubspot|swiper|toastify|^--tw-|^--wp-|chakra-|rk-|w3m-|^--un-/i.test(p) && Object.keys(tokens).length < 80) tokens[p] = rule.style.getPropertyValue(p).trim().slice(0, 80)
      }
    }
  }

  const level = [...document.querySelectorAll('[data-xs-section]')].sort((x, y) => x.dataset.xsSection - y.dataset.xsSection)
  let lastBg = hex(getComputedStyle(document.body).backgroundColor) || '#ffffff'
  const sections = level.map((el) => {
    const r = el.getBoundingClientRect()
    let bg = hex(getComputedStyle(el).backgroundColor)
    if (!bg) {
      for (const c of el.querySelectorAll('*')) {
        const cr = c.getBoundingClientRect()
        if (cr.width >= r.width * 0.9 && cr.height >= r.height * 0.6) { bg = hex(getComputedStyle(c).backgroundColor); if (bg) break }
      }
    }
    bg = bg || lastBg
    const h = el.querySelector('h1, h2, h3')
    const imgArea = [...el.querySelectorAll('img, video, canvas, svg, picture')].reduce((s, m) => {
      const mr = m.getBoundingClientRect()
      return s + (mr.width > 60 && mr.height > 60 ? mr.width * mr.height : 0)
    }, 0)
    const inner = [...el.querySelectorAll('*')].find((c) => {
      const cs = getComputedStyle(c)
      return (cs.display.includes('grid') || cs.display.includes('flex')) && c.children.length >= 2 && c.getBoundingClientRect().width > W * 0.5
    })
    const cols = inner ? new Set([...inner.children].map((c) => Math.round(c.getBoundingClientRect().x / 8))).size : 1
    return {
      index: Number(el.dataset.xsSection),
      top: Math.round(r.top + scrollY), height: Math.round(r.height), background: bg,
      heading: h ? once(h.textContent.trim().replace(/\s+/g, ' ')).slice(0, 70) : '',
      headingSize: h ? getComputedStyle(h).fontSize : '',
      columns: cols, imageShare: Math.min(100, Math.round((100 * imgArea) / Math.max(1, r.width * r.height))),
    }
  })

  // Content width: where headings and paragraphs start on the left, most often.
  const lefts = new Map()
  for (const el of root.querySelectorAll('h1, h2, h3, p')) {
    const r = el.getBoundingClientRect()
    if (r.width > 120 && r.left > 0 && r.left < W / 3) add(lefts, Math.round(r.left), (el.textContent || '').length)
  }
  const margin = top(lefts, 1)[0]?.[0] ?? null
  const contentWidth = margin === null ? null : W - 2 * margin
  const fmtTop = (map, k) => top(map, k).map(([key, v]) => ({ value: key, weight: Math.round(v.n) }))
  const pct = (map, k) => {
    const all = [...map.values()].reduce((s, v) => s + v.n, 0) || 1
    return top(map, k).map(([key, v]) => ({ hex: key, share: Math.round((1000 * v.n) / all) / 10 }))
  }
  const h = root.querySelector('h1') || root.querySelector('h2')
  return {
    title: document.title,
    pageHeight: pageH,
    fonts,
    typeScale: [...top(text, 14), ...[...text.entries()].filter(([k, v]) => Number(k.split('|')[1]) >= 28 && v.n >= 4)]
      .filter((e, i, all) => all.findIndex((f) => f[0] === e[0]) === i)
      .map(([k, v]) => {
        const [family, size, weight, lineHeight, tracking, transform, fstyle] = k.split('|')
        return { family, size: Number(size), weight, lineHeight, tracking, transform, style: fstyle, color: v.color, tag: v.tag, chars: v.n, sample: v.sample }
      })
      .sort((a, b) => b.size - a.size),
    h1: h ? { text: h.textContent.trim().slice(0, 80), size: getComputedStyle(h).fontSize } : null,
    colors: { backgrounds: pct(bgs, 8), text: pct(textColors, 6), borders: fmtTop(borders, 5) },
    buttons: top(buttons, 6).map(([k, v]) => ({ style: k, label: v.label, count: v.n })),
    radii: fmtTop(radii, 6),
    shadows: fmtTop(shadows, 4),
    contentWidth,
    pageMargin: margin,
    sections,
    tokens,
  }
}

function sampleBackgrounds(box) {
  const out = {}
  const cx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
  const toHex = (c) => {
    cx.clearRect(0, 0, 1, 1)
    cx.fillStyle = '#000'
    cx.fillStyle = c
    cx.fillRect(0, 0, 1, 1)
    const [r, g, b, a] = cx.getImageData(0, 0, 1, 1).data
    return a < 128 ? null : '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')
  }
  for (let y = 10; y < innerHeight; y += 40) {
    if (box && (y + scrollY < box.top || y + scrollY > box.bottom)) continue
    for (let x = 10; x < innerWidth; x += 40) {
      let key = null
      for (const el of document.elementsFromPoint(x, y)) {
        if (/^(IMG|VIDEO|CANVAS|PICTURE|IFRAME)$/.test(el.tagName)) { key = 'image'; break }
        const c = getComputedStyle(el)
        if (c.backgroundImage !== 'none' && /url\(/.test(c.backgroundImage)) { key = 'image'; break }
        const h = toHex(c.backgroundColor)
        if (h) { key = h; break }
      }
      key = key || toHex(getComputedStyle(document.documentElement).backgroundColor) || '#ffffff'
      out[key] = (out[key] || 0) + 1
    }
  }
  return out
}

function imagePalette(src) {
  return new Promise((done) => {
    const img = new Image()
    img.onload = () => {
      const c = document.createElement('canvas')
      const s = Math.min(1, 400 / img.width)
      c.width = Math.round(img.width * s)
      c.height = Math.round(img.height * s)
      const x = c.getContext('2d')
      x.drawImage(img, 0, 0, c.width, c.height)
      const d = x.getImageData(0, 0, c.width, c.height).data
      const buckets = new Map()
      for (let i = 0; i < d.length; i += 4) {
        const k = [d[i] >> 3, d[i + 1] >> 3, d[i + 2] >> 3].join(',')
        const b = buckets.get(k) || { n: 0, r: 0, g: 0, b: 0 }
        b.n++; b.r += d[i]; b.g += d[i + 1]; b.b += d[i + 2]
        buckets.set(k, b)
      }
      const total = d.length / 4
      const merged = []
      for (const b of [...buckets.values()].sort((a, b) => b.n - a.n)) {
        const rgb = [b.r / b.n, b.g / b.n, b.b / b.n]
        const near = merged.find((m) => Math.hypot(m.rgb[0] - rgb[0], m.rgb[1] - rgb[1], m.rgb[2] - rgb[2]) < 28)
        if (near) near.n += b.n
        else merged.push({ rgb, n: b.n })
      }
      done(merged.sort((a, b) => b.n - a.n).slice(0, 12).map((m) => ({
        hex: '#' + m.rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join(''),
        share: Math.round((1000 * m.n) / total) / 10,
      })))
    }
    img.src = src
  })
}

// ---------------------------------------------------------------- reports

function summary(s) {
  const L = []
  L.push(`# Style of ${s.title || s.source}${s.scope ? ' (only ' + s.scope + ')' : ''}`, '', `Source: ${s.source} at ${s.viewport}px. Page height ${s.pageHeight}px. Content width ${s.contentWidth ?? 'unknown'}px (side margin ${s.pageMargin ?? '?'}px).`, '')
  L.push('## Fonts', '')
  for (const f of s.fonts.slice(0, 6)) {
    const where = f.googleFonts === 'system' ? 'a system font' : f.googleFonts === true ? 'on Google Fonts' : f.googleFonts === false ? 'not on Google Fonts: licensed or custom, find the closest free match' : 'availability unknown'
    L.push(`- **${f.family}**${f.name && f.name !== f.family ? ' (' + f.name + ')' : ''} weights ${f.weights.join(', ')}${f.italic ? ', italic' : ''}, ${f.chars} characters, ${where}.${f.files.length ? ' Files: ' + f.files.slice(0, 2).join(', ') : ''}`)
  }
  L.push('', '## Type scale (largest first)', '', '| Size | Weight | Line height | Tracking | Case | Font | Color | Example |', '|---|---|---|---|---|---|---|---|')
  for (const t of s.typeScale) L.push(`| ${t.size}px | ${t.weight} | ${t.lineHeight} | ${t.tracking} | ${t.transform === 'none' ? '' : t.transform}${t.style === 'italic' ? ' italic' : ''} | ${t.family} | ${t.color} | ${(t.sample ?? t.tag).replace(/\|/g, '/')} |`)
  L.push('', '## Colors', '', 'Backgrounds, by share of what you see (image = photos and video): ' + s.colors.backgrounds.map((c) => `${c.hex} (${c.share}%)`).join(', '))
  L.push('', 'Text, by amount: ' + s.colors.text.map((c) => `${c.hex} (${c.share}%)`).join(', '))
  if (s.colors.borders.length) L.push('', 'Borders: ' + s.colors.borders.map((b) => b.value).join(', '))
  L.push('', '## Buttons', '')
  for (const b of s.buttons) L.push(`- ${b.label === undefined ? 'Button' : `"${b.label}"`}: ${b.style}`)
  L.push('', `Radii: ${s.radii.map((r) => r.value).join(', ') || 'none'}. Shadows: ${s.shadows.map((r) => r.value).join(' ; ') || 'none'}.`)
  L.push('', '## Sections, top to bottom', '', '| # | Top | Height | Background | Columns | Image % | Heading |', '|---|---|---|---|---|---|---|')
  s.sections.forEach((x, i) => L.push(`| ${x.index ?? i + 1} | ${x.top} | ${x.height} | ${x.background} | ${x.columns} | ${x.imageShare} | ${x.heading ?? ''}${x.headingSize ? ' (' + x.headingSize + ')' : ''} |`))
  const tk = Object.entries(s.tokens)
  if (tk.length) L.push('', '## CSS variables', '', ...tk.slice(0, 40).map(([k, v]) => `- \`${k}: ${v}\``))
  return L.join('\n') + '\n'
}

function terminalText(value) {
  return String(value ?? '').replace(/[\u0000-\u001F\u007F-\u009F]/g, (ch) => {
    const code = ch.charCodeAt(0)
    if (code === 0x1b) return '^['
    if (code < 32) return '^' + String.fromCharCode(code + 64)
    return '\\u' + code.toString(16).padStart(4, '0')
  })
}

function say(text) {
  console.log(terminalText(text))
}

function isPrivateAddress(address) {
  const ip = String(address || '').toLowerCase()
  if (!ip) return true
  if (ip.startsWith('::ffff:')) return isPrivateAddress(ip.slice(7))
  if (isIP(ip) === 4) {
    const [a, b] = ip.split('.').map(Number)
    if (a === 0 || a === 10 || a === 127) return true
    if (a === 169 && b === 254) return true
    if (a === 172 && b >= 16 && b <= 31) return true
    if (a === 192 && b === 168) return true
    if (a === 100 && b >= 64 && b <= 127) return true
    if (a >= 224) return true
    return false
  }
  if (isIP(ip) === 6) {
    if (ip === '::' || ip === '::1') return true
    return /^(fc|fd|fe8|fe9|fea|feb)/i.test(ip)
  }
  return true
}

async function resolvePublicHost(host) {
  const name = String(host || '').toLowerCase().replace(/^\[|\]$/g, '')
  if (!name || name === 'localhost' || name.endsWith('.local') || name.endsWith('.internal') || name.endsWith('.localhost') || isIP(name)) {
    throw new Error('Disallowed host')
  }
  const records = await lookup(name, { all: true, verbatim: true })
  if (!records.length || records.some((rec) => isPrivateAddress(rec.address))) throw new Error('Private host')
  return records[0].address
}

function relayProxiedHttp(req, res, upstream) {
  const fail = (status) => {
    upstream.destroy()
    if (status && !res.headersSent) res.writeHead(status)
    if (!res.writableEnded) res.end()
  }
  upstream.on('error', () => fail(502))
  req.on('error', () => fail())
  req.on('aborted', () => upstream.destroy())
  res.on('error', () => upstream.destroy())
  res.on('close', () => {
    if (!res.writableEnded) upstream.destroy()
  })
  upstream.on('response', (up) => {
    up.on('error', () => {
      if (!res.writableEnded) res.end()
    })
    up.on('aborted', () => {
      if (!res.writableEnded) res.end()
    })
    try {
      res.writeHead(up.statusCode || 502, up.headers)
    } catch {
      fail(502)
      return
    }
    up.pipe(res)
  })
  req.pipe(upstream)
}

function destroySocket(socket) {
  if (socket && !socket.destroyed) socket.destroy()
}

function startPublicEgressProxy() {
  const open = new Set()
  let stopped = false
  const track = (socket) => {
    open.add(socket)
    socket.once('close', () => open.delete(socket))
    return socket
  }
  const server = http.createServer((req, res) => {
    const target = new URL(req.url)
    resolvePublicHost(target.hostname).then((address) => {
      const headers = { ...req.headers, host: target.host }
      delete headers['proxy-connection']
      const upstream = http.request({
        host: address,
        port: target.port || 80,
        method: req.method,
        path: target.pathname + target.search,
        headers,
      })
      relayProxiedHttp(req, res, upstream)
    }).catch(() => { if (!res.headersSent) res.writeHead(403); res.end() })
  })
  server.on('connect', (req, clientSocket, head) => {
    track(clientSocket)
    clientSocket.on('error', () => {})
    let upstream = null
    let finished = false
    const deadline = setTimeout(finish, 180000)
    function finish() {
      if (finished) return
      finished = true
      clearTimeout(deadline)
      destroySocket(upstream)
      destroySocket(clientSocket)
    }
    clientSocket.on('end', finish)
    clientSocket.on('close', finish)
    const [host, portText] = String(req.url || '').split(':')
    resolvePublicHost(host).then((address) => {
      if (stopped || finished || clientSocket.destroyed) return null
      return new Promise((resolve, reject) => {
        upstream = track(net.connect(Number(portText) || 443, address))
        if (stopped || finished) {
          destroySocket(upstream)
          reject(new Error('closed'))
          return
        }
        upstream.once('connect', () => resolve(upstream))
        upstream.once('error', reject)
      })
    }).then((socket) => {
      if (!socket || stopped || finished || clientSocket.destroyed) {
        destroySocket(socket)
        return
      }
      socket.on('error', finish)
      socket.on('end', finish)
      socket.on('close', finish)
      clientSocket.write('HTTP/1.1 200 Connection Established\r\n\r\n')
      if (head?.length) socket.write(head)
      socket.pipe(clientSocket)
      clientSocket.pipe(socket)
    }).catch(() => {
      destroySocket(upstream)
      if (!finished && !clientSocket.destroyed) clientSocket.end('HTTP/1.1 403 Forbidden\r\n\r\n')
      finish()
    })
  })
  return new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address()
      resolve({
        server: `http://127.0.0.1:${port}`,
        close: () => new Promise((done) => {
          stopped = true
          let settled = false
          const finish = () => {
            if (settled) return
            settled = true
            clearTimeout(timer)
            done()
          }
          for (const socket of open) destroySocket(socket)
          const timer = setTimeout(() => {
            server.closeAllConnections?.()
            finish()
          }, 500)
          server.close(() => finish())
        }),
      })
    })
  })
}

function compare(a, b) {
  const rgb = (h) => (h || '').match(/#(..)(..)(..)/)?.slice(1).map((x) => parseInt(x, 16))
  const dist = (x, y) => { const p = rgb(x), q = rgb(y); return p && q ? Math.round(Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])) : 999 }
  const gaps = []
  say('# Reference vs build\n')
  say('## Fonts')
  const fa = a.fonts.slice(0, 3).map((f) => f.family), fb = b.fonts.slice(0, 3).map((f) => f.family)
  say(`reference: ${fa.join(', ')}\nbuild:     ${fb.join(', ')}`)
  if (fa[0] !== fb[0]) gaps.push(`Main font differs: ${fa[0]} vs ${fb[0]}.`)
  say('\n## Type scale, rank by rank (size / weight / line height / tracking)')
  const n = Math.max(a.typeScale.length, b.typeScale.length)
  for (let i = 0; i < Math.min(n, 10); i++) {
    const x = a.typeScale[i], y = b.typeScale[i]
    const f = (t) => (t ? `${t.size}px ${t.weight} ${t.lineHeight} ${t.tracking} ${t.family}` : '-')
    say(`${String(i + 1).padStart(2)}. ${f(x).padEnd(48)} | ${f(y)}`)
  }
  const big = (s) => s.typeScale.filter((t) => t.chars > 8)[0]
  const ba = big(a), bb = big(b)
  if (ba && bb && Math.abs(ba.size - bb.size) / ba.size > 0.12) gaps.push(`Largest type is ${bb.size}px, reference ${ba.size}px.`)
  if (ba && bb && Math.abs(Number(ba.weight) - Number(bb.weight)) >= 200) gaps.push(`Display weight is ${bb.weight}, reference ${ba.weight}.`)
  say('\n## Colors (nearest build color, and distance; under 20 is a match)')
  for (const c of a.colors.backgrounds.filter((c) => c.hex !== 'image').slice(0, 5)) {
    const near = b.colors.backgrounds.map((d) => [d.hex, dist(c.hex, d.hex)]).sort((p, q) => p[1] - q[1])[0] || ['-', 999]
    say(`bg   ${c.hex} ${String(c.share).padStart(5)}%  -> ${near[0]} (${near[1]})`)
    if (c.share > 8 && near[1] > 20) gaps.push(`Reference background ${c.hex} (${c.share}% of area) has no match.`)
  }
  for (const c of a.colors.text.slice(0, 3)) {
    const near = b.colors.text.map((d) => [d.hex, dist(c.hex, d.hex)]).sort((p, q) => p[1] - q[1])[0] || ['-', 999]
    say(`text ${c.hex} ${String(c.share).padStart(5)}%  -> ${near[0]} (${near[1]})`)
    if (c.share > 15 && near[1] > 20) gaps.push(`Reference text color ${c.hex} has no match.`)
  }
  say(`\n## Layout\ncontent width: ${a.contentWidth} vs ${b.contentWidth}`)
  if (a.contentWidth && b.contentWidth && Math.abs(a.contentWidth - b.contentWidth) > 48) gaps.push(`Content width ${b.contentWidth}px, reference ${a.contentWidth}px.`)
  say(`radii: ${a.radii.map((r) => r.value).slice(0, 3).join(', ')} vs ${b.radii.map((r) => r.value).slice(0, 3).join(', ')}`)
  say(`page height: ${a.pageHeight} vs ${b.pageHeight}; sections: ${a.sections.length} vs ${b.sections.length}`)
  say('\n## Sections side by side (height / background / columns / image %)')
  for (let i = 0; i < Math.max(a.sections.length, b.sections.length); i++) {
    const x = a.sections[i], y = b.sections[i]
    const f = (s) => (s ? `${String(s.height).padStart(5)} ${s.background.padEnd(9)} ${s.columns}c ${String(s.imageShare).padStart(3)}%` : '-'.padEnd(26))
    say(`${String(i + 1).padStart(2)}. ${f(x)} | ${f(y)}  ${y?.heading?.slice(0, 40) || ''}`)
  }
  say('\n## Gaps to fix')
  say(gaps.length ? gaps.map((g) => '- ' + g).join('\n') : '- None found by the numbers. Now compare the screenshots by eye.')
}
