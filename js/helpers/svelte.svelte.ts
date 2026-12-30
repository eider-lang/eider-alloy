import {
  caller, runner, streamer,
  type Callable, type Command, type CommandArguments, type CommandError, type CommandResult, type CommandState,
  type EventName, type EventValue, type Stream, type StreamError, type StreamName, type StreamState, type StreamValue,
} from './command'

/**
 * A command as state: `const greet = command('greet')`, then `greet.run('Ada')`, `greet.data`, `greet.error` and
 * `greet.pending`. Do not take it apart: the fields are reactive. Instead of a name it takes any function that returns a promise.
 */
export function command<C extends Callable>(command: C): Readonly<CommandState<CommandResult<C>, CommandError<C>>> & Command<C> {
  let state = $state.raw<CommandState<CommandResult<C>, CommandError<C>>>({ pending: false })
  return {
    get data() { return state.data },
    get error() { return state.error },
    get pending() { return state.pending },
    run: runner<CommandArguments<C>, CommandResult<C>, CommandError<C>>(caller(command), (change) => { state = { ...state, ...change } }),
  }
}

/**
 * A stream as state: `const found = stream('search')`, then `found.run('milk')`, `found.items`, `found.pending`,
 * `found.error` and `found.stop()`. It ends with the component. Do not take it apart.
 */
export function stream<S extends StreamName>(stream: S): Readonly<StreamState<StreamValue<S>, StreamError<S>>> & Stream<S> {
  let state = $state.raw<StreamState<StreamValue<S>, StreamError<S>>>({ items: [], pending: false })
  const { run, stop } = streamer(stream, (change) => { state = { ...state, ...change } })
  $effect(() => stop)
  return {
    get items() { return state.items },
    get error() { return state.error },
    get pending() { return state.pending },
    run,
    stop,
  }
}

/** Calls `listener` with each event of this name, as long as the component is there. */
export function onEvent<E extends EventName>(event: E, listener: (value: EventValue<E>) => void): void {
  $effect(() => alloy.on(event, listener))
}

/** The value of the latest event of this name, in `current`; `initial` until there is one. */
export function latest<E extends EventName, I extends EventValue<E> | undefined = undefined>(event: E, initial?: I): { readonly current: EventValue<E> | I } {
  let value = $state.raw(initial as EventValue<E> | I)
  onEvent(event, (now) => { value = now })
  return { get current() { return value } }
}
