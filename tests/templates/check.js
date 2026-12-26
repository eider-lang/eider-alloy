// Uses an app that scripts/new.sh made, and reports with `done`.
const lines = []
const check = (name, ok) => lines.push(`${ok ? 'ok  ' : 'FAIL'} ${name}`)
const shows = async (text) => {
  for (let i = 0; i < 300; i++) {
    if (document.querySelector('[role=status]')?.textContent.trim() === text) return true
    await new Promise((r) => setTimeout(r, 10))
  }
  return false
}
const greet = async (name) => {
  const input = document.querySelector('#name')
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, name)
  input.dispatchEvent(new InputEvent('input', { bubbles: true }))
  await new Promise((r) => setTimeout(r, 50))
  document.querySelector('form button').click()
}
addEventListener('error', (event) => check(`no error: ${event.message}`, false))
addEventListener('load', async () => {
  check('it renders', await shows(''))
  await greet('')
  check('an error shows', await shows('Type a name first.'))
  await greet('Ada')
  check('an answer shows', await shows('Hello, Ada. This is Eider.'))
  check('the button is ready again', !document.querySelector('form button').disabled)
  check('the style sheet applies', getComputedStyle(document.querySelector('form')).display === 'flex')
  alloy.invoke('done', lines.join('\n'))
})
