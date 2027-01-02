// The backend of scripts/templates.sh, in place of the template's.
import { spawnSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { backend, checked, clipboard, dialog, dirs, event, menu, notify, onOpen, openLink, refuse, tray, windows } from './alloy'
import type { Notice, WindowState } from './alloy'

await new Promise((go) => setTimeout(go, 200)) // calls wait for it
let stopped = 0
let made = 0
let chosen = ''
let keeps = true
let heard = ''
await menu.set([
  { label: 'File', items: [
    { label: 'Save', key: 'CmdOrCtrl+S', id: 'save', enabled: false, run: (window) => { chosen = `save in ${window.name}` } },
    'line', 'quit',
  ] },
  'edit',
  { label: 'Broken', run() { throw new Error('a menu that fails') } },
])
windows.onClosing((window) => {
  if (!chosen.startsWith('asked')) chosen = `asked ${heard}`
  return window.name !== 'kept' || !keeps
})
windows.onDrop(async ({ files, folders }, window) => {
  await files[0].write(`${await files[0].text()}, dropped on ${window.name}`)
  chosen = `${await files[0].text()} beside ${await folders[0].list()}`
})
onOpen(async ({ files, links, words }) => { chosen = `opened ${files.map((f) => f.name)} ${links} ${words}` })
let notice: Notice | undefined
const told = event<{ n: number }>()
// What Zod and others make
const aged = {
  '~standard': {
    version: 1 as const,
    validate: (value: unknown) => {
      const age = (value as { age?: unknown } | null)?.age
      return typeof age === 'number' ? { value: { age } } : { issues: [{ message: 'not a number', path: ['age'] }] }
    },
    types: undefined as { input: unknown; output: { age: number } } | undefined,
  },
}

export default backend({
  commands: {
    greet(name: string) {
      if (!name) throw refuse('Type a name first.')
      return `Hello, ${name}. This is TypeScript.`
    },
    when: () => ({ at: new Date(0), none: undefined }),
    nothing() {},
    echo: (text: string) => text,
    older: checked(aged, ({ age }, { window, step }) => step('add', () => `${age + 1} in ${window}`)),
    refused() {
      throw refuse({ code: 7 })
    },
    hidden: () => 'not for this window',
    wait: (_: void, { signal }) => new Promise<void>((_, no) => signal.addEventListener('abort', () => no(++stopped))),
    stopped: () => stopped,
    keep(text: string) {
      writeFileSync(`${dirs.data}/kept`, text)
      return readFileSync(`${dirs.data}/kept`, 'utf8')
    },
    granted(dir: string) {
      for (const d of [dir, `${dir}/in/it`]) mkdirSync(d, { recursive: true }) // Node refuses both in one
      writeFileSync(`${dir}/in/it/kept`, 'y')
      return readFileSync(`${dir}/in/it/kept`, 'utf8')
    },
    outside: () => readFileSync('/etc/passwd', 'utf8').length,
    program: () => String(spawnSync('/bin/echo').error ?? 'ran'),
    pid: () => process.pid,
    end() {
      setTimeout(() => {
        throw new Error('nobody caught it')
      })
      return new Promise<void>(() => {})
    },
    crash: () => JSON.parse('null').name as string,
    made: () => made,
    chosen: () => chosen,
    able: () => menu.change('save', { enabled: true }),
    context: (_: void, { window }) => windows.get(window).popup([{ label: 'Rename', run: () => { chosen = 'rename' } }]),
    async pick(text: string) {
      const [file] = await dialog.open({ title: 'Open', filters: { Notes: ['*.txt'] } })
      if (!file) return null
      const before = await file.text()
      await file.write(text)
      let direct = 'read'
      try { readFileSync(file.path) } catch (error) { direct = (error as { code: string }).code }
      return { name: file.name, before, after: await file.text(), direct }
    },
    async folder(name: string) {
      const folder = await dialog.folder({ title: 'Open' })
      if (!(await folder!.list()).includes('sub')) await folder!.makeFolder('sub')
      await folder!.write('sub/new.txt', 'x')
      return { all: (await folder!.list()).sort(), text: await folder!.text(name) }
    },
    question: () => dialog.message({ text: 'Sure?', buttons: ['No', 'Yes'] }),
    async second(name: string) {
      const window = await windows.open({ name, title: 'Second', path: '/second.html', width: 500, height: 400, grant: ['hear'] })
      await window.title('Another')
      return (await window.state())!.width
    },
    looks: async (name: string, { step }) => {
      let asked = 0 // as a query of Knex: no Promise, and it asks at each `then`
      const query: PromiseLike<WindowState | undefined> = { then: (yes, no) => { asked++; return windows.get(name).state().then(yes, no) } }
      const state = await step('ask', () => query)
      if (asked !== 1) throw new Error(`asked ${asked} times`)
      return state ?? null
    },
    hear(kind: string) {
      heard = kind
    },
    async copy(text: string) {
      const before = await clipboard.text()
      await clipboard.write({ 'text/plain': text, 'image/png': new Uint8Array([0, 255]) })
      return [before ?? null, [...(await clipboard.read('image/png'))!], (await clipboard.read('text/html')) ?? null]
    },
    async remind(body: string) {
      notice = await notify({
        title: 'Tea', body, run: () => { chosen = 'the notice' },
        actions: [{ label: 'Later', id: 'later', run: () => { chosen = 'later' } }],
      })
    },
    enough: () => notice!.withdraw(),
    browse: (address: string) => openLink(address),
    icon: () => tray.set({ icon: 'mail-unread', items: [{ label: 'New note', run: (window) => { chosen = `new in ${window.name}` } }, 'line', 'quit'] }),
    has: () => tray.there(),
    release() {
      keeps = false
    },
    away: (name: string) => windows.get(name).close(),
    async tell(count: number, { window }) {
      for (let n = 0; n < count; n++) await told.emit({ n }, n % 2 ? { window } : undefined)
      await told.emit({ n: -1 }, { window: 'another' })
    },
  },
  streams: {
    async *count(to: number, { signal }) {
      try {
        for (made = 0; made < to && !signal.aborted; made++) yield { n: made }
        if (to === 3) throw refuse({ code: 8 })
      } finally {
        stopped++
      }
    },
    *letters() {
      yield* 'abc'
    },
  },
  binary: {
    turned: (data) => data.reverse(),
    broken() {
      throw refuse('not a picture')
    },
  },
  events: { told },
})
