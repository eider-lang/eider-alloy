<script setup lang="ts">
import { ref } from 'vue'
import Live from './Live.vue'

const there = ref(true)
</script>

<template>
  <Live v-if="there" />
  <button @click="there = false">Hide</button>
</template>
