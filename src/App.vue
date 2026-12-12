<script setup lang="ts">
import { reactive } from 'vue'
import {
  Anchor,
  ChevronLeft,
  ChevronRight,
  ChevronsUp,
  Compass,
  Play,
  RotateCcw,
  Ship,
} from '@lucide/vue'
import Tools from './Tools.vue'
import Level from './Level.vue'
import { routes } from './game/voyage'
import { useStage } from './game/stage'
import { instruments, ocean } from './game/ocean'
const hud = reactive(instruments())
const {
  level,
  choose,
  quality,
  resolution,
  cycleQuality,
  canvas,
  phase,
  start,
  again,
  pause,
  expand,
  volume,
  muted,
  canExpand,
  full,
  best,
  press,
  touch,
} = useStage(
  'storm',
  routes.length,
  (host) => ocean(host, hud),
  () => {},
)
function paddle(event: PointerEvent) {
  const direction = event.clientX / canvas.value!.clientWidth
  press(event, direction < 0.35 ? 'KeyA' : direction > 0.65 ? 'KeyD' : 'Space')
}
</script>
<template>
  <main :data-state="phase">
    <canvas ref="canvas" aria-label="风暴归航" @pointerdown="paddle" />
    <div
      class="boat"
      :style="{
        transform: `translate(${hud.yaw * 1.5}%,${hud.bob * 6}%) rotate(${hud.roll * -0.84}rad)`,
      }"
    >
      <img class="bow" src="/bow.webp" alt="" />
    </div>
    <img
      src="/oar.webp"
      alt=""
      class="oar"
      :style="{
        transform: `translateY(${106 - hud.paddle * 97}%) rotate(${hud.paddle * hud.side * 6}deg)`,
        scale: `${hud.side < 0 ? -1 : 1} 1`,
      }"
    />
    <Tools
      :playing="phase === 'playing'"
      v-bind="{ muted, canExpand, full, quality, resolution }"
      @quality="cycleQuality"
      @pause="pause"
      @volume="volume"
      @expand="expand"
    />
    <section v-if="phase === 'ready'">
      <h1>风暴归航</h1>
      <Level :level="level" :name="routes[level].name" :best="best" @choose="choose"
        >{{ routes[level].harbor }} m · {{ routes[level].buoys.length }} 浮标</Level
      >
      <button class="primary" @click="start"><Anchor />启航</button>
    </section>
    <template v-else-if="phase === 'playing'">
      <aside>
        <output><Compass />{{ hud.distance }} m</output>
        <div class="health"><Ship /><i v-for="n in 4" :key="n" :class="{ good: n <= hud.hp }" /></div>
        <span>{{ hud.lanterns }} / {{ routes[level].buoys.length }} 浮标</span>
      </aside>
      <div class="rhythm" :class="{ on: hud.inTime }">
        <meter min="0" max="1" :value="hud.beat" />{{
          hud.chain ? `合拍 ×${hud.chain}` : hud.squall ? '强横流' : `${hud.speed} m/s`
        }}
      </div>
      <div v-if="hud.heading && hud.distance < 25" class="guide">
        <ChevronLeft v-if="hud.heading < 0" />港口<ChevronRight v-if="hud.heading > 0" />
      </div>
      <div v-if="hud.damage" class="damage layer" />
      <template v-if="touch">
        <button title="左划" class="pad left" @pointerdown="press($event, 'KeyA')">
          <ChevronLeft />
        </button>
        <button title="右划" class="pad right" @pointerdown="press($event, 'KeyD')">
          <ChevronRight />
        </button>
        <button title="前进" class="pad forward" @pointerdown="press($event, 'Space')">
          <ChevronsUp />
        </button>
      </template>
    </template>
    <div v-else class="dialog">
      <h1>
        {{
          {
            loading: '潮水渐起',
            paused: '已暂停',
            won: '平安归港',
            lost: '船体破损',
            error: '无法加载，请检查网络和 WebGL 2',
          }[phase]
        }}
      </h1>
      <p v-if="phase !== 'loading' && phase !== 'error'">
        {{ routes[level].name }}　{{ routes[level].harbor - hud.distance }} 米　{{
          hud.time.toFixed(1)
        }}
        秒<br />浮标 {{ hud.lanterns }}/{{ routes[level].buoys.length }}　最佳合拍 {{ hud.longest }}
      </p>
      <p v-if="best" class="best">最快归港　{{ best.toFixed(1) }} 秒</p>
      <button class="primary" v-if="phase === 'paused'" @click="start"><Play />继续</button>
      <button
        class="primary"
        v-if="phase === 'won' && level < routes.length - 1"
        @click="choose(level + 1)"
      >
        下一关
      </button>
      <button v-if="['won', 'lost', 'paused'].includes(phase)" @click="choose(level)">返回选关</button>
      <button
        v-if="phase !== 'loading' && phase !== 'error'"
        :class="{ primary: phase === 'lost' || (phase === 'won' && level === routes.length - 1) }"
        @click="again"
      >
        <RotateCcw />重新启航
      </button>
    </div>
  </main>
