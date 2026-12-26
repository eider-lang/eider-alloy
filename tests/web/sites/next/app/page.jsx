'use client'
import { lazy, Suspense, useEffect, useState } from 'react'
import Link from 'next/link'

const Lazy = lazy(() => import('./Lazy'))

export default function Page() {
  const [count, setCount] = useState(0)
  const [name, setName] = useState('')
  const [answer, setAnswer] = useState('')
  const [error, setError] = useState('')
  const [more, setMore] = useState(false)
  useEffect(() => { import('../shared/check.js') }, [])
  return (
    <main>
      <h1 id="title">Title A</h1>
      <button id="count" onClick={() => setCount((n) => n + 1)}>{count}</button>
      <input id="name" value={name} onChange={(event) => setName(event.target.value)} />
      <button id="greet" onClick={async () => setAnswer(await alloy.invoke('greet', name))}>Greet</button>
      <p id="answer">{answer}</p>
      <button id="fail" onClick={() => alloy.invoke('fail').catch((e) => setError(e.message))}>Fail</button>
      <p id="error">{error}</p>
      <button id="more" onClick={() => setMore(true)}>More</button>
      {more && <Suspense fallback="..."><Lazy /></Suspense>}
      <img id="image" src="/image.svg" alt="" />
      <Link id="about" href="/about">About</Link>
    </main>
  )
}
