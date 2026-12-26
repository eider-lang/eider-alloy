const status = document.querySelector('[role=status]')

document.querySelector('form').addEventListener('submit', async (event) => {
  event.preventDefault()
  try {
    status.textContent = await alloy.invoke('greet', document.querySelector('#name').value)
  } catch (error) {
    status.textContent = error.message
  }
})
