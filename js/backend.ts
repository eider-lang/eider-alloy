// Written by Alloy, at each build. Do not edit.
//
// What the app's backend is made of: `export default backend({ commands: { .. } })` in the file that alloy.toml names as `backend`.

export interface Context {
  /** Aborted when the page has cancelled the call, was left, or the app ends. */
  signal: AbortSignal
  /** The name of the window that asks. The first one is "main". */
  window: string
}

type Handler = (argument: any, context: Context) => unknown

type Data = Uint8Array | ArrayBuffer

/** Something that the backend tells the pages. */
export interface AppEvent<T> {
  /**
   * Tells the page of every window that listens, or of one: `{ window: 'main' }`. The promise ends when the app has taken it, which
   * takes longer while the pages are slow: await it where you send many.
   */
  emit(value: T, to?: { window: string }): Promise<void>
}

export interface Backend {
  /** What the page calls: `await alloy.invoke('name', argument)`. Each takes one argument, or none. */
  commands?: Record<string, Handler>
  /** What it reads: `for await (const line of alloy.stream('name', argument))`. Each is a generator, `async *name(argument) { yield .. }`. */
  streams?: Record<string, (argument: any, context: Context) => AsyncIterable<unknown> | Iterable<unknown>>
  /** Bytes for bytes: `await alloy.binary('name', data)`. */
  binary?: Record<string, (data: Uint8Array, context: Context) => Data | Promise<Data>>
  /** What it listens to: `alloy.on('name', (value) => ..)`. Each is made with `event`. */
  events?: Record<string, AppEvent<any>>
}

/** The app's backend. The page gets the types of its commands from what this returns. */
export function backend<const B extends Backend>(what: B): B {
  return what
}

const REFUSED = Symbol.for('alloy.refused')

/**
 * `throw refuse('Type a name first.')`: what a user can cause. The page gets the value as `error.data`, with the kind `error`. Anything
 * else that a command throws is a mistake in the app: the page gets the kind `crash`, and it is written to the app's reports.
 */
export function refuse(value: unknown): Error {
  return Object.assign(new Error(typeof value === 'string' ? value : 'refused'), { [REFUSED]: true, data: value })
}

/** A schema of Zod, Valibot, ArkType and others (https://standardschema.dev). */
interface Schema<T> {
  readonly '~standard': {
    readonly version: 1
    readonly validate: (value: unknown) => unknown
    readonly types?: { readonly input: unknown; readonly output: T } | undefined
  }
}

const CHECKED = Symbol.for('alloy.checked')

/** A command whose argument is checked when it arrives: `rename: checked(z.object({ id: z.number() }), ({ id }) => ..)`. */
export function checked<T, R>(schema: Schema<T>, run: (argument: T, context: Context) => R): (argument: T, context: Context) => R {
  return Object.assign((argument: T, context: Context) => run(argument, context), { [CHECKED]: schema })
}

interface Named { name?: string }
let begun: () => void
const started = new Promise<void>((go) => (begun = go))
const unheard = new Map<number, () => void>()
let events = 0

/** An event: `const saved = event<Note>()`, then `events: { saved }` in the backend, and `saved.emit(note)` in any command. */
export function event<T>(): AppEvent<T> {
  const own: AppEvent<T> & Named = {
    async emit(value, to) {
      if (!own.name) await started
      if (!own.name) throw new Error('alloy: this event is not in `events` of the backend')
      if (!process.connected) return
      const id = ++events
      process.send!({ kind: 'event', id, text: `${own.name}\n${to?.window ?? ''}\n${JSON.stringify(value) ?? 'null'}`, stack: '' })
      await new Promise<void>((go) => unheard.set(id, go))
    },
  }
  return own
}

const folder = (name: string) => process.env[`ALLOY_${name}`] ?? ''

/** The app's own directories. It reaches others only when `backend_allow` in alloy.toml says so. */
export const dirs = {
  /** What the user has made. */
  data: folder('DATA'),
  config: folder('CONFIG'),
  /** What can be made again. */
  cache: folder('CACHE'),
  /** Logs and the like. */
  state: folder('STATE'),
}

// ---- the other end: backend.ei

type Call = { id: number; kind: 'once' | 'many' | 'raw'; name: string; input: string; window: string }
type Places = { sources: string[]; mappings: string }

