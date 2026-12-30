// js/helpers/command.ts by itself: errors, calls and streams that overlap, and clicks for an argument. Run by scripts/templates.sh.
import assert from 'node:assert/strict'
import { caller, runner, streamer } from '../../js/helpers/command.ts'

let state = { pending: false }
const waiting = []
const run = runner(
  (name) => new Promise((resolve, reject) => waiting.push({ name, resolve, reject })),
  (change) => { state = { ...state, ...change } },
)

const one = run('one')
assert.deepEqual(state, { pending: true, error: undefined })
const two = run('two')
waiting[1].resolve(2)
await two
assert.deepEqual(state, { pending: false, error: undefined, data: 2 })
waiting[0].reject(new Error('late'))
await one // an earlier call that ends later changes nothing
assert.deepEqual(state, { pending: false, error: undefined, data: 2 })

const three = run('three')
waiting[2].reject('no')
await three
assert.equal(state.error.message, 'no')
assert.equal(state.data, 2)
run('four')
assert.equal(state.error, undefined)

// by name, and a click is no argument
const asked = []
globalThis.alloy = {
  invoke: async (...words) => { asked.push(words) },
  async *stream(name, to, { signal }) {
    for (let i = 1; i <= to; i++) {
      if (signal.aborted) throw signal.reason
      yield i
      if (i % 10 === 0) await new Promise((resolve) => setTimeout(resolve))
    }
    if (to === 0) throw new Error('nothing')
  },
}
await caller('list')(new Event('click'))
await caller('list')({ nativeEvent: new Event('click') })
await caller('list')({ id: 1 })
assert.deepEqual(asked, [['list', undefined], ['list', undefined], ['list', { id: 1 }]])

let flow = { items: [], pending: false }
let changes = 0
const count = streamer('count', (change) => { changes++; flow = { ...flow, ...change } })
await count.run(5)
assert.deepEqual(flow, { items: [1, 2, 3, 4, 5], error: undefined, pending: false })
assert.equal(changes, 3) // the start, all values at once, the end
const old = count.run(1000)
await new Promise((resolve) => setTimeout(resolve, 5))
await count.run(2)
await old // one that another took the place of changes nothing
assert.deepEqual(flow, { items: [1, 2], error: undefined, pending: false })
const long = count.run(1e6)
await new Promise((resolve) => setTimeout(resolve, 20))
count.stop()
const kept = flow.items
await long
assert.ok(kept.length > 0 && flow.items === kept && !flow.pending && !flow.error)
await count.run(0)
assert.equal(flow.error.message, 'nothing')
assert.deepEqual(flow.items, [])
console.log('ok   command.ts')
