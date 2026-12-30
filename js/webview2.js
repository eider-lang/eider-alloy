// Runs before bridge.js in WebView2 (webview2.ei), which posts texts and gets texts back: makes of it the promise that the bridge
// expects from WebKit. It keeps what it uses of the page's own objects, which the page can change later.
const host = window.chrome.webview, post = host.postMessage.bind(host)
const waiting = new Map(), get = waiting.get.bind(waiting), set = waiting.set.bind(waiting), drop = waiting.delete.bind(waiting)
let last = 0
host.addEventListener('message', ({ data }) => {
  if (typeof data !== 'string') return
  const [, id, sign, text] = /^(\d+) ([+-])([^]*)$/.exec(data) ?? []
  const settle = get(+id)
  if (!settle) return
  drop(+id)
  if (sign === '+') settle.yes(text); else settle.no(new Error(text))
})
const post_files = host.postMessageWithAdditionalObjects?.bind(host)
// Files that the user drops go to the app, and the page sees nothing of it. What is dragged inside the page is the page's own.
const give_files = () => {
  let own = false
  window.addEventListener('dragstart', (event) => { own = !event.defaultPrevented })
  window.addEventListener('dragend', () => { own = false }, true)
  for (const kind of ['dragenter', 'dragover', 'drop']) window.addEventListener(kind, (event) => {
    if (own || !post_files || !event.isTrusted || !event.dataTransfer.types.includes('Files')) return
    event.preventDefault()
    event.stopImmediatePropagation()
    event.dataTransfer.dropEffect = 'copy'
    if (kind === 'drop') post_files('files', event.dataTransfer.files)
  }, true)
}
const postMessage = (text) => new Promise((yes, no) => { set(++last, { yes, no }); post(`${last} ${text}`) })
Object.defineProperty(window, 'webkit', { value: Object.freeze({ messageHandlers: Object.freeze({ alloy: Object.freeze({ postMessage }) }) }) })
