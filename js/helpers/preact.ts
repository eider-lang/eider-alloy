import { useLayoutEffect, useRef, useState } from 'preact/hooks'
import { runner, type CommandState } from './command'

/**
 * A command as state: `const greet = useCommand((name: string) => alloy.invoke('greet', name))`, then
 * `greet.run('Ada')`, `greet.data`, `greet.error` and `greet.pending`.
 */
export function useCommand<A extends unknown[], T>(call: (...args: A) => Promise<T>) {
  const [state, setState] = useState<CommandState<T>>({ pending: false })
  const current = useRef(call)
  useLayoutEffect(() => { current.current = call })
  const [run] = useState(() =>
    runner((...args: A) => current.current(...args), (change) => setState((old) => ({ ...old, ...change }))),
  )
  return { ...state, run }
}
