// The backend of scripts/templates.sh, in place of the template's.
import { spawnSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { backend, checked, dirs, event, refuse } from './alloy'

await new Promise((go) => setTimeout(go, 200)) // calls wait for it
let stopped = 0
let made = 0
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
    older: checked(aged, ({ age }, { window }) => `${age + 1} in ${window}`),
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
      for (const d of [dir, `${dir}/in/it`]) mkdirSync(d, { recursive: true }) // bao 0.0.15 refuses both in one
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
