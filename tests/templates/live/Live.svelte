<script lang="ts">
  import { command, latest, onEvent, stream } from './alloy/svelte.svelte'

  let heard = $state(0)
  const tick = command('tick')
  const count = stream('count')
  const last = latest('ticked')
  onEvent('ticked', (step) => { heard = step.at; Object.assign(window, { heard: step.at }) })
  // What disagrees with main.ei must not compile.
  // @ts-expect-error there is no such event
  void (() => latest('tacked'))
  // @ts-expect-error a number is wanted
  void (() => count.run('3'))
  // @ts-expect-error a step has no such field
  void (() => last.current?.of)
</script>

<section>
  <button onclick={tick.run}>Tick</button>
  <button onclick={() => count.run(3)}>Count</button>
  <button onclick={() => count.run(0)}>Count nothing</button>
  <button onclick={() => count.run(100000)}>Count on</button>
  <button onclick={count.stop}>Stop</button>
  <p>Ticks: {tick.data}</p>
  <p>Latest: {last.current?.at ?? 'none'}</p>
  <p>Heard: {heard}</p>
  <p>Counted: {count.items.map((step) => step.at).join(' ')}, {count.error?.data ?? (count.pending ? 'more' : 'done')}</p>
</section>
