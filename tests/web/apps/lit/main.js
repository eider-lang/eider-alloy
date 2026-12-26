import { html, LitElement } from 'lit'
import image from '../image.svg?no-inline'
import '../app.css'
import '../../check.js'

class TestApp extends LitElement {
  static properties = { count: {}, name: {}, answer: {}, error: {}, more: {} }

  constructor() {
    super()
    Object.assign(this, { count: 0, name: '', answer: '', error: '', more: false })
  }

  createRenderRoot() { return this } // in the page, where the checks and the style sheet reach it

  render() {
    return html`
      <h1 id="title">Title A</h1>
      <button id="count" @click=${() => this.count++}>${this.count}</button>
      <input id="name" .value=${this.name} @input=${(event) => (this.name = event.target.value)}>
      <button id="greet" @click=${async () => (this.answer = await alloy.invoke('greet', this.name))}>Greet</button>
      <p id="answer">${this.answer}</p>
      <button id="fail" @click=${() => alloy.invoke('fail').catch((e) => (this.error = e.message))}>Fail</button>
      <p id="error">${this.error}</p>
      <button id="more" @click=${() => import('./lazy.js').then(() => (this.more = true))}>More</button>
      ${this.more ? html`<test-lazy></test-lazy>` : ''}
      <img id="image" src=${image} alt="">`
  }
}
customElements.define('test-app', TestApp)
document.getElementById('app').append(document.createElement('test-app'))
