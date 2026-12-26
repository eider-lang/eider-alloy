<script>
  import { onMount } from 'svelte'
  import '../../shared/app.css'

  let count = $state(0)
  let name = $state('')
  let answer = $state('')
  let error = $state('')
  let Lazy = $state()
  onMount(() => { import('../../shared/check.js') })
</script>

<main>
  <h1 id="title">Title A</h1>
  <button id="count" onclick={() => count++}>{count}</button>
  <input id="name" bind:value={name}>
  <button id="greet" onclick={async () => { answer = await window.alloy.invoke('greet', name) }}>Greet</button>
  <p id="answer">{answer}</p>
  <button id="fail" onclick={() => window.alloy.invoke('fail').catch((e) => { error = e.message })}>Fail</button>
  <p id="error">{error}</p>
  <button id="more" onclick={async () => { Lazy = (await import('../Lazy.svelte')).default }}>More</button>
  {#if Lazy}<Lazy />{/if}
  <img id="image" src="/image.svg" alt="">
  <a id="about" href="/about">About</a>
</main>
