import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { useState } from 'react'
import { useCommand, useEvent, useLatest, useStream } from './alloy/react'

function Live() {
  const [heard, setHeard] = useState(0)
  const tick = useCommand('tick')
  const count = useStream('count')
  const latest = useLatest('ticked')
  useEvent('ticked', (step) => { setHeard(step.at); Object.assign(window, { heard: step.at }) })
  // What disagrees with main.ei must not compile.
  // @ts-expect-error there is no such event
  void (() => useLatest('tacked'))
  // @ts-expect-error a number is wanted
  void (() => count.run('3'))
  // @ts-expect-error a step has no such field
  void latest?.of
  return (
    <section>
      <button onClick={tick.run}>Tick</button>
      <button onClick={() => count.run(3)}>Count</button>
      <button onClick={() => count.run(0)}>Count nothing</button>
      <button onClick={() => count.run(100000)}>Count on</button>
      <button onClick={count.stop}>Stop</button>
      <p>Ticks: {tick.data}</p>
      <p>Latest: {latest?.at ?? 'none'}</p>
      <p>Heard: {heard}</p>
      <p>Counted: {count.items.map((step) => step.at).join(' ')}, {count.error?.data ?? (count.pending ? 'more' : 'done')}</p>
    </section>
  )
}

function Page() {
  const [there, setThere] = useState(true)
  return <>{there && <Live />}<button onClick={() => setThere(false)}>Hide</button></>
}

createRoot(document.body.appendChild(document.createElement('div'))).render(<StrictMode><Page /></StrictMode>)
