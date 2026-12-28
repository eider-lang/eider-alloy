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
const postMessage = (text) => new Promise((yes, no) => { set(++last, { yes, no }); post(`${last} ${text}`) })
Object.defineProperty(window, 'webkit', { value: Object.freeze({ messageHandlers: Object.freeze({ alloy: Object.freeze({ postMessage }) }) }) })