/** The places of a stack as they are in the source, by the map that the build has put before the script. */
function placed(stack: string): string {
  const map = (globalThis as { __alloy_map?: Places }).__alloy_map
  if (!map) return stack
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
  const lines: number[][][] = []
  let [source, line, column] = [0, 0, 0]
  for (const text of map.mappings.split(';')) {
    let at = 0
    const row: number[][] = []
    for (const part of text.split(',')) {
      const numbers: number[] = []
      let [value, shift] = [0, 0]
      for (const letter of part) {
        const digit = letters.indexOf(letter)
        value += (digit & 31) * 2 ** shift
        shift += 5
        if (digit < 32) {
          numbers.push(value % 2 ? -(value - 1) / 2 : value / 2)
          value = shift = 0
        }
      }
      if (numbers.length === 0) continue
      at += numbers[0]!
      if (numbers.length < 4) continue
      source += numbers[1]!
      line += numbers[2]!
      column += numbers[3]!
      row.push([at, source, line, column])
    }
    lines.push(row)
  }
  return stack.replace(/[^\s@(]*\[eval\]\.tsx:(\d+):(\d+)/g, (all, l, c) => {
    let best: number[] | undefined
    for (const one of lines[Number(l) - 1] ?? []) if (one[0]! <= Number(c) - 1) best = one
    return best ? `${map.sources[best[1]!]}:${best[2]! + 1}:${best[3]! + 1}` : all
  })
}

function told(error: unknown): [message: string, stack: string] {
  if (!(error instanceof Error)) return [String(error), '']
  return [`${error.name}: ${error.message}`, placed(error.stack ?? '')]
}

// Here, and not in `serve`, for what the backend's modules do when they are loaded.
if (process.env.ALLOY_STATE && process.send) {
  const died = (error: unknown) => {
    const [message, stack] = told(error)
    process.send!({ kind: 'died', id: 0, text: message, stack }, () => process.exit(1))
  }
  process.on('uncaughtException', died)
  process.on('unhandledRejection', died)
}

/** What backend.ei takes, in letters: 100 MB as base64, and more than a command of the page may send. */
const MOST = 150_000_000
/** Values of a stream that are on their way, and how many of them one `more` is for (MORE in backend.ei). */
const AHEAD = 64
const MORE = 16

interface Running { stop: AbortController; left: number; go?: () => void }

/** Answers the app until it ends. The build calls it. */
export function serve(what: Backend): void {
  const running = new Map<number, Running>()
  const send = (kind: string, id: number, text: string, stack = '') => {
    if (text.length > MOST) throw new Error('alloy: that is too large to send at once: 100 MB is the most')
    // The app may have gone in the meantime.
    if (process.connected) process.send!({ kind, id, text, stack })
  }
  process.on('disconnect', () => process.exit(0))

  const own = (all: Record<string, unknown> | undefined, name: string) => {
    const one = all && Object.hasOwn(all, name) ? all[name] : undefined
    return typeof one === 'function' ? (one as Handler & { [CHECKED]?: Schema<unknown> }) : undefined
  }

  async function answer({ id, kind, name, input, window }: Call) {
    const stop = new AbortController()
    const call: Running = { stop, left: AHEAD }
    const context = { signal: stop.signal, window }
    running.set(id, call)
    try {
      const run = own(kind === 'once' ? what.commands : kind === 'many' ? what.streams : what.binary, name)
      if (!run) return send('unknown', id, 'alloy: no such command')
      if (kind === 'raw') {
        const data = (await run(new Uint8Array(Buffer.from(input, 'base64')), context)) as Data
        const bytes = data instanceof Uint8Array ? Buffer.from(data.buffer, data.byteOffset, data.byteLength) : Buffer.from(data)
        return send('ok', id, bytes.toString('base64'))
      }
      let argument: unknown = input === 'null' ? undefined : JSON.parse(input)
      const schema = run[CHECKED]
      if (schema) {
        const found = (await schema['~standard'].validate(argument)) as { value?: unknown; issues?: readonly { message: string; path?: readonly unknown[] }[] }
        if (found.issues) {
          const where = (path: readonly unknown[] = []) => path.map((p) => String(typeof p === 'object' && p !== null ? (p as { key: unknown }).key : p)).join('.')
          return send('argument', id, found.issues.map((i) => (i.path?.length ? `${where(i.path)}: ${i.message}` : i.message)).join('; '))
        }
        argument = found.value
      }
      if (kind === 'once') return send('ok', id, JSON.stringify(await run(argument, context)) ?? 'null')
      for await (const value of run(argument, context) as AsyncIterable<unknown>) {
        if (!call.left) await new Promise<void>((go) => (call.go = go))
        if (stop.signal.aborted) break
        call.left--
        send('item', id, JSON.stringify(value) ?? 'null')
      }
      send('ok', id, 'null')
    } catch (error) {
      if (error instanceof Error && REFUSED in error) send('error', id, JSON.stringify((error as { data?: unknown }).data) ?? 'null')
      else if (stop.signal.aborted) send('cancelled', id, '')
      else send('crash', id, ...told(error))
    } finally {
      running.delete(id)
    }
  }

  process.on('message', (message: unknown) => {
    const { cancel, more, heard, ...call } = message as Call & { cancel?: number; more?: number; heard?: number }
    const one = running.get(cancel ?? more ?? 0)
    if (cancel) one?.stop.abort()
    else if (more && one) one.left += MORE
    else if (heard) {
      unheard.get(heard)?.()
      unheard.delete(heard)
    } else if (call.id) void answer(call)
    if (one?.go) {
      one.go()
      one.go = undefined
    }
  })
  for (const [name, one] of Object.entries(what.events ?? {})) (one as AppEvent<unknown> & Named).name = name
  begun()
  process.send!({ kind: 'ready', id: 0, text: [what.commands, what.streams, what.binary, what.events].flatMap((all) => Object.keys(all ?? {})).join('\n'), stack: '' })
}
