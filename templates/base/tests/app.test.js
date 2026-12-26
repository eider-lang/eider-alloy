// `alloy test` runs this in the app's window.
test('greets', async (app) => {
  await app.type('Name', 'Ada')
  await app.click('Greet')
  await app.see('Hello, Ada.')
})
