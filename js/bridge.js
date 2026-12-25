// Runs in the page before its own scripts. The payload and the answer are text.
Object.defineProperty(window, 'alloy', {
  value: Object.freeze({
    invoke: ((host) => (command, payload = '') => host.postMessage(command + '\n' + payload))(
      window.webkit.messageHandlers.alloy
    ),
  }),
})
