import { createSignal, lazy, Loading, Show } from 'solid-js'
import image from '../image.svg?no-inline'
import '../app.css'

const Lazy = lazy(() => import('./Lazy.jsx'))

export function App() {
  const [count, setCount] = createSignal(0)
  const [name, setName] = createSignal('')
  const [answer, setAnswer] = createSignal('')
  const [error, setError] = createSignal('')
  const [more, setMore] = createSignal(false)
  return (
    <main>
      <h1 id="title">Title A</h1>
      <button id="count" onClick={() => setCount((n) => n + 1)}>{count()}</button>
      <input id="name" value={name()} onInput={(event) => setName(event.target.value)} />
      <button id="greet" onClick={async () => setAnswer(await alloy.invoke('greet', name()))}>Greet</button>
      <p id="answer">{answer()}</p>
      <button id="fail" onClick={() => alloy.invoke('fail').catch((e) => setError(e.message))}>Fail</button>
      <p id="error">{error()}</p>
      <button id="more" onClick={() => setMore(true)}>More</button>
      <Show when={more()}><Loading fallback="..."><Lazy /></Loading></Show>
      <img id="image" src={image} alt="" />
    </main>
  )
}
