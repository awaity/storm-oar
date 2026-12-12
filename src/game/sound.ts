export class Sound {
  context?: AudioContext
  master?: GainNode
  filter?: BiquadFilterNode
  wind?: GainNode
  noise?: AudioBuffer

  unlock() {
    if (!window.AudioContext) return
    if (!this.context) {
      const ctx = (this.context = new AudioContext())
      this.master = ctx.createGain()
      this.master.gain.value = 0
      this.master.connect(ctx.destination)
      this.filter = ctx.createBiquadFilter()
      this.filter.type = 'lowpass'
      this.wind = ctx.createGain()
      this.wind.gain.value = 0
      const noise = (this.noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate))
      const data = noise.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
      const source = ctx.createBufferSource()
      source.buffer = noise
      source.loop = true
      source.connect(this.filter).connect(this.wind).connect(this.master)
      source.start()
    }
    void this.context.resume()
  }
  enable(on: boolean) {
    this.master?.gain.setTargetAtTime(on ? 0.55 : 0, this.context!.currentTime, 0.04)
  }
  air(hz: number, volume: number) {
    if (!this.context) return
    const now = this.context.currentTime
    this.filter!.frequency.setTargetAtTime(hz, now, 0.2)
    this.wind!.gain.setTargetAtTime(volume, now, 0.2)
  }
  play(start: number, end: number, duration: number, volume = 0.25, noise = false) {
    const ctx = this.context
    if (!ctx) return
    const now = ctx.currentTime
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0, now)
    gain.gain.linearRampToValueAtTime(volume, now + 0.012)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)
    gain.connect(this.master!)
    const source = noise ? ctx.createBufferSource() : ctx.createOscillator()
    const filter = ctx.createBiquadFilter()
    if ('buffer' in source) {
      source.buffer = this.noise!
      source.connect(filter).connect(gain)
    } else source.connect(gain)
    const pitch = 'frequency' in source ? source.frequency : filter.frequency
    pitch.setValueAtTime(start, now)
    pitch.exponentialRampToValueAtTime(end, now + duration)
    source.start()
    source.stop(now + duration)
  }
}
