import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Voyage, reefs, buoys, harbor } from '../src/game/voyage.ts'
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
