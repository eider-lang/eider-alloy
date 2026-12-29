// `alloy test` runs this in the page of the first window, after the bridge, with one file of tests:
// (this)(secret, name of the file, async (test) => { the file }). It is in no program: the command hands it over.
async (secret, file, define) => {
  const tell = (what, text = '') => window.webkit.messageHandlers.alloy.postMessage(`${secret}wtest ${what} ${encodeURIComponent(text)}`)
  const { app, pause, text } = (
DRIVE
  )(tell)
  const tests = []
  // The line of the test file that called: the lines before it in this script are the command's.
  const BEFORE = Number('LINES')
  const line = (stack = new Error().stack) => {
    for (const [, n] of (stack ?? '').matchAll(/:(\d+):\d+/g)) if (Number(n) > BEFORE) return Number(n) - BEFORE
  }
  let at
  for (const [name, does] of Object.entries(app)) app[name] = (...words) => { at = line() ?? at; return does(...words) }

  // For people a line; with `alloy test --json` an object on a line.
  const JSON_WANTED = 'FORMAT' === 'json'
  const result = (name, error) => {
    const why = error && (error.message ?? String(error))
    const place = error && (line(error.stack ?? '') ?? at)
    if (JSON_WANTED) return tell('line', JSON.stringify({ file: `tests/${file}`, test: name, ok: !error, ...(error && { error: why, line: place, page: text().slice(0, 2000) }) }))
    return tell('line', `${error ? 'FAIL' : 'ok  '} ${file}: ${name ? `${name}${error ? ': ' : ''}` : ''}${error ? why : ''}${place ? ` (tests/${file}:${place})` : ''}`)
  }
  let failed = 0
  try { await define((name, run) => tests.push({ name, run })) } catch (error) {
    failed++
    await result('', error)
  }
  for (const { name, run } of tests) {
    at = undefined
    try {
      await Promise.race([run(app), pause(30000).then(() => { throw new Error('it takes more than 30 seconds') })])
      await result(name)
    } catch (error) {
      failed++
      await result(name, error ?? 'it threw nothing')
    }
  }
  if (!tests.length && !failed) { failed++; await result('', 'it has no tests') }
  await tell('done', String(failed))
}
