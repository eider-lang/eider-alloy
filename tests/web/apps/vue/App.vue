<script setup>
import { defineAsyncComponent, ref } from 'vue'
import image from '../image.svg?no-inline'
import '../app.css'

const Lazy = defineAsyncComponent(() => import('./Lazy.vue'))
const count = ref(0)
const name = ref('')
const answer = ref('')
const error = ref('')
const more = ref(false)
const greet = async () => (answer.value = await alloy.invoke('greet', name.value))
const fail = () => alloy.invoke('fail').catch((e) => (error.value = e.message))
</script>

<template>
  <h1 id="title">Title A</h1>
  <button id="count" @click="count++">{{ count }}</button>
  <input id="name" v-model="name">
  <button id="greet" @click="greet">Greet</button>
  <p id="answer">{{ answer }}</p>
  <button id="fail" @click="fail">Fail</button>
  <p id="error">{{ error }}</p>
  <button id="more" @click="more = true">More</button>
  <Lazy v-if="more" />
  <img id="image" :src="image" alt="">
</template>
