const add = async (app, text) => {
  await app.type('New note', text)
  await app.click('Add')
  await app.find(`Delete ${text}`)
}

test('adds, finds and deletes notes', async (app) => {
  await add(app, 'Milk')
  await add(app, 'Bread')
  await app.accessible()
  await app.type('Search', 'Mil')
  await app.gone('Bread')
  await app.click('Delete Milk')
  await app.gone('Milk')
  await app.type('Search', '')
  await app.see('Bread')
})

test('says why an empty note is refused', async (app) => {
  await app.type('New note', '')
  await app.click('Add')
  await app.see('A note needs some text.')
})

test('keeps a draft', async (app) => {
  await app.type('New note', 'Half a tho')
  await app.wait(async () => await alloy.invoke('store.get', 'draft') === 'Half a tho', 'the draft')
})

test('exports to the file that the user chooses', async (app) => {
  await app.answer('target/exported.txt')
  await app.click('Export')
  await app.see('Written to target/exported.txt')
})

test('and to none when the dialog is closed', async (app) => {
  app.equal(await alloy.invoke('export'), null)
})
