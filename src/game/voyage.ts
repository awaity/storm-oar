export const harbor = 272
export const reefs = [
  [-9, 20, 3],
  [6, 29, 2.3],
  [-4, 48, 2.8],
  [11, 55, 3.1],
  [-12, 76, 4],
  [2, 89, 2.9],
  [-7, 110, 3.8],
  [9, 127, 3],
  [-1, 150, 3.2],
  [12, 164, 3.1],
  [-9, 170, 2.7],
  [4, 189, 3.3],
  [-6, 211, 3.2],
  [10, 227, 3.5],
  [-12, 241, 3.9],
  [6, 251, 2.8],
] as const
export const buoys = [
  [1, 38],
  [-4, 72],
  [2, 120],
  [-5, 160],
  [1, 215],
  [-2, 248],
] as const
export const limit = (n: number) => Math.min(1, Math.max(-1, n))
export class Voyage {
  x = 0
  z = 0
  vx = 0
  speed = 0
  time = 0
  hp = 4
  wait = 0
  splash = 0
  side = 0
  push = 0
  taken = new Set<number>()
  get moored() {
    return this.z >= harbor && Math.abs(this.x) < 5.5
  }
  get over() {
    return this.moored || this.hp === 0
  }
  stroke(dir: number) {
    if (this.wait > 0 || this.over) return false
    this.wait = 0.56
    this.push = 1
    this.side = dir || -this.side || 1
    this.speed = Math.min(9, this.speed + 3.1)
    this.vx = this.vx * 0.57 + dir * 5.6
    return true
  }
  step(dt: number) {
    if (this.over) return
    this.time += dt
    this.wait = Math.max(0, this.wait - dt)
    this.push = Math.max(0, this.push - dt * 1.9)
    this.splash = Math.max(0, this.splash - dt)
    const tide = Math.sin(this.time * 1.19) * 1.05 + Math.sin(this.z * 0.082) * 0.88
    this.speed *= Math.exp(-dt * 0.52)
    this.vx *= Math.exp(-dt * 1.64)
    this.x = limit((this.x + dt * (this.vx + tide)) / 16) * 16
    this.z = Math.min(harbor, this.z + this.speed * dt)
    if (this.splash === 0) {
      for (const [x, z, r] of reefs) {
        if (Math.hypot(x - this.x, z - this.z) < r + 0.35) {
          this.hp--
          this.splash = 1.7
          this.speed *= 0.45
          this.vx = (x > this.x ? -1 : 1) * 9.7
          break
        }
      }
    }
    buoys.forEach(([x, z], i) => {
      if (!this.taken.has(i) && Math.hypot(x - this.x, z - this.z) < 2.8) {
        this.taken.add(i)
        this.hp = Math.min(4, this.hp + 1)
      }
    })
  }
}
