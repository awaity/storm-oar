import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Voyage, reefs, buoys, harbor, routes } from '../src/game/voyage.ts'
test('timed strokes reward the player, holding does not build a combo', () => {
  const v = new Voyage()
  v.stroke(0)
  for (let i = 0; i < 48; i++) v.step(1 / 60)
  assert.ok(v.inTime)
  v.stroke(1)
  assert.equal(v.chain, 1)
  for (let i = 0; i < 48; i++) v.step(1 / 60)
  v.stroke(0, false)
  assert.equal(v.chain, 0)
  assert.equal(v.longest, 1)
})
for (const [level, route] of routes.entries())
  test(`can reach ${route.name}`, () => {
    const v = new Voyage(level)
    for (let i = 0; i < 6500 && !v.over; i++) {
      const next = route.reefs.find(([, z]) => z > v.z - 1)
      const target =
        next && next[1] - v.z < 14 && Math.abs(next[0]) < 6 ? -Math.sign(next[0] || 1) * 4.5 : 0
      v.stroke(Math.abs(target - v.x) < 1 ? 0 : Math.sign(target - v.x), false)
      v.step(1 / 60)
    }
    assert.equal(v.z, route.harbor)
    assert.ok(v.moored)
  })
test('row through the course and dock', () => {
  const v = new Voyage()
  for (let i = 0; i < 6000 && !v.over; i++) {
    const next = reefs.find(([, z]) => z > v.z - 1)
    const target = next && next[1] - v.z < 12 && Math.abs(next[0]) < 6 ? -Math.sign(next[0]) * 4 : 0
    v.stroke(Math.abs(target - v.x) < 1 ? 0 : Math.sign(target - v.x))
    v.step(1 / 60)
  }
  assert.ok(v.moored)
})
test('reef cooldown, recovery and harbor limits', () => {
  const v = new Voyage()
  ;[v.x, v.z] = reefs[0]
  v.step(0.016)
  v.step(0.016)
  assert.equal(v.hp, 3)
  ;[v.x, v.z] = buoys[0]
  v.step(0.016)
  assert.equal(v.hp, 4)
  v.hp = 2
  v.step(0.016)
  assert.equal(v.hp, 2)
  v.z = harbor
  v.x = 10
  assert.equal(v.moored, false)
  v.x = 1
  assert.equal(v.moored, true)
})
