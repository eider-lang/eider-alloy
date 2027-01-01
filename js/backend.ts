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

// ---- the desktop

/** What backend.ei takes, in letters: 100 MB as base64, and more than a command of the page may send. */
const MOST = 150_000_000

const asks = new Map<number, { yes(value: any): void; no(why: string): void }>()
let asked = 0

/** Asks the app for something. `do` is done in the order in which it is asked; `ask` may take its time. */
function ask<T = void>(kind: 'do' | 'ask', name: string, value: unknown = null): Promise<T> {
  const id = ++asked
  const error = new Error() // here, for its stack to say who has asked
  return new Promise<T>((yes, no) => {
    if (!process.connected) return
    asks.set(id, { yes, no: (why) => no(Object.assign(error, { message: why })) })
    send(kind, id, `${name}\n${JSON.stringify(value)}`)
  })
}

export interface WindowOptions {
  /** By which the app finds it again. */
  name: string
  title: string
  /** Of its page in the app: '/settings'. */
  path?: string
  /** What its page may use: names of commands, streams, binary functions and events. Without them it may use nothing, unless main.ei grants it. */
  grant?: string[]
  width?: number
  height?: number
  minWidth?: number
  minHeight?: number
  resizable?: boolean
  /** false: no title bar of the system. The page has one with `data-alloy-drag`. */
  frame?: boolean
  maximized?: boolean
  fullscreen?: boolean
  /** Until `show`. */
  hidden?: boolean
  /** The name of the window that it stays above. */
  parent?: string
  /** The parent takes no input as long as this one is open. */
  modal?: boolean
  /** Opens as large as it was when it closed. */
  remember?: boolean
  /** Has the app's menu. */
  menu?: boolean
  /** Stays above the windows of all apps, where the system has that (`windows.offers`). */
  above?: boolean
  backdrop?: 'solid' | 'clear' | 'blurred'
}

export interface WindowState { width: number; height: number; maximized: boolean; fullscreen: boolean; visible: boolean; focused: boolean }