</template>
<style scoped>
main {
  --accent: #ffda95;
}
.boat,
.oar {
  pointer-events: none;
  position: absolute;
  left: 50%;
  translate: -50% 0;
  transform-origin: center bottom;
}
.boat {
  width: 114vh;
  bottom: -8%;
  left: 48%;
  max-width: 138vw;
}
.bow {
  width: 100%;
  display: block;
}
.rhythm {
  position: absolute;
  left: 50%;
  translate: -50% 0;
  bottom: var(--b);
  font-weight: 700;
  text-shadow: 0 1px 4px black;
  text-align: center;
  pointer-events: none;
}
.rhythm meter {
  display: block;
  width: 94px;
  height: 9px;
}
meter::-webkit-meter-bar {
  background: #09131dc4;
  border: 0;
}
meter::-webkit-meter-optimum-value {
  background: #aac3d1;
}
.rhythm.on {
  color: var(--accent);
}
.on meter::-webkit-meter-optimum-value {
  background: #ffce6b;
}
@media (any-pointer: coarse) {
  .rhythm {
    bottom: calc(var(--b) + 79px);
  }
}
section :deep(.level) {
  top: calc(10vh + 64px);
}
@media (max-height: 480px) {
  section :deep(.level) {
    top: calc(8vh + 41px);
  }
}
@media (max-aspect-ratio: 1/1) {
  section :deep(.level) {
    top: calc(16vh + 56px);
  }
}
.oar {
  width: max(104%, 174vh);
  height: 24%;
  bottom: -4%;
}
section {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: space-between;
  pointer-events: none;
  padding: 10vh 0 max(8vh, var(--b));
}
h1 {
  margin: 0;
  font:
    700 42px/1.3 'Noto Serif CJK SC',
    'Songti SC',
    serif;
  color: #f6ebd4;
  text-shadow: 0 2px 10px #0009;
}
.primary {
  border-radius: 3px;
  background: #fbd598;
  box-shadow: 0 3px 20px #120a05ab;
  min-width: 139px;
}
@media(min-height:1350px){
  h1, .primary, aside, .rhythm, .guide {zoom:1.8}
  section :deep(.level) {top:calc(6.25vh + 78px)}
}
aside,
.guide {
  position: absolute;
  top: var(--y);
  display: flex;
  align-items: center;
  gap: 12px;
  text-shadow: 1px 1px 3px black;
}
aside {
  left: var(--x);
  color: #fff1cd;
  flex-wrap: wrap;
  max-width: 45%;
}
output,
.health {
  display: flex;
  align-items: center;
  gap: 5px;
  font-weight: 600;
}
.health i {
  height: 7px;
  width: 14px;
  transform: skew(-20deg);
  background: #71808e;
}
.health i.good {
  background: #ffda95;
}
.guide {
  left: 50%;
  translate: -50% 0;
  color: var(--accent);
  top: 13%;
}
.damage {
  box-shadow: inset 0 0 80px #cf4b1c;
}
.left {
  left: calc(var(--x) + 2vw);
}
.right {
  right: calc(var(--x) + 2vw);
}
.forward {
  left: 50%;
  translate: -50% 0;
  color: var(--accent);
}
@media (max-aspect-ratio: 1/1) {
  .boat {
    width: 157vw;
    max-width: none;
    bottom: -3%;
  }
  section {
    padding-top: 16vh;
  }
  h1 {
    font-size: 34px;
  }
  aside {
    flex-direction: column;
    gap: 4px;
    align-items: start;
  }
  .oar {
    height: 16%;
    width: 200%;
  }
}
@media (max-height: 480px) {
  h1 {
    font-size: 28px;
  }
  .pad {
    width: 62px;
    height: 62px;
  }
  section {
    padding-top: 8vh;
  }
}
</style>
