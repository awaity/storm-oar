import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { preview } from 'vite'

const app = process.env.GAME_URL ? null : await preview({ preview: { port: 0, host: '127.0.0.1' } })
const url = process.env.GAME_URL ?? app.resolvedUrls.local[0]
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
await mkdir('test-results', { recursive: true })
try {
  for (const [width, height, phone] of [
    [1152, 720, false],
    [390, 844, true],
    [844, 390, true],
  ]) {
    const page = await browser.newPage({ viewport: { width, height }, isMobile: phone, hasTouch: phone })
    page.setDefaultTimeout(120000)
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (c) => {
      if (c.type() === 'error') errors.push(c.text())
    })
    page.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.url())
    })
    const shot = (state) => page.screenshot({ path: `test-results/${width}-${state}.png` })
    const sample = () =>
      page.evaluate(
        () =>
          new Promise((resolve) =>
            requestAnimationFrame(() => {
              const layer = document.createElement('canvas')
              layer.width = 64
              layer.height = 40
              const ctx = layer.getContext('2d')
              ctx.drawImage(document.querySelector('canvas'), 0, 0, 64, 40)
              const data = ctx.getImageData(0, 0, 64, 40).data
              resolve([...data.filter((_, i) => i % 4 !== 3)])
            }),
          ),
      )
    const state = (phase) => page.locator(`main[data-state=${phase}]`).waitFor()
    try {
      await page.goto(url)
      await state('ready')
      await shot('ready')
      const before = await sample()
      assert.ok(Math.max(...before) - Math.min(...before) > 35, 'blank canvas')
      assert.ok(
        await page.evaluate(() =>
          [...document.images].every((img) => img.complete && img.naturalWidth > 0),
        ),
      )
      const start = page.locator('button.primary').first()
      if (phone) await start.tap()
      else await start.click()
      await state('playing')
      await exercise(page, phone)
      await shot('playing')
      const after = await sample()
      const change = after.filter((x, i) => Math.abs(x - before[i]) > 4).length
      assert.ok(change > 100, `only ${change} changed channels`)
      await page.getByTitle('暂停', { exact: true }).click()
      await state('paused')
      await page.locator('.dialog .primary').click()
      await state('playing')
      await page.keyboard.press('KeyP')
      await state('paused')
      await page.locator('.dialog button').last().click()
      await state('playing')
      assert.deepEqual(errors, [])
      console.log(
        width,
        height,
        'canvas range',
        Math.min(...before),
        Math.max(...before),
        'changed',
        change,
        'pass',
      )
    } catch (error) {
      console.error(errors)
      await shot('failed')
      throw error
    } finally {
      await page.close()
    }
  }
} finally {
  await browser.close()
  app?.httpServer.close()
}

async function exercise(page, phone) {
  if (phone) {
    await page.getByTitle('左划').tap()
  } else {
    await page.keyboard.down('Space')
  }
  await page.waitForFunction(() => parseFloat(document.querySelector('output')?.textContent) < 272)
  await page.keyboard.up('Space')
  if (phone) await page.getByTitle('右划').tap()
}
