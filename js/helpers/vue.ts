import { shallowReactive } from 'vue'
import { runner, type CommandState } from './command'

/**
 * A command as state: `const greet = useCommand((name: string) => alloy.invoke('greet', name))`, then
 * `greet.run('Ada')`, `greet.data`, `greet.error` and `greet.pending`. Do not take it apart: it is reactive as a whole.
 */
export function useCommand<A extends unknown[], T>(call: (...args: A) => Promise<T>) {
  const state: CommandState<T> = shallowReactive({ data: undefined, error: undefined, pending: false })
  return Object.assign(state, { run: runner(call, (change) => Object.assign(state, change)) })
}
