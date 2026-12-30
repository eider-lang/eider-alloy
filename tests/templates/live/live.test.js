// The helpers for commands, streams and events, in each framework's own component (live.tsx and so on).
test('a click calls a command without an argument, and its event arrives', async (app) => {
  await app.see('Latest: none')
  await app.click('Tick')
  await app.see('Ticks: 1')
  await app.see('Latest: 1')
  await app.see('Heard: 1')
})

test('a stream is a list', async (app) => {
  await app.click('Count')
  await app.see('Counted: 1 2 3, done')
})

test('and says why it failed', async (app) => {
  await app.click('Count nothing')
  await app.see('Counted: , Nothing to count.')
})

test('it stops, and keeps what has come', async (app) => {
  await app.click('Count on')
  await app.see('Counted: 1 2 3 4 5')
  await app.click('Stop')
  await app.see(', done')
  await app.wait(async () => await alloy.invoke('running') === 0, 'the handler to end')
  await app.see('Counted: 1 2 3 4 5')
})

test('a component that goes away ends its stream and hears no more', async (app) => {
  await app.click('Count on')
  await app.see('Counted: 1 2')
  app.equal(await alloy.invoke('running'), 1)
  await app.click('Hide')
  await app.gone('Counted')
  await app.wait(async () => await alloy.invoke('running') === 0, 'the handler to end')
  const heard = window.heard
  await alloy.invoke('tick')
  await new Promise((resolve) => setTimeout(resolve, 200))
  app.equal(window.heard, heard)
})
