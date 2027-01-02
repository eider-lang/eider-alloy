// `alloy page` runs this in a page of the app that `alloy dev` shows: (this)(secret, number of the question). WORDS is what the
// command was given, and CODE that of `eval`: here, because the page's policy forbids to run a text. The answer goes back as JSON. It is in no program: the command hands it over.
async (secret, id) => {
  window[Symbol.for('alloy.asked')] = id // or the app says that this is no JavaScript
  const post = (text) => window.webkit.messageHandlers.alloy.postMessage(secret + text)
  const { app, pause, text, label, controls } = (
DRIVE
  )(() => { throw new Error('only tests can answer dialogs') })
  const [verb, ...words] = WORDS
  const heard = () => window[Symbol.for('alloy.console')] ?? []

  // What an agent or a person needs to go on: the text, and what can be used, by the names that `click` and `type` take.
  const look = () => ({
    title: document.title,
    url: location.href,
    text: text().slice(0, 20000),
    controls: controls().slice(0, 200).map((e) => {
      const type = e.localName === 'input' ? e.type : undefined
      const value = type === 'password' ? undefined : type === 'checkbox' || type === 'radio' ? e.checked : 'value' in e && e.localName !== 'button' && e.localName !== 'li' ? e.value : undefined
      return { name: label(e).slice(0, 200), kind: e.getAttribute('role') ?? type ?? e.localName, value, disabled: e.disabled || undefined, focused: e === document.activeElement || undefined }
    }),
  })
  // What came of it: the page a moment later, and what the console said meanwhile.
  const after = async (does) => {
    const before = heard().at(-1)?.number ?? 0
    await does()
    await pause(150)
    return { ...look(), console: heard().filter((line) => line.number > before) }
  }
  const verbs = {
    look,
    click: (at) => after(() => app.click(at)),
    type: (at, what) => after(() => app.type(at, what)),
    press: (key, at) => after(() => app.press(key, at)),
    wait: (what) => after(() => app.see(what)),
    accessible: async (except) => { await app.accessible(except); return { value: 'nothing found. A try with a screen reader and without a mouse finds more.' } },
    console: () => ({ console: heard() }),
    calls: () => ({ calls: window[Symbol.for('alloy.calls')]?.list ?? [] }),
    call: async (command, argument) => ({ value: await window.alloy.invoke(command, argument === undefined ? undefined : JSON.parse(argument)) }),
    async eval() {
      const value = await (
CODE
      )
      return { value: value === undefined ? null : value instanceof Element ? value.outerHTML : value }
    },
  }
  // For people. The first character says whether it went well.
  const written = ({ ok, error, kind, title, url, text, controls, console, calls, value }) => {
    if (!ok) return `-${error}${kind ? ` (${kind})` : ''}`
    const out = []
    if (url) out.push(`${title} (${url})`, '', text.trim(), '', ...controls.map((c) => `  ${c.kind} "${c.name}"${c.value === undefined || c.value === '' ? '' : ` = ${JSON.stringify(c.value)}`}${c.disabled ? ', disabled' : ''}`))
    if (console && (!url || console.length)) out.push(...(url ? ['', 'console:'] : []), ...(console.length ? console.map((l) => `  ${l.level}: ${l.text}`) : ['the console is empty']))
    if (calls) out.push(...(calls.length ? calls.map(window[Symbol.for('alloy.calls')].line) : ['the page has called nothing']))
    if (value !== undefined) out.push(typeof value === 'string' ? value : JSON.stringify(value, null, 2))
    return `+${out.join('\n')}`
  }
  let answer
  try { answer = { ok: true, ...await verbs[verb](...words) } } catch (error) {
    answer = { ok: false, error: error?.message ?? String(error), kind: error?.kind, problems: error?.problems }
  }
  let out
  const form = 'FORMAT' === 'json' ? JSON.stringify : written
  try { out = form(answer) } catch (error) { out = form({ ok: false, error: `the value cannot be JSON: ${error.message}` }) }
  await post(`wtold ${id} ${encodeURIComponent(out)}`)
}
