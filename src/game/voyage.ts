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
export const routes = [
  { name: '风暴岬', harbor, tide: 1, reefs, buoys },
  {
    name: '碎浪海峡',
    harbor: 325,
    tide: 1.35,
    reefs: [
      [6, 22, 3.6],
      [-6, 33, 3],
      [-1, 57, 3.8],
      [11, 64, 4],
      [-10, 83, 3],
      [4, 103, 4],
      [-4, 112, 3],
      [-10, 145, 4.7],
      [1, 147, 3],
      [8, 169, 3],
      [-3, 183, 3.5],
      [3, 207, 4],
      [10, 232, 4],
      [-6, 242, 4.6],
      [1, 269, 3.5],
      [-9, 282, 3],
      [8, 299, 3.4],
      [-4, 305, 3],
    ],
    buoys: [
      [-1, 25],
      [5, 73],
      [-2, 119],
      [6, 156],
      [-5, 212],
      [3, 247],
      [-3, 290],
    ],
  },
  {
    name: '长夜暗流',
    harbor: 386,
    tide: 1.65,
    reefs: [
      [-3, 24, 4],
      [9, 46, 3.5],
      [1, 60, 4],
      [-10, 63, 3.8],
      [-3, 88, 4],
      [6, 107, 4.2],
      [0, 131, 4],
      [-12, 131, 3.4],
      [-5, 162, 4],
      [7, 168, 4],
      [2, 190, 4],
      [-6, 216, 4],
      [6, 227, 4],
      [1, 254, 4.2],
      [-10, 257, 4],
      [-5, 277, 3.5],
      [5, 299, 3],
      [9, 311, 4],
      [-2, 325, 4.7],
      [-8, 344, 4],
      [3, 366, 4],
    ],
    buoys: [
      [4, 30],
      [-5, 66],
      [0, 105],
      [6, 145],
      [-4, 193],
      [1, 232],
      [-2, 287],
      [5, 329],
      [-3, 361],
    ],
  },
] as const
export class Voyage {
  route: (typeof routes)[number]
  constructor(level = 0) {
    this.route = routes[level]
  }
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
  last = -1
  chain = 0
  longest = 0
  get beat() {
    return this.last < 0 ? 0 : this.time - this.last
  }
  get inTime() {
    return this.beat >= 0.68 && this.beat <= 0.93
  }
  get storm() {
    return Math.max(0, Math.sin(this.z * 0.052 - 1.7)) * this.route.tide
  }
  taken = new Set<number>()
  get moored() {
    return this.z >= this.route.harbor && Math.abs(this.x) < 5.5
  }
  get over() {
    return this.moored || this.hp === 0
  }
  stroke(dir: number, manual = true) {
    if (this.wait > 0 || this.over) return false
    this.wait = 0.56
    this.chain = manual && this.inTime ? this.chain + 1 : 0
    this.longest = Math.max(this.longest, this.chain)
    this.last = this.time
    this.push = 1
    this.side = dir || -this.side || 1
    this.speed = Math.min(this.chain ? 12 : 9, this.speed + (this.chain ? 5 : 3.1))
    this.vx = this.vx * 0.57 + dir * 5.6
    return true
  }
  step(dt: number) {
    if (this.over) return
    this.time += dt
    this.wait = Math.max(0, this.wait - dt)
    this.push = Math.max(0, this.push - dt * 1.9)
    this.splash = Math.max(0, this.splash - dt)
    if (this.beat > 0.93) this.chain = 0
    const tide =
      (Math.sin(this.time * 1.19) * 1.05 + Math.sin(this.z * 0.082) * 0.88) * this.route.tide +
      this.storm * Math.sin(this.z * 0.042)
    this.speed *= Math.exp(-dt * 0.52)
    this.vx *= Math.exp(-dt * 1.64)
    this.x = limit((this.x + dt * (this.vx + tide)) / 16) * 16
    this.z = Math.min(this.route.harbor, this.z + this.speed * dt)
    if (this.splash === 0) {
      for (const [x, z, r] of this.route.reefs) {
        if (Math.hypot(x - this.x, z - this.z) < r + 0.35) {
          this.hp--
          this.chain = 0
          this.splash = 1.7
          this.speed *= 0.45
          this.vx = (x > this.x ? -1 : 1) * 9.7
          break
        }
      }
    }
    this.route.buoys.forEach(([x, z], i) => {
      if (!this.taken.has(i) && Math.hypot(x - this.x, z - this.z) < 2.8) {
        this.taken.add(i)
        this.hp = Math.min(4, this.hp + 1)
      }
    })
  }
}
