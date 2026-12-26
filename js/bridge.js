// `alloy` in the page. Runs before the page's own scripts, in the top page only, as `(this)(secret)`: a frame can post
// to the app too, but does not know the secret. alloy/session.ei says what the messages are.
(secret) => {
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
        for (const [name, value] of JSON.parse(await send('e'))) {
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
}
