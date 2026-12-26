import { runner, type CommandState } from './command'

/**
 * A command as state: `const greet = command((name: string) => alloy.invoke('greet', name))`, then
 * `greet.run('Ada')`, `greet.data`, `greet.error` and `greet.pending`. Do not take it apart: the fields are reactive.
 */
export function command<A extends unknown[], T>(call: (...args: A) => Promise<T>) {
  let state = $state.raw<CommandState<T>>({ pending: false })
  return {
    get data() { return state.data },
    get error() { return state.error },
    get pending() { return state.pending },
    run: runner(call, (change) => { state = { ...state, ...change } }),
  }
}
