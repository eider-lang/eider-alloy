<script lang="ts">
  import Live from './Live.svelte'

  let there = $state(true)
</script>

{#if there}<Live />{/if}
<button onclick={() => { there = false }}>Hide</button>
