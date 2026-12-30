import { html, LitElement } from 'lit'
import { customElement, state } from 'lit/decorators.js'
import { Command, Latest, Listener, Stream } from './alloy/lit'

@customElement('live-part')
export class Live extends LitElement {
  @state() private heard = 0
  private tick = new Command(this, 'tick')
  private count = new Stream(this, 'count')
  private latest = new Latest(this, 'ticked')
  readonly listener = new Listener(this, 'ticked', (step) => { this.heard = step.at; Object.assign(window, { heard: step.at }) })

  // What disagrees with main.ei must not compile.
  protected wrong() {
    // @ts-expect-error there is no such event
    new Latest(this, 'tacked')
    // @ts-expect-error a number is wanted
    this.count.run('3')
    // @ts-expect-error a step has no such field
    void this.latest.value?.of
  }

  protected render() {
    const { tick, count, latest } = this
    return html`
      <button @click=${tick.run}>Tick</button>
      <button @click=${() => count.run(3)}>Count</button>
      <button @click=${() => count.run(0)}>Count nothing</button>
      <button @click=${() => count.run(100000)}>Count on</button>
      <button @click=${count.stop}>Stop</button>
      <p>Ticks: ${tick.data}</p>
      <p>Latest: ${latest.value?.at ?? 'none'}</p>
      <p>Heard: ${this.heard}</p>
      <p>Counted: ${count.items.map((step) => step.at).join(' ')}, ${count.error?.data ?? (count.pending ? 'more' : 'done')}</p>
    `
  }
}

const live = document.body.appendChild(new Live())
const hide = document.body.appendChild(document.createElement('button'))
hide.textContent = 'Hide'
hide.onclick = () => live.remove()
