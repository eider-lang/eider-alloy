// The last 500 things that a page has told its console, for `alloy page console`. Only `alloy dev` puts this into pages.
(() => {
  const lines = []
  let number = 0
  Object.defineProperty(window, Symbol.for('alloy.console'), { value: lines })
  const { JSON, String } = window
  const plain = (value) => {
    if (typeof value === 'string') return value
    if (value instanceof Error) return `${value.name}: ${value.message}\n${value.stack ?? ''}`.trim()
    try { return JSON.stringify(value) ?? String(value) } catch { return String(value) }
  }
  const keep = (level, words) => {
    lines.push({ number: ++number, level, text: words.map(plain).join(' ').slice(0, 4000) })
    if (lines.length > 500) lines.shift()
  }
  for (const level of ['debug', 'log', 'info', 'warn', 'error']) {
    const old = console[level]
    console[level] = (...words) => { keep(level, words); old.apply(console, words) }
  }
  // `alloy page eval` with a text that is no JavaScript: no fault of the app. It is registered before the bridge's listener.
  addEventListener('error', (event) => { if (window[Symbol.for('alloy.asked')] === 0) event.stopImmediatePropagation() })
  addEventListener('error', (event) => { if (event.message) keep('error', [event.error ?? event.message, `(${event.filename}:${event.lineno}:${event.colno})`]) })
  addEventListener('unhandledrejection', (event) => keep('error', ['a promise that nothing caught:', event.reason]))
})()
