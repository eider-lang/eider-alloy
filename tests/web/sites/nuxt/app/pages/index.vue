<script setup>
import { defineAsyncComponent, onMounted, ref } from 'vue'

const Lazy = defineAsyncComponent(() => import('../Lazy.vue'))
const count = ref(0)
const name = ref('')
const answer = ref('')
const error = ref('')
const more = ref(false)
const greet = async () => { answer.value = await window.alloy.invoke('greet', name.value) }
const fail = () => window.alloy.invoke('fail').catch((e) => { error.value = e.message })
onMounted(() => import('~~/shared/check.js'))
</script>

<template>
  <main>
    <h1 id="title">Title A</h1>
    <button id="count" @click="count++">{{ count }}</button>
    <input id="name" v-model="name">
    <button id="greet" @click="greet">Greet</button>
    <p id="answer">{{ answer }}</p>
    <button id="fail" @click="fail">Fail</button>
    <p id="error">{{ error }}</p>
    <button id="more" @click="more = true">More</button>
    <Lazy v-if="more" />
    <img id="image" src="/image.svg" alt="">
    <NuxtLink id="about" to="/about">About</NuxtLink>
  </main>
</template>
