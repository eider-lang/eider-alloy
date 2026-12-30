import type { ReactiveController, ReactiveControllerHost } from 'lit'
import {
  caller, runner, streamer,
  type Callable, type Command as Runs, type CommandArguments, type CommandError, type CommandResult, type CommandState,
  type EventName, type EventValue, type Stream as Streams, type StreamError, type StreamName, type StreamState, type StreamValue,
} from './command'

/**
 * A command as state of an element: `greet = new Command(this, 'greet')`, then `this.greet.run('Ada')`, `this.greet.data`,
 * `this.greet.error` and `this.greet.pending`. Instead of a name it takes any function that returns a promise.
 */
export class Command<C extends Callable> implements CommandState<CommandResult<C>, CommandError<C>>, Runs<C> {
  data?: CommandResult<C>
  error?: CommandError<C>
  pending = false
  readonly run: Runs<C>['run']

  constructor(host: ReactiveControllerHost, command: C) {
    this.run = runner<CommandArguments<C>, CommandResult<C>, CommandError<C>>(caller(command), (change) => {
      Object.assign(this, change)
      host.requestUpdate()
    })
  }
}

/**
 * A stream as state of an element: `found = new Stream(this, 'search')`, then `this.found.run('milk')`, `this.found.items`,
 * `this.found.pending`, `this.found.error` and `this.found.stop()`. It ends when the element is taken out of the page.
 */
export class Stream<S extends StreamName> implements StreamState<StreamValue<S>, StreamError<S>>, Streams<S>, ReactiveController {
  items: StreamValue<S>[] = []
  error?: StreamError<S>
  pending = false
  readonly run: Streams<S>['run']
  readonly stop: () => void

  constructor(host: ReactiveControllerHost, stream: S) {
    const { run, stop } = streamer(stream, (change) => {
      Object.assign(this, change)
      host.requestUpdate()
    })
    this.run = run
    this.stop = stop
    host.addController(this)
  }
  hostDisconnected() { this.stop() }
}

/** Calls `listener` with each event of this name, as long as the element is in the page: `new Listener(this, 'changed', (note) => ..)`. */
export class Listener<E extends EventName> implements ReactiveController {
  private off?: () => void

  constructor(host: ReactiveControllerHost, private event: E, private listener: (value: EventValue<E>) => void) {
    host.addController(this)
  }
  hostConnected() { this.off = alloy.on(this.event, this.listener) }
  hostDisconnected() { this.off?.() }
}

/** The latest event of this name: `changed = new Latest(this, 'changed')`, then `this.changed.value`; `initial` until there is one. */
export class Latest<E extends EventName, I extends EventValue<E> | undefined = undefined> {
  value: EventValue<E> | I

  constructor(host: ReactiveControllerHost, event: E, initial?: I) {
    this.value = initial as I
    new Listener(host, event, (value) => {
      this.value = value
      host.requestUpdate()
    })
  }
}
