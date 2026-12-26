import { createSignal } from 'solid-js'
import { createCommand } from './alloy/solid'

export function App() {
  const [name, setName] = createSignal('')
  const greet = createCommand((name: string) => alloy.invoke('greet', name))
  return (
    <main>
      <h1>NAME</h1>
      <form onSubmit={(event) => { event.preventDefault(); greet.run(name()) }}>
        <label for="name">Name</label>
        <input id="name" value={name()} onInput={(event) => setName(event.currentTarget.value)} />
        <button disabled={greet.pending}>Greet</button>
      </form>
      <p role="status">{greet.error?.message ?? greet.data}</p>
    </main>
  )
}
