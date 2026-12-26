// The types of `alloy` for TypeScript. The build writes the app's commands beside this file (commands.d.ts), from the
// Eider types of their arguments and answers, so that a page that disagrees with its backend does not compile.
interface AlloyCommands {}
interface AlloyStreams {}
interface AlloyEvents {}
interface AlloyBinary {}

interface AlloyOptions {
  /** Cancels the call: the promise rejects at once, and the handler can learn of it. */
  signal?: AbortSignal
}

/** What a call rejects with. */
interface AlloyError<E = unknown> extends Error {
  name: 'AlloyError'
  command: string
  /**
   * `error`: the handler refused, and `data` is its value. `argument`: the argument does not fit. `crash`: the handler
   * crashed. `unknown`: no such command. `denied`: this window may not call it. `busy`: too many calls at once.
   */
  kind: 'error' | 'argument' | 'crash' | 'unknown' | 'denied' | 'busy'
  data?: E
}

type AlloyArguments<A> = [A] extends [void] ? [argument?: undefined, options?: AlloyOptions] : [argument: A, options?: AlloyOptions]

interface Alloy {
  /** Calls a command of the app: `app.command(name, ..)` in Eider. */
  invoke<K extends keyof AlloyCommands>(
    command: K,
    ...rest: AlloyArguments<AlloyCommands[K] extends { argument: infer A } ? A : never>
  ): Promise<AlloyCommands[K] extends { result: infer R } ? R : never>

  /** Reads the values of `app.stream(name, ..)`: `for await (const value of alloy.stream(..))`. Leaving the loop ends the stream. */
  stream<K extends keyof AlloyStreams>(
    command: K,
    ...rest: AlloyArguments<AlloyStreams[K] extends { argument: infer A } ? A : never>
  ): AsyncGenerator<AlloyStreams[K] extends { value: infer V } ? V : never, void, void>

  /** Sends bytes to `app.binary(name, ..)`, without JSON between. */
  binary(command: keyof AlloyBinary, data?: BlobPart, options?: AlloyOptions): Promise<Uint8Array<ArrayBuffer>>

  /** Listens to `app.event(name)`. The answer is a function that stops it. */
  on<K extends keyof AlloyEvents>(event: K, listener: (value: AlloyEvents[K]) => void): () => void

  /** The window that this page is in. What has the attribute `data-alloy-drag` moves it. */
  readonly window: {
    /** As the user does it: the app may refuse (`app.on_closing`). */
    close(): void
    minimize(): void
    /** Or back, when it is maximized. */
    maximize(): void
  }
}

declare const alloy: Alloy
interface Window {
  readonly alloy: Alloy
}
