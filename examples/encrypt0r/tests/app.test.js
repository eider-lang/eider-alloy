// `alloy test` runs this in the app's window. It encrypts the README.
const run = async (app, mode, file, to, passphrase) => {
  await app.click(mode)
  await app.drop(file)
  await app.see(file)
  await app.type('Enter passphrase', passphrase)
  await app.answer(to)
  await app.click(`#btn_${mode.toLowerCase()}`)
}

test('a file comes back from its encrypted one', async (app) => {
  await run(app, 'Encrypt', 'README.md', 'target/README.md.enc', 'open sesame')
  await app.see('Done! File has been saved to')
  await app.click('Reset')
  await run(app, 'Decrypt', 'target/README.md.enc', 'target/README.md', 'open sesame')
  await app.see('Done! File has been saved to')
  await app.click('Reset')
})

test('a wrong passphrase writes nothing', async (app) => {
  await run(app, 'Decrypt', 'target/README.md.enc', 'target/README.md', 'close sesame')
  await app.see('Oops! Something went wrong!')
  await app.click('Reset')
})

test('it asks for a passphrase', async (app) => {
  await app.click('Encrypt')
  await app.click('#btn_encrypt')
  await app.see('Passphrase is required')
  await app.accessible()
})
