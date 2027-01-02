// `alloy test` runs this in the app's window.
test('greets', async (app) => {
  await app.type('Name', 'Ada')
  await app.click('Greet')
  await app.see('Hello, Ada.')
  await app.accessible() // with a screen reader, without a mouse, and with weak eyes
})

test('says why it does not', async (app) => {
  await app.type('Name', '')
  await app.click('Greet')
  await app.see('Type a name first.')
})
