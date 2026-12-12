import { chromium } from 'playwright'
import { preview } from 'vite'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'

const app = process.env.GAME_URL ? null : await preview({ preview: { port: 0, host: '127.0.0.1' } })
const url = process.env.GAME_URL ?? app.resolvedUrls.local[0]
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
await mkdir('test-results', { recursive: true })
try {
  for (const [width, height, dpr] of [
    [3840, 2160, 1],
    [390, 844, 3],
  ]) {
    const phone = dpr > 1
    const page = await browser.newPage({
      viewport: { width, height },
      deviceScaleFactor: dpr,
      isMobile: phone,
      hasTouch: phone,
    })
    page.setDefaultTimeout(120000)
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text())
    })
    page.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.url())
    })
    const size = () =>
      page.evaluate(() => {
        const canvas = document.querySelector('canvas'),
          gl = canvas.getContext('webgl2')
        return [canvas.width, canvas.height, gl.drawingBufferWidth, gl.drawingBufferHeight]
      })
    await page.goto(url)
    await page.locator('main[data-state=ready]').waitFor()
    const buffer = await size()
    assert.deepEqual(buffer.slice(0, 2), buffer.slice(2))
    if (phone) assert.ok(buffer[0] > width && buffer[0] * buffer[1] <= 2600000)
    else assert.deepEqual(buffer, [3840, 2160, 3840, 2160])
    const range = await page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => {
            const img = document.createElement('canvas')
            img.width = 64
            img.height = 36
            const ctx = img.getContext('2d')
            ctx.drawImage(document.querySelector('canvas'), 0, 0, 64, 36)
            const values = ctx.getImageData(0, 0, 64, 36).data.filter((_, i) => i % 4 !== 3)
            resolve(Math.max(...values) - Math.min(...values))
          }),
        ),
    )
    assert.ok(range > 35, 'empty framebuffer')
    await page.screenshot({ path: `test-results/${width}-dpr${dpr}.png`, timeout: 120000 })
    if (!phone) {
      await page.setViewportSize({ width: 1280, height: 720 })
      await page.locator('.quality').evaluate((button) => button.click())
      assert.deepEqual(await size(), [3840, 2160, 3840, 2160])
      await page.locator('.quality').evaluate((button) => button.click())
      assert.deepEqual(await size(), [1280, 720, 1280, 720])
    } else {
      for (const level of [2, 3, 1]) {
        await page.getByTitle('下一关').tap()
        assert.match(await page.locator('.level strong').textContent(), new RegExp(`^${level} / 3`))
      }
    }
    assert.deepEqual(errors, [])
    console.log({ width, height, dpr, buffer, range })
    await page.close()
  }
} finally {
  await browser.close()
  app?.httpServer.close()
}
