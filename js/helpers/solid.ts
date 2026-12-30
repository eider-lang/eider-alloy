import { createSignal, onCleanup } from 'solid-js'
import {
  caller, runner, streamer,
  type Callable, type Command, type CommandArguments, type CommandError, type CommandResult, type CommandState,
  type EventName, type EventValue, type Stream, type StreamError, type StreamName, type StreamState, type StreamValue,
} from './command'

/**
 * A command as state: `const greet = createCommand('greet')`, then `greet.run('Ada')`, `greet.data`, `greet.error` and
 * `greet.pending`. Do not take it apart: the fields are reactive. Instead of a name it takes any function that returns a promise.
 */
export function createCommand<C extends Callable>(command: C): Readonly<CommandState<CommandResult<C>, CommandError<C>>> & Command<C> {
  const [state, setState] = createSignal<CommandState<CommandResult<C>, CommandError<C>>>({ pending: false })
  return {
    get data() { return state().data },
    get error() { return state().error },
    get pending() { return state().pending },
    run: runner<CommandArguments<C>, CommandResult<C>, CommandError<C>>(caller(command), (change) => { setState((old) => ({ ...old, ...change })) }),
  }
}

/**
 * A stream as state: `const found = createStream('search')`, then `found.run('milk')`, `found.items`, `found.pending`,
 * `found.error` and `found.stop()`. It ends with the component. Do not take it apart.
 */
export function createStream<S extends StreamName>(stream: S): Readonly<StreamState<StreamValue<S>, StreamError<S>>> & Stream<S> {
  const [state, setState] = createSignal<StreamState<StreamValue<S>, StreamError<S>>>({ items: [], pending: false })
  let there = true
  const { run, stop } = streamer(stream, (change) => { if (there) setState((old) => ({ ...old, ...change })) })
  onCleanup(() => { there = false; stop() })
  return {
    get items() { return state().items },
    get error() { return state().error },
    get pending() { return state().pending },
    run,
    stop,
  }
}

/** Calls `listener` with each event of this name, as long as the component is there. */
export function onEvent<E extends EventName>(event: E, listener: (value: EventValue<E>) => void): void {
  onCleanup(alloy.on(event, listener))
}

/** The value of the latest event of this name, as a signal; `initial` until there is one. */
export function createLatest<E extends EventName, I extends EventValue<E> | undefined = undefined>(event: E, initial?: I): () => EventValue<E> | I {
  const [latest, setLatest] = createSignal<{ value: EventValue<E> | I }>({ value: initial as I })
  onEvent(event, (value) => { setLatest({ value }) })
  return () => latest().value
}
