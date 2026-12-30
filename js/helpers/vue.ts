import { onMounted, onUnmounted, shallowReactive, shallowRef, type Ref } from 'vue'
import {
  caller, runner, streamer,
  type Callable, type Command, type CommandArguments, type CommandError, type CommandResult, type CommandState,
  type EventName, type EventValue, type Stream, type StreamError, type StreamName, type StreamState, type StreamValue,
} from './command'

/**
 * A command as state: `const greet = useCommand('greet')`, then `greet.run('Ada')`, `greet.data`, `greet.error` and
 * `greet.pending`. Do not take it apart: it is reactive as a whole. Instead of a name it takes any function that returns a promise.
 */
export function useCommand<C extends Callable>(command: C): CommandState<CommandResult<C>, CommandError<C>> & Command<C> {
  const state = shallowReactive({ data: undefined, error: undefined, pending: false }) as CommandState<CommandResult<C>, CommandError<C>>
  const run = runner<CommandArguments<C>, CommandResult<C>, CommandError<C>>(caller(command), (change) => { Object.assign(state, change) })
  return Object.assign(state, { run })
}

/**
 * A stream as state: `const found = useStream('search')`, then `found.run('milk')`, `found.items`, `found.pending`,
 * `found.error` and `found.stop()`. It ends with the component. Do not take it apart.
 */
export function useStream<S extends StreamName>(stream: S): StreamState<StreamValue<S>, StreamError<S>> & Stream<S> {
  const state = shallowReactive({ items: [], error: undefined, pending: false }) as StreamState<StreamValue<S>, StreamError<S>>
  const { run, stop } = streamer(stream, (change) => { Object.assign(state, change) })
  onUnmounted(stop)
  return Object.assign(state, { run, stop })
}

/** Calls `listener` with each event of this name, as long as the component is there. */
export function useEvent<E extends EventName>(event: E, listener: (value: EventValue<E>) => void): void {
  let off: (() => void) | undefined
  onMounted(() => { off = alloy.on(event, listener) })
  onUnmounted(() => off?.())
}

/** The value of the latest event of this name, as a ref; `initial` until there is one. */
export function useLatest<E extends EventName, I extends EventValue<E> | undefined = undefined>(event: E, initial?: I): Readonly<Ref<EventValue<E> | I>> {
  const latest = shallowRef(initial) as unknown as Ref<EventValue<E> | I>
  useEvent(event, (value) => { latest.value = value })
  return latest
}
