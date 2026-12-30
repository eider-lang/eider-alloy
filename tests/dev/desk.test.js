// What stands in for the desktop in a test, and files that the user chooses. scripts/tools.sh runs it on all systems.
const refused = async (call) => { try { await call } catch (error) { return error.message } return 'done' }

test('a chosen file is read and written, by an id', async (app) => {
  await app.answer(['target/chosen/a.txt', 'target/chosen/b.txt'])
  const [a, b] = await alloy.invoke('pick')
  app.equal([a.name, b.name], ['a.txt', 'b.txt'])
  app.equal(await alloy.invoke('read', a.id), 'of a')
  await alloy.invoke('write', { id: a.id, text: 'new' })
  app.equal(await alloy.invoke('read', a.id), 'new')
  app.equal(await (await fetch(`/chosen/${b.id}`)).text(), 'of b')
  // nothing else, whatever the page says
  app.equal(await refused(alloy.invoke('read', 'b.txt')), 'this file was not chosen')
  app.equal((await fetch('/chosen/a.txt')).status, 404)
  await alloy.invoke('forget', a.id)
  app.equal(await refused(alloy.invoke('read', a.id)), 'this file was not chosen')
})

test('a chosen folder, and nothing outside', async (app) => {
  await app.answer('target/chosen')
  app.equal(await alloy.invoke('folder', 'b.txt'), 'of b')
  await app.answer('target/chosen')
  app.equal(await refused(alloy.invoke('folder', '../outside.txt')), 'cannot open ../outside.txt')
  app.equal(await alloy.invoke('folder', 'b.txt'), null) // the user closes the dialog
  app.equal(await alloy.invoke('pick'), [])
})

test('the clipboard', async (app) => {
  app.equal(await app.clipboard(), null)
  await alloy.invoke('copy', 'two\nlines')
  app.equal(await app.clipboard(), 'two\nlines')
  await app.clipboard('from "elsewhere"\n')
  app.equal(await alloy.invoke('paste'), 'from "elsewhere"\n')
})

test('a notice, and clicks on it', async (app) => {
  const clicked = []
  const off = alloy.on('clicked', (what) => clicked.push(what))
  const number = await alloy.invoke('remind', 'tea')
  app.equal(await app.notices(), [{ number, title: 'Reminder', body: 'tea', actions: ['later'] }])
  await app.notice('Reminder')
  await app.wait(() => clicked.length === 1)
  await app.notice('Reminder', 'later')
  await app.wait(() => clicked.length === 2)
  off()
  app.equal(clicked, [`${number} default`, `${number} later`])
  app.equal(await refused(app.notice('Reminder', 'never')), 'the notice "Reminder" has no button "never", only: later')
  await alloy.invoke('enough', number)
  app.equal(await app.notices(), [])
})

test('the time', async (app) => {
  await app.clock('2030-12-24T18:00:00Z')
  app.equal(new Date().toISOString().slice(0, 16), '2030-12-24T18:00')
  app.equal(new Date(0).getTime(), 0)
  app.equal(Date.now() > 1924365600000 - 1, true)
})

test('it is over with the test', async (app) => { app.equal(new Date().getFullYear() < 2030, true) })

test('the console', async (app) => {
  console.warn('late', { by: 3 })
  app.equal(await app.console(), [{ level: 'warn', text: 'late {"by":3}' }])
})

test('a picture', async (app) => { console.log(await app.picture('the page')) })

test('fails, to see what it tells', async (app) => {
  console.error('something odd')
  app.equal(1, 2)
})
