import { A } from '@solidjs/router'
import { createSignal, lazy, onMount, Show, Suspense } from 'solid-js'

const Lazy = lazy(() => import('../Lazy'))

export default function Page() {
  const [count, setCount] = createSignal(0)
  const [name, setName] = createSignal('')
  const [answer, setAnswer] = createSignal('')
  const [error, setError] = createSignal('')
  const [more, setMore] = createSignal(false)
  onMount(() => { import('../../shared/check.js') })
  return (
    <main>
      <h1 id="title">Title A</h1>
      <button id="count" onClick={() => setCount((n) => n + 1)}>{count()}</button>
      <input id="name" value={name()} onInput={(event) => setName(event.target.value)} />
      <button id="greet" onClick={async () => setAnswer(await window.alloy.invoke('greet', name()))}>Greet</button>
      <p id="answer">{answer()}</p>
      <button id="fail" onClick={() => window.alloy.invoke('fail').catch((e) => setError(e.message))}>Fail</button>
      <p id="error">{error()}</p>
      <button id="more" onClick={() => setMore(true)}>More</button>
      <Show when={more()}><Suspense fallback="..."><Lazy /></Suspense></Show>
      <img id="image" src="/image.svg" alt="" />
      <A id="about" href="/about">About</A>
    </main>
  )
}
