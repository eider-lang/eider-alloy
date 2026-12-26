// Uses an app as a person would and reports with `done`. Every app of apps/ has the same elements.
const lines = []
const check = (name, ok) => lines.push(`${ok ? 'ok  ' : 'FAIL'} ${name}`)
const $ = (id) => document.getElementById(id)
const color = (id) => $(id) && getComputedStyle($(id)).color
const text = (id) => $(id)?.textContent.trim()
const until = async (test, ms = 3000) => {
  for (const end = performance.now() + ms; performance.now() < end; await new Promise((r) => setTimeout(r, 10))) if (test()) return true
  return false
}
const report = () => alloy.invoke('done', lines.join('\n'))
addEventListener('error', (event) => check(`no error: ${event.message}`, false))
addEventListener('unhandledrejection', (event) => check(`no rejection: ${event.reason}`, false))

async function use() {
  check('it renders', await until(() => text('title') === 'Title A'))
  check('its style sheet applies', await until(() => color('title') === 'rgb(1, 2, 3)'))
  // A page that was rendered in the build answers only once its framework has taken it over.
  for (let i = 0; i < 60 && text('count') === '0'; i++) {
    $('count').click()
    await new Promise((r) => setTimeout(r, 50)) // some render a moment after the event
  }
  const clicks = Number(text('count'))
  $('count').click()
  check('state changes the page', await until(() => text('count') === `${clicks + 1}`))
  const input = $('name')
  // As typing does: React overrides `value` on the element itself.
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, 'Ada')
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await new Promise((r) => setTimeout(r, 50))
  $('greet').click()
  check('a command answers into state', await until(() => text('answer') === 'Hello, Ada'))
  $('fail').click()
  check('an error of a command shows', await until(() => text('error') === 'refused'))
  $('more').click()
  check('a component loads when it is needed', await until(() => text('lazy') === 'Loaded later'))
  check('and its style sheet', await until(() => color('lazy') === 'rgb(4, 5, 6)'))
  check('an image loads', await until(() => $('image')?.complete && $('image').naturalWidth === 8))
}

async function run() {
  const before = sessionStorage.getItem('again')
  if (!before) {
    await use()
    sessionStorage.setItem('again', JSON.stringify(lines))
    localStorage.setItem('kept', 'yes')
    if ($('about')) { // a site of several pages (sites/)
      $('about').click()
      // The next page is either put in place by the framework, or a document of its own, which begins again here.
      await until(() => text('title') === 'About')
    } else {
      history.pushState(null, '', '/users/42')
    }
    return location.reload()
  }
  lines.push(...JSON.parse(before))
  if (location.pathname.startsWith('/about')) check('another page opens, and survives a reload', await until(() => text('title') === 'About'))
  else check('a route of the browser survives a reload', location.pathname === '/users/42' && (await until(() => text('title') === 'Title A')))
  check('localStorage is kept', localStorage.getItem('kept') === 'yes')
  report()
}

// Not awaited: the app imports this module, and would wait for it before it renders.
run().catch((error) => {
  check(`the checks end: ${error}`, false)
  report()
})
