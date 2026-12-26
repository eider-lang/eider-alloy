<script>
  import image from '../image.svg?no-inline'
  import '../app.css'

  let count = $state(0)
  let name = $state('')
  let answer = $state('')
  let error = $state('')
  let lazy = $state(null)
</script>

<h1 id="title">Title A</h1>
<button id="count" onclick={() => count++}>{count}</button>
<input id="name" bind:value={name}>
<button id="greet" onclick={async () => (answer = await alloy.invoke('greet', name))}>Greet</button>
<p id="answer">{answer}</p>
<button id="fail" onclick={() => alloy.invoke('fail').catch((e) => (error = e.message))}>Fail</button>
<p id="error">{error}</p>
<button id="more" onclick={() => (lazy = import('./Lazy.svelte'))}>More</button>
{#if lazy}
  {#await lazy then { default: Lazy }}<Lazy />{/await}
{/if}
<img id="image" src={image} alt="">
