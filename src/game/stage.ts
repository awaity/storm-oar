import { onMounted, onUnmounted, ref, watch } from 'vue'
import { WebGLRenderer, TextureLoader, SRGBColorSpace } from 'three'
import { Sound } from './sound'

export type Phase = 'loading' | 'ready' | 'playing' | 'paused' | 'won' | 'lost' | 'error'
export type Engine = {
  reset(level: number): void
  frame(dt: number, playing: boolean): void
  resize(aspect: number): void
  key?(code: string): void
  dispose?(): void
}
export type Host = {
  renderer: WebGLRenderer
  sound: Sound
  held: Set<string>
  end: (won: boolean, seconds: number) => void
  reduced: boolean
}
export async function texture(name: string) {
  const map = await new TextureLoader().loadAsync(`./${name}.webp`)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 4
  return map
}
export const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n))
export function read(key: string) {
  try {
    return Number(localStorage.getItem(key)) || 0
  } catch {
    return 0
  }
}
function save(key: string, n: number) {
  try {
    localStorage.setItem(key, String(n))
  } catch {
    /* private storage unavailable */
  }
}
export function useStage(
  name: string,
  levels: number,
  create: (host: Host) => Promise<Engine>,
  release: () => void,
) {
  const canvas = ref<HTMLCanvasElement>()
  const phase = ref<Phase>('loading')
  const muted = ref(!!read(`${name}.mute`))
  const level = ref(0)
  const recordKey = () => `${name}.v2.best.${level.value}`
  const best = ref(read(recordKey()))
  const quality = ref(clamp(Math.floor(read(`${name}.quality`)), 0, 2))
  const resolution = ref('')
  const touch = ref(matchMedia('(any-pointer:coarse)').matches || navigator.maxTouchPoints > 0)
  const full = ref(false)
  const canExpand = !!document.fullscreenEnabled
  const sound = new Sound()
  const held = new Set<string>()
  let engine: Engine | undefined,
    renderer: WebGLRenderer | undefined,
    handle = 0
  const controller = new AbortController()
  const { signal } = controller
  const reduced = matchMedia('(prefers-reduced-motion:reduce)').matches

  function start() {
    if (!engine) return
    sound.unlock()
    if (phase.value !== 'paused') engine.reset(level.value)
    phase.value = 'playing'
  }
  function pause() {
    if (phase.value === 'playing') phase.value = 'paused'
  }
  function again() {
    phase.value = 'ready'
    start()
  }
  function choose(index: number) {
    if (!engine || phase.value === 'playing') return
    level.value = (index + levels) % levels
    best.value = read(recordKey())
    engine.reset(level.value)
    phase.value = 'ready'
  }
  function end(won: boolean, seconds: number) {
    if (won && (!best.value || best.value > seconds)) {
      best.value = seconds
      save(recordKey(), seconds)
    }
    phase.value = won ? 'won' : 'lost'
  }
  function volume() {
    muted.value = !muted.value
    save(`${name}.mute`, Number(muted.value))
  }
  async function expand() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      /* some embedded browsers disallow fullscreen */
    }
  }
  watch(
    [phase, muted],
    () => {
      sound.enable(!muted.value && phase.value === 'playing')
      if (phase.value !== 'playing') {
        held.clear()
        release()
      }
    },
    { flush: 'sync' },
  )
  const key = (code: string) => {
    if (phase.value !== 'playing') return
    held.add(code)
    engine?.key?.(code)
  }
  const press = (e: PointerEvent, code: string) => {
    e.preventDefault()
    const el = e.currentTarget as HTMLElement
    el.setPointerCapture(e.pointerId)
    key(code)
    el.addEventListener('lostpointercapture', () => held.delete(code), { once: true })
  }
  let scale = 1,
    elapsed = 0,
    frames = 0
  function resize() {
    if (!renderer) return
    const w = Math.max(1, innerWidth),
      h = Math.max(1, innerHeight)
    const gl = renderer.getContext()
    const limit = Math.min(
      gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),
      renderer.capabilities.maxTextureSize,
    )
    const uhd = Math.min(3840 / Math.max(w, h), 2160 / Math.min(w, h), limit / Math.max(w, h))
    const native = Math.min(
      uhd,
      devicePixelRatio,
      Math.sqrt((touch.value ? 2600000 : 8294400) / (w * h)),
    )
    const ratio =
      quality.value === 1
        ? uhd
        : quality.value === 2
          ? Math.min(native, Math.sqrt(1200000 / (w * h)))
          : native * scale
    renderer.setDrawingBufferSize(w, h, ratio)
    resolution.value = `${gl.drawingBufferWidth} × ${gl.drawingBufferHeight}`
    engine?.resize(w / h)
  }
  function cycleQuality() {
    quality.value = (quality.value + 1) % 3
    save(`${name}.quality`, quality.value)
    scale = 1
    frames = elapsed = 0
    resize()
  }
  onMounted(async () => {
    try {
      renderer = new WebGLRenderer({
        canvas: canvas.value,
        antialias: true,
        powerPreference: 'high-performance',
      })
      resize()
      engine = await create({ renderer, sound, held, end, reduced })
      if (signal.aborted) return
      engine.reset(level.value)
      resize()
      phase.value = 'ready'
      let last = performance.now()
      function loop(now: number) {
        const delta = Math.max(0, (now - last) / 1000)
        const dt = Math.min(0.08, delta)
        last = now
        const running = phase.value === 'playing'
        if (running && !quality.value && delta > 0 && delta < 0.25) {
          elapsed += delta
          if (++frames >= 90) {
            const next = clamp(scale + (elapsed > 3 ? -0.1 : elapsed < 1.72 ? 0.05 : 0), 0.65, 1)
            if (next !== scale) {
              scale = next
              resize()
            }
            elapsed = frames = 0
          }
        }
        if (running || phase.value === 'ready') engine!.frame(dt, running)
        handle = requestAnimationFrame(loop)
      }
      loop(last)
    } catch (error) {
      phase.value = 'error'
      console.error(error)
    }
    window.addEventListener('resize', resize, { signal })
    window.addEventListener('blur', pause, { signal })
    document.addEventListener(
      'visibilitychange',
      () => {
        if (document.hidden) pause()
      },
      { signal },
    )
    document.addEventListener(
      'fullscreenchange',
      () => {
        full.value = !!document.fullscreenElement
      },
      { signal },
    )
    window.addEventListener(
      'keydown',
      (e) => {
        if (e.ctrlKey || e.altKey || e.metaKey || e.repeat) return
        if (
          (e.key === 'Enter' || e.code === 'Space') &&
          e.target instanceof HTMLButtonElement &&
          e.target.matches(':focus-visible')
        )
          return
        if (['Space', 'ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(e.code))
          e.preventDefault()
        if (e.code === 'Escape' || e.code === 'KeyP') phase.value === 'paused' ? start() : pause()
        else if (e.code === 'KeyM') volume()
        else if (phase.value === 'ready' && ['ArrowLeft', 'ArrowRight'].includes(e.code))
          choose(level.value + (e.code === 'ArrowLeft' ? -1 : 1))
        else if (phase.value !== 'playing' && ['Enter', 'Space'].includes(e.code)) start()
        else key(e.code)
      },
      { signal },
    )
    window.addEventListener('keyup', (e) => held.delete(e.code), { signal })
  })
  onUnmounted(() => {
    controller.abort()
    cancelAnimationFrame(handle)
    engine?.dispose?.()
    renderer?.dispose()
    void sound.context?.close()
  })
  return {
    level,
    choose,
    quality,
    resolution,
    cycleQuality,
    canvas,
    phase,
    muted,
    best,
    touch,
    full,
    canExpand,
    volume,
    expand,
    start,
    pause,
    again,
    held,
    key,
    press,
  }
}
