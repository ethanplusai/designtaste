import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  colorIssues,
  ranges,
  review,
} from '../skills/design-taste/scripts/check-dashboard.mjs'

const refs = [
  { source: 'Plausible', frame: [544, 425], plot: [477, 150] },
  { source: 'Fathom', frame: [440, 500], plot: [392, 102] },
]
const sample = {
  frame: [740, 600],
  plot: [620, 190],
  issues: [],
  visible: 1,
  minLabel: 12,
}
test('require two distinct measured frame and plot pairs', () => {
  for (const bad of [
    [],
    [refs[0]],
    [refs[0], refs[0]],
    [refs[0], { ...refs[1], plot: [450, 10] }],
    [refs[0], { ...refs[1], frame: [0, 100] }],
  ])
    assert.throws(() => ranges(bad))
})
test('reject a fully visible dashboard banner even with a readable plot', () => {
  const limits = ranges(refs)
  assert.deepEqual(review(sample, limits).issues, [])
  assert.ok(
    review({ ...sample, frame: [1080, 313] }, limits).issues.includes(
      'frameRatio outside measured range',
    ),
  )
  assert.ok(
    review({ ...sample, plot: [620, 70] }, limits).issues.includes(
      'plotRatio outside measured range',
    ),
  )
  assert.ok(
    review({ ...sample, plot: [210, 70] }, limits).issues.includes(
      'plotHeightShare outside measured range',
    ),
  )
})
test('phone checks retain visibility and clipping evidence without imposing desktop ratios', () => {
  assert.deepEqual(review({ ...sample, frame: [330, 700] }, null).issues, [])
  assert.equal(
    review(
      { ...sample, visible: 0.5, minLabel: 9, issues: ['Horizontal overflow'] },
      null,
    ).issues.length,
    3,
  )
})

test('responsive ratios use independently measured phone references', () => {
  const phone = { ...sample, frame: [350, 620], plot: [300, 190] }
  const phoneLimits = ranges([
    { source: 'A', frame: [350, 650], plot: [300, 180] },
    { source: 'B', frame: [320, 550], plot: [290, 200] },
  ])
  assert.deepEqual(review(phone, phoneLimits).issues, [])
  assert.ok(review(phone, ranges(refs)).issues.length)
  assert.equal(review({ ...phone, minLabel: 11, visible: 0.75 }, phoneLimits).issues.length, 0)
})

test('flag a valid text token applied to a chart line or legend', () => {
  const line = { role: 'Reported line', expected: '#94a3b8', actual: '#697d80', source: 'Canvas' }
  const key = { role: 'Reported key', expected: '#a4bdc0', actual: '#697d80', source: 'Legend' }
  assert.equal(review({...sample, colors: [line,key]}, ranges(refs)).issues.length, 2)
  assert.deepEqual(colorIssues([line,key].map(r=>({...r,actual:r.expected}))), [])
  assert.equal(colorIssues([{...line,actual:null}]).length,1)
  assert.throws(()=>colorIssues([line,line]))
  assert.throws(()=>colorIssues([{...key,source:''}]))
})
