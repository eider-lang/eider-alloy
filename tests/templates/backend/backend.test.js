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

test('it starts again after it has ended', async () => {
  const before = await alloy.invoke('pid')
  await fails('crash', alloy.invoke('end'), 'ended before it answered')
  if ((await alloy.invoke('pid')) === before) throw new Error('it is the same')
  await fails('crash', alloy.invoke('crash')) // the last report: scripts/templates.sh looks at it
})
