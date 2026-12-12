import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve, join } from 'node:path'
import { pathToFileURL } from 'node:url'

const metrics = ({ frame: [w, h], plot: [pw, ph] }) => ({
  frameRatio: w / h,
  plotRatio: pw / ph,
  plotHeightShare: ph / h,
})

export function ranges(refs) {
  if (!Array.isArray(refs) || refs.length < 2)
    throw Error('Need two comparable full dashboard crops')
  const seen = new Set()
  for (const r of refs) {
    const key = typeof r?.source === 'string' && r.source.trim().toLowerCase()
    if (!key || seen.has(key)) throw Error('Use distinct named sources')
    seen.add(key)
    for (const pair of [r.frame, r.plot]) {
      if (
        !Array.isArray(pair) ||
        pair.length !== 2 ||
        !pair.every((n) => Number.isFinite(n) && n > 0)
      )
        throw Error('Expected positive pixel dimensions')
    }
    if (r.plot.some((n, i) => n > r.frame[i]))
      throw Error('Plot must fit inside the frame')
  }
  const samples = refs.map(metrics)
  return Object.fromEntries(
    Object.keys(samples[0]).map((key) => {
      const values = samples.map((r) => r[key])
      return [key, [Math.min(...values) * 0.85, Math.max(...values) * 1.15]]
    }),
  )
}

export function colorIssues(roles) {
  if (!Array.isArray(roles)) throw Error('Expected colorRoles array')
  const seen = new Set()
  const issues = []
  for (const {role, expected, actual, source} of roles) {
    if (!role?.trim() || seen.has(role) || !source?.trim() || !/^#[0-9a-f]{6}$/i.test(expected))
      throw Error('Supply unique color roles, evidence and six-digit hex colors')
    seen.add(role)
    if (actual !== expected.toLowerCase())
      issues.push(role + ': expected ' + expected + ', found ' + (actual || 'no visible match'))
  }
  return issues
}

export function review(sample, limits) {
  const values = metrics(sample)
  const issues = [...sample.issues, ...colorIssues(sample.colors ?? [])]
  if (limits)
    for (const [key, [lo, hi]] of Object.entries(limits)) {
      if (!Number.isFinite(values[key]) || values[key] < lo || values[key] > hi)
        issues.push(key + ' outside measured range')
    }
  if (sample.visible < 0.75)
    issues.push('Less than 75% of the decisive region visible')
  if (sample.minLabel != null && sample.minLabel < 11)
    issues.push('Check labels smaller than 11 CSS pixels')
  return { ...sample, ...values, limits, issues }
}

function inspect({ frame, plot, focus, colorRoles = [] }) {
  function one(selector) {
    const nodes = document.querySelectorAll(selector)
    if (nodes.length !== 1) throw Error('Need one element for ' + selector)
    return nodes[0]
  }
  const outer = one(frame),
    graph = one(plot),
    detail = one(focus)
  const issues = []
  const box = (el) => el.getBoundingClientRect()
  const f = box(outer),
    p = box(graph),
    d = box(detail)
  for (const el of [outer, graph, detail]) {
    const b = box(el)
    if (
      !el.checkVisibility({
        opacityProperty: true,
        visibilityProperty: true,
      }) ||
      !b.width ||
      !b.height
    )
      throw Error('Hidden or empty dashboard selector')
    if (
      !outer.contains(el) ||
      b.left < f.left - 1 ||
      b.right > f.right + 1 ||
      b.top < f.top - 1 ||
      b.bottom > f.bottom + 1
    )
      issues.push('Element outside dashboard')
  }
  if (
    Math.min(p.bottom, d.bottom) <= Math.max(p.top, d.top) ||
    Math.min(p.right, d.right) <= Math.max(p.left, d.left)
  )
    issues.push('Focus misses plot')
  if (
    f.left < -1 ||
    f.right > innerWidth + 1 ||
    document.documentElement.scrollWidth > innerWidth + 1
  )
    issues.push('Horizontal overflow')
  // Check a visible mark in this dashboard, never a token elsewhere on the page.
  const colors = colorRoles.map(({role, selector, property, expected, source}) => {
    if (!['color','background-color','border-left-color','border-top-color','border-bottom-color','border-right-color','stroke','fill','outline-color'].includes(property))
      throw Error('Unsupported computed color property for ' + role)
    const matches = [...outer.querySelectorAll(selector)].filter(el=>{
      const b = box(el)
      return el.checkVisibility({opacityProperty:true,visibilityProperty:true}) &&
        (b.width || b.height) && b.right >= f.left && b.left <= f.right &&
        b.bottom >= f.top && b.top <= f.bottom
    })
    if (matches.length !== 1) return {role, expected, source, actual:null}
    const value = getComputedStyle(matches[0]).getPropertyValue(property)
    const rgb = /^rgb\((\d+), (\d+), (\d+)\)$/.exec(value)
    const actual = rgb ? '#' + rgb.slice(1).map(n=>Number(n).toString(16).padStart(2,'0')).join('') : value
    return {role, expected, source, actual}
  })
  const labels = []
  for (const el of [outer, ...outer.querySelectorAll('*')]) {
    if (
      !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })
    )
      continue
    if (
      (el.clientWidth && el.scrollWidth > el.clientWidth + 2 &&
        getComputedStyle(el).overflowX !== 'visible') ||
      (el.clientHeight && el.scrollHeight > el.clientHeight + 2 &&
        getComputedStyle(el).overflowY !== 'visible')
    ) {
      if (!issues.includes('Clipped or scrolling content'))
        issues.push('Clipped or scrolling content')
    }
    if (
      ![...el.childNodes].some(
        (n) => n.nodeType === 3 && n.textContent.trim(),
      ) ||
      !box(el).height
    )
      continue
    const m = el.getScreenCTM?.()
    labels.push(
      parseFloat(getComputedStyle(el).fontSize) *
        (m ? Math.hypot(m.c, m.d) : 1),
    )
  }
  const inside = (a, b, max) => Math.max(0, Math.min(b, max) - Math.max(a, 0))
  return {
    width: innerWidth,
    colors,
    frame: [f.width, f.height],
    plot: [p.width, p.height],
    visible:
      (inside(d.left, d.right, innerWidth) *
        inside(d.top, d.bottom, innerHeight)) /
      (d.width * d.height),
    minLabel: labels.length ? Math.min(...labels) : null,
    issues,
  }
}

