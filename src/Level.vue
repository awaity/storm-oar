<script setup lang="ts">
import { ChevronLeft, ChevronRight } from '@lucide/vue'
defineProps<{ level: number; name: string; best: number }>()
defineEmits<{ choose: [index: number] }>()
</script>
<template>
  <div class="level" role="group" aria-label="选择关卡">
    <button title="上一关" @click="$emit('choose', level - 1)"><ChevronLeft /></button>
    <div aria-live="polite">
      <strong>{{ level + 1 }} / 3　{{ name }}</strong>
      <small
        ><slot /><template v-if="best"> · {{ best.toFixed(2) }} s</template></small
      >
    </div>
    <button title="下一关" @click="$emit('choose', level + 1)"><ChevronRight /></button>
  </div>
</template>
