const same = (got, wanted) => {
  if (JSON.stringify(got) !== JSON.stringify(wanted)) throw new Error(`${JSON.stringify(got)}, not ${JSON.stringify(wanted)}`)
}
const fails = async (kind, call, part = '') => {
  const error = await call.then((value) => ({ kind: 'ok', message: JSON.stringify(value) }), (error) => error)
  if (error.kind !== kind || !error.message.includes(part)) throw new Error(`${error.kind}: ${error.message}, not ${kind}: ${part}`)
  return error
}

test('values come as JSON', async () => {
  same(await alloy.invoke('when'), { at: '1970-01-01T00:00:00.000Z' })
  same(await alloy.invoke('nothing'), null)
  const text = 'ä"\\\n\u2028'.repeat(300000)
  const all = await Promise.all([text, 'b', text + 1].map((t) => alloy.invoke('echo', t)))
  same([all[0] === text, all[1], all[2] === text + 1], [true, 'b', true])
})

test('each failure says what it is', async () => {
  same((await fails('error', alloy.invoke('refused'))).data, { code: 7 })
  same(await alloy.invoke('older', { age: 1 }), '2 in main')
  await fails('argument', alloy.invoke('older', {}), 'age: not a number')
  await fails('unknown', alloy.invoke('toString'))
  await fails('denied', alloy.invoke('hidden'))
})

test('it reaches the directories of the app, and nothing else', async () => {
  same(await alloy.invoke('keep', 'x'), 'x')
  same(await alloy.invoke('granted', 'GRANTED'), 'y') // not there when it starts
  await fails('crash', alloy.invoke('outside'), '--allow-fs-read')
  await fails('crash', alloy.invoke('program'), '--allow-child-process')
})

test('a cancelled call ends', async (app) => {
  const stop = new AbortController()
  const call = alloy.invoke('wait', undefined, { signal: stop.signal }).catch(() => 'over')
  setTimeout(() => stop.abort(), 50)
  same(await call, 'over')
  await app.wait(async () => (await alloy.invoke('stopped')) === 1, 'the command to hear of it')
})

test('a stream gives its values in order, and waits for a slow page', async (app) => {
  const all = async (stream) => {
    const got = []
    for await (const value of stream) got.push(value)
    return got
  }
  same(await all(alloy.stream('letters')), ['a', 'b', 'c'])
  const many = await all(alloy.stream('count', 2000))
  same([many.length, many.every((v, i) => v.n === i)], [2000, true])
  same((await fails('error', all(alloy.stream('count', 3)))).data, { code: 8 })
  const before = await alloy.invoke('stopped')
  for await (const { n } of alloy.stream('count', 1e9)) {
    if (n < 5) continue
    await new Promise((go) => setTimeout(go, 300))
    const made = await alloy.invoke('made')
    if (made > 5000) throw new Error(`${made} values for a page that has taken 5`)
    break
  }
  await app.wait(async () => (await alloy.invoke('stopped')) === before + 1, 'the stream to end')
})

test('events come in order, to the window that they are for', async (app) => {
  const got = []
  const off = alloy.on('told', ({ n }) => got.push(n))
  await alloy.invoke('tell', 500)
  await app.wait(() => got.length >= 500, 'the events')
  off()
  same([got.length, got.every((n, i) => n === i)], [500, true])
})

test('binary data is the same on the other side', async () => {
  const data = new Uint8Array(3000001).map((_, i) => i % 251)
  const back = new Uint8Array(await alloy.binary('turned', data))
  same([back.length, back.every((b, i) => b === data[data.length - 1 - i])], [data.length, true])
  same((await alloy.binary('turned', new Uint8Array(0))).byteLength, 0)
  same((await fails('error', alloy.binary('broken', data))).data, 'not a picture')
})

test('its menus', async (app) => {
  same(await app.menu('Save').catch((e) => e.message.slice(0, 50)), 'no menu has "Save" to choose, only: Quit, Undo, Re')
  await alloy.invoke('able')
  await app.menu('Save')
  await app.wait(async () => (await alloy.invoke('chosen')) === 'save in main', 'the entry to be chosen')
  await alloy.invoke('context')
  await app.menu('Rename')
  await app.wait(async () => (await alloy.invoke('chosen')) === 'rename', 'the entry to be chosen')
  await app.menu('Broken') // it says so in the reports, and goes on
  same(await alloy.invoke('chosen'), 'rename')
})

test('its dialogs, and the files that the user has chosen', async (app) => {
  await app.answer('CHOSEN/a.txt')
  same(await alloy.invoke('pick', 'new'), { name: 'a.txt', before: 'of a', after: 'new', direct: 'ERR_ACCESS_DENIED' })
  same(await alloy.invoke('pick', ''), null)
  await app.answer('CHOSEN')
  same(await alloy.invoke('folder', 'a.txt'), { all: ['a.txt', 'sub'], text: 'new' })
  await app.answer('CHOSEN')
  await fails('crash', alloy.invoke('folder', '../outside.txt'), 'cannot open ../outside.txt')
  await app.answer(1)
  same(await alloy.invoke('question'), 1)
  same(await alloy.invoke('question'), -1)
})

test('its windows', async (app) => {
  same(await alloy.invoke('looks', 'kept'), null)
  same(await alloy.invoke('second', 'kept'), 500)
  // Its page, second.js, closes it again and again, and says what it may not call.
  await app.wait(async () => (await alloy.invoke('chosen')) === 'asked denied', 'the question whether it may close')
  same((await alloy.invoke('looks', 'kept')).width, 500)
  await alloy.invoke('release')
  await app.wait(async () => (await alloy.invoke('looks', 'kept')) === null, 'the window to close')
  await alloy.invoke('second', 'kept')
  await alloy.invoke('away', 'kept')
  await app.wait(async () => (await alloy.invoke('looks', 'kept')) === null, 'the window to close')
})

test('it starts again after it has ended', async () => {
  const before = await alloy.invoke('pid')
  await fails('crash', alloy.invoke('end'), 'ended before it answered')
  if ((await alloy.invoke('pid')) === before) throw new Error('it is the same')
  await fails('crash', alloy.invoke('crash')) // the last report: scripts/templates.sh looks at it
})
