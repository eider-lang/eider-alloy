// What the page has called in the app: for `alloy page calls`, and for people in a panel that Ctrl+Shift+L opens. Only `alloy dev` puts this
// into pages. The app tells it of each call when it comes and when it has ended (alloy.ei, `show_call`), with the times that it measured.
(() => {
  const list = []
  const { JSON, Map } = window
  const running = new Map()
  const SLOW = 100
  const text = (text) => { try { return JSON.stringify(JSON.parse(text), null, 2) } catch { return text } }
  const ms = (call) => `${call.ms.toFixed(1)} ms`
  const wait = (call) => (call.waited >= 1 ? ` after ${call.waited.toFixed(1)} ms of waiting` : '')
  const step = (s) => `${s.name}: ${ms(s)}${s.times > 1 ? ` in ${s.times} times, the longest ${s.longest.toFixed(1)} ms` : ''}`
  const line = (call) => {
    const what = `${call.kind} ${call.name}(${call.argument.slice(0, 200)})`
    if (call.running) return `  ${what}: still running, since ${call.at}`
    return [`  ${what}: ${ms(call)}${wait(call)}, ${call.sent} bytes in, ${call.got} out${call.ok ? '' : `, an error: ${call.answer.slice(0, 500)}`}`, ...call.steps.map((s) => `    ${step(s)}`)].join('\n')
  }

  let root, rows, box
  let drawn = false
  const later = () => {
    if (!root || box.hidden || drawn) return
    drawn = true
    requestAnimationFrame(draw)
  }
  // `id` is the app's, and counts on when the page is loaded again.
  const heard = ({ id, over, ok, kind, name, waited, ran, took, gave, input, answer, steps }) => {
    let call = running.get(id)
    if (!call) {
      if (over) return // of the page before this one
      call = { number: (list.at(-1)?.number ?? 0) + 1, at: new Date().toISOString(), kind, name, argument: input, running: true, came: performance.now() }
      Object.defineProperty(call, 'came', { enumerable: false })
      running.set(id, call)
      list.push(call)
      if (list.length > 500) list.shift()
    }
    if (over) {
      running.delete(id)
      Object.assign(call, { running: false, ok, ms: ran / 1000, waited: waited / 1000, sent: took, got: gave, answer,
        steps: steps.map(([name, times, took, longest]) => ({ name, times, ms: took / 1000, longest: longest / 1000 })) })
    }
    later()
  }

  const make = (name, props = {}, ...children) => {
    const e = Object.assign(document.createElement(name), props)
    e.append(...children)
    return e
  }
  const open = new Set()
  let words = ''
  let bad = false
  const row = (call) => {
    const time = call.running ? `${((performance.now() - call.came) / 1000).toFixed(1)} s …` : ms(call)
    const button = make('button', { className: 'row', onclick: () => { open.has(call.number) ? open.delete(call.number) : open.add(call.number); later() } },
      make('span', { className: 'name', textContent: call.name }), make('span', { className: 'argument', textContent: call.argument }),
      make('span', { className: 'what', textContent: call.running ? 'running' : call.ok ? '' : 'error' }), make('span', { className: 'time', textContent: time }))
    button.setAttribute('aria-expanded', open.has(call.number))
    const item = make('li', { className: call.running ? 'running' : !call.ok ? 'error' : call.ms >= SLOW ? 'slow' : '' }, button)
    if (open.has(call.number)) {
      const more = `${call.kind}, ${call.at.slice(11, 23)}${call.running ? '' : `${wait(call)}, ${call.sent} bytes in, ${call.got} out`}`
      item.append(make('div', { className: 'more' }, make('p', { textContent: more }),
        ...(call.steps?.length ? [make('h3', { textContent: 'Steps' }), make('pre', { textContent: call.steps.map(step).join('\n') })] : []), make('h3', { textContent: 'Argument' }), make('pre', { textContent: text(call.argument) || 'none' }),
        ...(call.running ? [] : [make('h3', { textContent: call.ok ? 'Answer' : 'Error' }), make('pre', { textContent: text(call.answer) || (call.kind === 'binary' ? 'bytes' : 'none') })])))
    }
    return item
  }
  const draw = () => {
    drawn = false
    if (!root || box.hidden) return
    const shown = list.filter((call) => (!bad || call.ok === false) && `${call.name} ${call.argument}`.toLowerCase().includes(words)).slice(-200).reverse()
    const at = [...rows.children].findIndex((e) => e.firstChild === root.activeElement)
    rows.replaceChildren(...shown.map(row))
    if (at >= 0) rows.children[at]?.firstChild.focus()
    if (!shown.length) rows.append(make('li', { className: 'none', textContent: list.length ? 'No call fits.' : 'The page has called nothing yet.' }))
    if (running.size) setTimeout(later, 200) // their time goes on
  }
  const build = () => {
    const host = document.createElement('alloy-panel')
    root = host.attachShadow({ mode: 'closed' }) // or `alloy page` would take it for the app's
    const sheet = new CSSStyleSheet() // the page's policy may forbid a <style>
    sheet.replaceSync(`
      section { position: fixed; inset: auto 0 0 0; height: 40vh; min-height: 160px; z-index: 2147483646; display: flex; flex-direction: column; background: #1b1b1f; color: #e4e2e6; font: 12px/1.5 ui-monospace, monospace; border-top: 1px solid #55555c; text-align: left }
      section[hidden] { display: none }
      header { display: flex; gap: 12px; align-items: center; padding: 6px 12px; border-bottom: 1px solid #38383e }
      header b { flex: 1; font-weight: 600 }
      input[type=search] { width: 200px; background: #2a2a30; color: inherit; border: 1px solid #55555c; border-radius: 4px; padding: 2px 6px; font: inherit }
      button { font: inherit; color: inherit; background: none; border: 1px solid #55555c; border-radius: 4px; padding: 2px 8px; cursor: pointer }
      ul { flex: 1; overflow: auto; margin: 0; padding: 0; list-style: none }
      .row { display: flex; gap: 12px; width: 100%; border: 0; border-radius: 0; padding: 3px 12px; text-align: left }
      .row:hover { background: #2a2a30 }
      :focus-visible { outline: 2px solid #a8c7fa; outline-offset: -2px }
      .argument { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: #a5a3aa }
      .time { min-width: 80px; text-align: right }
      .slow .time { color: #ffd479 }
      .error .what, .error .name { color: #ffb4ab }
      .running .what, .running .time { color: #a8c7fa }
      .more { padding: 4px 12px 10px 24px; background: #222227 }
      .more p, .more h3 { margin: 4px 0; font-size: 12px; color: #a5a3aa; font-weight: 400 }
      pre { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere }
      .none { padding: 12px; color: #a5a3aa }`)
    root.adoptedStyleSheets = [sheet]
    rows = make('ul')
    const find = make('input', { type: 'search', placeholder: 'Find a call', oninput: () => { words = find.value.toLowerCase(); later() } })
    find.setAttribute('aria-label', 'Find a call')
    const only = make('input', { type: 'checkbox', onchange: () => { bad = only.checked; later() } })
    box = make('section', { hidden: true }, make('header', {}, make('b', { textContent: 'Calls to the app' }), find, make('label', {}, only, ' Errors only'),
      make('button', { textContent: 'Clear', onclick: () => { list.splice(0, list.length, ...list.filter((call) => call.running)); later() } }),
      make('button', { textContent: 'Close', onclick: () => show(false) })), rows)
    box.setAttribute('aria-label', 'Calls to the app')
    root.append(box)
    document.documentElement.append(host)
  }
  const KEY = 'alloy.panel'
  const show = (on = !root || box.hidden) => {
    if (!root) build()
    box.hidden = !on
    try { on ? sessionStorage.setItem(KEY, '1') : sessionStorage.removeItem(KEY) } catch {}
    draw()
    return box
  }
  addEventListener('keydown', (event) => {
    if (!event.ctrlKey || !event.shiftKey || event.code !== 'KeyL') return
    event.preventDefault()
    event.stopImmediatePropagation()
    show()
  }, true)
  // It stays open when the page is loaded again.
  addEventListener('DOMContentLoaded', () => { try { if (sessionStorage.getItem(KEY)) show(true) } catch {} }, { once: true })
  Object.defineProperty(window, Symbol.for('alloy.calls'), { value: Object.freeze({ list, heard, line, show }) })
})()
