// `alloy` in the page. Runs before the page's own scripts, in the top page only, as `(this)(secret, edges)`: a frame can post
// to the app too, but does not know the secret. alloy/session.ei says what the messages are.
(secret, edges) => {
  const host = window.webkit.messageHandlers.alloy
  const { fetch, reportError, Map, Set, JSON, Uint8Array } = window
  const send = (text) => host.postMessage(secret + text)
  let last = 0

  class AlloyError extends Error {
    constructor(command, text) {
      let why
      try { why = JSON.parse(text) } catch { why = { kind: 'unknown', message: text } }
      const { kind, data, message } = why
      super(message ?? (typeof data === 'string' ? data : typeof data?.message === 'string' ? data.message : `${command} failed`))
      Object.assign(this, { name: 'AlloyError', command, kind, data })
    }
  }
  const ask = (command, text) => send(text).catch((error) => { throw new AlloyError(command, error.message) })
  const cancel = (id) => { send(`x${id}`).catch(() => {}) }

  // Until `signal` aborts: then the app is told, and the promise is rejected at once.
  const until = (signal, id, answer) => {
    if (!signal) return answer
    return new Promise((resolve, reject) => {
      const stop = () => { cancel(id); reject(signal.reason) }
      signal.addEventListener('abort', stop, { once: true })
      answer.then(resolve, reject).finally(() => signal.removeEventListener('abort', stop))
    })
  }

  const listeners = new Map()
  let polling = false
  const poll = async () => {
    polling = true
    try {
      while (listeners.size) {
        const events = await send('e')
        if (events === undefined) return // the window is closing
        for (const [name, value] of JSON.parse(events)) {
          for (const listener of [...(listeners.get(name) ?? [])]) {
            try { listener(value) } catch (error) { reportError(error) }
          }
        }
      }
    } finally {
      polling = false
      send('q').catch(() => {})
    }
  }

  Object.defineProperty(window, 'alloy', {
    value: Object.freeze({
      async invoke(command, argument, { signal } = {}) {
        signal?.throwIfAborted()
        const id = ++last
        return JSON.parse(await until(signal, id, ask(command, `c${id}\n${command}\n${JSON.stringify(argument) ?? 'null'}`)))
      },

      async *stream(command, argument, { signal } = {}) {
        signal?.throwIfAborted()
        const id = ++last
        const stop = () => cancel(id)
        signal?.addEventListener('abort', stop, { once: true })
        let open = true
        try {
          await ask(command, `s${id}\n${command}\n${JSON.stringify(argument) ?? 'null'}`)
          while (open) {
            const { items, done, error } = JSON.parse(await ask(command, `n${id}`))
            signal?.throwIfAborted()
            open = !done
            for (const item of items) yield item
            if (error) throw new AlloyError(command, JSON.stringify(error))
          }
        } finally {
          signal?.removeEventListener('abort', stop)
          if (open) stop()
        }
      },

      async binary(command, data, { signal } = {}) {
        signal?.throwIfAborted()
        const id = ++last
        const url = `alloy://app/.alloy/${secret}/${id}/${encodeURIComponent(command)}`
        const response = await until(signal, id, fetch(url, { method: 'POST', body: data ?? new Uint8Array(1).subarray(1) }))
        if (!response.ok) throw new AlloyError(command, await response.text())
        return new Uint8Array(await response.arrayBuffer())
      },

      window: Object.freeze({
        close: () => own('close'),
        minimize: () => own('minimize'),
        maximize: () => own('maximize'),
      }),

      on(event, listener) {
        const own = (value) => listener(value)
        if (!listeners.has(event)) listeners.set(event, new Set())
        listeners.get(event).add(own)
        if (!polling) poll().catch(reportError)
        return () => {
          listeners.get(event)?.delete(own)
          if (listeners.get(event)?.size === 0) listeners.delete(event)
        }
      },
    }),
  })
  send('h').catch(() => {})

  // The window: shown when the page is built, moved by what has data-alloy-drag, and without a frame resized at its edges.
  const own = (what) => { send(`w${what}`).catch(() => {}) }
  // What nothing in the page has caught goes into the app's reports, the first twenty of a page.
  let faults = 0
  const fault = (error, place) => {
    if (++faults > 20) return
    const text = error instanceof Error ? `${error.name}: ${error.message}\n${error.stack ?? ''}` : String(error)
    own(`fault ${encodeURIComponent(`${text}\n${place}`.slice(0, 4000))}`)
  }
  addEventListener('error', (event) => { if (event.message) fault(event.error ?? event.message, `${event.filename}:${event.lineno}:${event.colno}`) })
  addEventListener('unhandledrejection', (event) => fault(event.reason, 'a promise that nothing caught'))
  addEventListener('DOMContentLoaded', () => own('ready'), { once: true })
  const edge = ({ clientX: x, clientY: y }) => {
    if (!edges || outerWidth >= screen.availWidth) return -1
    const row = y < 6 ? 0 : y >= innerHeight - 6 ? 2 : 1
    const column = x < 6 ? 0 : x >= innerWidth - 6 ? 2 : 1
    return [[0, 1, 2], [3, -1, 4], [5, 6, 7]][row][column]
  }
  const held = (event) => event.target.closest?.('[data-alloy-drag]') && !event.target.closest('button, input, select, textarea, a')
  addEventListener('mousedown', (event) => {
    const at = edge(event)
    if (event.button !== 0 || (at < 0 && !held(event))) return
    event.preventDefault()
    if (at < 0 && event.detail === 2) return own('maximize')
    if (event.detail > 1) return
    // An engine may count from the window's corner or from the screen's.
    own(['drag', at, 1, ...[event.clientX, event.clientY, event.screenX, event.screenY].map(Math.round)].join(' '))
  }, true)
  if (edges) {
    addEventListener('mousemove', (event) => {
      document.documentElement.style.cursor = ['nw', 'n', 'ne', 'w', 'e', 'sw', 's', 'se'].map((d) => `${d}-resize`)[edge(event)] ?? ''
    }, true)
  }
}
