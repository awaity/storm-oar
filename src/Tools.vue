<script setup lang="ts">
import { Maximize, Minimize, Volume2, VolumeX, Pause } from '@lucide/vue'
defineProps<{ muted: boolean; full: boolean; canExpand: boolean; playing: boolean }>()
defineEmits(['pause', 'volume', 'expand'])
</script>
<template>
  <nav>
    <slot />
    <button :title="muted ? '开启声音' : '静音'" @click="$emit('volume')">
      <VolumeX v-if="muted" /><Volume2 v-else />
    </button>
    <button v-if="canExpand" :title="full ? '退出全屏' : '全屏'" @click="$emit('expand')">
      <Minimize v-if="full" /><Maximize v-else />
    </button>
    <button v-if="playing" title="暂停" @click="$emit('pause')"><Pause /></button>
  </nav>
</template>
