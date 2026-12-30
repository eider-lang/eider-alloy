// What the helpers of all frameworks share: the app's commands, streams and events by name, with the types that the build writes
// from the Eider code (commands.d.ts), and what a page shows of a call.

export type CommandName = keyof AlloyCommands
export type StreamName = keyof AlloyStreams
export type EventName = keyof AlloyEvents

type Part<T, Name extends string> = T extends { [N in Name]: infer P } ? P : never
type Arguments<A> = [A] extends [void] ? [] : [argument: A]

/** What a helper takes: a command's name, or a function of yours that returns a promise. */
export type Callable = CommandName | ((...args: never[]) => Promise<unknown>)
export type CommandArguments<C> = C extends CommandName ? Arguments<Part<AlloyCommands[C], 'argument'>> : C extends (...args: infer A) => unknown ? A : never
export type CommandResult<C> = C extends CommandName ? Part<AlloyCommands[C], 'result'> : C extends (...args: never[]) => Promise<infer R> ? R : never
/** For a command `data` is what its handler refused with, when `kind` is `error`. */
export type CommandError<C> = C extends CommandName ? AlloyError<Part<AlloyCommands[C], 'error'>> : Error

export type StreamArguments<S extends StreamName> = Arguments<Part<AlloyStreams[S], 'argument'>>
export type StreamValue<S extends StreamName> = Part<AlloyStreams[S], 'value'>
export type StreamError<S extends StreamName> = AlloyError<Part<AlloyStreams[S], 'error'>>
export type EventValue<E extends EventName> = AlloyEvents[E]

export interface CommandState<T, F extends Error = Error> {
  /** The last answer. It stays while the next one is on its way. */
  data?: T
  /** Why the last call failed; gone when the next one starts. */
  error?: F
  pending: boolean
}

export interface StreamState<V, F extends Error = Error> {
  /** What has come since the last `run`. Each change is a new array. */
  items: V[]
  error?: F
  /** Whether more may come. */
  pending: boolean
}

export interface Command<C extends Callable> {
  /** Calls it, and never rejects: `data` or `error` says what came of it. */
  run(...args: CommandArguments<C>): Promise<void>
}

export interface Stream<S extends StreamName> {
  /** Starts it, in place of one that still runs. Never rejects. */
  run(...args: StreamArguments<S>): Promise<void>
  /** Ends it, and keeps what has come. */
  stop(): void
}

const asError = (error: unknown) => (error instanceof Error ? error : new Error(String(error)))

// `onClick={list.run}` hands over the click, which no command can mean.
const isEvent = (value: unknown) =>
  typeof Event === 'function' && (value instanceof Event || (value as { nativeEvent?: unknown } | null | undefined)?.nativeEvent instanceof Event)
const argumentOf = (args: unknown[]) => (isEvent(args[0]) ? undefined : args[0])

type Loose = { invoke(command: string, argument: unknown): Promise<unknown>; stream(command: string, argument: unknown, options: AlloyOptions): AsyncIterable<unknown> }

/** The function behind a command's name, or the one that it was given. */
export function caller<C extends Callable>(command: C) {
  const call = typeof command === 'function' ? command : (...args: unknown[]) => (alloy as unknown as Loose).invoke(command as string, argumentOf(args))
  return call as (...args: CommandArguments<C>) => Promise<CommandResult<C>>
}

/**
 * Wraps `call` so that it reports through `set` and never rejects. When calls overlap, only the latest
 * counts: an earlier one that ends later changes nothing.
 */
export function runner<A extends unknown[], T, F extends Error = Error>(
  call: (...args: A) => Promise<T>,
  set: (change: Partial<CommandState<T, F>>) => void,
) {
  let latest = 0
  return async (...args: A): Promise<void> => {
    const id = ++latest
    set({ pending: true, error: undefined })
    try {
      const data = await call(...args)
      if (id === latest) set({ data, pending: false })
    } catch (error) {
      if (id === latest) set({ error: asError(error) as F, pending: false })
    }
  }
}

/** The same for a stream. Values that come close together are shown together, so that a fast one does not draw the page for each. */
export function streamer<S extends StreamName>(stream: S, set: (change: Partial<StreamState<StreamValue<S>, StreamError<S>>>) => void): Stream<S> {
  let running: AbortController | undefined
  const end = () => {
    running?.abort()
    running = undefined
  }
  return {
    async run(...args) {
      end()
      const own = (running = new AbortController())
      let items: StreamValue<S>[] = []
      let fresh: StreamValue<S>[] = []
      let timer: ReturnType<typeof setTimeout> | undefined
      const show = () => {
        clearTimeout(timer)
        timer = undefined
        if (running !== own || !fresh.length) return
        items = [...items, ...fresh]
        fresh = []
        set({ items })
      }
      set({ items, error: undefined, pending: true })
      let error: StreamError<S> | undefined
      try {
        for await (const value of (alloy as unknown as Loose).stream(stream as string, argumentOf(args), { signal: own.signal })) {
          if (running !== own) return
          fresh.push(value as StreamValue<S>)
          timer ??= setTimeout(show)
        }
      } catch (why) {
        error = asError(why) as StreamError<S>
      }
      show()
      if (running !== own) return
      running = undefined
      set({ error, pending: false })
    },
    stop() {
      if (!running) return
      end()
      set({ pending: false })
    },
  }
}
