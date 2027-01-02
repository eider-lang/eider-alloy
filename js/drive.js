// What finds and uses the controls of a page: for `alloy test` (js/test.js) and `alloy page` (js/page.js), which put this text
// where they say DRIVE. `tell` sends the app a word and a text. It is in no program: the command hands it over.
((tell) => {
  const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
  const PATIENCE = 5000

  // Tries until it gets something, because pages change when they like.
  const until = async (what, get) => {
    const end = performance.now() + PATIENCE
    for (;;) {
      const got = await get()
      if (got) return got
      if (performance.now() > end) throw new Error(`waited ${PATIENCE / 1000} seconds for ${what}; the page has ${there()}`)
      await pause(20)
    }
  }
  const visible = (e) => e.checkVisibility?.({ visibilityProperty: true }) ?? e.getClientRects().length > 0
  const label = (e) => (e.getAttribute('aria-label') ?? (e.labels?.length ? [...e.labels].map((l) => l.textContent).join(' ') : e.placeholder || e.textContent)).trim().replace(/\s+/g, ' ')
  // `at` is a CSS selector, or the words on a control: its label, or what is written on it.
  const roots = (root = document) => [root, ...[...root.querySelectorAll('*')].filter((e) => e.shadowRoot).flatMap((e) => roots(e.shadowRoot))]
  const every = (selector) => roots().flatMap((root) => [...root.querySelectorAll(selector)])
  const text = () => [document.body.innerText, ...roots().slice(1).flatMap((root) => [...root.children].map((e) => e.innerText ?? ''))].join('\n')
  const controls = () => every('button, a, input, select, textarea, summary, [role], [tabindex], [contenteditable]').filter(visible)
  // What to try instead, for whoever reads an error.
  const there = () => {
    const names = [...new Set(controls().map(label).filter(Boolean))].map((name) => `"${name.slice(0, 40)}"`)
    return names.length ? names.slice(0, 12).join(', ') + (names.length > 12 ? ` and ${names.length - 12} more` : '') : 'no controls'
  }
  const locate = (at) => {
    const named = controls().find((e) => label(e) === at)
    if (named) return named
    try { return every(at).find(visible) } catch { return undefined }
  }

  const problems = (
ACCESS
  )(every, visible)
  const told = (all) => `${all.length === 1 ? 'one thing keeps' : `${all.length} things keep`} people from using this page with a screen reader, the keyboard, or weak eyes:${all.map((p) => `
  ${p.element}${p.text ? ` "${p.text}"` : ''}${p.more ? `, and ${p.more} more like it` : ''}
    ${p.why}
    at: ${p.at}
    fix: ${p.fix}`).join('')}`

  const app = {
    /** Fails when something keeps people from using the page as it is now who have a screen reader or only a keyboard, or see less well. `except` is a CSS selector of what to leave out. */
    async accessible(except) {
      const all = await problems(except)
      if (all.length) throw Object.assign(new Error(told(all)), { problems: all })
    },
    /** The element, once it is there and can be seen. */
    find: (at) => until(`"${at}"`, () => locate(at)),
    async click(at) {
      const e = await until(`"${at}" to be enabled`, () => { const e = locate(at); return e && !e.disabled && e })
      e.scrollIntoView({ block: 'nearest' })
      const { x, y, width, height } = e.getBoundingClientRect()
      const top = e.getRootNode().elementFromPoint(x + width / 2, y + height / 2)
      if (top && !e.contains(top) && !top.contains(e)) throw new Error(`"${at}" is covered by <${top.localName}>`)
      const init = { bubbles: true, cancelable: true, composed: true, clientX: x + width / 2, clientY: y + height / 2 }
      e.dispatchEvent(new PointerEvent('pointerdown', init)); e.dispatchEvent(new MouseEvent('mousedown', init))
      e.focus?.()
      e.dispatchEvent(new PointerEvent('pointerup', init)); e.dispatchEvent(new MouseEvent('mouseup', init))
      e.click()
    },
    /** Puts `text` in place of what the field has, as typing does. */
    async type(at, text) {
      const e = await app.find(at)
      e.focus()
      if (e.isContentEditable) e.textContent = text
      else Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e), 'value').set.call(e, text) // past what a framework has put over it
      e.dispatchEvent(new InputEvent('input', { bubbles: true, data: text, inputType: 'insertText' }))
      e.dispatchEvent(new Event('change', { bubbles: true }))
    },
    async press(key, at) {
      const e = at ? await app.find(at) : document.activeElement ?? document.body
      const init = { key, bubbles: true, cancelable: true }
      const go = e.dispatchEvent(new KeyboardEvent('keydown', init))
      if (go && key === 'Enter' && e.form) e.form.requestSubmit()
      e.dispatchEvent(new KeyboardEvent('keyup', init))
    },
    /** Waits until the page shows `text`. */
    see: (words) => until(`the page to show "${words}"`, () => text().includes(words)),
    /** Waits until it does not. */
    gone: (words) => until(`"${words}" to go away`, () => !text().includes(words)),
    wait: (condition, what = 'the condition') => until(what, condition),
    /** What the next dialog of the app answers, in place of the user: paths, or the number of a button. Without one, a dialog is closed. */
    answer: (answer) => tell('answer', (typeof answer === 'number' ? [answer] : [0, ...[answer].flat()]).join('\n')),
    equal(got, wanted) {
      const [a, b] = [got, wanted].map((v) => JSON.stringify(v))
      if (a !== b) throw new Error(`got ${a}, not ${b}`)
    },
  }

  return { app, pause, text, label, controls }
})
