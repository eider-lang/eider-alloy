import { html, LitElement } from 'lit'
import { customElement, state } from 'lit/decorators.js'
import { Command } from './alloy/lit'
import './style.css'

@customElement('app-root')
export class App extends LitElement {
  @state() private name = ''
  private greet = new Command(this, (name: string) => alloy.invoke('greet', name))

  // In the page itself, not in a shadow root, so that style.css applies.
  protected createRenderRoot() { return this }

  private submit(event: Event) {
    event.preventDefault()
    this.greet.run(this.name)
  }

  protected render() {
    return html`
      <h1>NAME</h1>
      <form @submit=${this.submit}>
        <label for="name">Name</label>
        <input id="name" .value=${this.name} @input=${(event: InputEvent) => { this.name = (event.target as HTMLInputElement).value }}>
        <button ?disabled=${this.greet.pending}>Greet</button>
      </form>
      <p role="status">${this.greet.error?.message ?? this.greet.data}</p>
    `
  }
}
