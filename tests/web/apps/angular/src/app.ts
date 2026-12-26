import { Component, signal } from '@angular/core'
import { Lazy } from './lazy'

@Component({
  selector: 'app-root',
  imports: [Lazy],
  template: `
    <h1 id="title">Title A</h1>
    <button id="count" (click)="count.set(count() + 1)">{{ count() }}</button>
    <input id="name" [value]="name()" (input)="name.set($any($event.target).value)">
    <button id="greet" (click)="greet()">Greet</button>
    <p id="answer">{{ answer() }}</p>
    <button id="fail" (click)="fail()">Fail</button>
    <p id="error">{{ error() }}</p>
    <button id="more" (click)="more.set(true)">More</button>
    @defer (when more()) { <app-lazy /> }
    <img id="image" src="/image.svg" alt="">
  `,
})
export class App {
  count = signal(0)
  name = signal('')
  answer = signal('')
  error = signal('')
  more = signal(false)

  async greet() {
    this.answer.set(await alloy.invoke('greet', this.name()))
  }

  fail() {
    alloy.invoke('fail').catch((error: Error) => this.error.set(error.message))
  }
}
