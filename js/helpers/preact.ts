import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import {
  caller, runner, streamer,
  type Callable, type Command, type CommandArguments, type CommandError, type CommandResult, type CommandState,
  type EventName, type EventValue, type Stream, type StreamError, type StreamName, type StreamState, type StreamValue,
} from './command'

function useCurrent<T>(value: T) {
  const current = useRef(value)
  useLayoutEffect(() => { current.current = value })
  return current
}

/**
 * A command as state: `const greet = useCommand('greet')`, then `greet.run('Ada')`, `greet.data`, `greet.error` and
 * `greet.pending`. Instead of a name it takes any function that returns a promise.
 */
export function useCommand<C extends Callable>(command: C): CommandState<CommandResult<C>, CommandError<C>> & Command<C> {
  const [state, setState] = useState<CommandState<CommandResult<C>, CommandError<C>>>({ pending: false })
  const current = useCurrent(command)
  const [run] = useState(() =>
    runner<CommandArguments<C>, CommandResult<C>, CommandError<C>>(
      (...args) => caller(current.current)(...args),
      (change) => setState((old) => ({ ...old, ...change })),
    ),
  )
  return { ...state, run }
}

/**
 * A stream as state: `const found = useStream('search')`, then `found.run('milk')`, `found.items`, `found.pending`,
 * `found.error` and `found.stop()`. It ends with the component.
 */
export function useStream<S extends StreamName>(stream: S): StreamState<StreamValue<S>, StreamError<S>> & Stream<S> {
  const [state, setState] = useState<StreamState<StreamValue<S>, StreamError<S>>>({ items: [], pending: false })
  const [{ run, stop }] = useState(() => streamer(stream, (change) => setState((old) => ({ ...old, ...change }))))
  useEffect(() => stop, [stop])
  return { ...state, run, stop }
}

/** Calls `listener` with each event of this name, as long as the component is there. */
export function useEvent<E extends EventName>(event: E, listener: (value: EventValue<E>) => void): void {
  const current = useCurrent(listener)
  // Before it is painted: a click on it may already cause the first event.
  useLayoutEffect(() => alloy.on(event, (value) => current.current(value)), [event])
}

/** The value of the latest event of this name; `initial` until there is one. */
export function useLatest<E extends EventName, I extends EventValue<E> | undefined = undefined>(event: E, initial?: I): EventValue<E> | I {
  const [latest, setLatest] = useState<{ value: EventValue<E> | I }>({ value: initial as I })
  useEvent(event, (value) => setLatest({ value }))
  return latest.value
}
