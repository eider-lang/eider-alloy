// Shows what `alloy dev` says about code that does not build, over the page, or takes it away.
(text => {
  document.querySelector('alloy-overlay')?.remove()
  if (!text) return
  const at = document.createElement('alloy-overlay')
  const pre = document.createElement('pre')
  pre.textContent = text
  pre.style.cssText = 'position:fixed;inset:0;margin:0;z-index:2147483647;overflow:auto;padding:24px;background:#1b1b1f;color:#ffb4ab;font:13px/1.5 monospace;white-space:pre-wrap'
  pre.title = 'Click to hide'
  pre.onclick = () => at.remove()
  at.append(pre)
  document.documentElement.append(at)
})