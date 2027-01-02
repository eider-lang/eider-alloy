// `alloy test` runs this in the page of the first window, after the bridge, with one file of tests:
// (this)(secret, name of the file, async (test) => { the file }). It is in no program: the command hands it over.
async (secret, file, define) => {
  const tell = (what, text = '') => window.webkit.messageHandlers.alloy.postMessage(`${secret}wtest ${what} ${encodeURIComponent(text)}`)
  const { app, pause, text } = (
DRIVE
  )(tell)
  const tests = []
  // What only the app can do. It answers with the number of the question.
  const waiting = new Map()
  let asked = 0
  window[Symbol.for('alloy.answered')] = (id, value) => { waiting.get(id)?.(value); waiting.delete(id) }
  const ask = (what, rest = '') => {
    const id = ++asked
    const answer = new Promise((resolve) => waiting.set(id, resolve))
    tell(what, `${id}\n${rest}`)
    return Promise.race([answer, pause(5000).then(() => { throw new Error(`the app has not answered: ${what}`) })])
  }
  const heard = () => window[Symbol.for('alloy.console')] ?? []
  let since = 0
  const said = () => heard().filter((line) => line.number > since).map(({ level, text }) => ({ level, text }))
  const picture = async (name) => {
    const path = `${'PICTURES'}/${`${file.replace(/\.test\.js$/, '')}-${name}`.replace(/[^\p{L}\p{N}.-]+/gu, '-').slice(0, 100)}.png`
    if (!await ask('picture', path)) throw new Error('the engine could not make the picture')
    return path
  }
  const RealDate = Date
  const more = {
    /** Writes what the window shows into a PNG, and gives its path. */
    picture,
    /** What the page has told its console in this test: `{ level, text }` each. */
    console: async () => said(),
    /** The text on the clipboard of the test, or puts one there. The user's own is not touched. */
    clipboard: async (words) => { if (words === undefined) return ask('clipboard'); await ask('copied', words) },
    /** Chooses an entry of the menu bar, of the menu that has opened at the pointer, or of that in the tray, by its label. */
    async menu(label) {
      let labels
      for (let i = 0; i < 50; i++) {
        labels = await ask('menu', label)
        if (!labels) return
        await pause(100)
      }
      throw new Error(`no menu has "${label}" to choose, only: ${labels.join(', ') || 'nothing'}`)
    },
    /** Drops files or folders on the first window, for the app. Paths are from the app's directory. */
    drop: async (...paths) => { await ask('dropped', paths.join('\n')) },
    /** Opens files or links with the app, as the desktop does. */
    open: async (...words) => { await ask('opened', words.join('\n')) },
    /** The addresses that the app has opened in the browser since this file of tests began. No browser opens in a test. */
    links: () => ask('links'),
    /** The notices that the app shows: `{ number, title, body, actions }` each. The desktop shows none in a test. */
    notices: async () => (await ask('notices')).map(([number, [title, body, ...actions]]) => ({ number, title, body, actions })),
    /** Clicks the notice of this title, or one of its buttons by its id. */
    async notice(title, action = 'default') {
      const found = await app.wait(async () => (await more.notices()).findLast((n) => n.title === title), `the notice "${title}"`)
      if (action !== 'default' && !found.actions.includes(action)) throw new Error(`the notice "${title}" has no button "${action}", only: ${found.actions.join(', ') || 'none'}`)
      await ask('notice', `${found.number}\n${action}`)
    },
    /** From now on it is this time for the page, and time goes on from there. Timers wait as long as always, and the app's core has its own time. */
    async clock(when) {
      const ahead = new RealDate(when).getTime() - RealDate.now()
      if (Number.isNaN(ahead)) throw new Error(`this is no time: ${when}`)
      window.Date = class Date extends RealDate {
        constructor(...given) { if (given.length) super(...given); else super(RealDate.now() + ahead) }
        static now() { return RealDate.now() + ahead }
      }
    },
  }
  Object.assign(app, more)

  // The line of the test file that called: the lines before it in this script are the command's.
  const BEFORE = Number('LINES')
  const line = (stack = new Error().stack) => {
    for (const [, n] of (stack ?? '').matchAll(/:(\d+):\d+/g)) if (Number(n) > BEFORE) return Number(n) - BEFORE
  }
  let at
  for (const [name, does] of Object.entries(app)) app[name] = (...words) => { at = line() ?? at; return does(...words) }

  // For people a line; with `alloy test --json` an object on a line.
  const JSON_WANTED = 'FORMAT' === 'json'
  const result = async (name, error) => {
    const why = error && (error.message ?? String(error))
    const place = error && (line(error.stack ?? '') ?? at)
    const lines = error ? said().slice(-20) : []
    const shown = error && await picture(name || 'start').catch(() => undefined)
    if (JSON_WANTED) return tell('line', JSON.stringify({ file: `tests/${file}`, test: name, ok: !error, ...(error && { error: why, line: place, page: text().slice(0, 2000), console: lines, picture: shown }) }))
    return tell('line', `${error ? 'FAIL' : 'ok  '} ${file}: ${name ? `${name}${error ? ': ' : ''}` : ''}${error ? why : ''}${place ? ` (tests/${file}:${place})` : ''}${lines.map((l) => `\n       console: ${l.level}: ${l.text.replaceAll('\n', '\n         ')}`).join('')}${shown ? `\n       picture: ${shown}` : ''}`)
  }
  // The app asks for the tests at DOMContentLoaded. Many pages listen to clicks only in a timer after it (`$(..)` of jQuery) or at `load`.
  if (document.readyState !== 'complete') await Promise.race([new Promise((done) => addEventListener('load', done, { once: true })), pause(5000)])
  await pause(50)
  let failed = 0
  try { await define((name, run) => tests.push({ name, run })) } catch (error) {
    failed++
    await result('', error)
  }
  for (const { name, run } of tests) {
    at = undefined
    since = heard().at(-1)?.number ?? 0
    try {
      await Promise.race([run(app), pause(30000).then(() => { throw new Error('it takes more than 30 seconds') })])
      await result(name)
    } catch (error) {
      failed++
      await result(name, error ?? 'it threw nothing')
    }
    window.Date = RealDate
  }
  if (!tests.length && !failed) { failed++; await result('', 'it has no tests') }
  await tell('done', String(failed))
}