/** A window by its name. What is asked of one that is not open does nothing. */
export class AppWindow {
  constructor(readonly name: string) {}
  #change(what: string, more: { title?: string; on?: boolean; width?: number; height?: number } = {}) {
    return ask('do', 'change', { window: this.name, what, title: '', on: true, width: 0, height: 0, ...more })
  }
  title(title: string) { return this.#change('title', { title }) }
  size(width: number, height: number) { return this.#change('size', { width, height }) }
  maximize(on = true) { return this.#change('maximize', { on }) }
  fullscreen(on = true) { return this.#change('fullscreen', { on }) }
  minimize() { return this.#change('minimize') }
  show() { return this.#change('show') }
  hide() { return this.#change('hide') }
  focus() { return this.#change('focus') }
  above(on = true) { return this.#change('above', { on }) }
  /** Closes it without asking `windows.onClosing`. */
  close() { return this.#change('close') }
  /** How it is now; undefined when it is not open. */
  async state(): Promise<WindowState | undefined> { return (await ask<WindowState | null>('ask', 'state', this.name)) ?? undefined }
  /** Opens a menu at the pointer, usually in a command that the page calls on `contextmenu`. */
  popup(items: MenuItem[]) {
    popped.clear()
    return ask('do', 'popup', { window: this.name, items: rows(items, popped, 'ts:at:') })
  }
}

let closing: ((window: AppWindow) => boolean | Promise<boolean>) | undefined

export const windows = {
  /** Opens a window, or brings the one of this name to the front. */
  async open(options: WindowOptions): Promise<AppWindow> {
    const { minWidth = 0, minHeight = 0, ...rest } = options
    await ask('do', 'open', {
      path: '/', width: 900, height: 600, resizable: true, frame: true, maximized: false, fullscreen: false, hidden: false, parent: '',
      remember: false, menu: true, modal: false, above: false, backdrop: 'solid', grant: [], ...rest, min_width: minWidth, min_height: minHeight,
    })
    return new AppWindow(options.name)
  },
  /** The window called `name`, open or not. The first one is 'main'. */
  get: (name: string) => new AppWindow(name),
  displays: () => ask<{ name: string; x: number; y: number; width: number; height: number; scale: number }[]>('ask', 'displays'),
  /** What this desktop can do. */
  offers: () => ask<{ above: boolean; clear: boolean; blurred: boolean; badge: boolean }>('ask', 'offers'),
  /** A number on the app's icon; 0 takes it away. */
  badge: (n: number) => ask('do', 'badge', n),
  /** How far something is, of 100, on the app's icon; undefined when it is over. */
  progress: (part?: number) => ask('do', 'progress', part ?? null),
  /** Asked when the user wants to close a window; `false` keeps it open. */
  onClosing(may: (window: AppWindow) => boolean | Promise<boolean>) {
    closing = may
    return ask('do', 'closing')
  },
}

/** An entry, a menu in the menu, or what the system names and does itself. */
export type MenuItem =
  | { label: string; key?: string; id?: string; enabled?: boolean; checked?: boolean; run?: (window: AppWindow) => unknown }
  | { label: string; items: MenuItem[] }
  | 'line' | 'edit' | 'quit' | 'close' | 'undo' | 'redo' | 'cut' | 'copy' | 'paste' | 'select_all'

type Runs = Map<string, ((window: AppWindow) => unknown) | undefined>
const bar: Runs = new Map()
const popped: Runs = new Map()

function rows(items: MenuItem[], runs: Runs, begin: string, deep = 0): object[] {
  const row = { deep, what: 'entry', id: '', label: '', key: '', enabled: true, checked: null }
  return items.flatMap((item) => {
    if (typeof item === 'string') return [{ ...row, what: item }]
    if ('items' in item) return [{ ...row, what: 'sub', label: item.label }, ...rows(item.items, runs, begin, deep + 1)]
    const id = begin + (item.id ?? `${runs.size} `) // no id of the app's own ends in a space
    runs.set(id, item.run)
    return [{ ...row, id, label: item.label, key: item.key ?? '', enabled: item.enabled ?? true, checked: item.checked ?? null }]
  })
}

/** The menu bar of the app's windows. */
export const menu = {
  /** Puts this in the place of the one before, also of that in main.ei. `key` is a shortcut: 'CmdOrCtrl+Shift+S', 'F5'. */
  set(items: MenuItem[]) {
    bar.clear()
    return ask('do', 'menu', { window: '', items: rows(items, bar, 'ts:') })
  },
  /** Changes the entry with this `id`. A click changes no check mark: the app does, here. */
  change: (id: string, { enabled, checked }: { enabled?: boolean; checked?: boolean }) =>
    ask('do', 'mark', { id: `ts:${id}`, enabled: enabled ?? null, checked: checked ?? null }),
}

type Found = { id: string; name: string; path: string }
const plain = (data: string | Data) => (typeof data === 'string' ? Buffer.from(data) : data instanceof Uint8Array ? Buffer.from(data.buffer, data.byteOffset, data.byteLength) : Buffer.from(data)).toString('base64')
const bytes = async (text: Promise<string>) => new Uint8Array(Buffer.from(await text, 'base64'))

/**
 * A file that the user has chosen. The app reads and writes it: the backend needs no grant for it, and `node:fs` cannot open it without one.
 */
export class PickedFile {
  readonly name: string
  /** To show. */
  readonly path: string
  readonly #id: string
  constructor({ id, name, path }: Found) { [this.#id, this.name, this.path] = [id, name, path] }
  #touch<T>(what: string, data = '') { return ask<T>('ask', 'file', { id: this.#id, what, name: '', data }) }
  bytes(): Promise<Uint8Array> { return bytes(this.#touch('read')) }
  async text(): Promise<string> { return new TextDecoder().decode(await this.bytes()) }
  /** The file then has all of this, or what it had. */
  write(data: string | Data) { return this.#touch<void>('write', plain(data)) }
  /** From here on the app may not use it either. */
  forget() { return this.#touch<void>('forget') }
}

/** A folder that the user has chosen: what is in it, by names like 'a.txt' and 'sub/b.txt', and nothing outside. */
export class PickedFolder {
  readonly name: string
  readonly path: string
  readonly #id: string
  constructor({ id, name, path }: Found) { [this.#id, this.name, this.path] = [id, name, path] }
  #touch<T>(what: string, name: string, data = '') { return ask<T>('ask', 'folder', { id: this.#id, what, name, data }) }
  list(folder = '.') { return this.#touch<string[]>('list', folder) }
  bytes(name: string): Promise<Uint8Array> { return bytes(this.#touch('read', name)) }
  async text(name: string): Promise<string> { return new TextDecoder().decode(await this.bytes(name)) }
  write(name: string, data: string | Data) { return this.#touch<void>('write', name, plain(data)) }
  makeFolder(name: string) { return this.#touch<void>('make', name) }
  remove(name: string) { return this.#touch<void>('remove', name) }
  forget() { return this.#touch<void>('forget', '') }
}

interface Asks {
  title: string
  /** The name of the window that it belongs to: 'main'. */
  window?: string
  /** Where to start. */
  folder?: string
}
interface Filters {
  /** A name and its patterns: `{ Images: ['*.png', '*.jpg'] }`. */
  filters?: Record<string, string[]>
}

const choose = (what: string, { title, window = 'main', folder = '', filters = {}, many = false, name = '' }: Asks & Filters & { many?: boolean; name?: string }) =>
  ask<Found[]>('ask', 'choose', { window, what, title, many, folder, name, filters: Object.entries(filters).map(([name, patterns]) => ({ name, patterns })) })

/** What the app asks the user, in a dialog of the system. */
export const dialog = {
  /** Files to open: none when the user has cancelled, and one unless `many`. */
  open: async (options: Asks & Filters & { many?: boolean }) => (await choose('open', options)).map((f) => new PickedFile(f)),
  /** Where to save; `name` is a proposal. undefined when the user has cancelled. */
  save: async (options: Asks & Filters & { name?: string }) => (await choose('save', options)).map((f) => new PickedFile(f))[0],
  folder: async (options: Asks) => (await choose('folder', options)).map((f) => new PickedFolder(f))[0],
  /** Shows a message. The number of the button from 0, or -1 when it was closed. Enter is the last button. */
  message: ({ text, detail = '', buttons = ['OK'], window = 'main' }: { text: string; detail?: string; buttons?: string[]; window?: string }) =>
    ask<number>('ask', 'message', { window, text, detail, buttons }),
}

/** Ends the app. `windows.onClosing` is not asked. */
export const quit = () => ask('do', 'quit')

/** What the app asks of this file: what has happened on the desktop. */
const happened: Record<string, (value: any) => unknown> = {
  menu: async ([id, window]: [string, string]) => { await (bar.get(id) ?? popped.get(id))?.(new AppWindow(window)) },
  closing: async (window: string) => (await closing?.(new AppWindow(window))) !== false,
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

type Call = { id: number; kind: 'once' | 'many' | 'raw' | 'on'; name: string; input: string; window: string }

/** An error and its stack, with the files as they are below the app's directory: backend.ei calls the script /app/backend.js. */
function told(error: unknown): [message: string, stack: string] {
  if (!(error instanceof Error)) return [String(error), '']
  return [`${error.name}: ${error.message}`, (error.stack ?? '').replaceAll(/(^|[@( ])\/app\//gm, '$1')]
}

function send(kind: string, id: number, text: string, stack = '') {
  if (text.length > MOST) throw new Error('alloy: that is too large to send at once: 100 MB is the most')
  // The app may have gone in the meantime.
  if (process.connected) process.send!({ kind, id, text, stack })
}

let take = (message: unknown) => {}

// Here, and not in `serve`, for what the backend's modules do when they are loaded.
if (process.env.ALLOY_STATE && process.send) {
  const died = (error: unknown) => {
    const [message, stack] = told(error)
    process.send!({ kind: 'died', id: 0, text: message, stack }, () => process.exit(1))
  }
  process.on('uncaughtException', died)
  process.on('unhandledRejection', died)
  process.on('disconnect', () => process.exit(0))
  process.on('message', (message: unknown) => {
    const { answer, value, error } = message as { answer?: number; value?: unknown; error?: string }
    if (!answer) return take(message)
    const one = asks.get(answer)
    asks.delete(answer)
    if (error === undefined) one?.yes(value)
    else one?.no(error)
  })
}

/** Values of a stream that are on their way, and how many of them one `more` is for (MORE in backend.ei). */
const AHEAD = 64
const MORE = 16

interface Running { stop: AbortController; left: number; go?: () => void }

/** Answers the app until it ends. The build calls it. */
export function serve(what: Backend): void {
  const running = new Map<number, Running>()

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
      const run = own(kind === 'on' ? happened : kind === 'once' ? what.commands : kind === 'many' ? what.streams : what.binary, name)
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
      if (kind !== 'many') return send('ok', id, JSON.stringify(await run(argument, context)) ?? 'null')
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

  take = (message: unknown) => {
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
  }
  for (const [name, one] of Object.entries(what.events ?? {})) (one as AppEvent<unknown> & Named).name = name
  begun()
  process.send!({ kind: 'ready', id: 0, text: [what.commands, what.streams, what.binary, what.events].flatMap((all) => Object.keys(all ?? {})).join('\n'), stack: '' })
}