async function main([file, config, out]) {
  if (!file || !config || !out)
    throw Error(
      'Usage: node check-dashboard.mjs page.html measurements.json output-dir',
    )
  const settings = JSON.parse(readFileSync(config, 'utf8'))
  for (const key of ['frame', 'plot', 'focus'])
    if (typeof settings[key] !== 'string' || !settings[key].trim())
      throw Error('Missing selector ' + key)
  const desktop = ranges(settings.references)
  const phone = settings.phoneReferences
    ? ranges(settings.phoneReferences)
    : null
  const require = createRequire(resolve('package.json'))
  const { chromium } = require('playwright')
  const browser = await chromium.launch()
  const results = []
  try {
    mkdirSync(out, { recursive: true })
    for (const width of [1440, 390, 320]) {
      const page = await browser.newPage({
        javaScriptEnabled: false,
        viewport: { width, height: width === 1440 ? 900 : 844 },
        reducedMotion: 'reduce',
      })
      await page.route('**/*', (route) => route.abort())
      await page.setContent(readFileSync(file, 'utf8'))
      const result = review(
        await page.evaluate(inspect, settings),
        width === 1440 ? desktop : phone,
      )
      results.push(result)
      await page.screenshot({ path: join(out, width + '.png') })
      await page
        .locator(settings.frame)
        .screenshot({ path: join(out, width + '-frame.png'), timeout: 5000 })
      await page.close()
    }
  } finally {
    await browser.close()
  }
  const report = {
    manualReviewRequired: true,
    colorRolesChecked: settings.colorRoles?.length ?? 0,
    measurements: settings,
    phoneRatiosMeasured: Boolean(phone),
    results,
  }
  writeFileSync(join(out, 'dashboard.json'), JSON.stringify(report, null, 2))
  for (const row of results)
    console.log(
      row.width,
      row.frameRatio.toFixed(2),
      row.plotRatio.toFixed(2),
      row.issues.join(', ') || 'Geometry within tested limits',
    )
  if (!phone)
    console.log(
      'No phone ratio references. Inspect mobile proportions manually.',
    )
  console.log(settings.colorRoles?.length ? 'Only listed dashboard color roles tested.' : 'No color roles supplied. Brand colors unverified.')
  console.log('Visual review still required.')
  if (results.some((r) => r.issues.length)) process.exitCode = 1
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await main(process.argv.slice(2))
