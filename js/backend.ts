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

export interface Backend {
  /** What the page calls: `await alloy.invoke('name', argument)`. Each takes one argument, or none. */
  commands: Record<string, Handler>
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

type Call = { id: number; name: string; input: string; window: string } | { cancel: number }
type Map = { sources: string[]; mappings: string }

/** The places of a stack as they are in the source, by the map that the build has put before the script. */
function placed(stack: string): string {
  const map = (globalThis as { __alloy_map?: Map }).__alloy_map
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

/** Answers the app until it ends. The build calls it. */
export function serve(what: Backend): void {
  const running = new Map<number, AbortController>()
  const send = (kind: string, id: number, text: string, stack = '') => {
    // The app may have gone in the meantime.
    if (process.connected) process.send!({ kind, id, text, stack })
  }
  process.on('disconnect', () => process.exit(0))

  async function answer(id: number, name: string, input: string, window: string) {
    const stop = new AbortController()
    running.set(id, stop)
    try {
      const command = Object.hasOwn(what.commands, name) ? what.commands[name] : undefined
      if (typeof command !== 'function') return send('unknown', id, 'alloy: no such command')
      let argument: unknown = input === 'null' ? undefined : JSON.parse(input)
      const schema = (command as { [CHECKED]?: Schema<unknown> })[CHECKED]
      if (schema) {
        const found = (await schema['~standard'].validate(argument)) as { value?: unknown; issues?: readonly { message: string; path?: readonly unknown[] }[] }
        if (found.issues) {
          const where = (path: readonly unknown[] = []) => path.map((p) => String(typeof p === 'object' && p !== null ? (p as { key: unknown }).key : p)).join('.')
          return send('argument', id, found.issues.map((i) => (i.path?.length ? `${where(i.path)}: ${i.message}` : i.message)).join('; '))
        }
        argument = found.value
      }
      send('ok', id, JSON.stringify(await command(argument, { signal: stop.signal, window })) ?? 'null')
    } catch (error) {
      if (error instanceof Error && REFUSED in error) send('error', id, JSON.stringify((error as { data?: unknown }).data) ?? 'null')
      else if (stop.signal.aborted) send('cancelled', id, '')
      else send('crash', id, ...told(error))
    } finally {
      running.delete(id)
    }
  }

  process.on('message', (message: unknown) => {
    const call = message as Call
    if ('cancel' in call) running.get(call.cancel)?.abort()
    else void answer(call.id, call.name, call.input, call.window)
  })
  process.send!({ kind: 'ready', id: 0, text: Object.keys(what.commands).join('\n'), stack: '' })
}
