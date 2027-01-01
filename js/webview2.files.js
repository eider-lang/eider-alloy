// Files that the user drops go to the app (webview2.ei), and the page sees nothing of it. What is dragged inside the page is the page's own.
{
  const host = window.chrome.webview, post = host.postMessageWithAdditionalObjects?.bind(host)
  let own = false
  window.addEventListener('dragstart', (event) => { own = !event.defaultPrevented })
  window.addEventListener('dragend', () => { own = false }, true)
  for (const kind of ['dragenter', 'dragover', 'drop']) window.addEventListener(kind, (event) => {
    if (own || !post || !event.isTrusted || !event.dataTransfer.types.includes('Files')) return
    event.preventDefault()
    event.stopImmediatePropagation()
    event.dataTransfer.dropEffect = 'copy'
    if (kind === 'drop') post('files', event.dataTransfer.files)
  }, true)
}
