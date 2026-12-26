<script setup lang="ts">
import { ref } from 'vue'
import { useCommand } from './alloy/vue'

const name = ref('')
const greet = useCommand((name: string) => alloy.invoke('greet', name))
</script>

<template>
  <main>
    <h1>NAME</h1>
    <form @submit.prevent="greet.run(name)">
      <label for="name">Name</label>
      <input id="name" v-model="name">
      <button :disabled="greet.pending">Greet</button>
    </form>
    <p role="status">{{ greet.error?.message ?? greet.data }}</p>
  </main>
</template>
