import { createSignal } from 'solid-js'
import { runner, type CommandState } from './command'

/**
 * A command as state: `const greet = createCommand((name: string) => alloy.invoke('greet', name))`, then
 * `greet.run('Ada')`, `greet.data`, `greet.error` and `greet.pending`. Do not take it apart: the fields are reactive.
 */
export function createCommand<A extends unknown[], T>(call: (...args: A) => Promise<T>) {
  const [state, setState] = createSignal<CommandState<T>>({ pending: false })
  return {
    get data() { return state().data },
    get error() { return state().error },
    get pending() { return state().pending },
    run: runner(call, (change) => { setState((old) => ({ ...old, ...change })) }),
  }
}
