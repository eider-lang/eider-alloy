const $ = (at) => document.querySelector(at)
const say = (text) => { $('[role=status]').textContent = text }
const attempt = (what) => async (event) => {
  event?.preventDefault()
  try { await what() } catch (error) { say(error.message) }
}

async function show() {
  const notes = await alloy.invoke('list', $('#search').value)
  $('ul').replaceChildren(...notes.map((note) => {
    const item = document.createElement('li')
    const remove = document.createElement('button')
    remove.textContent = 'Delete'
    remove.ariaLabel = `Delete ${note.text}`
    remove.onclick = attempt(async () => { await alloy.invoke('remove', note.id); await show() })
    item.append(note.text, remove)
    return item
  }))
}

$('form').onsubmit = attempt(async () => {
  await alloy.invoke('add', $('#text').value)
  $('#text').value = ''
  await alloy.invoke('store.set', { key: 'draft', value: null })
  say('')
  await show()
})
$('#text').oninput = attempt(() => alloy.invoke('store.set', { key: 'draft', value: $('#text').value }))
$('#search').oninput = attempt(show)
$('#export').onclick = attempt(async () => {
  const path = await alloy.invoke('export')
  if (path) say(`Written to ${path}`)
})

await attempt(async () => {
  $('#text').value = (await alloy.invoke('store.get', 'draft')) ?? ''
  await show()
})()
