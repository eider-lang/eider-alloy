<script setup lang="ts">
import { ref } from 'vue'
import { useCommand, useEvent, useLatest, useStream } from './alloy/vue'

const heard = ref(0)
const tick = useCommand('tick')
const count = useStream('count')
const latest = useLatest('ticked')
useEvent('ticked', (step) => { heard.value = step.at; Object.assign(window, { heard: step.at }) })
// What disagrees with main.ei must not compile.
// @ts-expect-error there is no such event
void (() => useLatest('tacked'))
// @ts-expect-error a number is wanted
void (() => count.run('3'))
// @ts-expect-error a step has no such field
void latest.value?.of
</script>

<template>
  <section>
    <button @click="tick.run()">Tick</button>
    <button @click="count.run(3)">Count</button>
    <button @click="count.run(0)">Count nothing</button>
    <button @click="count.run(100000)">Count on</button>
    <button @click="count.stop">Stop</button>
    <p>Ticks: {{ tick.data }}</p>
    <p>Latest: {{ latest?.at ?? 'none' }}</p>
    <p>Heard: {{ heard }}</p>
    <p>Counted: {{ count.items.map((step) => step.at).join(' ') }}, {{ count.error?.data ?? (count.pending ? 'more' : 'done') }}</p>
  </section>
</template>
