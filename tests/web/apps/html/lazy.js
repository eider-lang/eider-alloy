export function show() {
  document.head.insertAdjacentHTML('beforeend', '<link rel="stylesheet" href="/lazy.css">')
  document.body.insertAdjacentHTML('beforeend', '<p id="lazy">Loaded later</p>')
}
