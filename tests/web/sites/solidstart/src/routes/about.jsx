import { onMount } from 'solid-js'

export default function About() {
  onMount(() => { import('../../shared/check.js') })
  return <h1 id="title">About</h1>
}
