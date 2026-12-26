import { useState } from 'react'
import { useCommand } from './alloy/react'

export function App() {
  const [name, setName] = useState('')
  const greet = useCommand((name: string) => alloy.invoke('greet', name))
  return (
    <main>
      <h1>NAME</h1>
      <form onSubmit={(event) => { event.preventDefault(); greet.run(name) }}>
        <label htmlFor="name">Name</label>
        <input id="name" value={name} onChange={(event) => setName(event.target.value)} />
        <button disabled={greet.pending}>Greet</button>
      </form>
      <p role="status">{greet.error?.message ?? greet.data}</p>
    </main>
  )
}
