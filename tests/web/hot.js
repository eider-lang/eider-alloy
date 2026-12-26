// In a development build: asks for a change of the source, and sees whether the page follows (scripts/web.sh).
const title = () => document.getElementById('title')?.textContent.trim()
const until = async (test) => {
  for (const end = performance.now() + 10000; performance.now() < end; await new Promise((r) => setTimeout(r, 20))) if (test()) return true
  return false
}
async function run() {
  if (sessionStorage.getItem('loaded')) {
    alloy.invoke('done', 'FAIL the page loaded again')
  } else {
    sessionStorage.setItem('loaded', 'yes')
    const shown = await until(() => title() === 'Title A')
    const answer = await alloy.invoke('greet', 'Ada')
    await alloy.invoke('say', 'ready')
    const followed = await until(() => title() === 'Title B')
    alloy.invoke('done', [
      `${shown ? 'ok  ' : 'FAIL'} the dev server's page renders`,
      `${answer === 'Hello, Ada' ? 'ok  ' : 'FAIL'} it can call commands`,
      `${followed ? 'ok  ' : 'FAIL'} a change shows without loading the page again`,
    ].join('\n'))
  }
}

// Not awaited: the app imports this module, and would wait for it before it renders.
run().catch((error) => alloy.invoke('done', `FAIL ${error}`))
