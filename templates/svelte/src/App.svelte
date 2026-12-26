<script lang="ts">
  import { command } from './alloy/svelte.svelte'

  let name = $state('')
  const greet = command((name: string) => alloy.invoke('greet', name))
</script>

<main>
  <h1>NAME</h1>
  <form onsubmit={(event) => { event.preventDefault(); greet.run(name) }}>
    <label for="name">Name</label>
    <input id="name" bind:value={name}>
    <button disabled={greet.pending}>Greet</button>
  </form>
  <p role="status">{greet.error?.message ?? greet.data}</p>
</main>
