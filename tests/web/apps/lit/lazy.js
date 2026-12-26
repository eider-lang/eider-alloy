import { html, LitElement } from 'lit'
import '../lazy.css'

customElements.define('test-lazy', class extends LitElement {
  createRenderRoot() { return this }
  render() { return html`<p id="lazy">Loaded later</p>` }
})
