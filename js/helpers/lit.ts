import type { ReactiveControllerHost } from 'lit'
import { runner, type CommandState } from './command'

/**
 * A command as state of an element: `greet = new Command(this, (name: string) => alloy.invoke('greet', name))`, then
 * `this.greet.run('Ada')`, `this.greet.data`, `this.greet.error` and `this.greet.pending`.
 */
export class Command<A extends unknown[], T> implements CommandState<T> {
  data?: T
  error?: Error
  pending = false
  readonly run: (...args: A) => Promise<void>

  constructor(host: ReactiveControllerHost, call: (...args: A) => Promise<T>) {
    this.run = runner(call, (change) => {
      Object.assign(this, change)
      host.requestUpdate()
    })
  }
}
