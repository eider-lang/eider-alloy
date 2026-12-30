const $ = (at) => document.querySelector(at)
const say = (text) => { $('[role=status]').textContent = text }
const attempt = (what) => async (event) => {
  event?.preventDefault()
  try { await what() } catch (error) { say(error.message) }
}

let latest = 0
async function show() {
  const id = ++latest
  const notes = await alloy.invoke('list', $('#search').value)
  if (id !== latest) return // a later one has asked since, and answers may overtake each other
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
  const draft = await alloy.invoke('store.get', 'draft')
  $('#text').value ||= draft ?? '' // but not over what was typed meanwhile
  await show()
})()
